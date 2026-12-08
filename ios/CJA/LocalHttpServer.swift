import Foundation
import Network

/// Lightweight loopback HTTP server (127.0.0.1) using Apple's Network framework.
///
/// Why loopback HTTP on iOS?
/// 1. Keeps window.location.protocol === "http:" so upstream aether-hub cloud sync,
///    weather, and rates modules stay natively enabled without modifying a single line.
/// 2. Serves static frontend assets from WebOtaManager (active OTA -> IPA built-in fallback)
///    for instant 0ms offline launch.
/// 3. Transparently reverse-proxies /api/* to the configured Cloudflare backend origin
///    via URLSession on the same origin (zero CORS issues!).
/// 4. Uses a deterministic preferred port (18472) so WKWebView localStorage persists
///    across app restarts and OTA updates.
final class LocalHttpServer {
    static let preferredPort: UInt16 = 18472
    private static let maxRequestBytes = 10 * 1024 * 1024

    private let appConfig: AppConfig
    private let webOtaManager: WebOtaManager
    private let notificationManager: NotificationManager

    private let queue = DispatchQueue(label: "com.cjgcs.cja.localserver", qos: .userInitiated)
    private let stateLock = NSLock()
    private var listener: NWListener?
    private var activePort: UInt16 = LocalHttpServer.preferredPort
    private var isRunning: Bool = false

    private let proxySession: URLSession = {
        let cfg = URLSessionConfiguration.default
        cfg.timeoutIntervalForRequest = 20
        cfg.timeoutIntervalForResource = 35
        cfg.requestCachePolicy = .reloadIgnoringLocalCacheData
        return URLSession(configuration: cfg)
    }()

    init(
        appConfig: AppConfig,
        webOtaManager: WebOtaManager,
        notificationManager: NotificationManager
    ) {
        self.appConfig = appConfig
        self.webOtaManager = webOtaManager
        self.notificationManager = notificationManager
    }

    var baseURL: URL {
        stateLock.lock()
        let port = activePort
        stateLock.unlock()
        return URL(string: "http://127.0.0.1:\(port)/")!
    }

    func isLoopbackURL(_ url: URL) -> Bool {
        guard let host = url.host?.lowercased() else { return false }
        return host == "127.0.0.1" || host == "localhost"
    }

    func ensureRunning(completion: @escaping (URL?) -> Void) {
        stateLock.lock()
        let currentListener = listener
        let portToReuse = activePort
        if isRunning, let active = currentListener, case .ready = active.state {
            let url = URL(string: "http://127.0.0.1:\(portToReuse)/")!
            stateLock.unlock()
            DispatchQueue.main.async { completion(url) }
            return
        }
        // Listener was suspended/failed by iOS backgrounding: tear down cleanly and rebind same port
        currentListener?.cancel()
        listener = nil
        isRunning = false
        stateLock.unlock()

        startListener(port: portToReuse, allowFallback: true, completion: completion)
    }

    func stop() {
        stateLock.lock()
        listener?.cancel()
        listener = nil
        isRunning = false
        stateLock.unlock()
    }

    private func startListener(port: UInt16, allowFallback: Bool, completion: @escaping (URL?) -> Void) {
        let params = NWParameters.tcp
        params.allowLocalEndpointReuse = true
        params.requiredLocalEndpoint = NWEndpoint.hostPort(
            host: .ipv4(.loopback),
            port: port == 0 ? .any : (NWEndpoint.Port(rawValue: port) ?? .any)
        )

        do {
            let newListener = try NWListener(using: params)
            let finishLock = NSLock()
            var completed = false
            let finishOnce: (URL?) -> Void = { url in
                finishLock.lock()
                let alreadyDone = completed
                completed = true
                finishLock.unlock()
                guard !alreadyDone else { return }
                DispatchQueue.main.async { completion(url) }
            }

            queue.asyncAfter(deadline: .now() + 3.0) {
                finishOnce(nil)
            }

            newListener.stateUpdateHandler = { [weak self] state in
                guard let self = self else { return }
                switch state {
                case .ready:
                    let boundPort = newListener.port?.rawValue ?? port
                    self.stateLock.lock()
                    self.listener = newListener
                    self.activePort = boundPort
                    self.isRunning = true
                    self.stateLock.unlock()
                    finishOnce(URL(string: "http://127.0.0.1:\(boundPort)/"))
                case .failed:
                    newListener.cancel()
                    self.stateLock.lock()
                    if self.listener === newListener {
                        self.listener = nil
                        self.isRunning = false
                    }
                    self.stateLock.unlock()
                    if allowFallback {
                        self.startListener(port: 0, allowFallback: false, completion: finishOnce)
                    } else {
                        finishOnce(nil)
                    }
                case .cancelled:
                    self.stateLock.lock()
                    if self.listener === newListener {
                        self.listener = nil
                        self.isRunning = false
                    }
                    self.stateLock.unlock()
                default:
                    break
                }
            }

            newListener.newConnectionHandler = { [weak self] connection in
                self?.handleConnection(connection)
            }

            newListener.start(queue: queue)
        } catch {
            if allowFallback {
                startListener(port: 0, allowFallback: false, completion: completion)
            } else {
                DispatchQueue.main.async { completion(nil) }
            }
        }
    }

