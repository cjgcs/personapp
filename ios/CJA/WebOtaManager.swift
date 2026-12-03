import CryptoKit
import Foundation

struct WebOtaStatus {
    let isOtaActive: Bool
    let versionTag: String
    let updatedAtText: String

    func toDictionary() -> [String: Any] {
        return [
            "isOtaActive": isOtaActive,
            "versionTag": versionTag,
            "updatedAtText": updatedAtText
        ]
    }
}

enum WebOtaCheckResult {
    case updated(versionTag: String, fileCount: Int)
    case upToDate
    case failed(reason: String)
    case busy
}

final class WebOtaManager {
    private static let metaFilename = ".ota-meta.json"
    private static let allowedExtensions: Set<String> = [
        "css", "js", "mjs", "json", "svg", "png", "jpg", "jpeg", "webp", "ico", "woff2", "woff", "ttf"
    ]

    private let fileManager = FileManager.default
    private let rootDir: URL
    private let activeDir: URL
    private let stagingDir: URL
    private let backupDir: URL
    private let bundledWebDir: URL?
    private let appBuildNumber: Int

    private let swapLock = NSLock()
    private let checkLock = NSLock()
    private var isChecking = false

    private let session: URLSession

    init(appConfig: AppConfig) {
        let appSupport = fileManager.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
            ?? fileManager.temporaryDirectory
        self.rootDir = appSupport.appendingPathComponent("web_ota", isDirectory: true)
        self.activeDir = rootDir.appendingPathComponent("active", isDirectory: true)
        self.stagingDir = rootDir.appendingPathComponent("staging", isDirectory: true)
        self.backupDir = rootDir.appendingPathComponent("backup", isDirectory: true)
        self.bundledWebDir = Bundle.main.url(forResource: "web", withExtension: nil)
        self.appBuildNumber = appConfig.buildNumber

        let cfg = URLSessionConfiguration.ephemeral
        cfg.timeoutIntervalForRequest = 12
        cfg.timeoutIntervalForResource = 25
        cfg.requestCachePolicy = .reloadIgnoringLocalCacheData
        self.session = URLSession(configuration: cfg)

        ensureRootDirectory()
        invalidateStaleOtaIfAppUpgraded()
    }

    private func ensureRootDirectory() {
        var dir = rootDir
        try? fileManager.createDirectory(at: dir, withIntermediateDirectories: true)
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try? dir.setResourceValues(values)
    }

    private func invalidateStaleOtaIfAppUpgraded() {
        guard let meta = readActiveMeta(),
              let otaBuild = meta["appBuildNumber"] as? Int,
              otaBuild > 0,
              otaBuild < appBuildNumber else {
            return
        }
        rollbackToBuiltIn()
    }

    func hasActiveOta() -> Bool {
        swapLock.lock()
        defer { swapLock.unlock() }
        let indexFile = activeDir.appendingPathComponent("index.html").path
        let metaFile = activeDir.appendingPathComponent(Self.metaFilename).path
        return fileManager.fileExists(atPath: indexFile) && fileManager.fileExists(atPath: metaFile)
    }

    func readActiveFile(_ relativePath: String) -> Data? {
        guard let clean = normalizeRelativePath(relativePath) else { return nil }
        swapLock.lock()
        defer { swapLock.unlock() }

        let indexFile = activeDir.appendingPathComponent("index.html").path
        let metaFile = activeDir.appendingPathComponent(Self.metaFilename).path
        guard fileManager.fileExists(atPath: indexFile),
              fileManager.fileExists(atPath: metaFile) else {
            return nil
        }

        let target = activeDir.appendingPathComponent(clean).standardizedFileURL
        let basePath = activeDir.standardizedFileURL.path
        guard target.path.hasPrefix(basePath + "/"),
              fileManager.fileExists(atPath: target.path) else {
            return nil
        }
        return try? Data(contentsOf: target)
    }

