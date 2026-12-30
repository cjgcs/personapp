package com.cjgcs.aetherhub

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL

data class AppReleaseInfo(
    val tag: String,
    val version: String,
    val name: String,
    val notes: String,
    val releaseUrl: String,
    val apkName: String,
    val apkSize: Long,
    val proxyUrl: String,
    val directUrl: String,
    val currentVersion: String,
    val hasUpdate: Boolean
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("tag", tag)
        put("version", version)
        put("name", name)
        put("notes", notes)
        put("releaseUrl", releaseUrl)
        put("apkName", apkName)
        put("apkSize", apkSize)
        put("proxyUrl", proxyUrl)
        put("directUrl", directUrl)
        put("currentVersion", currentVersion)
        put("hasUpdate", hasUpdate)
    }
}

sealed class AppReleaseCheckResult {
    data class Success(val info: AppReleaseInfo) : AppReleaseCheckResult()
    data class Failed(val reason: String) : AppReleaseCheckResult()
}

sealed class ApkDownloadResult {
    data class Downloaded(val file: File) : ApkDownloadResult()
    data class Failed(val reason: String) : ApkDownloadResult()
}

/**
 * Checks GitHub Releases (via Cloudflare /api/app-release with direct GitHub API fallback),
 * downloads the latest APK with progress reporting, validates APK magic bytes, and triggers
 * the Android system installer via FileProvider.
 */
class AppReleaseUpdater(private val context: Context) {

    fun checkLatestRelease(backendOrigin: String, currentVersion: String): AppReleaseCheckResult {
        val cleanOrigin = backendOrigin.trimEnd('/')
        val proxyEndpoint = "$cleanOrigin/api/app-release"

        // GitHub Releases official API direct first
        val primary = runCatching { fetchDirectlyFromGitHub(cleanOrigin, currentVersion) }
        if (primary.isSuccess) {
            return AppReleaseCheckResult.Success(primary.getOrThrow())
        }

        // Seamless fallback to Cloudflare /api/app-release proxy if GitHub API fails or rate-limits
        val fallback = runCatching { fetchFromCloudflareProxy(proxyEndpoint, currentVersion) }
        if (fallback.isSuccess) {
            return AppReleaseCheckResult.Success(fallback.getOrThrow())
        }

        val reason = primary.exceptionOrNull()?.message
            ?: fallback.exceptionOrNull()?.message
            ?: "无法连接 GitHub 发布源"
        return AppReleaseCheckResult.Failed(reason)
    }

    private fun fetchFromCloudflareProxy(endpoint: String, currentVersion: String): AppReleaseInfo {
        val body = httpGetString(endpoint, timeoutMs = 10_000)
        val json = JSONObject(body)
        if (!json.optBoolean("ok", false)) {
            throw IllegalStateException(json.optString("error", "更新接口返回异常"))
        }
        val tag = json.optString("tag").trim()
        val version = json.optString("version").trim().ifEmpty { normalizeVersion(tag) }
        if (version.isEmpty()) throw IllegalStateException("未获取到有效版本号")

        val androidObj = json.optJSONObject("android")
        val apkName = androidObj?.optString("name").orEmpty().ifEmpty { "CJA-android.apk" }
        val apkSize = androidObj?.optLong("size", 0L) ?: 0L
        val proxyUrl = androidObj?.optString("proxyUrl").orEmpty()
        val directUrl = androidObj?.optString("directUrl").orEmpty()

        return AppReleaseInfo(
            tag = tag.ifEmpty { "v$version" },
            version = version,
            name = json.optString("name", "CJA $tag"),
            notes = json.optString("notes", "").trim(),
            releaseUrl = json.optString("releaseUrl", DEFAULT_RELEASE_URL),
            apkName = apkName,
            apkSize = apkSize,
            proxyUrl = proxyUrl,
            directUrl = directUrl,
            currentVersion = normalizeVersion(currentVersion),
            hasUpdate = compareSemver(version, currentVersion) > 0
        )
    }

