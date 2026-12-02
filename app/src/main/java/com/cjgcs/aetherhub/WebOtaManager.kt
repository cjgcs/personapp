package com.cjgcs.aetherhub

import android.content.Context
import org.json.JSONObject
import java.io.File
import java.io.FileInputStream
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URL
import java.nio.charset.StandardCharsets
import java.security.MessageDigest
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.atomic.AtomicBoolean

data class WebOtaStatus(
    val isOtaActive: Boolean,
    val versionTag: String,
    val updatedAtText: String
)

sealed class WebOtaCheckResult {
    data class Updated(val versionTag: String, val fileCount: Int) : WebOtaCheckResult()
    data object UpToDate : WebOtaCheckResult()
    data class Failed(val reason: String) : WebOtaCheckResult()
    data object Busy : WebOtaCheckResult()
}

/**
 * Atomic Web Bundle OTA updater for CJA.
 *
 * - Downloads index.html and all local CSS/JS/manifest/icon assets referenced by it
 *   directly from the configured backend origin (e.g. https://kb.033330.xyz).
 * - Stages files into filesDir/web_ota/staging/, validates integrity against captive portals
 *   or partial downloads, and atomically swaps into filesDir/web_ota/active/.
 * - Falls back cleanly to APK-bundled assets/web/ if no OTA bundle exists or on rollback.
 */
class WebOtaManager(private val context: Context) {

    private val rootDir = File(context.filesDir, "web_ota")
    private val activeDir = File(rootDir, "active")
    private val stagingDir = File(rootDir, "staging")
    private val backupDir = File(rootDir, "backup")

    private val checking = AtomicBoolean(false)

    init {
        invalidateStaleOtaIfApkUpgraded()
    }

    /**
     * If a newer APK was installed (higher versionCode), clear any OTA bundle downloaded
     * under an older APK version so the fresh APK assets take precedence immediately.
     */
    private fun invalidateStaleOtaIfApkUpgraded() {
        val meta = readActiveMeta() ?: return
        val otaApkCode = meta.optInt("apkVersionCode", -1)
        if (otaApkCode > 0 && otaApkCode < BuildConfig.VERSION_CODE) {
            rollbackToBuiltIn()
        }
    }

    fun hasActiveOta(): Boolean {
        return File(activeDir, "index.html").isFile && File(activeDir, META_FILENAME).isFile
    }

    fun openActiveFile(relativePath: String): InputStream? {
        if (!hasActiveOta()) return null
        val cleaned = normalizeRelativePath(relativePath) ?: return null
        val target = File(activeDir, cleaned)
        return try {
            if (target.canonicalPath.startsWith(activeDir.canonicalPath) && target.isFile) {
                FileInputStream(target)
            } else {
                null
            }
        } catch (_: Exception) {
            null
        }
    }

    fun getStatus(): WebOtaStatus {
        val meta = readActiveMeta()
        if (meta != null && hasActiveOta()) {
            val tag = meta.optString("versionTag", "").ifBlank { "热更版" }
            val ts = meta.optLong("updatedAt", 0L)
            val timeText = if (ts > 0L) {
                SimpleDateFormat("MM-dd HH:mm", Locale.getDefault()).format(Date(ts))
            } else {
                ""
            }
            return WebOtaStatus(
                isOtaActive = true,
                versionTag = tag,
                updatedAtText = timeText
            )
        }
        val builtInTag = readBuiltInVersionTag()
        return WebOtaStatus(
            isOtaActive = false,
            versionTag = builtInTag,
            updatedAtText = ""
        )
    }

    fun rollbackToBuiltIn(): Boolean {
        synchronized(swapLock) {
            return deleteRecursively(activeDir)
        }
    }