    func readBundledFile(_ relativePath: String) -> Data? {
        guard let clean = normalizeRelativePath(relativePath),
              let webDir = bundledWebDir else {
            return nil
        }
        let target = webDir.appendingPathComponent(clean).standardizedFileURL
        let basePath = webDir.standardizedFileURL.path
        guard target.path.hasPrefix(basePath + "/"),
              fileManager.fileExists(atPath: target.path) else {
            return nil
        }
        return try? Data(contentsOf: target)
    }

    func readEffectiveFile(_ relativePath: String) -> Data? {
        return readActiveFile(relativePath) ?? readBundledFile(relativePath)
    }

    func getStatus() -> WebOtaStatus {
        if hasActiveOta(), let meta = readActiveMeta() {
            let tag = (meta["versionTag"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines)
            let resolvedTag = (tag?.isEmpty == false) ? tag! : "热更版"
            let updatedAt = (meta["updatedAt"] as? TimeInterval) ?? 0
            var timeText = ""
            if updatedAt > 0 {
                let formatter = DateFormatter()
                formatter.dateFormat = "MM-dd HH:mm"
                timeText = formatter.string(from: Date(timeIntervalSince1970: updatedAt))
            }
            return WebOtaStatus(isOtaActive: true, versionTag: resolvedTag, updatedAtText: timeText)
        }
        return WebOtaStatus(isOtaActive: false, versionTag: readBuiltInVersionTag(), updatedAtText: "")
    }

    @discardableResult
    func rollbackToBuiltIn() -> Bool {
        swapLock.lock()
        defer { swapLock.unlock() }
        if fileManager.fileExists(atPath: activeDir.path) {
            return (try? fileManager.removeItem(at: activeDir)) != nil
        }
        return true
    }

    func checkForUpdate(backendOrigin: String, forceDeepCheck: Bool) -> WebOtaCheckResult {
        checkLock.lock()
        if isChecking {
            checkLock.unlock()
            return .busy
        }
        isChecking = true
        checkLock.unlock()

        defer {
            checkLock.lock()
            isChecking = false
            checkLock.unlock()
        }

        let baseOrigin = backendOrigin.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        guard let indexBytes = httpGetBytes("\(baseOrigin)/index.html") else {
            return .failed(reason: "无法连接服务器获取最新版本")
        }
        guard let indexHtml = String(data: indexBytes, encoding: .utf8),
              isValidAetherIndexHtml(indexHtml) else {
            return .failed(reason: "返回内容异常（可能处于 Wi-Fi 认证页或服务暂不可用）")
        }

        let remoteIndexHash = sha256Hex(indexBytes)
        let currentIndexHash = readEffectiveFile("index.html").map(sha256Hex)
        let referencedAssets = extractReferencedAssets(from: indexHtml)

        if !forceDeepCheck && remoteIndexHash == currentIndexHash {
            if !hasCoreAssetChanged(baseOrigin: baseOrigin, assets: referencedAssets) {
                return .upToDate
            }
        }

        try? fileManager.removeItem(at: stagingDir)
        do {
            try fileManager.createDirectory(at: stagingDir, withIntermediateDirectories: true)
            try writeData(indexBytes, to: stagingDir.appendingPathComponent("index.html"))

            var assetHashes: [String: String] = ["index.html": remoteIndexHash]
            var downloadedCount = 1

            for asset in referencedAssets {
                let urlStr = "\(baseOrigin)/\(asset.requestPath)"
                guard let bytes = httpGetBytes(urlStr), !bytes.isEmpty else {
                    try? fileManager.removeItem(at: stagingDir)
                    return .failed(reason: "资源下载失败：\(asset.localPath)")
                }
                try writeData(bytes, to: stagingDir.appendingPathComponent(asset.localPath))
                assetHashes[asset.localPath] = sha256Hex(bytes)
                downloadedCount += 1
            }

            let newBundleHash = computeCombinedHash(assetHashes)
            if let currentBundleHash = computeCurrentEffectiveBundleHash(paths: Array(assetHashes.keys)),
               newBundleHash == currentBundleHash {
                try? fileManager.removeItem(at: stagingDir)
                return .upToDate
            }

            let versionTag = extractVersionTag(from: indexHtml) ?? String(remoteIndexHash.prefix(8))
            let metaDict: [String: Any] = [
                "indexSha256": remoteIndexHash,
                "bundleSha256": newBundleHash,
                "versionTag": versionTag,
                "updatedAt": Date().timeIntervalSince1970,
                "appBuildNumber": appBuildNumber,
                "fileCount": downloadedCount,
                "fileHashes": assetHashes
            ]
            let metaData = try JSONSerialization.data(withJSONObject: metaDict, options: [.prettyPrinted])
            try writeData(metaData, to: stagingDir.appendingPathComponent(Self.metaFilename))

            guard atomicSwapStagingToActive() else {
                try? fileManager.removeItem(at: stagingDir)
                return .failed(reason: "切换热更目录失败")
            }

            return .updated(versionTag: versionTag, fileCount: downloadedCount)
        } catch {
            try? fileManager.removeItem(at: stagingDir)
            return .failed(reason: error.localizedDescription)
        }
    }

    private func hasCoreAssetChanged(baseOrigin: String, assets: [ReferencedAsset]) -> Bool {
        let corePaths: Set<String> = ["js/app.js", "css/styles.css"]
        for asset in assets where corePaths.contains(asset.localPath) {
            guard let remoteBytes = httpGetBytes("\(baseOrigin)/\(asset.requestPath)") else {
                return false
            }
            let remoteHash = sha256Hex(remoteBytes)
            if let localData = readEffectiveFile(asset.localPath),
               sha256Hex(localData) != remoteHash {
                return true
            }
        }
        return false
    }

    private func atomicSwapStagingToActive() -> Bool {
        swapLock.lock()
        defer { swapLock.unlock() }

        try? fileManager.removeItem(at: backupDir)
        let hadActive = fileManager.fileExists(atPath: activeDir.path)
        do {
            if hadActive {
                try fileManager.moveItem(at: activeDir, to: backupDir)
            }
            try fileManager.moveItem(at: stagingDir, to: activeDir)
            try? fileManager.removeItem(at: backupDir)
            return true
        } catch {
            if hadActive && !fileManager.fileExists(atPath: activeDir.path) && fileManager.fileExists(atPath: backupDir.path) {
                try? fileManager.moveItem(at: backupDir, to: activeDir)
            }
            return false
        }
    }

    private func isValidAetherIndexHtml(_ html: String) -> Bool {
        let lower = html.lowercased()
        return lower.contains("<!doctype html>") &&
            lower.contains("</html>") &&
            lower.contains("js/app.js")
    }

    private struct ReferencedAsset {
        let localPath: String
        let requestPath: String
    }

    private func extractReferencedAssets(from indexHtml: String) -> [ReferencedAsset] {
        var orderedKeys: [String] = []
        var map: [String: ReferencedAsset] = [:]

        let pattern = #"(?:src|href)\s*=\s*["']([^"']+)["']"#
        if let regex = try? NSRegularExpression(pattern: pattern, options: [.caseInsensitive]) {
            let nsHtml = indexHtml as NSString
            let matches = regex.matches(in: indexHtml, range: NSRange(location: 0, length: nsHtml.length))
            for match in matches where match.numberOfRanges > 1 {
                let rawRef = nsHtml.substring(with: match.range(at: 1)).trimmingCharacters(in: .whitespacesAndNewlines)
                if rawRef.isEmpty { continue }
                let lower = rawRef.lowercased()
                if lower.hasPrefix("http://") ||
                    lower.hasPrefix("https://") ||
                    lower.hasPrefix("//") ||
                    lower.hasPrefix("data:") ||
                    lower.hasPrefix("#") ||
                    lower.hasPrefix("mailto:") ||
                    lower.hasPrefix("/__ios__/") ||
                    lower.hasPrefix("/__android__/") ||
                    lower.hasPrefix("/api/") {
                    continue
                }

                let withoutLeadingSlash = rawRef.hasPrefix("/") ? String(rawRef.dropFirst()) : rawRef
                let pathPart = withoutLeadingSlash.components(separatedBy: "?").first?
                    .components(separatedBy: "#").first ?? ""
                guard let cleanLocal = normalizeRelativePath(pathPart),
                      cleanLocal != "index.html" else {
                    continue
                }
                let ext = (cleanLocal as NSString).pathExtension.lowercased()
                guard Self.allowedExtensions.contains(ext) else { continue }

                if map[cleanLocal] == nil {
                    let reqPath = withoutLeadingSlash.components(separatedBy: "#").first ?? cleanLocal
                    map[cleanLocal] = ReferencedAsset(localPath: cleanLocal, requestPath: reqPath)
                    orderedKeys.append(cleanLocal)
                }
            }
        }

        if map["assets/icon.svg"] == nil {
            map["assets/icon.svg"] = ReferencedAsset(localPath: "assets/icon.svg", requestPath: "assets/icon.svg")
            orderedKeys.append("assets/icon.svg")
        }

        return orderedKeys.compactMap { map[$0] }
    }

    private func extractVersionTag(from indexHtml: String) -> String? {
        let pattern = #"\?v=([A-Za-z0-9._-]+)"#
        guard let regex = try? NSRegularExpression(pattern: pattern),
              let match = regex.firstMatch(in: indexHtml, range: NSRange(location: 0, length: (indexHtml as NSString).length)),
              match.numberOfRanges > 1 else {
            return nil
        }
        return (indexHtml as NSString).substring(with: match.range(at: 1))
    }

    private func readBuiltInVersionTag() -> String {
        guard let data = readBundledFile("index.html"),
              let html = String(data: data, encoding: .utf8),
              let tag = extractVersionTag(from: html) else {
            return "内置版"
        }
        return tag
    }

    private func readActiveMeta() -> [String: Any]? {
        let metaUrl = activeDir.appendingPathComponent(Self.metaFilename)
        guard let data = try? Data(contentsOf: metaUrl),
              let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            return nil
        }
        return obj
    }