    private fun fetchDirectlyFromGitHub(cleanOrigin: String, currentVersion: String): AppReleaseInfo {
        val body = httpGetString(GITHUB_LATEST_API, timeoutMs = 10_000)
        val json = JSONObject(body)
        val tag = json.optString("tag_name").trim()
        val version = normalizeVersion(tag)
        if (version.isEmpty()) throw IllegalStateException("GitHub Release 版本号为空")

        val assets = json.optJSONArray("assets")
        var apkName = "CJA-android.apk"
        var apkSize = 0L
        var directUrl = ""
        if (assets != null) {
            for (i in 0 until assets.length()) {
                val a = assets.optJSONObject(i) ?: continue
                val n = a.optString("name")
                if (n.endsWith(".apk", ignoreCase = true)) {
                    apkName = n
                    apkSize = a.optLong("size", 0L)
                    directUrl = a.optString("browser_download_url")
                    if (n.contains("release", ignoreCase = true)) break
                }
            }
        }

        val fallbackProxyUrl = if (cleanOrigin.startsWith("http")) {
            "$cleanOrigin/api/app-release?download=android"
        } else {
            ""
        }

        return AppReleaseInfo(
            tag = tag.ifEmpty { "v$version" },
            version = version,
            name = json.optString("name", "CJA $tag"),
            notes = json.optString("body", "").trim(),
            releaseUrl = json.optString("html_url", DEFAULT_RELEASE_URL),
            apkName = apkName,
            apkSize = apkSize,
            proxyUrl = fallbackProxyUrl,
            directUrl = directUrl,
            currentVersion = normalizeVersion(currentVersion),
            hasUpdate = compareSemver(version, currentVersion) > 0
        )
    }

    fun downloadApk(
        info: AppReleaseInfo,
        onProgress: (percent: Int, downloadedBytes: Long, totalBytes: Long) -> Unit
    ): ApkDownloadResult {
        // GitHub official direct download URL first, fallback to Cloudflare proxy if needed
        val urls = listOf(info.directUrl, info.proxyUrl).filter { it.startsWith("http") }.distinct()
        if (urls.isEmpty()) {
            return ApkDownloadResult.Failed("当前版本未找到 APK 安装包链接")
        }

        val updatesDir = File(context.cacheDir, "updates").apply { mkdirs() }
        // Clean previous cached APKs so cache stays small
        updatesDir.listFiles()?.forEach { old -> runCatching { old.delete() } }

        val safeVer = info.version.replace(Regex("[^0-9A-Za-z._-]"), "_")
        val targetFile = File(updatesDir, "CJA-$safeVer.apk")

        var lastError = "下载失败"
        for (urlStr in urls) {
            val attempt = runCatching {
                downloadToFile(urlStr, targetFile, info.apkSize, onProgress)
            }
            if (attempt.isSuccess) {
                return ApkDownloadResult.Downloaded(targetFile)
            }
            lastError = attempt.exceptionOrNull()?.message ?: "网络下载失败"
            runCatching { targetFile.delete() }
        }
        return ApkDownloadResult.Failed(lastError)
    }

