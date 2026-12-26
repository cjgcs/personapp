package com.cjgcs.aetherhub

import android.webkit.JavascriptInterface

interface AndroidBridgeCallbacks {
    fun onThemeChanged(theme: String)
    fun onWebReady()
    fun getNotificationPermission(): String
    fun requestNotificationPermission()
    fun showNotification(title: String, body: String, tag: String)
    fun exportFile(filename: String, content: String, mimeType: String)
    fun getBackendOrigin(): String
    fun getDefaultBackendOrigin(): String
    fun setBackendOrigin(origin: String): Boolean
    fun resetBackendOrigin()
    fun reloadApp()
    fun getAppVersion(): String
    fun getWebOtaStatusJson(): String
    fun checkWebOtaUpdate()
    fun rollbackWebOta()
    fun checkAppReleaseUpdate()
    fun downloadAndInstallAppUpdate()
    fun openExternalUrl(url: String)
    fun requestDeviceLocation(forceFresh: Boolean)
}

class AndroidJsBridge(private val callbacks: AndroidBridgeCallbacks) {

    @JavascriptInterface
    fun onThemeChanged(theme: String?) {
        callbacks.onThemeChanged(theme ?: "light")
    }

    @JavascriptInterface
    fun onWebReady() {
        callbacks.onWebReady()
    }

    @JavascriptInterface
    fun getNotificationPermission(): String {
        return callbacks.getNotificationPermission()
    }

    @JavascriptInterface
    fun requestNotificationPermission() {
        callbacks.requestNotificationPermission()
    }

    @JavascriptInterface
    fun showNotification(title: String?, body: String?, tag: String?) {
        callbacks.showNotification(title.orEmpty(), body.orEmpty(), tag.orEmpty())
    }

    @JavascriptInterface
    fun exportFile(filename: String?, content: String?, mimeType: String?) {
        callbacks.exportFile(
            filename.orEmpty(),
            content.orEmpty(),
            mimeType ?: "text/plain"
        )
    }

    @JavascriptInterface
    fun getBackendOrigin(): String {
        return callbacks.getBackendOrigin()
    }

    @JavascriptInterface
    fun getDefaultBackendOrigin(): String {
        return callbacks.getDefaultBackendOrigin()
    }

    @JavascriptInterface
    fun setBackendOrigin(origin: String?): Boolean {
        return callbacks.setBackendOrigin(origin.orEmpty())
    }

    @JavascriptInterface
    fun resetBackendOrigin() {
        callbacks.resetBackendOrigin()
    }

    @JavascriptInterface
    fun reloadApp() {
        callbacks.reloadApp()
    }

    @JavascriptInterface
    fun getAppVersion(): String {
        return callbacks.getAppVersion()
    }

    @JavascriptInterface
    fun getWebOtaStatusJson(): String {
        return callbacks.getWebOtaStatusJson()
    }

    @JavascriptInterface
    fun checkWebOtaUpdate() {
        callbacks.checkWebOtaUpdate()
    }

    @JavascriptInterface
    fun rollbackWebOta() {
        callbacks.rollbackWebOta()
    }

    @JavascriptInterface
    fun checkAppReleaseUpdate() {
        callbacks.checkAppReleaseUpdate()
    }

    @JavascriptInterface
    fun downloadAndInstallAppUpdate() {
        callbacks.downloadAndInstallAppUpdate()
    }

    @JavascriptInterface
    fun openExternalUrl(url: String?) {
        val clean = url?.trim().orEmpty()
        if (clean.startsWith("http://") || clean.startsWith("https://")) {
            callbacks.openExternalUrl(clean)
        }
    }

    @JavascriptInterface
    fun requestDeviceLocation(forceFresh: Boolean) {
        callbacks.requestDeviceLocation(forceFresh)
    }
}