    // MARK: - HTTP Connection Handling

    private func handleConnection(_ connection: NWConnection) {
        connection.start(queue: queue)
        receiveHttpRequest(connection: connection, buffer: Data())
    }

    private func receiveHttpRequest(connection: NWConnection, buffer: Data) {
        connection.receive(minimumIncompleteLength: 1, maximumLength: 65536) { [weak self] data, _, isComplete, error in
            guard let self = self else {
                connection.cancel()
                return
            }
            if error != nil {
                connection.cancel()
                return
            }

            var accumulated = buffer
            if let chunk = data, !chunk.isEmpty {
                accumulated.append(chunk)
            }

            if accumulated.count > Self.maxRequestBytes {
                self.sendResponse(
                    connection: connection,
                    statusCode: 413,
                    reason: "Payload Too Large",
                    contentType: "text/plain; charset=utf-8",
                    body: Data("Payload too large".utf8)
                )
                return
            }

            let separator = Data("\r\n\r\n".utf8)
            if let headerRange = accumulated.range(of: separator) {
                let headerData = accumulated.subdata(in: 0..<headerRange.lowerBound)
                let bodyStart = headerRange.upperBound
                guard let parsed = self.parseRequestHead(headerData) else {
                    self.sendResponse(
                        connection: connection,
                        statusCode: 400,
                        reason: "Bad Request",
                        contentType: "text/plain; charset=utf-8",
                        body: Data("Bad request".utf8)
                    )
                    return
                }

                let contentLength = Int(parsed.headers["content-length"] ?? "0") ?? 0
                let receivedBodyCount = accumulated.count - bodyStart
                if receivedBodyCount >= contentLength || isComplete {
                    let bodyEnd = min(accumulated.count, bodyStart + max(0, contentLength))
                    let bodyData = accumulated.subdata(in: bodyStart..<bodyEnd)
                    self.routeRequest(
                        connection: connection,
                        method: parsed.method,
                        rawTarget: parsed.rawTarget,
                        headers: parsed.headers,
                        body: bodyData
                    )
                    return
                }
            }

            if isComplete {
                connection.cancel()
                return
            }
            self.receiveHttpRequest(connection: connection, buffer: accumulated)
        }
    }

    private struct ParsedHead {
        let method: String
        let rawTarget: String
        let headers: [String: String]
    }

    private func parseRequestHead(_ data: Data) -> ParsedHead? {
        guard let text = String(data: data, encoding: .utf8) else { return nil }
        let lines = text.components(separatedBy: "\r\n")
        guard let requestLine = lines.first else { return nil }
        let parts = requestLine.split(separator: " ")
        guard parts.count >= 2 else { return nil }

        let method = String(parts[0]).uppercased()
        let rawTarget = String(parts[1])

        var headers: [String: String] = [:]
        for line in lines.dropFirst() {
            guard let colonIdx = line.firstIndex(of: ":") else { continue }
            let key = line[..<colonIdx].trimmingCharacters(in: .whitespaces).lowercased()
            let val = line[line.index(after: colonIdx)...].trimmingCharacters(in: .whitespaces)
            headers[key] = val
        }
        return ParsedHead(method: method, rawTarget: rawTarget, headers: headers)
    }

    // MARK: - Routing

