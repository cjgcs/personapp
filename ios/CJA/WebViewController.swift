import CoreLocation
import SafariServices
import UIKit
import WebKit

private final class WeakScriptMessageHandler: NSObject, WKScriptMessageHandler {
    private weak var delegate: WKScriptMessageHandler?

    init(delegate: WKScriptMessageHandler) {
        self.delegate = delegate
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        delegate?.userContentController(userContentController, didReceive: message)
    }
}

final class WebViewController: UIViewController {
    private static let bgLight = UIColor(red: 0xFA / 255.0, green: 0xFB / 255.0, blue: 0xFD / 255.0, alpha: 1.0)
    private static let bgDark = UIColor(red: 0x18 / 255.0, green: 0x19 / 255.0, blue: 0x1A / 255.0, alpha: 1.0)

    private let appConfig = AppConfig()
    private let notificationManager = NotificationManager()
    private let appReleaseUpdater = AppReleaseUpdater()
    private lazy var webOtaManager = WebOtaManager(appConfig: appConfig)
    private lazy var localServer = LocalHttpServer(
        appConfig: appConfig,
        webOtaManager: webOtaManager,
        notificationManager: notificationManager
    )

    private let otaQueue = DispatchQueue(label: "com.cjgcs.cja.webota", qos: .utility)

    private var webView: WKWebView!
    private var splashOverlay: SplashOverlayView?
    private var isSplashShowing: Bool = true
    private var isDarkTheme: Bool = false
    private var hasScheduledStartupOta: Bool = false
    private var latestReleaseInfo: AppReleaseInfo?
    private var loopbackRetryCount: Int = 0
    private var locationManager: CLLocationManager?
    private var pendingLocationRequest: Bool = false

    override var preferredStatusBarStyle: UIStatusBarStyle {
        if isSplashShowing {
            return .lightContent
        }
        return isDarkTheme ? .lightContent : .darkContent
    }

    override func viewDidLoad() {
        super.viewDidLoad()

        isDarkTheme = traitCollection.userInterfaceStyle == .dark
        applyThemeAppearance(dark: isDarkTheme)

        setupWebView()
        setupSplashOverlay()
        setupEdgeSwipeBackGesture()
        observeForegroundNotifications()

        notificationManager.refreshPermissionState { [weak self] state in
            self?.dispatchNotificationPermissionToWeb(state)
        }
        startServerAndLoad()
    }

    deinit {
        NotificationCenter.default.removeObserver(self)
        localServer.stop()
        webView?.configuration.userContentController.removeScriptMessageHandler(forName: "cja")
    }

