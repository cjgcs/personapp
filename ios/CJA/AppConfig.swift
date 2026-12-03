import Foundation

final class AppConfig {
    static let defaultOriginString = "https://kb.033330.xyz"
    private static let backendOriginKey = "cja_backend_origin_v1"

    private let defaults: UserDefaults

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
    }

    var defaultBackendOrigin: String {
        Self.defaultOriginString
    }

    var backendOrigin: String {
        get {
            if let saved = defaults.string(forKey: Self.backendOriginKey),
               let normalized = Self.normalizeOrigin(saved) {
                return normalized
            }
            return Self.defaultOriginString
        }
        set {
            let normalized = Self.normalizeOrigin(newValue) ?? Self.defaultOriginString
            defaults.set(normalized, forKey: Self.backendOriginKey)
        }
    }

    @discardableResult
    func tryUpdateBackendOrigin(_ rawInput: String) -> Bool {
        guard let normalized = Self.normalizeOrigin(rawInput) else {
            return false
        }
        defaults.set(normalized, forKey: Self.backendOriginKey)
        return true
    }

    func resetBackendOrigin() {
        defaults.removeObject(forKey: Self.backendOriginKey)
    }

    var appVersion: String {
        (Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String) ?? "1.0.1"
    }

    var buildNumber: Int {
        let raw = (Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String) ?? "1"
        return Int(raw) ?? 1
    }

    static func normalizeOrigin(_ raw: String?) -> String? {
        guard let trimmed = raw?.trimmingCharacters(in: .whitespacesAndNewlines),
              !trimmed.isEmpty,
              let components = URLComponents(string: trimmed),
              let scheme = components.scheme?.lowercased(),
              (scheme == "https" || scheme == "http"),
              let host = components.host?.lowercased(),
              !host.isEmpty else {
            return nil
        }
        if let port = components.port {
            return "\(scheme)://\(host):\(port)"
        }
        return "\(scheme)://\(host)"
    }
}
