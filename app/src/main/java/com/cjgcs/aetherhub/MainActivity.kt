package com.cjgcs.aetherhub

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Color
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.Message
import android.provider.Settings
import android.view.ViewGroup
import android.view.animation.DecelerateInterpolator
import android.webkit.CookieManager
import android.webkit.GeolocationPermissions
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import org.json.JSONObject
import java.io.File
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

class MainActivity : AppCompatActivity(), AndroidBridgeCallbacks {

    private lateinit var windowRoot: FrameLayout
    private lateinit var rootContainer: FrameLayout
    private lateinit var webView: WebView
    private var splashOverlay: SplashOverlayView? = null
    private var isSplashShowing: Boolean = true
    private lateinit var appConfig: AppConfig
    private lateinit var webOtaManager: WebOtaManager
    private lateinit var appReleaseUpdater: AppReleaseUpdater
    private lateinit var notificationHelper: NotificationHelper
    private lateinit var fileExportHelper: FileExportHelper
    private lateinit var aetherWebViewClient: AetherWebViewClient

    private val otaExecutor: ExecutorService = Executors.newSingleThreadExecutor()
    private val releaseExecutor: ExecutorService = Executors.newSingleThreadExecutor()

    private var latestReleaseInfo: AppReleaseInfo? = null
    private var pendingInstallApk: File? = null
    private var isDownloadingApk: Boolean = false
    private var dismissedStartupTag: String? = null
    private var downloadProgressDialog: AlertDialog? = null
    private var downloadProgressBar: ProgressBar? = null
    private var downloadProgressText: TextView? = null
    private var fileUploadCallback: ValueCallback<Array<Uri>>? = null
    private var isDarkTheme: Boolean = false
    private var lastBackPressedAt: Long = 0L

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val callback = fileUploadCallback
        fileUploadCallback = null
        if (callback == null) return@registerForActivityResult

