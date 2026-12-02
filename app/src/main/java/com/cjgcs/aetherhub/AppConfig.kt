package com.cjgcs.aetherhub

import android.content.Context
import android.net.Uri

class AppConfig(context: Context) {

    private val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    val defaultBackendOrigin: String = normalizeOrigin(BuildConfig.DEFAULT_BACKEND_ORIGIN)
        ?: "https://kb.033330.xyz"

    var backendOrigin: String
        get() = prefs.getString(KEY_BACKEND_ORIGIN, null)?.let(::normalizeOrigin)
            ?: defaultBackendOrigin
        set(value) {
            val normalized = normalizeOrigin(value) ?: defaultBackendOrigin
            prefs.edit().putString(KEY_BACKEND_ORIGIN, normalized).apply()
        }

    fun resetBackendOrigin() {
        prefs.edit().remove(KEY_BACKEND_ORIGIN).apply()
    }

    fun tryUpdateBackendOrigin(rawInput: String): Boolean {
        val normalized = normalizeOrigin(rawInput) ?: return false
        prefs.edit().putString(KEY_BACKEND_ORIGIN, normalized).apply()
        return true
    }

    companion object {
        private const val PREFS_NAME = "aether_hub_android_cfg"
        private const val KEY_BACKEND_ORIGIN = "backend_origin"

        fun normalizeOrigin(raw: String?): String? {
            val trimmed = raw?.trim().orEmpty()
            if (trimmed.isEmpty()) return null
            val uri = Uri.parse(trimmed)
            val scheme = uri.scheme?.lowercase() ?: return null
            if (scheme != "https" && scheme != "http") return null
            val host = uri.host?.lowercase()?.takeIf { it.isNotBlank() } ?: return null
            val portPart = if (uri.port != -1) ":${uri.port}" else ""
            return "$scheme://$host$portPart"
        }
    }
}