    private func setupWebView() {
        let contentController = WKUserContentController()
        contentController.add(WeakScriptMessageHandler(delegate: self), name: "cja")

        let config = WKWebViewConfiguration()
        config.userContentController = contentController
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.websiteDataStore = .default()

        let wv = WKWebView(frame: .zero, configuration: config)
        wv.translatesAutoresizingMaskIntoConstraints = false
        wv.navigationDelegate = self
        wv.uiDelegate = self
        wv.isOpaque = false
        wv.backgroundColor = isDarkTheme ? Self.bgDark : Self.bgLight
        wv.scrollView.backgroundColor = isDarkTheme ? Self.bgDark : Self.bgLight
        wv.scrollView.bounces = false
        wv.scrollView.contentInsetAdjustmentBehavior = .never
        wv.allowsBackForwardNavigationGestures = false

        view.addSubview(wv)
        // Pin WKWebView strictly inside safeAreaLayoutGuide so Dynamic Island, Notch,
        // Home Indicator, and landscape camera cutouts never overlap the dashboard UI.
        NSLayoutConstraint.activate([
            wv.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            wv.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor),
            wv.leadingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.leadingAnchor),
            wv.trailingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.trailingAnchor)
        ])

        self.webView = wv
    }

    private func setupSplashOverlay() {
        let overlay = SplashOverlayView(
            onExitStart: { [weak self] in
                guard let self = self else { return }
                self.isSplashShowing = false
                self.setNeedsStatusBarAppearanceUpdate()
                self.webView.transform = CGAffineTransform(scaleX: 0.97, y: 0.97)
                UIView.animate(
                    withDuration: 0.42,
                    delay: 0.0,
                    options: [.curveEaseOut]
                ) {
                    self.webView.transform = .identity
                }
            },
            onExitComplete: { [weak self] in
                self?.splashOverlay?.removeFromSuperview()
                self?.splashOverlay = nil
            }
        )
        overlay.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(overlay)
        // Edge-to-edge full screen covering Dynamic Island & Home Indicator seamlessly
        NSLayoutConstraint.activate([
            overlay.topAnchor.constraint(equalTo: view.topAnchor),
            overlay.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            overlay.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            overlay.trailingAnchor.constraint(equalTo: view.trailingAnchor)
        ])
        self.splashOverlay = overlay
    }

    private func setupEdgeSwipeBackGesture() {
        let edgePan = UIScreenEdgePanGestureRecognizer(target: self, action: #selector(handleLeftEdgeSwipe(_:)))
        edgePan.edges = .left
        view.addGestureRecognizer(edgePan)
    }

    @objc private func handleLeftEdgeSwipe(_ gesture: UIScreenEdgePanGestureRecognizer) {
        guard gesture.state == .ended else { return }
        let translation = gesture.translation(in: view)
        guard translation.x > 48 else { return }
        webView.evaluateJavaScript("(function(){ return window.__aetherHandleBack ? window.__aetherHandleBack() : 'none'; })()", completionHandler: nil)
    }

    private func observeForegroundNotifications() {
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(handleWillEnterForeground),
            name: UIApplication.willEnterForegroundNotification,
            object: nil
        )
    }

    @objc private func handleWillEnterForeground() {
        localServer.ensureRunning { _ in }
        notificationManager.refreshPermissionState { [weak self] state in
            self?.dispatchNotificationPermissionToWeb(state)
        }
    }

    private func startServerAndLoad() {
        loopbackRetryCount = 0
        localServer.ensureRunning { [weak self] maybeUrl in
            guard let self = self else { return }
            if let baseUrl = maybeUrl {
                let request = URLRequest(url: baseUrl, cachePolicy: .reloadIgnoringLocalCacheData)
                self.webView.load(request)
            } else if let remoteUrl = URL(string: "\(self.appConfig.backendOrigin)/") {
                self.webView.load(URLRequest(url: remoteUrl))
            }

            if !self.hasScheduledStartupOta {
                self.hasScheduledStartupOta = true
                DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) { [weak self] in
                    self?.runWebOtaCheck(silent: true)
                }
                DispatchQueue.main.asyncAfter(deadline: .now() + 4.0) { [weak self] in
                    self?.runAppReleaseCheck(silent: true)
                }
            }
        }
    }

    private func reloadApp() {
        loopbackRetryCount = 0
        localServer.ensureRunning { [weak self] maybeUrl in
            guard let self = self else { return }
            if let baseUrl = maybeUrl {
                let request = URLRequest(url: baseUrl, cachePolicy: .reloadIgnoringLocalCacheData)
                self.webView.load(request)
            } else if let remoteUrl = URL(string: "\(self.appConfig.backendOrigin)/") {
                self.webView.load(URLRequest(url: remoteUrl))
            }
        }
    }

    private func applyThemeAppearance(dark: Bool) {
        isDarkTheme = dark
        let bg = dark ? Self.bgDark : Self.bgLight
        view.backgroundColor = bg
        webView?.backgroundColor = bg
        webView?.scrollView.backgroundColor = bg
        overrideUserInterfaceStyle = dark ? .dark : .light
        setNeedsStatusBarAppearanceUpdate()
    }

    // MARK: - External Links & Export

    private func openExternalURL(_ url: URL) {
        guard let scheme = url.scheme?.lowercased() else { return }
        if scheme == "http" || scheme == "https" {
            let safari = SFSafariViewController(url: url)
            safari.preferredBarTintColor = isDarkTheme ? Self.bgDark : Self.bgLight
            safari.preferredControlTintColor = UIColor(red: 0x42 / 255.0, green: 0x85 / 255.0, blue: 0xF4 / 255.0, alpha: 1.0)
            present(safari, animated: true)
        } else {
            UIApplication.shared.open(url, options: [:], completionHandler: nil)
        }
    }

    private func exportFile(filename: String, content: String) {
        let safeName = sanitizeFilename(filename)
        let exportDir = FileManager.default.temporaryDirectory.appendingPathComponent("exports", isDirectory: true)
        do {
            try FileManager.default.createDirectory(at: exportDir, withIntermediateDirectories: true)
            let fileURL = exportDir.appendingPathComponent(safeName)
            try Data(content.utf8).write(to: fileURL, options: .atomic)

            let activityVC = UIActivityViewController(activityItems: [fileURL], applicationActivities: nil)
            if let popover = activityVC.popoverPresentationController {
                popover.sourceView = view
                popover.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
                popover.permittedArrowDirections = []
            }
            present(activityVC, animated: true)
        } catch {
            showSimpleAlert(title: "导出失败", message: error.localizedDescription)
        }
    }

    private func sanitizeFilename(_ raw: String) -> String {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        let base = trimmed.isEmpty ? "cja-export.txt" : trimmed
        let invalid = CharacterSet(charactersIn: "\\/:*?\"<>|\r\n")
        return base.components(separatedBy: invalid).joined(separator: "_")
    }

    // MARK: - Web Bundle OTA

    private func runWebOtaCheck(silent: Bool) {
        if !silent {
            dispatchOtaStatusToWeb(state: "checking", message: "正在检查服务器最新版本...")
        }
        let origin = appConfig.backendOrigin
        otaQueue.async { [weak self] in
            guard let self = self else { return }
            let result = self.webOtaManager.checkForUpdate(backendOrigin: origin, forceDeepCheck: !silent)
            DispatchQueue.main.async {
                switch result {
                case .updated(let versionTag, let fileCount):
                    self.dispatchOtaStatusToWeb(
                        state: "updated",
                        message: "已下载新版（\(versionTag)），共 \(fileCount) 个文件"
                    )
                    self.showOtaApplyAlert(versionTag: versionTag)
                case .upToDate:
                    if !silent {
                        self.dispatchOtaStatusToWeb(state: "idle", message: "当前已是最新版本")
                        self.showSimpleAlert(title: "检查完成", message: "当前网页已是最新版本。")
                    }
                case .busy:
                    if !silent {
                        self.dispatchOtaStatusToWeb(state: "checking", message: "正在检查更新中，请稍候...")
                    }
                case .failed(let reason):
                    if !silent {
                        self.dispatchOtaStatusToWeb(state: "error", message: "检查失败：\(reason)")
                        self.showSimpleAlert(title: "热更检查失败", message: reason)
                    }
                }
            }
        }
    }

    private func showOtaApplyAlert(versionTag: String) {
        guard presentedViewController == nil else { return }
        let alert = UIAlertController(
            title: "发现新版看板界面",
            message: "已完成网页资源热更新（\(versionTag)），是否立即刷新生效？\n（本地待办与设置数据不会丢失）",
            preferredStyle: .alert
        )
        alert.addAction(UIAlertAction(title: "下次生效", style: .cancel))
        alert.addAction(UIAlertAction(title: "立即刷新", style: .default) { [weak self] _ in
            self?.reloadApp()
        })
        present(alert, animated: true)
    }

    private func dispatchOtaStatusToWeb(state: String, message: String) {
        let status = webOtaManager.getStatus()
        let badgeText: String
        if status.isOtaActive {
            badgeText = status.updatedAtText.isEmpty
                ? "热更版 \(status.versionTag)"
                : "热更版 \(status.versionTag) · \(status.updatedAtText)"
        } else {
            badgeText = "内置版 \(status.versionTag)"
        }

        let stateJs = jsonQuoted(state)
        let msgJs = jsonQuoted(message)
        let badgeJs = jsonQuoted(badgeText)
        let js = "window.__aetherOnOtaStatus && window.__aetherOnOtaStatus(\(stateJs), \(msgJs), \(badgeJs), \(status.isOtaActive ? "true" : "false"));"
        webView?.evaluateJavaScript(js, completionHandler: nil)
    }

    private func dispatchNotificationPermissionToWeb(_ state: String) {
        let safeState = (state == "granted" || state == "denied") ? state : "default"
        let js = "window.__aetherOnNotifyPermission && window.__aetherOnNotifyPermission('\(safeState)');"
        webView?.evaluateJavaScript(js, completionHandler: nil)
    }

    private func showSimpleAlert(title: String, message: String) {
        guard presentedViewController == nil else { return }
        let alert = UIAlertController(title: title, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "确定", style: .default))
        present(alert, animated: true)
    }

    private func jsonQuoted(_ value: String) -> String {
        guard let data = try? JSONSerialization.data(withJSONObject: [value]),
              let arrStr = String(data: data, encoding: .utf8),
              arrStr.count >= 2 else {
            return "\"\""
        }
        return String(arrStr.dropFirst().dropLast())
    }

    // MARK: - App Release OTA (GitHub Releases via Cloudflare /api/app-release)

    private func runAppReleaseCheck(silent: Bool) {
        if !silent {
            dispatchAppUpdateStatusToWeb(state: "checking", message: "正在连接发布源检测最新版本...")
        }
        let currentVersion = (Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String) ?? "1.0.0"
        appReleaseUpdater.checkLatestRelease(
            backendOrigin: appConfig.backendOrigin,
            currentVersion: currentVersion
        ) { [weak self] result in
            DispatchQueue.main.async {
                guard let self = self else { return }
                switch result {
                case .success(let info):
                    self.latestReleaseInfo = info
                        if info.hasUpdate {
                            self.dispatchAppUpdateStatusToWeb(
                                state: "available",
                                message: "发现新版本 \(info.tag)（当前 v\(info.currentVersion)）",
                                info: info
                            )
                            self.showAppReleaseAlert(info)
                        } else {
                            self.dispatchAppUpdateStatusToWeb(
                                state: "uptodate",
                                message: "当前已是最新 App 版本（\(info.tag)）",
                                info: info
                            )
                            if !silent {
                                self.showUpToDateAlert(info)
                            }
                        }
                    case .failed(let reason):
                        if !silent {
                            self.dispatchAppUpdateStatusToWeb(state: "error", message: "检测失败：\(reason)")
                            self.showSimpleAlert(title: "检测更新失败", message: reason)
                        }
                    }
                }
            }
        }

        private func showUpToDateAlert(_ info: AppReleaseInfo) {
            guard presentedViewController == nil else { return }
            let alert = UIAlertController(
                title: "当前已是最新版本",
                message: "已安装版本：v\(info.currentVersion)\nGitHub 最新版本：\(info.tag)",
                preferredStyle: .alert
            )
            alert.addAction(UIAlertAction(title: "⬇️ 重新下载 IPA", style: .default) { [weak self] _ in
                self?.downloadOrInstallIosUpdate(info)
            })
            alert.addAction(UIAlertAction(title: "🌐 打开 GitHub 发布页", style: .default) { [weak self] _ in
                if let url = URL(string: info.releaseUrl) {
                    self?.openExternalURL(url)
                }
            })
            alert.addAction(UIAlertAction(title: "关闭", style: .cancel))
            present(alert, animated: true)
        }

        private func showAppReleaseAlert(_ info: AppReleaseInfo) {
            guard presentedViewController == nil else { return }
            let sizeText = info.ipaSize > 0
                ? String(format: "（约 %.1f MB）", Double(info.ipaSize) / (1024.0 * 1024.0))
                : ""
            let cleanNotes = info.notes
                .replacingOccurrences(of: "**", with: "")
                .replacingOccurrences(of: "### ", with: "")
                .replacingOccurrences(of: "## ", with: "")
            let snippet = cleanNotes.isEmpty
                ? "包含最新功能升级与体验优化，可点击下方直接从 GitHub 下载最新 IPA 安装包。"
                : String(cleanNotes.prefix(320))

            let alert = UIAlertController(
                title: "发现 CJA 新版本 \(info.tag)\(sizeText)",
                message: "当前版本：v\(info.currentVersion)\n\n\(snippet)",
                preferredStyle: .alert
            )

            let downloadUrlStr = !info.directUrl.isEmpty ? info.directUrl : info.proxyUrl
            if let trollUrl = makeTrollStoreInstallURL(ipaUrlString: downloadUrlStr),
               UIApplication.shared.canOpenURL(trollUrl) {
                alert.addAction(UIAlertAction(title: "🧙 巨魔 TrollStore 一键安装", style: .default) { _ in
                    UIApplication.shared.open(trollUrl, options: [:], completionHandler: nil)
                })
            }

            alert.addAction(UIAlertAction(title: "⬇️ 从 GitHub 下载 IPA", style: .default) { [weak self] _ in
                self?.downloadOrInstallIosUpdate(info)
            })
            alert.addAction(UIAlertAction(title: "🌐 查看 GitHub 发布页", style: .default) { [weak self] _ in
                if let url = URL(string: info.releaseUrl) {
                    self?.openExternalURL(url)
                }
            })
            alert.addAction(UIAlertAction(title: "暂不更新", style: .cancel))
            present(alert, animated: true)
    }

    private func makeTrollStoreInstallURL(ipaUrlString: String) -> URL? {
        guard !ipaUrlString.isEmpty else { return nil }
        var allowed = CharacterSet.urlQueryAllowed
        allowed.remove(charactersIn: "&=+#?")
        guard let encoded = ipaUrlString.addingPercentEncoding(withAllowedCharacters: allowed) else { return nil }
        return URL(string: "apple-magnifier://install?url=\(encoded)")
    }

    private func downloadOrInstallIosUpdate(_ info: AppReleaseInfo) {
        let downloadUrlStr = !info.proxyUrl.isEmpty ? info.proxyUrl : info.directUrl
        if let trollUrl = makeTrollStoreInstallURL(ipaUrlString: downloadUrlStr),
           UIApplication.shared.canOpenURL(trollUrl) {
            UIApplication.shared.open(trollUrl, options: [:], completionHandler: nil)
            return
        }
        if let url = URL(string: downloadUrlStr) {
            // Open in Safari so iOS natively downloads the .ipa into Files for AltStore / SideStore / 轻松签 / TrollStore
            UIApplication.shared.open(url, options: [:], completionHandler: nil)
        } else if let relUrl = URL(string: info.releaseUrl) {
            openExternalURL(relUrl)
        }
    }

    private func dispatchAppUpdateStatusToWeb(state: String, message: String, info: AppReleaseInfo? = nil) {
        var payload: [String: Any] = [
            "state": state,
            "message": message
        ]
        if let rel = info ?? latestReleaseInfo {
            payload["release"] = rel.toDictionary()
        }
        guard let data = try? JSONSerialization.data(withJSONObject: payload),
              let jsonStr = String(data: data, encoding: .utf8) else {
            return
        }
        let js = "window.__aetherOnAppUpdateStatus && window.__aetherOnAppUpdateStatus(\(jsonStr));"
        webView?.evaluateJavaScript(js, completionHandler: nil)
    }
}