    private fun downloadToFile(
        urlStr: String,
        targetFile: File,
        expectedSize: Long,
        onProgress: (Int, Long, Long) -> Unit
    ) {
        val conn = openConnectionWithRedirects(urlStr, connectTimeoutMs = 15_000, readTimeoutMs = 45_000)
        try {
            val code = conn.responseCode
            if (code !in 200..299) {
                throw IllegalStateException("服务器返回 HTTP $code")
            }
            val total = conn.contentLengthLong.takeIf { it > 0L } ?: expectedSize
            var downloaded = 0L
            var lastReportedPct = -1

            BufferedInputStream(conn.inputStream, 16 * 1024).use { input ->
                FileOutputStream(targetFile).use { output ->
                    val buffer = ByteArray(16 * 1024)
                    while (true) {
                        val read = input.read(buffer)
                        if (read == -1) break
                        output.write(buffer, 0, read)
                        downloaded += read
                        val pct = if (total > 0L) ((downloaded * 100L) / total).toInt().coerceIn(0, 100) else -1
                        if (pct != lastReportedPct) {
                            lastReportedPct = pct
                            onProgress(pct, downloaded, total)
                        }
                    }
                    output.flush()
                }
            }

            // Validate ZIP/APK magic header ("PK\x03\x04") to reject HTML error pages
            if (targetFile.length() < 100_000L) {
                throw IllegalStateException("下载的安装包不完整（体积过小）")
            }
            val header = ByteArray(4)
            targetFile.inputStream().use { it.read(header) }
            if (header[0] != 0x50.toByte() || header[1] != 0x4B.toByte()) {
                throw IllegalStateException("下载的文件不是有效的 APK 安装包")
            }
            onProgress(100, downloaded, if (total > 0L) total else downloaded)
        } finally {
            conn.disconnect()
        }
    }

    fun canInstallPackages(): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.packageManager.canRequestPackageInstalls()
        } else {
            true
        }
    }

    fun openUnknownSourcesSettings(activity: Activity) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val intent = Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:${activity.packageName}")
            )
            activity.startActivity(intent)
        }
    }

    fun launchInstaller(activity: Activity, apkFile: File) {
        val uri = FileProvider.getUriForFile(
            activity,
            "${activity.packageName}.fileprovider",
            apkFile
        )
        val intent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(uri, "application/vnd.android.package-archive")
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        activity.startActivity(intent)
    }

    private fun httpGetString(urlStr: String, timeoutMs: Int): String {
        val conn = openConnectionWithRedirects(urlStr, timeoutMs, timeoutMs)
        return try {
            val code = conn.responseCode
            if (code !in 200..299) {
                throw IllegalStateException("HTTP $code")
            }
            conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
        } finally {
            conn.disconnect()
        }
    }

    private fun openConnectionWithRedirects(
        startUrl: String,
        connectTimeoutMs: Int,
        readTimeoutMs: Int
    ): HttpURLConnection {
        var currentUrl = startUrl
        var redirects = 0
        while (redirects < 6) {
            val conn = (URL(currentUrl).openConnection() as HttpURLConnection).apply {
                instanceFollowRedirects = false
                connectTimeout = connectTimeoutMs
                readTimeout = readTimeoutMs
                requestMethod = "GET"
                setRequestProperty("User-Agent", "CJA-Android/${BuildConfig.VERSION_NAME}")
                setRequestProperty("Accept", "*/*")
            }
            val code = conn.responseCode
            if (code in listOf(301, 302, 303, 307, 308)) {
                val loc = conn.getHeaderField("Location")
                conn.disconnect()
                if (loc.isNullOrBlank()) throw IllegalStateException("重定向缺少目标地址")
                currentUrl = URL(URL(currentUrl), loc).toString()
                redirects++
            } else {
                return conn
            }
        }
        throw IllegalStateException("重定向次数过多")
    }

    companion object {
        private const val GITHUB_LATEST_API = "https://api.github.com/repos/cjgcs/personapp/releases/latest"
        private const val DEFAULT_RELEASE_URL = "https://github.com/cjgcs/personapp/releases/latest"

        fun normalizeVersion(raw: String): String =
            raw.trim().removePrefix("v").removePrefix("V")

        fun compareSemver(a: String, b: String): Int {
            val pa = normalizeVersion(a).split(Regex("[^0-9]+")).filter { it.isNotEmpty() }.map { it.toIntOrNull() ?: 0 }
            val pb = normalizeVersion(b).split(Regex("[^0-9]+")).filter { it.isNotEmpty() }.map { it.toIntOrNull() ?: 0 }
            val len = maxOf(pa.size, pb.size)
            for (i in 0 until len) {
                val va = pa.getOrElse(i) { 0 }
                val vb = pb.getOrElse(i) { 0 }
                if (va != vb) return va.compareTo(vb)
            }
            return 0
        }
    }
}
