# Preserve WebView JavascriptInterface methods
-keepclassmembers class com.cjgcs.aetherhub.AndroidJsBridge {
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes JavascriptInterface