// MARK: - WKScriptMessageHandler

extension WebViewController: WKScriptMessageHandler {
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "cja",
              let body = message.body as? [String: Any],
              let action = body["action"] as? String else {
            return
        }

        switch action {
        case "themeChanged":
            let theme = (body["theme"] as? String) ?? "light"
            applyThemeAppearance(dark: theme.lowercased() == "dark")

        case "requestNotificationPermission":
            notificationManager.requestPermission { [weak self] state in
                self?.dispatchNotificationPermissionToWeb(state)
                if state == "denied" {
                    self?.promptOpenNotificationSettings()
                }
            }

        case "showNotification":
            let title = (body["title"] as? String) ?? "CJA"
            let content = (body["body"] as? String) ?? ""
            let tag = (body["tag"] as? String) ?? ""
            notificationManager.showNotification(title: title, body: content, tag: tag)

        case "exportFile":
            let filename = (body["filename"] as? String) ?? "cja-export.txt"
            let content = (body["content"] as? String) ?? ""
            exportFile(filename: filename, content: content)

        case "setBackendOrigin":
            let origin = (body["origin"] as? String) ?? ""
            if appConfig.tryUpdateBackendOrigin(origin) {
                reloadApp()
            } else {
                showSimpleAlert(title: "域名格式无效", message: "请输入合法的 http:// 或 https:// 域名地址。")
            }

        case "resetBackendOrigin":
            appConfig.resetBackendOrigin()
            reloadApp()

        case "reloadApp":
            reloadApp()

        case "checkWebOtaUpdate":
            runWebOtaCheck(silent: false)

        case "rollbackWebOta":
            webOtaManager.rollbackToBuiltIn()
            reloadApp()

        case "checkAppReleaseUpdate":
            runAppReleaseCheck(silent: false)

        case "downloadIosUpdate":
            if let info = latestReleaseInfo {
                downloadOrInstallIosUpdate(info)
            } else {
                runAppReleaseCheck(silent: false)
            }

        case "openReleasePage":
            let raw = (body["url"] as? String) ?? "https://github.com/cjgcs/personapp/releases/latest"
            if let url = URL(string: raw) {
                openExternalURL(url)
            }

        case "webReady":
            splashOverlay?.markContentReady()
            notificationManager.refreshPermissionState { [weak self] state in
                self?.dispatchNotificationPermissionToWeb(state)
            }

        case "requestDeviceLocation":
            let forceFresh = (body["forceFresh"] as? Bool) ?? false
            requestNativeDeviceLocation(forceFresh: forceFresh)

        default:
            break
        }
    }

    private func promptOpenNotificationSettings() {
        guard presentedViewController == nil else { return }
        let alert = UIAlertController(
            title: "未开启系统通知权限",
            message: "请在 iPhone「设置 → CJA → 通知」中开启允许通知，以便接收待办与番茄钟提醒。",
            preferredStyle: .alert
        )
        alert.addAction(UIAlertAction(title: "取消", style: .cancel))
        alert.addAction(UIAlertAction(title: "前往设置", style: .default) { _ in
            if let settingsUrl = URL(string: UIApplication.openSettingsURLString) {
                UIApplication.shared.open(settingsUrl, options: [:], completionHandler: nil)
            }
        })
        present(alert, animated: true)
    }
}