    private func routeRequest(
        connection: NWConnection,
        method: String,
        rawTarget: String,
        headers: [String: String],
        body: Data
    ) {
        let pathOnly = rawTarget.components(separatedBy: "?").first ?? "/"

        // 1. Reverse-proxy /api/* to configured Cloudflare backend origin (same-origin, zero CORS)
        if pathOnly.hasPrefix("/api/") {
            proxyApiRequest(
                connection: connection,
                method: method,
                rawTarget: rawTarget,
                headers: headers,
                body: body
            )
            return
        }

        // 2. Unregister any legacy Service Worker
        if pathOnly == "/sw.js" {
            let sw = "self.addEventListener('install',function(){self.skipWaiting();});" +
                "self.addEventListener('activate',function(e){e.waitUntil(self.registration.unregister());});"
            sendResponse(
                connection: connection,
                statusCode: 200,
                reason: "OK",
                contentType: "application/javascript; charset=utf-8",
                body: Data(sw.utf8),
                cacheControl: "no-store"
            )
            return
        }

        // 3. iOS bridge assets
        if pathOnly == "/__ios__/bridge.js" {
            serveBridgeFile(connection: connection, filename: "bridge.js", contentType: "application/javascript; charset=utf-8")
            return
        }
        if pathOnly == "/__ios__/bridge.css" {
            serveBridgeFile(connection: connection, filename: "bridge.css", contentType: "text/css; charset=utf-8")
            return
        }

        // 4. Entry HTML with injected iOS bridge + initial client state
        if pathOnly == "/" || pathOnly == "/index.html" {
            serveInjectedIndexHtml(connection: connection)
            return
        }

        // 5. Static web assets (OTA active -> IPA built-in fallback)
        let relative = pathOnly.hasPrefix("/") ? String(pathOnly.dropFirst()) : pathOnly
        if let fileData = webOtaManager.readEffectiveFile(relative) {
            sendResponse(
                connection: connection,
                statusCode: 200,
                reason: "OK",
                contentType: mimeType(for: relative),
                body: fileData
            )
        } else {
            sendResponse(
                connection: connection,
                statusCode: 404,
                reason: "Not Found",
                contentType: "text/plain; charset=utf-8",
                body: Data("Not Found".utf8)
            )
        }
    }

    private func serveBridgeFile(connection: NWConnection, filename: String, contentType: String) {
        guard let dir = Bundle.main.url(forResource: "ios-bridge", withExtension: nil),
              let data = try? Data(contentsOf: dir.appendingPathComponent(filename)) else {
            sendResponse(
                connection: connection,
                statusCode: 404,
                reason: "Not Found",
                contentType: "text/plain; charset=utf-8",
                body: Data("Bridge file missing".utf8)
            )
            return
        }
        sendResponse(connection: connection, statusCode: 200, reason: "OK", contentType: contentType, body: data)
    }

    private func serveInjectedIndexHtml(connection: NWConnection) {
        guard let rawData = webOtaManager.readEffectiveFile("index.html"),
              let rawHtml = String(data: rawData, encoding: .utf8) else {
            sendResponse(
                connection: connection,
                statusCode: 500,
                reason: "Internal Server Error",
                contentType: "text/plain; charset=utf-8",
                body: Data("index.html not found".utf8)
            )
            return
        }

        let initDict: [String: Any] = [
            "appVersion": appConfig.appVersion,
            "backendOrigin": appConfig.backendOrigin,
            "defaultBackendOrigin": appConfig.defaultBackendOrigin,
            "notificationPermission": notificationManager.currentPermissionState,
            "otaStatus": webOtaManager.getStatus().toDictionary()
        ]
        let initJson: String
        if let jsonData = try? JSONSerialization.data(withJSONObject: initDict),
           let jsonStr = String(data: jsonData, encoding: .utf8) {
            initJson = jsonStr.replacingOccurrences(of: "</", with: "<\\/")
        } else {
            initJson = "{}"
        }

        let injection = "\n  <link rel=\"stylesheet\" href=\"/__ios__/bridge.css\">\n" +
            "  <script>window.__CJA_IOS_INIT__ = \(initJson);</script>\n" +
            "  <script src=\"/__ios__/bridge.js\"></script>\n"

        let finalHtml: String
        if let range = rawHtml.range(of: "</head>", options: .caseInsensitive) {
            finalHtml = rawHtml.replacingCharacters(in: range, with: "\(injection)</head>")
        } else {
            finalHtml = injection + rawHtml
        }

        sendResponse(
            connection: connection,
            statusCode: 200,
            reason: "OK",
            contentType: "text/html; charset=utf-8",
            body: Data(finalHtml.utf8),
            cacheControl: "no-store"
        )
    }

