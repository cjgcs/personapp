import Foundation

struct AppReleaseInfo {
    let tag: String
    let version: String
    let name: String
    let notes: String
    let releaseUrl: String
    let ipaName: String
    let ipaSize: Int64
    let proxyUrl: String
    let directUrl: String
    let currentVersion: String
    let hasUpdate: Bool

    func toDictionary() -> [String: Any] {
        return [
            "tag": tag,
            "version": version,
            "name": name,
            "notes": notes,
            "releaseUrl": releaseUrl,
            "ipaName": ipaName,
            "ipaSize": ipaSize,
            "proxyUrl": proxyUrl,
            "directUrl": directUrl,
            "currentVersion": currentVersion,
            "hasUpdate": hasUpdate
        ]
    }
}

enum AppReleaseCheckResult {
    case success(AppReleaseInfo)
    case failed(String)
}

/// Checks GitHub Releases via Cloudflare /api/app-release (with direct GitHub API fallback)
/// for newer CJA iOS IPA builds.
final class AppReleaseUpdater {
    private static let githubLatestApi = "https://api.github.com/repos/cjgcs/personapp/releases/latest"
    private static let defaultReleaseUrl = "https://github.com/cjgcs/personapp/releases/latest"

    private let session: URLSession = {
        let cfg = URLSessionConfiguration.ephemeral
        cfg.timeoutIntervalForRequest = 12
        cfg.timeoutIntervalForResource = 20
        return URLSession(configuration: cfg)
    }()

    func checkLatestRelease(
        backendOrigin: String,
        currentVersion: String,
        completion: @escaping (AppReleaseCheckResult) -> Void
    ) {
        let cleanOrigin = backendOrigin.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        let proxyEndpoint = "\(cleanOrigin)/api/app-release"

        // GitHub Releases official API direct first
        fetchJSON(from: Self.githubLatestApi) { [weak self] ghResult in
            guard let self = self else { return }
            switch ghResult {
            case .success(let json):
                if let info = self.parseGitHubResponse(json, currentVersion: currentVersion) {
                    completion(.success(info))
                    return
                }
                self.fallbackToCloudflareProxy(proxyEndpoint: proxyEndpoint, currentVersion: currentVersion, completion: completion)
            case .failure:
                self.fallbackToCloudflareProxy(proxyEndpoint: proxyEndpoint, currentVersion: currentVersion, completion: completion)
            }
        }
    }

    private func fallbackToCloudflareProxy(
        proxyEndpoint: String,
        currentVersion: String,
        completion: @escaping (AppReleaseCheckResult) -> Void
    ) {
        fetchJSON(from: proxyEndpoint) { [weak self] proxyResult in
            guard let self = self else { return }
            switch proxyResult {
            case .success(let json):
                if let info = self.parseProxyResponse(json, currentVersion: currentVersion) {
                    completion(.success(info))
                } else {
                    completion(.failed("未能解析最新版本信息"))
                }
            case .failure(let err):
                completion(.failed(err.localizedDescription))
            }
        }
    }

    private func fetchJSON(from urlString: String, completion: @escaping (Result<[String: Any], Error>) -> Void) {
        guard let url = URL(string: urlString) else {
            completion(.failure(NSError(domain: "AppReleaseUpdater", code: -1, userInfo: [NSLocalizedDescriptionKey: "更新地址无效"])))
            return
        }
        var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 12)
        request.setValue("CJA-iOS", forHTTPHeaderField: "User-Agent")
        request.setValue("application/json", forHTTPHeaderField: "Accept")