// MARK: - WKNavigationDelegate

extension WebViewController: WKNavigationDelegate {
    func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationAction: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        guard let url = navigationAction.request.url else {
            decisionHandler(.allow)
            return
        }

        if localServer.isLoopbackURL(url) || url.scheme == "about" || url.scheme == "blob" {
            decisionHandler(.allow)
            return
        }

        if navigationAction.navigationType == .linkActivated || navigationAction.targetFrame == nil {
            openExternalURL(url)
            decisionHandler(.cancel)
            return
        }

        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        splashOverlay?.markContentReady()
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        recoverFromNavigationError(error)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        recoverFromNavigationError(error)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        reloadApp()
    }

    private func recoverFromNavigationError(_ error: Error) {
        let nsError = error as NSError
        if nsError.domain == NSURLErrorDomain && nsError.code == NSURLErrorCancelled {
            return
        }
        if loopbackRetryCount < 2 {
            loopbackRetryCount += 1
            localServer.stop()
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { [weak self] in
                guard let self = self else { return }
                self.localServer.ensureRunning { maybeUrl in
                    if let baseUrl = maybeUrl {
                        self.webView.load(URLRequest(url: baseUrl, cachePolicy: .reloadIgnoringLocalCacheData))
                    } else if let remoteUrl = URL(string: "\(self.appConfig.backendOrigin)/") {
                        self.webView.load(URLRequest(url: remoteUrl))
                    }
                }
            }
        } else if let remoteUrl = URL(string: "\(appConfig.backendOrigin)/"),
                  webView.url?.host != remoteUrl.host {
            webView.load(URLRequest(url: remoteUrl))
        }
    }
}

