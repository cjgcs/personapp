package com.cjgcs.aetherhub

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.browser.customtabs.CustomTabColorSchemeParams
import androidx.browser.customtabs.CustomTabsIntent
import androidx.core.content.ContextCompat
import java.io.ByteArrayInputStream
import java.io.IOException
import java.nio.charset.StandardCharsets

class AetherWebViewClient(
    private val context: Context,
    private val webOtaManager: WebOtaManager,
    private val backendOriginProvider: () -> String,
    private val isDarkThemeProvider: () -> Boolean,
    private val onPageReady: () -> Unit
) : WebViewClient() {

    private val assetManager = context.assets

    override fun shouldInterceptRequest(
        view: WebView,
        request: WebResourceRequest
    ): WebResourceResponse? {
        val url = request.url ?: return null
        val method = request.method?.uppercase() ?: "GET"
        if (method != "GET") return null

        val backendUri = Uri.parse(backendOriginProvider())
        if (!isSameOrigin(url, backendUri)) {
            return null
        }

        val rawPath = url.path ?: "/"

        // Let Cloudflare Pages Functions (/api/sync, /api/weather, /api/rates, /api/notify-email)
        // pass straight through to the live backend on the same origin (zero CORS issues).
        if (rawPath.startsWith("/api/")) {
            return null
        }

        // Unregister any legacy Service Worker so local OTA/APK assets always win.
        if (rawPath == "/sw.js") {
            return textResponse(
                mimeType = "application/javascript",
                body = NOOP_SW_SCRIPT
            )
        }

        // Serve Android native bridge assets injected into index.html
        if (rawPath == "/__android__/bridge.js") {
            return bundledAssetResponse("android/bridge.js", "application/javascript")
        }
        if (rawPath == "/__android__/bridge.css") {
            return bundledAssetResponse("android/bridge.css", "text/css")
        }

        // Entry HTML: serve active OTA index.html if present, else APK-bundled index.html
        if (rawPath == "/" || rawPath == "/index.html") {
            return buildInjectedIndexHtml()
        }

        val relative = rawPath.trimStart('/')
        if (relative.contains("..")) return null

        return webFileResponse(relative, guessMimeType(relative))
    }

    override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
        val uri = request.url ?: return false
        val scheme = uri.scheme?.lowercase() ?: return false

        if (scheme == "http" || scheme == "https") {
            val backendUri = Uri.parse(backendOriginProvider())
            if (isSameOrigin(uri, backendUri)) {
                return false
            }
            openExternalUrl(uri)
            return true
        }

        // Handle mailto:, tel:, sms:, etc. via Android system intents
        return try {
            context.startActivity(Intent(Intent.ACTION_VIEW, uri))
            true
        } catch (_: Exception) {
            true
        }
    }

    override fun onPageFinished(view: WebView, url: String?) {
        super.onPageFinished(view, url)
        onPageReady()
    }

    fun openExternalUrl(uri: Uri) {
        try {
            val toolbarColor = ContextCompat.getColor(
                context,
                if (isDarkThemeProvider()) R.color.aether_bg_dark else R.color.aether_bg_light
            )
            val colorParams = CustomTabColorSchemeParams.Builder()
                .setToolbarColor(toolbarColor)
                .build()
            val customTabsIntent = CustomTabsIntent.Builder()
                .setDefaultColorSchemeParams(colorParams)
                .setColorScheme(
                    if (isDarkThemeProvider()) {
                        CustomTabsIntent.COLOR_SCHEME_DARK
                    } else {
                        CustomTabsIntent.COLOR_SCHEME_LIGHT
                    }
                )
                .setShowTitle(true)
                .build()
            customTabsIntent.launchUrl(context, uri)
        } catch (_: Exception) {
            try {
                context.startActivity(Intent(Intent.ACTION_VIEW, uri))
            } catch (_: Exception) {
                // No browser installed
            }
        }
    }

    private fun buildInjectedIndexHtml(): WebResourceResponse? {
        return try {
            val stream = webOtaManager.openActiveFile("index.html")
                ?: assetManager.open("web/index.html")
            val rawHtml = stream.bufferedReader(StandardCharsets.UTF_8).use { it.readText() }
            val v = BuildConfig.VERSION_CODE
            val injection = "\n  <link rel=\"stylesheet\" href=\"/__android__/bridge.css?v=$v\">\n" +
                "  <script src=\"/__android__/bridge.js?v=$v\"></script>\n"
            val injected = if (rawHtml.contains("</head>", ignoreCase = true)) {
                rawHtml.replaceFirst(Regex("</head>", RegexOption.IGNORE_CASE), "$injection</head>")
            } else {
                injection + rawHtml
            }
            textResponse("text/html", injected)
        } catch (_: IOException) {
            null
        }
    }

    private fun webFileResponse(relativePath: String, mimeType: String): WebResourceResponse? {
        val otaStream = webOtaManager.openActiveFile(relativePath)
        if (otaStream != null) {
            val encoding = if (isTextMime(mimeType)) "utf-8" else null
            return WebResourceResponse(
                mimeType,
                encoding,
                200,
                "OK",
                mapOf("Cache-Control" to "no-store, no-cache, must-revalidate"),
                otaStream
            )
        }
        return bundledAssetResponse("web/$relativePath", mimeType)
    }

    private fun bundledAssetResponse(assetPath: String, mimeType: String): WebResourceResponse? {
        return try {
            val stream = assetManager.open(assetPath)
            val encoding = if (isTextMime(mimeType)) "utf-8" else null
            WebResourceResponse(
                mimeType,
                encoding,
                200,
                "OK",
                mapOf("Cache-Control" to "no-store, no-cache, must-revalidate"),
                stream
            )
        } catch (_: IOException) {
            null
        }
    }

    private fun textResponse(mimeType: String, body: String): WebResourceResponse {
        return WebResourceResponse(
            mimeType,
            "utf-8",
            200,
            "OK",
            mapOf("Cache-Control" to "no-store"),
            ByteArrayInputStream(body.toByteArray(StandardCharsets.UTF_8))
        )
    }

    private fun isSameOrigin(a: Uri, b: Uri): Boolean {
        val schemeA = a.scheme?.lowercase() ?: return false
        val schemeB = b.scheme?.lowercase() ?: return false
        val hostA = a.host?.lowercase() ?: return false
        val hostB = b.host?.lowercase() ?: return false
        if (schemeA != schemeB || hostA != hostB) return false
        val portA = effectivePort(schemeA, a.port)
        val portB = effectivePort(schemeB, b.port)
        return portA == portB
    }

    private fun effectivePort(scheme: String, port: Int): Int {
        if (port != -1) return port
        return if (scheme == "https") 443 else 80
    }

    private fun guessMimeType(path: String): String {
        return when (path.substringAfterLast('.', "").lowercase()) {
            "html", "htm" -> "text/html"
            "css" -> "text/css"
            "js", "mjs" -> "application/javascript"
            "json" -> "application/json"
            "svg" -> "image/svg+xml"
            "png" -> "image/png"
            "jpg", "jpeg" -> "image/jpeg"
            "webp" -> "image/webp"
            "ico" -> "image/x-icon"
            "woff2" -> "font/woff2"
            "woff" -> "font/woff"
            "ttf" -> "font/ttf"
            else -> "application/octet-stream"
        }
    }

    private fun isTextMime(mime: String): Boolean {
        return mime.startsWith("text/") ||
            mime == "application/javascript" ||
            mime == "application/json" ||
            mime == "image/svg+xml"
    }

    companion object {
        private const val NOOP_SW_SCRIPT =
            "self.addEventListener('install', function(){ self.skipWaiting(); });" +
                "self.addEventListener('activate', function(e){ e.waitUntil(self.registration.unregister()); });"
    }
}