    private func computeCurrentEffectiveBundleHash(paths: [String]) -> String? {
        var map: [String: String] = [:]
        for path in paths {
            guard let data = readEffectiveFile(path) else { return nil }
            map[path] = sha256Hex(data)
        }
        return computeCombinedHash(map)
    }

    private func computeCombinedHash(_ hashes: [String: String]) -> String {
        let joined = hashes.keys.sorted().map { "\($0)=\(hashes[$0] ?? "")" }.joined(separator: "\n")
        return sha256Hex(Data(joined.utf8))
    }

    private func httpGetBytes(_ urlString: String) -> Data? {
        guard let url = URL(string: urlString) else { return nil }
        var request = URLRequest(url: url)
        request.httpMethod = "GET"
        request.cachePolicy = .reloadIgnoringLocalCacheData
        request.setValue("no-cache", forHTTPHeaderField: "Cache-Control")
        request.setValue("no-cache", forHTTPHeaderField: "Pragma")
        request.setValue("CJA-iOS-OTA", forHTTPHeaderField: "User-Agent")

        let semaphore = DispatchSemaphore(value: 0)
        var resultData: Data?
        let task = session.dataTask(with: request) { data, response, error in
            if error == nil,
               let http = response as? HTTPURLResponse,
               http.statusCode == 200 {
                resultData = data
            }
            semaphore.signal()
        }
        task.resume()
        _ = semaphore.wait(timeout: .now() + 20)
        return resultData
    }

    private func writeData(_ data: Data, to fileUrl: URL) throws {
        let parent = fileUrl.deletingLastPathComponent()
        try fileManager.createDirectory(at: parent, withIntermediateDirectories: true)
        try data.write(to: fileUrl, options: .atomic)
    }

    private func normalizeRelativePath(_ path: String) -> String? {
        let trimmed = path.trimmingCharacters(in: .whitespacesAndNewlines)
        let clean = trimmed.hasPrefix("/") ? String(trimmed.dropFirst()) : trimmed
        if clean.isEmpty || clean.contains("..") || clean.contains("\\") {
            return nil
        }
        return clean
    }

    private func sha256Hex(_ data: Data) -> String {
        let digest = SHA256.hash(data: data)
        return digest.map { String(format: "%02x", $0) }.joined()
    }
}