// MARK: - WKUIDelegate

extension WebViewController: WKUIDelegate {
    func webView(
        _ webView: WKWebView,
        createWebViewWith configuration: WKWebViewConfiguration,
        for navigationAction: WKNavigationAction,
        windowFeatures: WKWindowFeatures
    ) -> WKWebView? {
        if let url = navigationAction.request.url {
            openExternalURL(url)
        }
        return nil
    }

    func webView(
        _ webView: WKWebView,
        runJavaScriptAlertPanelWithMessage message: String,
        initiatedByFrame frame: WKFrameInfo,
        completionHandler: @escaping () -> Void
    ) {
        let alert = UIAlertController(title: "CJA", message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "确定", style: .default) { _ in completionHandler() })
        present(alert, animated: true)
    }

    func webView(
        _ webView: WKWebView,
        runJavaScriptConfirmPanelWithMessage message: String,
        initiatedByFrame frame: WKFrameInfo,
        completionHandler: @escaping (Bool) -> Void
    ) {
        let alert = UIAlertController(title: "CJA", message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "取消", style: .cancel) { _ in completionHandler(false) })
        alert.addAction(UIAlertAction(title: "确定", style: .default) { _ in completionHandler(true) })
        present(alert, animated: true)
    }

    func webView(
        _ webView: WKWebView,
        runJavaScriptTextInputPanelWithPrompt prompt: String,
        defaultText: String?,
        initiatedByFrame frame: WKFrameInfo,
        completionHandler: @escaping (String?) -> Void
    ) {
        let alert = UIAlertController(title: "CJA", message: prompt, preferredStyle: .alert)
        alert.addTextField { tf in
            tf.text = defaultText
        }
        alert.addAction(UIAlertAction(title: "取消", style: .cancel) { _ in completionHandler(nil) })
        alert.addAction(UIAlertAction(title: "确定", style: .default) { _ in
            completionHandler(alert.textFields?.first?.text)
        })
        present(alert, animated: true)
    }
}