    fun checkForUpdate(backendOrigin: String, forceDeepCheck: Boolean): WebOtaCheckResult {
        if (!checking.compareAndSet(false, true)) {
            return WebOtaCheckResult.Busy
        }
        try {
            val baseOrigin = backendOrigin.trimEnd('/')
            val indexBytes = httpGetBytes("$baseOrigin/index.html")
                ?: return WebOtaCheckResult.Failed("无法连接服务器获取最新版本")

            val indexHtml = String(indexBytes, StandardCharsets.UTF_8)
            if (!isValidAetherIndexHtml(indexHtml)) {
                return WebOtaCheckResult.Failed("返回内容异常（可能处于 Wi-Fi 认证页或服务暂不可用）")
            }

            val remoteIndexHash = sha256Hex(indexBytes)
            val currentIndexHash = getCurrentEffectiveIndexHash()
            val referencedAssets = extractReferencedAssets(indexHtml)

            // Fast path for silent startup check: if index.html is identical AND key assets match ETag/hash, skip download
            if (!forceDeepCheck && remoteIndexHash == currentIndexHash) {
                if (!hasCoreAssetChanged(baseOrigin, referencedAssets)) {
                    return WebOtaCheckResult.UpToDate
                }
            }

            // Prepare clean staging directory
            deleteRecursively(stagingDir)
            if (!stagingDir.mkdirs() && !stagingDir.isDirectory) {
                return WebOtaCheckResult.Failed("无法创建临时更新目录")
            }

            writeFile(File(stagingDir, "index.html"), indexBytes)

            val assetHashes = linkedMapOf<String, String>()
            assetHashes["index.html"] = remoteIndexHash

            var downloadedCount = 1
            for (asset in referencedAssets) {
                val url = "$baseOrigin/${asset.requestPath}"
                val bytes = httpGetBytes(url)
                    ?: return WebOtaCheckResult.Failed("资源下载失败：${asset.localPath}")
                if (bytes.isEmpty()) {
                    return WebOtaCheckResult.Failed("资源内容为空：${asset.localPath}")
                }
                writeFile(File(stagingDir, asset.localPath), bytes)
                assetHashes[asset.localPath] = sha256Hex(bytes)
                downloadedCount += 1
            }

            val newBundleHash = computeCombinedHash(assetHashes)
            val currentBundleHash = getCurrentEffectiveBundleHash(assetHashes.keys)
            if (newBundleHash == currentBundleHash) {
                deleteRecursively(stagingDir)
                return WebOtaCheckResult.UpToDate
            }

            val versionTag = extractVersionTag(indexHtml) ?: remoteIndexHash.take(8)
            val metaJson = JSONObject().apply {
                put("indexSha256", remoteIndexHash)
                put("bundleSha256", newBundleHash)
                put("versionTag", versionTag)
                put("updatedAt", System.currentTimeMillis())
                put("apkVersionCode", BuildConfig.VERSION_CODE)
                put("fileCount", downloadedCount)
                val hashesObj = JSONObject()
                assetHashes.forEach { (k, v) -> hashesObj.put(k, v) }
                put("fileHashes", hashesObj)
            }
            writeFile(
                File(stagingDir, META_FILENAME),
                metaJson.toString(2).toByteArray(StandardCharsets.UTF_8)
            )

            if (!atomicSwapStagingToActive()) {
                return WebOtaCheckResult.Failed("切换热更目录失败")
            }

            return WebOtaCheckResult.Updated(versionTag = versionTag, fileCount = downloadedCount)
        } catch (e: Exception) {
            deleteRecursively(stagingDir)
            return WebOtaCheckResult.Failed(e.message ?: "网络异常")
        } finally {
            checking.set(false)
        }
    }

    private fun hasCoreAssetChanged(baseOrigin: String, assets: List<ReferencedAsset>): Boolean {
        val corePaths = setOf("js/app.js", "css/styles.css")
        val coreAssets = assets.filter { it.localPath in corePaths }
        for (asset in coreAssets) {
            val remoteBytes = httpGetBytes("$baseOrigin/${asset.requestPath}") ?: return false
            val remoteHash = sha256Hex(remoteBytes)
            val localHash = getCurrentEffectiveFileHash(asset.localPath)
            if (localHash != null && localHash != remoteHash) {
                return true
            }
        }
        return false
    }

    private fun atomicSwapStagingToActive(): Boolean {
        synchronized(swapLock) {
            deleteRecursively(backupDir)
            val hadActive = activeDir.exists()
            if (hadActive && !activeDir.renameTo(backupDir)) {
                return false
            }
            if (!stagingDir.renameTo(activeDir)) {
                if (hadActive && backupDir.exists()) {
                    backupDir.renameTo(activeDir)
                }
                return false
            }
            deleteRecursively(backupDir)
            return true
        }
    }

    private fun isValidAetherIndexHtml(html: String): Boolean {
        val lower = html.lowercase(Locale.US)
        return lower.contains("<!doctype html>") &&
            lower.contains("</html>") &&
            lower.contains("js/app.js")
    }

    private fun extractReferencedAssets(indexHtml: String): List<ReferencedAsset> {
        val result = LinkedHashMap<String, ReferencedAsset>()

        val attrRegex = Regex("""(?:src|href)\s*=\s*["']([^"']+)["']""", RegexOption.IGNORE_CASE)
        for (match in attrRegex.findAll(indexHtml)) {
            val rawRef = match.groupValues[1].trim()
            if (rawRef.isEmpty()) continue
            if (rawRef.startsWith("http://", ignoreCase = true) ||
                rawRef.startsWith("https://", ignoreCase = true) ||
                rawRef.startsWith("//") ||
                rawRef.startsWith("data:", ignoreCase = true) ||
                rawRef.startsWith("#") ||
                rawRef.startsWith("mailto:", ignoreCase = true) ||
                rawRef.startsWith("/__android__/") ||
                rawRef.startsWith("/api/")
            ) {
                continue
            }

            val withoutLeadingSlash = rawRef.trimStart('/')
            val pathPart = withoutLeadingSlash.substringBefore('?').substringBefore('#')
            val cleanLocal = normalizeRelativePath(pathPart) ?: continue
            if (cleanLocal == "index.html") continue

            // Only pull web asset types actually used by the SPA
            val ext = cleanLocal.substringAfterLast('.', "").lowercase(Locale.US)
            if (ext !in ALLOWED_ASSET_EXTENSIONS) continue

            if (!result.containsKey(cleanLocal)) {
                result[cleanLocal] = ReferencedAsset(
                    localPath = cleanLocal,
                    requestPath = withoutLeadingSlash.substringBefore('#')
                )
            }
        }

        // Always ensure icon & manifest are included if present
        if (!result.containsKey("assets/icon.svg")) {
            result["assets/icon.svg"] = ReferencedAsset("assets/icon.svg", "assets/icon.svg")
        }

        return result.values.toList()
    }