        val uris = if (result.resultCode == Activity.RESULT_OK) {
            val data = result.data
            when {
                data?.data != null -> arrayOf(data.data!!)
                data?.clipData != null -> {
                    val clip = data.clipData!!
                    Array(clip.itemCount) { idx -> clip.getItemAt(idx).uri }
                }
                else -> null
            }
        } else {
            null
        }
        callback.onReceiveValue(uris)
    }

    private var pendingLocationForceFresh: Boolean = false
    private val mainHandler = Handler(Looper.getMainLooper())
    private val activeLocationListeners = mutableListOf<LocationListener>()

    private val locationPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { grants ->
        val fine = grants[Manifest.permission.ACCESS_FINE_LOCATION] == true
        val coarse = grants[Manifest.permission.ACCESS_COARSE_LOCATION] == true
        if (fine || coarse || hasLocationPermission()) {
            fetchNativeDeviceLocation(pendingLocationForceFresh)
        } else {
            dispatchLocationErrorToWeb(
                code = "PERMISSION_DENIED",
                message = "未授予位置权限，请在系统设置中允许 CJA 获取位置或手动选择城市"
            )
        }
    }

    private val notificationPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        val state = if (granted && NotificationManagerCompat.from(this).areNotificationsEnabled()) {
            "granted"
        } else {
            "denied"
        }
        dispatchNotificationPermissionToWeb(state)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        val splashScreen = installSplashScreen()
        splashScreen.setOnExitAnimationListener { provider -> provider.remove() }
        super.onCreate(savedInstanceState)

        appConfig = AppConfig(this)
        webOtaManager = WebOtaManager(this)
        appReleaseUpdater = AppReleaseUpdater(this)
        notificationHelper = NotificationHelper(this).apply { ensureChannel() }
        fileExportHelper = FileExportHelper(this)

        setupEdgeToEdgeWindow()
        setupWebView()
        setupBackNavigation()

        loadAetherApp()

        // Run silent non-blocking Web OTA & App Release checks shortly after startup
        webView.postDelayed({ runWebOtaCheck(silent = true) }, 2500L)
        webView.postDelayed({ runAppReleaseCheck(silent = true) }, 4000L)
    }

    private fun setupEdgeToEdgeWindow() {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        @Suppress("DEPRECATION")
        run {
            window.statusBarColor = Color.TRANSPARENT
            window.navigationBarColor = Color.TRANSPARENT
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.isNavigationBarContrastEnforced = false
        }

        val nightMask = resources.configuration.uiMode and android.content.res.Configuration.UI_MODE_NIGHT_MASK
        isDarkTheme = nightMask == android.content.res.Configuration.UI_MODE_NIGHT_YES
        applySystemBarAppearance(isDarkTheme)
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun setupWebView() {
        windowRoot = FrameLayout(this).apply {
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(0xFF02050A.toInt())
        }

        rootContainer = FrameLayout(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(if (isDarkTheme) COLOR_BG_DARK else COLOR_BG_LIGHT)
        }

        webView = WebView(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
            overScrollMode = WebView.OVER_SCROLL_NEVER
            setBackgroundColor(if (isDarkTheme) COLOR_BG_DARK else COLOR_BG_LIGHT)
        }

        if (BuildConfig.DEBUG) {
            WebView.setWebContentsDebuggingEnabled(true)
        }

        with(webView.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            setGeolocationEnabled(true)
            cacheMode = WebSettings.LOAD_NO_CACHE
            mediaPlaybackRequiresUserGesture = false
            useWideViewPort = true
            loadWithOverviewMode = true
            setSupportZoom(false)
            builtInZoomControls = false
            displayZoomControls = false
            setSupportMultipleWindows(true)
            javaScriptCanOpenWindowsAutomatically = false
            allowFileAccess = false
            allowContentAccess = true
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            userAgentString = "$userAgentString AetherHubAndroid/${BuildConfig.VERSION_NAME}"
        }

        CookieManager.getInstance().apply {
            setAcceptCookie(true)
            setAcceptThirdPartyCookies(webView, true)
        }

        aetherWebViewClient = AetherWebViewClient(
            context = this,
            webOtaManager = webOtaManager,
            backendOriginProvider = { appConfig.backendOrigin },
            isDarkThemeProvider = { isDarkTheme },
            onPageReady = {
                runOnUiThread { splashOverlay?.markContentReady() }
            }
        )

        webView.webViewClient = aetherWebViewClient
        webView.webChromeClient = createWebChromeClient()
        webView.addJavascriptInterface(AndroidJsBridge(this), "AetherAndroid")

        rootContainer.addView(webView)
        windowRoot.addView(rootContainer)

        val overlay = SplashOverlayView(
            context = this,
            onExitStart = {
                isSplashShowing = false
                applySystemBarAppearance(isDarkTheme)
                rootContainer.scaleX = 0.97f
                rootContainer.scaleY = 0.97f
                rootContainer.animate()
                    .scaleX(1f)
                    .scaleY(1f)
                    .setDuration(420L)
                    .setInterpolator(DecelerateInterpolator())
                    .start()
            },
            onExitComplete = {
                splashOverlay?.let { windowRoot.removeView(it) }
                splashOverlay = null
            }
        ).apply {
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        }
        splashOverlay = overlay
        windowRoot.addView(overlay)

        setContentView(windowRoot)

        ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { view, insets ->
            val sysBars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            val statusBarsSteady = insets.getInsetsIgnoringVisibility(WindowInsetsCompat.Type.statusBars())
            val cutout = insets.getInsets(WindowInsetsCompat.Type.displayCutout())
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())

            val topInset = maxOf(sysBars.top, statusBarsSteady.top, cutout.top)
            val bottomInset = maxOf(sysBars.bottom, cutout.bottom, ime.bottom)
            val leftInset = maxOf(sysBars.left, cutout.left)
            val rightInset = maxOf(sysBars.right, cutout.right)

            view.setPadding(leftInset, topInset, rightInset, bottomInset)
            WindowInsetsCompat.CONSUMED
        }
        ViewCompat.requestApplyInsets(rootContainer)
    }

    private fun createWebChromeClient(): WebChromeClient {
        return object : WebChromeClient() {
            override fun onGeolocationPermissionsShowPrompt(
                origin: String?,
                callback: GeolocationPermissions.Callback?
            ) {
                callback?.invoke(origin, hasLocationPermission(), false)
            }

            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                fileUploadCallback?.onReceiveValue(null)
                fileUploadCallback = filePathCallback

                val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    // Many Android file managers label .json as application/octet-stream or text/plain
                    type = "*/*"
                    putExtra(
                        Intent.EXTRA_MIME_TYPES,
                        arrayOf("application/json", "text/plain", "application/octet-stream")
                    )
                }
                return try {
                    fileChooserLauncher.launch(intent)
                    true
                } catch (_: Exception) {
                    fileUploadCallback = null
                    false
                }
            }

            override fun onCreateWindow(
                view: WebView,
                isDialog: Boolean,
                isUserGesture: Boolean,
                resultMsg: Message?
            ): Boolean {
                val transport = resultMsg?.obj as? WebView.WebViewTransport ?: return false
                val tempWebView = WebView(this@MainActivity).apply {
                    webViewClient = object : WebViewClient() {
                        override fun shouldOverrideUrlLoading(
                            v: WebView,
                            request: WebResourceRequest
                        ): Boolean {
                            val targetUri = request.url
                            if (targetUri != null) {
                                aetherWebViewClient.openExternalUrl(targetUri)
                            }
                            v.destroy()
                            return true
                        }
                    }
                }
                transport.webView = tempWebView
                resultMsg.sendToTarget()
                return true
            }
        }
    }

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript(
                    "(function(){ return window.__aetherHandleBack ? window.__aetherHandleBack() : 'exit'; })()"
                ) { rawResult ->
                    val cleaned = rawResult?.trim()?.trim('"') ?: "exit"
                    if (cleaned == "handled") {
                        return@evaluateJavascript
                    }
                    val now = System.currentTimeMillis()
                    if (now - lastBackPressedAt < 2000L) {
                        finish()
                    } else {
                        lastBackPressedAt = now
                        Toast.makeText(
                            this@MainActivity,
                            R.string.back_exit_hint,
                            Toast.LENGTH_SHORT
                        ).show()
                    }
                }
            }
        })
    }

    private fun loadAetherApp() {
        webView.loadUrl("${appConfig.backendOrigin}/")
    }

    private fun applySystemBarAppearance(dark: Boolean) {
        isDarkTheme = dark
        val bgColor = if (dark) COLOR_BG_DARK else COLOR_BG_LIGHT
        window.decorView.setBackgroundColor(if (isSplashShowing) 0xFF02050A.toInt() else bgColor)
        if (::windowRoot.isInitialized) {
            windowRoot.setBackgroundColor(if (isSplashShowing) 0xFF02050A.toInt() else bgColor)
        }
        if (::rootContainer.isInitialized) {
            rootContainer.setBackgroundColor(bgColor)
        }
        if (::webView.isInitialized) {
            webView.setBackgroundColor(bgColor)
        }
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        val lightIcons = !isSplashShowing && !dark
        controller.isAppearanceLightStatusBars = lightIcons
        controller.isAppearanceLightNavigationBars = lightIcons
    }

    private fun dispatchNotificationPermissionToWeb(state: String) {
        val safeState = when (state) {
            "granted", "denied" -> state
            else -> "default"
        }
        webView.post {
            webView.evaluateJavascript(
                "window.__aetherOnNotifyPermission && window.__aetherOnNotifyPermission('$safeState');",
                null
            )
        }
    }

    // region AndroidBridgeCallbacks

    override fun onThemeChanged(theme: String) {
        runOnUiThread {
            applySystemBarAppearance(theme.equals("dark", ignoreCase = true))
        }
    }

    override fun onWebReady() {
        runOnUiThread {
            if (::rootContainer.isInitialized) {
                ViewCompat.requestApplyInsets(rootContainer)
            }
            splashOverlay?.markContentReady()
        }
    }

    override fun getNotificationPermission(): String {
        return notificationHelper.getWebPermissionState()
    }

    override fun requestNotificationPermission() {
        runOnUiThread {
            if (notificationHelper.isPermissionGranted()) {
                dispatchNotificationPermissionToWeb("granted")
                return@runOnUiThread
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            } else {
                // On Android 8-12, direct user to system notification settings if disabled
                openAppNotificationSettings()
                dispatchNotificationPermissionToWeb("default")
            }
        }
    }

    private fun openAppNotificationSettings() {
        val intent = Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
            putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
        }
        try {
            startActivity(intent)
        } catch (_: Exception) {
            Toast.makeText(this, "请在系统设置中开启通知权限", Toast.LENGTH_SHORT).show()
        }
    }

    override fun showNotification(title: String, body: String, tag: String) {
        runOnUiThread {
            notificationHelper.show(title, body, tag)
        }
    }

    override fun exportFile(filename: String, content: String, mimeType: String) {
        runOnUiThread {
            try {
                val result = fileExportHelper.exportTextFile(filename, content, mimeType)
                MaterialAlertDialogBuilder(this)
                    .setTitle(R.string.export_dialog_title)
                    .setMessage("文件名：${result.filename}\n位置：${result.displayLocation}")
                    .setPositiveButton(R.string.export_share_action) { _, _ ->
                        try {
                            startActivity(fileExportHelper.buildShareIntent(result))
                        } catch (_: Exception) {
                            Toast.makeText(this, "无法调起分享面板", Toast.LENGTH_SHORT).show()
                        }
                    }
                    .setNegativeButton(R.string.export_done_action, null)
                    .show()
            } catch (e: Exception) {
                Toast.makeText(this, "导出失败：${e.message ?: "未知错误"}", Toast.LENGTH_LONG).show()
            }
        }
    }

    override fun getBackendOrigin(): String = appConfig.backendOrigin

    override fun getDefaultBackendOrigin(): String = appConfig.defaultBackendOrigin

    override fun setBackendOrigin(origin: String): Boolean {
        val updated = appConfig.tryUpdateBackendOrigin(origin)
        if (updated) {
            runOnUiThread {
                Toast.makeText(this, "后端域名已保存，正在重新加载...", Toast.LENGTH_SHORT).show()
                loadAetherApp()
            }
        }
        return updated
    }

    override fun resetBackendOrigin() {
        appConfig.resetBackendOrigin()
        runOnUiThread {
            Toast.makeText(this, "已恢复默认后端域名", Toast.LENGTH_SHORT).show()
            loadAetherApp()
        }
    }

    override fun reloadApp() {
        runOnUiThread {
            loadAetherApp()
        }
    }

    override fun getAppVersion(): String = BuildConfig.VERSION_NAME

    override fun getWebOtaStatusJson(): String {
        val status = webOtaManager.getStatus()
        return JSONObject().apply {
            put("isOtaActive", status.isOtaActive)
            put("versionTag", status.versionTag)
            put("updatedAtText", status.updatedAtText)
        }.toString()
    }

    override fun checkWebOtaUpdate() {
        runOnUiThread {
            runWebOtaCheck(silent = false)
        }
    }

    override fun rollbackWebOta() {
        runOnUiThread {
            webOtaManager.rollbackToBuiltIn()
            Toast.makeText(this, "已回退到 APK 内置版本，正在重新加载...", Toast.LENGTH_SHORT).show()
            loadAetherApp()
        }
    }

    override fun checkAppReleaseUpdate() {
        runOnUiThread {
            runAppReleaseCheck(silent = false)
        }
    }

    override fun downloadAndInstallAppUpdate() {
        runOnUiThread {
            val info = latestReleaseInfo
            if (info == null) {
                runAppReleaseCheck(silent = false, autoDownload = true)
            } else {
                startApkDownloadAndInstall(info)
            }
        }
    }

    override fun openExternalUrl(url: String) {
        runOnUiThread {
            runCatching {
                aetherWebViewClient.openExternalUrl(Uri.parse(url))
            }
        }
    }

    // endregion

    private fun runAppReleaseCheck(silent: Boolean, autoDownload: Boolean = false) {
        if (isFinishing || isDestroyed) return
        if (isDownloadingApk) {
            if (!silent) {
                Toast.makeText(this, "正在下载安装包中，请稍候...", Toast.LENGTH_SHORT).show()
            }
            return
        }
        if (!silent) {
            dispatchAppUpdateStatusToWeb("checking", "正在连接发布源检测最新版本...")
        }
        val origin = appConfig.backendOrigin
        val currentVersion = BuildConfig.VERSION_NAME
        releaseExecutor.execute {
            val result = appReleaseUpdater.checkLatestRelease(origin, currentVersion)
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                when (result) {
                    is AppReleaseCheckResult.Success -> {
                        val info = result.info
                        latestReleaseInfo = info
                        if (info.hasUpdate) {
                            dispatchAppUpdateStatusToWeb(
                                state = "available",
                                message = "发现新版本 ${info.tag}（当前 v${info.currentVersion}）",
                                info = info
                            )
                            if (autoDownload) {
                                startApkDownloadAndInstall(info)
                            } else if (!silent || dismissedStartupTag != info.tag) {
                                showAppReleaseDialog(info)
                            }
                        } else {
                            dispatchAppUpdateStatusToWeb(
                                state = "uptodate",
                                message = "当前已是最新 App 版本（${info.tag}）",
                                info = info
                            )
                            if (!silent) {
                                showUpToDateDialog(info)
                            }
                        }
                    }
                    is AppReleaseCheckResult.Failed -> {
                        if (!silent) {
                            dispatchAppUpdateStatusToWeb("error", "检测失败：${result.reason}")
                            MaterialAlertDialogBuilder(this)
                                .setTitle("检查更新失败")
                                .setMessage("无法获取 GitHub 最新版本：${result.reason}\n\n请检查网络后重试，或直接打开 GitHub 发布页查看。")
                                .setPositiveButton("重新检测") { _, _ ->
                                    runAppReleaseCheck(silent = false, autoDownload = false)
                                }
                                .setNeutralButton("打开 GitHub") { _, _ ->
                                    openExternalUrl("https://github.com/cjgcs/personapp/releases/latest")
                                }
                                .setNegativeButton("关闭", null)
                                .show()
                        }
                    }
                }
            }
        }
    }

    private fun showUpToDateDialog(info: AppReleaseInfo) {
        if (isFinishing || isDestroyed) return
        MaterialAlertDialogBuilder(this)
            .setTitle("当前已是最新版本")
            .setMessage("已安装版本：v${info.currentVersion}\nGitHub 最新版本：${info.tag}\n\n如需覆盖修复，可点击下方重新从 GitHub 下载安装。")
            .setPositiveButton("重新从 GitHub 下载") { _, _ ->
                startApkDownloadAndInstall(info)
            }
            .setNeutralButton("打开 GitHub 发布页") { _, _ ->
                openExternalUrl(info.releaseUrl)
            }
            .setNegativeButton("关闭", null)
            .show()
    }

    private fun showAppReleaseDialog(info: AppReleaseInfo) {
        if (isFinishing || isDestroyed) return
        val sizeMb = if (info.apkSize > 0L) {
            String.format("（约 %.1f MB）", info.apkSize / (1024.0 * 1024.0))
        } else {
            ""
        }
        val cleanNotes = info.notes
            .replace(Regex("^#+\\s*", RegexOption.MULTILINE), "")
            .replace("**", "")
            .take(520)
            .ifBlank { "包含最新功能优化与修复，点击下方即可从 GitHub 下载并自动调用系统安装程序升级。" }

        MaterialAlertDialogBuilder(this)
            .setTitle("发现 CJA 新版本 ${info.tag}$sizeMb")
            .setMessage("当前版本：v${info.currentVersion} → GitHub 最新：${info.tag}\n\n$cleanNotes")
            .setPositiveButton("从 GitHub 下载并安装") { _, _ ->
                startApkDownloadAndInstall(info)
            }
            .setNeutralButton("查看 GitHub 发布页") { _, _ ->
                openExternalUrl(info.releaseUrl)
            }
            .setNegativeButton("暂不更新") { _, _ ->
                dismissedStartupTag = info.tag
            }
            .show()
    }

    private fun showApkDownloadProgressDialog(info: AppReleaseInfo) {
        if (isFinishing || isDestroyed) return
        dismissDownloadProgressDialog()

        val density = resources.displayMetrics.density
        val padH = (24 * density).toInt()
        val padV = (16 * density).toInt()

        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(padH, padV, padH, padV / 2)
        }
        val statusText = TextView(this).apply {
            text = "正在连接 GitHub 下载 ${info.tag} 安装包..."
            textSize = 14f
        }
        val progressBar = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
            max = 100
            progress = 0
            isIndeterminate = true
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply {
                topMargin = (14 * density).toInt()
            }
        }
        container.addView(statusText)
        container.addView(progressBar)

        downloadProgressText = statusText
        downloadProgressBar = progressBar
        downloadProgressDialog = MaterialAlertDialogBuilder(this)
            .setTitle("正在下载更新 ${info.tag}")
            .setView(container)
            .setCancelable(false)
            .setNegativeButton("后台下载") { dialog, _ ->
                dialog.dismiss()
            }
            .show()
    }

    private fun dismissDownloadProgressDialog() {
        runCatching { downloadProgressDialog?.dismiss() }
        downloadProgressDialog = null
        downloadProgressBar = null
        downloadProgressText = null
    }

    private fun startApkDownloadAndInstall(info: AppReleaseInfo) {
        if (isFinishing || isDestroyed) return
        if (isDownloadingApk) {
            downloadProgressDialog?.show()
            return
        }
        isDownloadingApk = true
        showApkDownloadProgressDialog(info)

        dispatchAppUpdateStatusToWeb(
            state = "downloading",
            message = "正在从 GitHub 下载 ${info.tag} 安装包...",
            info = info,
            progress = 0
        )

        releaseExecutor.execute {
            val result = appReleaseUpdater.downloadApk(info) { pct, downloaded, total ->
                val dlMb = downloaded / (1024.0 * 1024.0)
                val msg = if (total > 0L && pct >= 0) {
                    val totMb = total / (1024.0 * 1024.0)
                    String.format("正在从 GitHub 下载 %d%%（%.1f / %.1f MB）", pct, dlMb, totMb)
                } else {
                    String.format("正在从 GitHub 下载（已下载 %.1f MB）...", dlMb)
                }
                runOnUiThread {
                    if (!isFinishing && !isDestroyed) {
                        downloadProgressText?.text = msg
                        downloadProgressBar?.let { bar ->
                            if (pct >= 0) {
                                bar.isIndeterminate = false
                                bar.progress = pct.coerceIn(0, 100)
                            }
                        }
                        dispatchAppUpdateStatusToWeb("downloading", msg, info, pct.coerceAtLeast(0))
                    }
                }
            }

            runOnUiThread {
                isDownloadingApk = false
                dismissDownloadProgressDialog()
                if (isFinishing || isDestroyed) return@runOnUiThread
                when (result) {
                    is ApkDownloadResult.Downloaded -> {
                        dispatchAppUpdateStatusToWeb(
                            state = "ready",
                            message = "下载完成，正在拉起系统安装程序...",
                            info = info,
                            progress = 100
                        )
                        triggerApkInstall(result.file)
                    }
                    is ApkDownloadResult.Failed -> {
                        dispatchAppUpdateStatusToWeb(
                            state = "error",
                            message = "下载失败：${result.reason}",
                            info = info
                        )
                        MaterialAlertDialogBuilder(this)
                            .setTitle("安装包下载失败")
                            .setMessage("原因：${result.reason}\n\n你也可以重试下载，或直接前往 GitHub 发布页通过浏览器下载安装。")
                            .setPositiveButton("重试下载") { _, _ ->
                                startApkDownloadAndInstall(info)
                            }
                            .setNeutralButton("打开 GitHub 发布页") { _, _ ->
                                openExternalUrl(info.releaseUrl)
                            }
                            .setNegativeButton("关闭", null)
                            .show()
                    }
                }
            }
        }
    }

    private fun triggerApkInstall(apkFile: File) {
        if (!apkFile.exists()) return
        if (!appReleaseUpdater.canInstallPackages()) {
            pendingInstallApk = apkFile
            Toast.makeText(
                this,
                "请先开启「允许来自此来源的应用」以安装更新",
                Toast.LENGTH_LONG
            ).show()
            runCatching { appReleaseUpdater.openUnknownSourcesSettings(this) }
            return
        }
        pendingInstallApk = null
        try {
            appReleaseUpdater.launchInstaller(this, apkFile)
        } catch (e: Exception) {
            Toast.makeText(this, "拉起安装器失败：${e.message}", Toast.LENGTH_LONG).show()
        }
    }

    private fun dispatchAppUpdateStatusToWeb(
        state: String,
        message: String,
        info: AppReleaseInfo? = latestReleaseInfo,
        progress: Int = -1
    ) {
        if (!::webView.isInitialized) return
        val payload = JSONObject().apply {
            put("state", state)
            put("message", message)
            put("progress", progress)
            if (info != null) {
                put("release", info.toJson())
            }
        }.toString()
        val js = "window.__aetherOnAppUpdateStatus && window.__aetherOnAppUpdateStatus($payload);"
        webView.post {
            webView.evaluateJavascript(js, null)
        }
    }

    private fun runWebOtaCheck(silent: Boolean) {
        if (isFinishing || isDestroyed) return
        if (!silent) {
            dispatchOtaStatusToWeb("checking", "正在检查服务器最新版本...")
        }
        val origin = appConfig.backendOrigin
        otaExecutor.execute {
            val result = webOtaManager.checkForUpdate(
                backendOrigin = origin,
                forceDeepCheck = !silent
            )
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                when (result) {
                    is WebOtaCheckResult.Updated -> {
                        dispatchOtaStatusToWeb(
                            "updated",
                            "已下载新版（${result.versionTag}），共 ${result.fileCount} 个文件"
                        )
                        showOtaApplyDialog(result.versionTag)
                    }
                    is WebOtaCheckResult.UpToDate -> {
                        if (!silent) {
                            dispatchOtaStatusToWeb("idle", "当前已是最新版本")
                            Toast.makeText(this, "当前网页已是最新版本", Toast.LENGTH_SHORT).show()
                        }
                    }
                    is WebOtaCheckResult.Busy -> {
                        if (!silent) {
                            Toast.makeText(this, "正在检查更新中，请稍候", Toast.LENGTH_SHORT).show()
                        }
                    }
                    is WebOtaCheckResult.Failed -> {
                        if (!silent) {
                            dispatchOtaStatusToWeb("error", "检查失败：${result.reason}")
                            Toast.makeText(this, "热更检查失败：${result.reason}", Toast.LENGTH_LONG).show()
                        }
                    }
                }
            }
        }
    }

    private fun showOtaApplyDialog(versionTag: String) {
        if (isFinishing || isDestroyed) return
        MaterialAlertDialogBuilder(this)
            .setTitle("发现新版看板界面")
            .setMessage("已完成网页资源热更新（$versionTag），是否立即刷新生效？\n（本地待办与设置数据不会丢失）")
            .setPositiveButton("立即刷新") { _, _ ->
                loadAetherApp()
            }
            .setNegativeButton("下次生效", null)
            .show()
    }

    private fun dispatchOtaStatusToWeb(state: String, message: String) {
        if (!::webView.isInitialized) return
        val status = webOtaManager.getStatus()
        val badgeText = if (status.isOtaActive) {
            buildString {
                append("热更版 ")
                append(status.versionTag)
                if (status.updatedAtText.isNotEmpty()) {
                    append(" · ")
                    append(status.updatedAtText)
                }
            }
        } else {
            "内置版 ${status.versionTag}"
        }
        val stateJson = JSONObject.quote(state)
        val msgJson = JSONObject.quote(message)
        val badgeJson = JSONObject.quote(badgeText)
        val js = "window.__aetherOnOtaStatus && window.__aetherOnOtaStatus($stateJson, $msgJson, $badgeJson, ${status.isOtaActive});"
        webView.post {
            webView.evaluateJavascript(js, null)
        }
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        if (::rootContainer.isInitialized) {
            ViewCompat.requestApplyInsets(rootContainer)
        }
    }

    override fun onResume() {
        super.onResume()
        webView.onResume()
        if (::rootContainer.isInitialized) {
            ViewCompat.requestApplyInsets(rootContainer)
        }
        val pending = pendingInstallApk
        if (pending != null && pending.exists() && appReleaseUpdater.canInstallPackages()) {
            triggerApkInstall(pending)
        }
    }

    override fun onPause() {
        webView.onPause()
        super.onPause()
    }

    private fun hasLocationPermission(): Boolean {
        val fine = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
        val coarse = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
        return fine || coarse
    }

    override fun requestDeviceLocation(forceFresh: Boolean) {
        runOnUiThread {
            if (isFinishing || isDestroyed) return@runOnUiThread
            pendingLocationForceFresh = forceFresh
            if (!hasLocationPermission()) {
                locationPermissionLauncher.launch(
                    arrayOf(
                        Manifest.permission.ACCESS_FINE_LOCATION,
                        Manifest.permission.ACCESS_COARSE_LOCATION
                    )
                )
            } else {
                fetchNativeDeviceLocation(forceFresh)
            }
        }
    }

    @SuppressLint("MissingPermission")
    private fun fetchNativeDeviceLocation(forceFresh: Boolean) {
        val lm = getSystemService(Context.LOCATION_SERVICE) as? LocationManager
        if (lm == null) {
            dispatchLocationErrorToWeb("UNAVAILABLE", "当前设备不支持定位服务")
            return
        }

        val providers = buildList {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                add(LocationManager.FUSED_PROVIDER)
            }
            add(LocationManager.NETWORK_PROVIDER)
            add(LocationManager.GPS_PROVIDER)
            add(LocationManager.PASSIVE_PROVIDER)
        }.filter { provider ->
            runCatching { lm.allProviders.contains(provider) }.getOrDefault(false)
        }

        var bestLast: Location? = null
        for (provider in providers) {
            val loc = runCatching { lm.getLastKnownLocation(provider) }.getOrNull() ?: continue
            if (bestLast == null || loc.time > bestLast.time) {
                bestLast = loc
            }
        }

        val nowMs = System.currentTimeMillis()
        if (!forceFresh && bestLast != null && (nowMs - bestLast.time) in 0L..(10 * 60 * 1000L)) {
            dispatchLocationSuccessToWeb(bestLast)
            return
        }

        val activeProviders = providers.filter { p ->
            p != LocationManager.PASSIVE_PROVIDER && runCatching { lm.isProviderEnabled(p) }.getOrDefault(false)
        }

        if (activeProviders.isEmpty()) {
            if (bestLast != null) {
                dispatchLocationSuccessToWeb(bestLast)
            } else {
                dispatchLocationErrorToWeb("LOCATION_DISABLED", "手机定位服务未开启，请先在系统下拉栏打开定位（GPS）")
            }
            return
        }

        clearActiveLocationListeners(lm)
        val completed = AtomicBoolean(false)

        val timeoutRunnable = Runnable {
            if (completed.compareAndSet(false, true)) {
                clearActiveLocationListeners(lm)
                if (bestLast != null) {
                    dispatchLocationSuccessToWeb(bestLast)
                } else {
                    dispatchLocationErrorToWeb("TIMEOUT", "手机定位超时，请移动到信号较好位置或手动选择城市")
                }
            }
        }
        mainHandler.postDelayed(timeoutRunnable, 10_000L)

        for (provider in activeProviders) {
            val listener = object : LocationListener {
                override fun onLocationChanged(location: Location) {
                    if (completed.compareAndSet(false, true)) {
                        mainHandler.removeCallbacks(timeoutRunnable)
                        clearActiveLocationListeners(lm)
                        dispatchLocationSuccessToWeb(location)
                    }
                }
            }
            activeLocationListeners.add(listener)
            runCatching {
                lm.requestLocationUpdates(provider, 0L, 0f, listener, Looper.getMainLooper())
            }
        }
    }

    @SuppressLint("MissingPermission")
    private fun clearActiveLocationListeners(lm: LocationManager?) {
        val manager = lm ?: (getSystemService(Context.LOCATION_SERVICE) as? LocationManager)
        activeLocationListeners.forEach { listener ->
            runCatching { manager?.removeUpdates(listener) }
        }
        activeLocationListeners.clear()
    }

    private fun dispatchLocationSuccessToWeb(location: Location) {
        if (!::webView.isInitialized) return
        val payload = JSONObject().apply {
            put("ok", true)
            put("lat", location.latitude)
            put("lon", location.longitude)
            put("accuracy", location.accuracy.toDouble())
            put("provider", "android-${location.provider ?: "gps"}")
        }.toString()
        val js = "window.__aetherOnDeviceLocation && window.__aetherOnDeviceLocation($payload);"
        webView.post {
            webView.evaluateJavascript(js, null)
        }
    }

    private fun dispatchLocationErrorToWeb(code: String, message: String) {
        if (!::webView.isInitialized) return
        val payload = JSONObject().apply {
            put("ok", false)
            put("code", code)
            put("message", message)
        }.toString()
        val js = "window.__aetherOnDeviceLocation && window.__aetherOnDeviceLocation($payload);"
        webView.post {
            webView.evaluateJavascript(js, null)
        }
    }

    override fun onDestroy() {
        dismissDownloadProgressDialog()
        clearActiveLocationListeners(null)
        mainHandler.removeCallbacksAndMessages(null)
        otaExecutor.shutdownNow()
        releaseExecutor.shutdownNow()
        fileUploadCallback?.onReceiveValue(null)
        fileUploadCallback = null
        webView.removeJavascriptInterface("AetherAndroid")
        webView.destroy()
        super.onDestroy()
    }

    companion object {
        private val COLOR_BG_LIGHT = Color.parseColor("#FAFBFD")
        private val COLOR_BG_DARK = Color.parseColor("#18191A")
    }
}