extension WebViewController: CLLocationManagerDelegate {
    private func requestNativeDeviceLocation(forceFresh: Bool) {
        let manager: CLLocationManager
        if let existing = locationManager {
            manager = existing
        } else {
            let created = CLLocationManager()
            created.delegate = self
            created.desiredAccuracy = kCLLocationAccuracyHundredMeters
            locationManager = created
            manager = created
        }

        if !forceFresh, let cached = manager.location, abs(cached.timestamp.timeIntervalSinceNow) < 600 {
            dispatchLocationSuccessToWeb(cached)
            return
        }

        let status = manager.authorizationStatus
        switch status {
        case .notDetermined:
            pendingLocationRequest = true
            manager.requestWhenInUseAuthorization()
        case .authorizedWhenInUse, .authorizedAlways:
            pendingLocationRequest = true
            manager.requestLocation()
        case .denied, .restricted:
            pendingLocationRequest = false
            dispatchLocationErrorToWeb(
                code: "PERMISSION_DENIED",
                message: "未授予位置权限，请在 iPhone「设置 → CJA → 位置」中允许定位或手动选择城市"
            )
        @unknown default:
            pendingLocationRequest = false
            dispatchLocationErrorToWeb(code: "ERROR", message: "无法获取手机定位状态")
        }
    }

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        guard pendingLocationRequest else { return }
        switch manager.authorizationStatus {
        case .authorizedWhenInUse, .authorizedAlways:
            manager.requestLocation()
        case .denied, .restricted:
            pendingLocationRequest = false
            dispatchLocationErrorToWeb(
                code: "PERMISSION_DENIED",
                message: "未授予位置权限，请在 iPhone「设置 → CJA → 位置」中允许定位或手动选择城市"
            )
        default:
            break
        }
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard pendingLocationRequest else { return }
        pendingLocationRequest = false
        if let loc = locations.last {
            dispatchLocationSuccessToWeb(loc)
        } else {
            dispatchLocationErrorToWeb(code: "UNAVAILABLE", message: "未获取到有效定位坐标")
        }
    }

    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        guard pendingLocationRequest else { return }
        pendingLocationRequest = false
        if let cached = manager.location {
            dispatchLocationSuccessToWeb(cached)
            return
        }
        let code = (error as? CLError)?.code == .denied ? "PERMISSION_DENIED" : "ERROR"
        let msg = code == "PERMISSION_DENIED"
            ? "未授予位置权限，请在系统设置中允许定位或手动选择城市"
            : "手机定位失败，请检查定位服务开关或手动选择城市"
        dispatchLocationErrorToWeb(code: code, message: msg)
    }

    private func dispatchLocationSuccessToWeb(_ location: CLLocation) {
        let payload: [String: Any] = [
            "ok": true,
            "lat": location.coordinate.latitude,
            "lon": location.coordinate.longitude,
            "accuracy": location.horizontalAccuracy,
            "provider": "ios-corelocation"
        ]
        dispatchLocationPayloadToWeb(payload)
    }

    private func dispatchLocationErrorToWeb(code: String, message: String) {
        let payload: [String: Any] = [
            "ok": false,
            "code": code,
            "message": message
        ]
        dispatchLocationPayloadToWeb(payload)
    }

    private func dispatchLocationPayloadToWeb(_ payload: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: payload, options: []),
              let json = String(data: data, encoding: .utf8) else {
            return
        }
        let js = "window.__aetherOnDeviceLocation && window.__aetherOnDeviceLocation(\(json));"
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(js, completionHandler: nil)
        }
    }
}

