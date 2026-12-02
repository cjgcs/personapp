package com.cjgcs.aetherhub

import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import androidx.core.content.FileProvider
import java.io.File
import java.nio.charset.StandardCharsets

data class ExportResult(
    val filename: String,
    val displayLocation: String,
    val shareUri: Uri,
    val mimeType: String
)

class FileExportHelper(private val context: Context) {

    fun exportTextFile(rawFilename: String, content: String, rawMime: String): ExportResult {
        val safeName = sanitizeFilename(rawFilename)
        val mimeType = normalizeMimeType(safeName, rawMime)
        val bytes = content.toByteArray(StandardCharsets.UTF_8)

        // 1. Write shareable cache file exposed via FileProvider
        val exportCacheDir = File(context.cacheDir, "exports").apply { mkdirs() }
        val cacheFile = File(exportCacheDir, safeName)
        cacheFile.writeBytes(bytes)
        val shareUri = FileProvider.getUriForFile(
            context,
            "${context.packageName}.fileprovider",
            cacheFile
        )

        // 2. Also persist into Downloads/AETHER so the user can find it in Files app
        val displayLocation = saveToDownloads(safeName, mimeType, bytes)
            ?: "应用缓存目录（可直接点击下方按钮分享）"

        return ExportResult(
            filename = safeName,
            displayLocation = displayLocation,
            shareUri = shareUri,
            mimeType = mimeType
        )
    }

    fun buildShareIntent(result: ExportResult): Intent {
        val sendIntent = Intent(Intent.ACTION_SEND).apply {
            type = result.mimeType
            putExtra(Intent.EXTRA_STREAM, result.shareUri)
            putExtra(Intent.EXTRA_SUBJECT, result.filename)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        return Intent.createChooser(sendIntent, context.getString(R.string.share_chooser_title))
    }

    private fun saveToDownloads(filename: String, mimeType: String, bytes: ByteArray): String? {
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val values = ContentValues().apply {
                    put(MediaStore.MediaColumns.DISPLAY_NAME, filename)
                    put(MediaStore.MediaColumns.MIME_TYPE, mimeType)
                    put(
                        MediaStore.MediaColumns.RELATIVE_PATH,
                        "${Environment.DIRECTORY_DOWNLOADS}/AETHER"
                    )
                    put(MediaStore.MediaColumns.IS_PENDING, 1)
                }
                val resolver = context.contentResolver
                val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                    ?: return null
                resolver.openOutputStream(uri)?.use { out ->
                    out.write(bytes)
                    out.flush()
                }
                values.clear()
                values.put(MediaStore.MediaColumns.IS_PENDING, 0)
                resolver.update(uri, values, null, null)
                "下载目录 / Download/AETHER/$filename"
            } else {
                val dir = File(
                    context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS),
                    "AETHER"
                ).apply { mkdirs() }
                val outFile = File(dir, filename)
                outFile.writeBytes(bytes)
                outFile.absolutePath
            }
        } catch (_: Exception) {
            null
        }
    }

    private fun sanitizeFilename(raw: String): String {
        val trimmed = raw.trim().ifEmpty { "aether-export.txt" }
        return trimmed.replace(Regex("[\\\\/:*?\"<>|\\r\\n]"), "_")
    }

    private fun normalizeMimeType(filename: String, rawMime: String): String {
        val cleaned = rawMime.substringBefore(';').trim().lowercase()
        if (cleaned.isNotEmpty() && cleaned != "application/octet-stream") {
            return cleaned
        }
        return when (filename.substringAfterLast('.', "").lowercase()) {
            "md", "markdown" -> "text/markdown"
            "json" -> "application/json"
            "ics" -> "text/calendar"
            "txt" -> "text/plain"
            else -> "text/plain"
        }
    }
}
