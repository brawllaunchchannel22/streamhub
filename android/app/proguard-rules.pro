# Keep JavaScriptInterface methods & enclosing classes (AndroidNativeTheme bridge)
-keepattributes JavascriptInterface
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keepclassmembers class de.streamhub.app.MainActivity$* {
    @android.webkit.JavascriptInterface <methods>;
}
-keep public class de.streamhub.app.MainActivity {
    public *;
}

# Keep Capacitor bridge and plugins (instantiated via reflection)
-keep public class * extends com.getcapacitor.Plugin
-keep class com.getcapacitor.** { *; }
-keepclassmembers class * extends com.getcapacitor.Plugin {
    @com.getcapacitor.PluginMethod <methods>;
}

# Keep Cordova compatibility classes if present
-keep public class * extends org.apache.cordova.CordovaPlugin
-keep class org.apache.cordova.** { *; }

# Keep stack trace line numbers for debugging
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile
