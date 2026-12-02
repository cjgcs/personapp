package com.cjgcs.aetherhub

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Message
import android.provider.Settings
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.NotificationManagerCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import org.json.JSONObject
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

class MainActivity : AppCompatActivity(), AndroidBridgeCallbacks {

    private lateinit var webView: WebView
    private lateinit var appConfig: AppConfig
    private lateinit var webOtaManager: WebOtaManager
    private lateinit var notificationHelper: NotificationHelper
    private lateinit var fileExportHelper: FileExportHelper
    private lateinit var aetherWebViewClient: AetherWebViewClient

    private val otaExecutor: ExecutorService = Executors.newSingleThreadExecutor()

    private var fileUploadCallback: ValueCallback<Array<Uri>>? = null
    private var isDarkTheme: Boolean = false
    private var lastBackPressedAt: Long = 0L

    // Cached safe area insets in CSS pixels (dp) so they can be re-applied on page ready
    private var safeTopDp: Int = 0
    private var safeBottomDp: Int = 0
    private var safeLeftDp: Int = 0
    private var safeRightDp: Int = 0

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
        super.onCreate(savedInstanceState)

        appConfig = AppConfig(this)
        webOtaManager = WebOtaManager(this)
        notificationHelper = NotificationHelper(this).apply { ensureChannel() }
        fileExportHelper = FileExportHelper(this)

        setupEdgeToEdgeWindow()
        setupWebView()
        setupBackNavigation()

        loadAetherApp()

        // Run a silent non-blocking Web OTA check shortly after startup
        webView.postDelayed({ runWebOtaCheck(silent = true) }, 2500L)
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
        val root = FrameLayout(this).apply {
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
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
            cacheMode = WebSettings.LOAD_DEFAULT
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
            onPageReady = { pushSafeInsetsToWeb() }
        )

        webView.webViewClient = aetherWebViewClient
        webView.webChromeClient = createWebChromeClient()
        webView.addJavascriptInterface(AndroidJsBridge(this), "AetherAndroid")

        root.addView(webView)
        setContentView(root)

        ViewCompat.setOnApplyWindowInsetsListener(root) { _, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            val density = resources.displayMetrics.density.coerceAtLeast(1f)

            safeTopDp = (bars.top / density).toInt()
            safeBottomDp = (bars.bottom / density).toInt()
            safeLeftDp = (bars.left / density).toInt()
            safeRightDp = (bars.right / density).toInt()

            // Resize bottom margin when soft keyboard opens so inputs stay visible
            val lp = webView.layoutParams as FrameLayout.LayoutParams
            val targetBottomMargin = if (ime.bottom > bars.bottom) ime.bottom else 0
            if (lp.bottomMargin != targetBottomMargin) {
                lp.bottomMargin = targetBottomMargin
                webView.layoutParams = lp
            }

            pushSafeInsetsToWeb()
            insets
        }
    }

    private fun createWebChromeClient(): WebChromeClient {
        return object : WebChromeClient() {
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
        window.decorView.setBackgroundColor(bgColor)
        if (::webView.isInitialized) {
            webView.setBackgroundColor(bgColor)
        }
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.isAppearanceLightStatusBars = !dark
        controller.isAppearanceLightNavigationBars = !dark
    }

    private fun pushSafeInsetsToWeb() {
        if (!::webView.isInitialized) return
        val js = "window.__aetherSetSafeInsets && window.__aetherSetSafeInsets($safeTopDp, $safeBottomDp, $safeLeftDp, $safeRightDp);"
        webView.post {
            webView.evaluateJavascript(js, null)
        }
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
            pushSafeInsetsToWeb()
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

    // endregion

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

    override fun onResume() {
        super.onResume()
        webView.onResume()
        pushSafeInsetsToWeb()
    }

    override fun onPause() {
        webView.onPause()
        super.onPause()
    }

    override fun onDestroy() {
        otaExecutor.shutdownNow()
        fileUploadCallback?.onReceiveValue(null)
        fileUploadCallback = null
        webView.removeJavascriptInterface("AetherAndroid")
        webView.destroy()
        super.onDestroy()
    }

    companion object {
        private val COLOR_BG_LIGHT = Color.parseColor("#F4F7FC")
        private val COLOR_BG_DARK = Color.parseColor("#0F141E")
    }
}