    private func proxyApiRequest(
        connection: NWConnection,
        method: String,
        rawTarget: String,
        headers: [String: String],
        body: Data
    ) {
        let origin = appConfig.backendOrigin.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        guard let targetUrl = URL(string: "\(origin)\(rawTarget)") else {
            sendResponse(
                connection: connection,
                statusCode: 400,
                reason: "Bad Request",
                contentType: "application/json; charset=utf-8",
                body: Data("{\"ok\":false,\"message\":\"无效的后端域名\"}".utf8)
            )
            return
        }

        var upstream = URLRequest(url: targetUrl)
        upstream.httpMethod = method
        upstream.cachePolicy = .reloadIgnoringLocalCacheData
        if let pass = headers["x-aether-passphrase"] {
            upstream.setValue(pass, forHTTPHeaderField: "X-Aether-Passphrase")
        }
        if let ct = headers["content-type"] {
            upstream.setValue(ct, forHTTPHeaderField: "Content-Type")
        }
        if let accept = headers["accept"] {
            upstream.setValue(accept, forHTTPHeaderField: "Accept")
        }
        upstream.setValue("CJA-iOS/\(appConfig.appVersion)", forHTTPHeaderField: "User-Agent")

        if method != "GET" && method != "HEAD" && !body.isEmpty {
            upstream.httpBody = body
        }

        let task = proxySession.dataTask(with: upstream) { [weak self] data, response, error in
            guard let self = self else {
                connection.cancel()
                return
            }
            if let error = error {
                let errPayload: [String: Any] = [
                    "ok": false,
                    "message": "云端请求失败：\(error.localizedDescription)"
                ]
                let errBody = (try? JSONSerialization.data(withJSONObject: errPayload))
                    ?? Data("{\"ok\":false,\"message\":\"云端请求失败\"}".utf8)
                self.sendResponse(
                    connection: connection,
                    statusCode: 502,
                    reason: "Bad Gateway",
                    contentType: "application/json; charset=utf-8",
                    body: errBody,
                    cacheControl: "no-store"
                )
                return
            }

            let httpResp = response as? HTTPURLResponse
            let status = httpResp?.statusCode ?? 200
            let contentType = httpResp?.value(forHTTPHeaderField: "Content-Type") ?? "application/json; charset=utf-8"
            self.sendResponse(
                connection: connection,
                statusCode: status,
                reason: HTTPURLResponse.localizedString(forStatusCode: status),
                contentType: contentType,
                body: data ?? Data(),
                cacheControl: "no-store"
            )
        }
        task.resume()
    }

    private func sendResponse(
        connection: NWConnection,
        statusCode: Int,
        reason: String,
        contentType: String,
        body: Data,
        cacheControl: String = "no-cache"
    ) {
        var headerText = "HTTP/1.1 \(statusCode) \(reason)\r\n"
        headerText += "Content-Type: \(contentType)\r\n"
        headerText += "Content-Length: \(body.count)\r\n"
        headerText += "Cache-Control: \(cacheControl)\r\n"
        headerText += "Connection: close\r\n"
        headerText += "\r\n"

        var responseData = Data(headerText.utf8)
        responseData.append(body)

        connection.send(
            content: responseData,
            contentContext: .finalMessage,
            isComplete: true,
            completion: .contentProcessed { [weak self] _ in
                self?.queue.asyncAfter(deadline: .now() + 0.08) {
                    connection.cancel()
                }
            }
        )
    }

    private func mimeType(for path: String) -> String {
        switch (path as NSString).pathExtension.lowercased() {
        case "html", "htm": return "text/html; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "js", "mjs": return "application/javascript; charset=utf-8"
        case "json": return "application/json; charset=utf-8"
        case "svg": return "image/svg+xml; charset=utf-8"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "webp": return "image/webp"
        case "ico": return "image/x-icon"
        case "woff2": return "font/woff2"
        case "woff": return "font/woff"
        case "ttf": return "font/ttf"
        default: return "application/octet-stream"
        }
    }
}