    private fun extractVersionTag(indexHtml: String): String? {
        val vMatch = Regex("""\?v=([A-Za-z0-9._-]+)""").find(indexHtml)
        return vMatch?.groupValues?.getOrNull(1)
    }

    private fun readBuiltInVersionTag(): String {
        return try {
            val html = context.assets.open("web/index.html").bufferedReader(StandardCharsets.UTF_8).use {
                it.readText()
            }
            extractVersionTag(html) ?: "内置版"
        } catch (_: Exception) {
            "内置版"
        }
    }

    private fun getCurrentEffectiveIndexHash(): String? {
        return getCurrentEffectiveFileHash("index.html")
    }

    private fun getCurrentEffectiveFileHash(relativePath: String): String? {
        val stream = openActiveFile(relativePath) ?: try {
            context.assets.open("web/$relativePath")
        } catch (_: Exception) {
            null
        } ?: return null

        return try {
            stream.use { sha256Hex(it.readBytes()) }
        } catch (_: Exception) {
            null
        }
    }

    private fun getCurrentEffectiveBundleHash(paths: Set<String>): String? {
        val currentMap = linkedMapOf<String, String>()
        for (p in paths) {
            val h = getCurrentEffectiveFileHash(p) ?: return null
            currentMap[p] = h
        }
        return computeCombinedHash(currentMap)
    }

    private fun computeCombinedHash(fileHashes: Map<String, String>): String {
        val sb = StringBuilder()
        fileHashes.keys.sorted().forEach { key ->
            sb.append(key).append('=').append(fileHashes[key]).append('\n')
        }
        return sha256Hex(sb.toString().toByteArray(StandardCharsets.UTF_8))
    }

    private fun readActiveMeta(): JSONObject? {
        val metaFile = File(activeDir, META_FILENAME)
        if (!metaFile.isFile) return null
        return try {
            JSONObject(metaFile.readText(StandardCharsets.UTF_8))
        } catch (_: Exception) {
            null
        }
    }

    private fun httpGetBytes(urlStr: String): ByteArray? {
        var conn: HttpURLConnection? = null
        return try {
            conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 10_000
                readTimeout = 15_000
                useCaches = false
                instanceFollowRedirects = true
                setRequestProperty("Cache-Control", "no-cache")
                setRequestProperty("Pragma", "no-cache")
                setRequestProperty("User-Agent", "CJA-Android-OTA/${BuildConfig.VERSION_NAME}")
            }
            if (conn.responseCode != HttpURLConnection.HTTP_OK) {
                return null
            }
            conn.inputStream.use { it.readBytes() }
        } catch (_: Exception) {
            null
        } finally {
            conn?.disconnect()
        }
    }

    private fun writeFile(file: File, bytes: ByteArray) {
        file.parentFile?.mkdirs()
        file.writeBytes(bytes)
    }

    private fun normalizeRelativePath(path: String): String? {
        val clean = path.trim().trimStart('/')
        if (clean.isEmpty() || clean.contains("..") || clean.contains('\\')) return null
        return clean
    }

    private fun deleteRecursively(file: File): Boolean {
        if (!file.exists()) return true
        return file.deleteRecursively()
    }

    private fun sha256Hex(bytes: ByteArray): String {
        val digest = MessageDigest.getInstance("SHA-256").digest(bytes)
        val hex = StringBuilder(digest.size * 2)
        for (b in digest) {
            hex.append(String.format(Locale.US, "%02x", b))
        }
        return hex.toString()
    }

    private data class ReferencedAsset(
        val localPath: String,
        val requestPath: String
    )

    companion object {
        private const val META_FILENAME = ".ota-meta.json"
        private val swapLock = Any()
        private val ALLOWED_ASSET_EXTENSIONS = setOf(
            "css", "js", "mjs", "json", "svg", "png", "jpg", "jpeg", "webp", "ico", "woff2", "woff", "ttf"
        )
    }
}