        session.dataTask(with: request) { data, response, error in
            if let error = error {
                completion(.failure(error))
                return
            }
            guard let http = response as? HTTPURLResponse, (200...299).contains(http.statusCode), let data = data else {
                let code = (response as? HTTPURLResponse)?.statusCode ?? 0
                completion(.failure(NSError(domain: "AppReleaseUpdater", code: code, userInfo: [NSLocalizedDescriptionKey: "服务器返回 HTTP \(code)"])))
                return
            }
            do {
                if let dict = try JSONSerialization.jsonObject(with: data) as? [String: Any] {
                    completion(.success(dict))
                } else {
                    completion(.failure(NSError(domain: "AppReleaseUpdater", code: -2, userInfo: [NSLocalizedDescriptionKey: "返回数据格式无效"])))
                }
            } catch {
                completion(.failure(error))
            }
        }.resume()
    }

    private func parseProxyResponse(_ json: [String: Any], currentVersion: String) -> AppReleaseInfo? {
        guard (json["ok"] as? Bool) == true else { return nil }
        let tag = (json["tag"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        let rawVer = (json["version"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        let version = rawVer.isEmpty ? Self.normalizeVersion(tag) : rawVer
        guard !version.isEmpty else { return nil }

        let iosDict = json["ios"] as? [String: Any]
        let ipaName = (iosDict?["name"] as? String) ?? "CJA-ios-unsigned.ipa"
        let ipaSize = (iosDict?["size"] as? NSNumber)?.int64Value ?? 0
        let proxyUrl = (iosDict?["proxyUrl"] as? String) ?? ""
        let directUrl = (iosDict?["directUrl"] as? String) ?? ""

        return AppReleaseInfo(
            tag: tag.isEmpty ? "v\(version)" : tag,
            version: version,
            name: (json["name"] as? String) ?? "CJA \(tag)",
            notes: ((json["notes"] as? String) ?? "").trimmingCharacters(in: .whitespacesAndNewlines),
            releaseUrl: (json["releaseUrl"] as? String) ?? Self.defaultReleaseUrl,
            ipaName: ipaName,
            ipaSize: ipaSize,
            proxyUrl: proxyUrl,
            directUrl: directUrl,
            currentVersion: Self.normalizeVersion(currentVersion),
            hasUpdate: Self.compareSemver(version, currentVersion) > 0
        )
    }

    private func parseGitHubResponse(_ json: [String: Any], currentVersion: String) -> AppReleaseInfo? {
        let tag = (json["tag_name"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        let version = Self.normalizeVersion(tag)
        guard !version.isEmpty else { return nil }

        var ipaName = "CJA-ios-unsigned.ipa"
        var ipaSize: Int64 = 0
        var directUrl = ""
        if let assets = json["assets"] as? [[String: Any]] {
            for asset in assets {
                let n = (asset["name"] as? String) ?? ""
                if n.lowercased().hasSuffix(".ipa") {
                    ipaName = n
                    ipaSize = (asset["size"] as? NSNumber)?.int64Value ?? 0
                    directUrl = (asset["browser_download_url"] as? String) ?? ""
                    if n.lowercased().contains("signed") { break }
                }
            }
        }

        return AppReleaseInfo(
            tag: tag.isEmpty ? "v\(version)" : tag,
            version: version,
            name: (json["name"] as? String) ?? "CJA \(tag)",
            notes: ((json["body"] as? String) ?? "").trimmingCharacters(in: .whitespacesAndNewlines),
            releaseUrl: (json["html_url"] as? String) ?? Self.defaultReleaseUrl,
            ipaName: ipaName,
            ipaSize: ipaSize,
            proxyUrl: "",
            directUrl: directUrl,
            currentVersion: Self.normalizeVersion(currentVersion),
            hasUpdate: Self.compareSemver(version, currentVersion) > 0
        )
    }

    static func normalizeVersion(_ raw: String) -> String {
        var s = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        if s.hasPrefix("v") || s.hasPrefix("V") {
            s.removeFirst()
        }
        return s
    }

    static func compareSemver(_ a: String, _ b: String) -> Int {
        let pa = normalizeVersion(a).components(separatedBy: CharacterSet.decimalDigits.inverted).compactMap { Int($0) }
        let pb = normalizeVersion(b).components(separatedBy: CharacterSet.decimalDigits.inverted).compactMap { Int($0) }
        let count = max(pa.count, pb.count)
        for i in 0..<count {
            let va = i < pa.count ? pa[i] : 0
            let vb = i < pb.count ? pb[i] : 0
            if va != vb {
                return va < vb ? -1 : 1
            }
        }
        return 0
    }
}
