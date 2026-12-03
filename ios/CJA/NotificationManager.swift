import Foundation
import UserNotifications

final class NotificationManager {
    private let center = UNUserNotificationCenter.current()
    private let lock = NSLock()
    private var cachedPermission: String = "default"

    var currentPermissionState: String {
        lock.lock()
        defer { lock.unlock() }
        return cachedPermission
    }

    func refreshPermissionState(completion: ((String) -> Void)? = nil) {
        center.getNotificationSettings { [weak self] settings in
            let state: String
            switch settings.authorizationStatus {
            case .authorized, .provisional, .ephemeral:
                state = "granted"
            case .denied:
                state = "denied"
            case .notDetermined:
                state = "default"
            @unknown default:
                state = "default"
            }
            self?.updateCachedPermission(state)
            DispatchQueue.main.async {
                completion?(state)
            }
        }
    }

    func requestPermission(completion: @escaping (String) -> Void) {
        center.getNotificationSettings { [weak self] settings in
            switch settings.authorizationStatus {
            case .authorized, .provisional, .ephemeral:
                self?.updateCachedPermission("granted")
                DispatchQueue.main.async { completion("granted") }
            case .denied:
                self?.updateCachedPermission("denied")
                DispatchQueue.main.async { completion("denied") }
            case .notDetermined:
                self?.center.requestAuthorization(options: [.alert, .sound, .badge]) { granted, _ in
                    let state = granted ? "granted" : "denied"
                    self?.updateCachedPermission(state)
                    DispatchQueue.main.async { completion(state) }
                }
            @unknown default:
                DispatchQueue.main.async { completion("default") }
            }
        }
    }

    func showNotification(title: String, body: String, tag: String) {
        let content = UNMutableNotificationContent()
        content.title = title.isEmpty ? "CJA" : title
        content.body = body.isEmpty ? "点击返回 CJA 查看详情" : body
        content.sound = .default

        let identifier = tag.isEmpty ? "cja-\(UUID().uuidString)" : tag
        let request = UNNotificationRequest(identifier: identifier, content: content, trigger: nil)
        center.add(request, withCompletionHandler: nil)
    }

    private func updateCachedPermission(_ state: String) {
        lock.lock()
        cachedPermission = state
        lock.unlock()
    }
}
