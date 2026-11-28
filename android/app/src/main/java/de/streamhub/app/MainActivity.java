package de.streamhub.app;

import android.app.PendingIntent;
import android.app.PictureInPictureParams;
import android.app.RemoteAction;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.drawable.Icon;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.provider.Settings;
import android.util.Rational;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.view.inputmethod.InputMethodManager;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.os.Bundle;
import androidx.activity.OnBackPressedCallback;
import androidx.core.content.FileProvider;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.List;

public class MainActivity extends BridgeActivity {

    // PiP control action constants
    private static final String ACTION_PIP_PLAY_PAUSE = "de.streamhub.app.PIP_PLAY_PAUSE";
    private static final String ACTION_PIP_REWIND     = "de.streamhub.app.PIP_REWIND";
    private static final String ACTION_PIP_FORWARD    = "de.streamhub.app.PIP_FORWARD";
    private static final int    PIP_REQUEST_CODE      = 42;

    private BroadcastReceiver pipActionReceiver;
    private boolean _isInPip = false;
    private boolean pipAutoEnterEnabled = false;
    private android.graphics.Rect lastPipSourceRect = null;
    private Rational lastPipAspectRatio = new Rational(16, 9);

    // Custom fullscreen view state (fixes Capacitor's BridgeWebChromeClient killing video fullscreen)
    private View customFullscreenView = null;
    private WebChromeClient.CustomViewCallback customFullscreenCallback = null;
    private boolean backWasEnabledBeforeFullscreen = false;

    private OnBackPressedCallback webViewBackCallback;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Register our back callback with HIGHEST priority (registered first = highest)
        // When DISABLED → predictive back gesture shows the system animation
        // When ENABLED  → we intercept and forward to JS (or exit native custom fullscreen)
        webViewBackCallback = new OnBackPressedCallback(false) {
            @Override
            public void handleOnBackPressed() {
                if (customFullscreenView != null) {
                    exitCustomFullscreenView();
                    return;
                }
                WebView webView = getBridge().getWebView();
                if (webView != null) {
                    webView.evaluateJavascript(
                        "(function(){ if(window._handleBackAction) return window._handleBackAction(); return false; })()",
                        result -> {
                            if ("false".equals(result)) {
                                runOnUiThread(() -> webViewBackCallback.setEnabled(false));
                            }
                        }
                    );
                }
            }
        };
        getOnBackPressedDispatcher().addCallback(this, webViewBackCallback);

        // Setup JavaScript interfaces and proper HTML5 fullscreen WebChromeClient
        this.runOnUiThread(() -> {
            WebView webView = getBridge().getWebView();
            if (webView != null) {
                WebSettings settings = webView.getSettings();
                settings.setMediaPlaybackRequiresUserGesture(false);
                settings.setJavaScriptEnabled(true);
                settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
                settings.setDomStorageEnabled(true);
                settings.setAllowContentAccess(true);
                settings.setAllowFileAccess(true);
                webView.setFocusable(true);
                webView.setFocusableInTouchMode(true);

                // Override Capacitor's default BridgeWebChromeClient which immediately calls
                // callback.onCustomViewHidden() and causes black-video/audio-only bugs.
                webView.setWebChromeClient(new BridgeWebChromeClient(getBridge()) {
                    @Override
                    public void onShowCustomView(View view, CustomViewCallback callback) {
                        if (customFullscreenView != null) {
                            callback.onCustomViewHidden();
                            return;
                        }
                        customFullscreenView = view;
                        customFullscreenCallback = callback;
                        customFullscreenView.setBackgroundColor(Color.BLACK);

                        FrameLayout rootContainer = (FrameLayout) getWindow().getDecorView();
                        rootContainer.addView(
                            customFullscreenView,
                            new FrameLayout.LayoutParams(
                                ViewGroup.LayoutParams.MATCH_PARENT,
                                ViewGroup.LayoutParams.MATCH_PARENT
                            )
                        );

                        backWasEnabledBeforeFullscreen = webViewBackCallback.isEnabled();
                        webViewBackCallback.setEnabled(true);
                        hideSystemUI();
                    }

                    @Override
                    public void onHideCustomView() {
                        exitCustomFullscreenView();
                    }
                });

                webView.addJavascriptInterface(new Object() {

                    @android.webkit.JavascriptInterface
                    public void setBackHandlerEnabled(boolean enabled) {
                        runOnUiThread(() -> webViewBackCallback.setEnabled(enabled || customFullscreenView != null));
                    }

                    @android.webkit.JavascriptInterface
                    public boolean isBackHandlerEnabled() {
                        return webViewBackCallback.isEnabled();
                    }

                    @android.webkit.JavascriptInterface
                    public void finishApp() {
                        runOnUiThread(() -> {
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                                finishAndRemoveTask();
                            } else {
                                finish();
                            }
                        });
                    }

                    @android.webkit.JavascriptInterface
                    public void exitApp() {
                        finishApp();
                    }

                    // Haptic vibration — M3 Expressive touch feedback
                    @android.webkit.JavascriptInterface
                    public void vibrate(int durationMs) {
                        try {
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                                VibratorManager vm = (VibratorManager) getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                                if (vm != null) {
                                    vm.getDefaultVibrator().vibrate(
                                        VibrationEffect.createOneShot(durationMs, VibrationEffect.DEFAULT_AMPLITUDE)
                                    );
                                }
                            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                                Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                                if (v != null) {
                                    v.vibrate(VibrationEffect.createOneShot(durationMs, VibrationEffect.DEFAULT_AMPLITUDE));
                                }
                            }
                        } catch (Exception e) { /* ignore */ }
                    }

                    // Click haptic — short crisp tick
                    @android.webkit.JavascriptInterface
                    public void hapticTick() {
                        try {
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                                Vibrator v;
                                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                                    VibratorManager vm = (VibratorManager) getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                                    v = vm != null ? vm.getDefaultVibrator() : null;
                                } else {
                                    v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                                }
                                if (v != null) {
                                    v.vibrate(VibrationEffect.createPredefined(VibrationEffect.EFFECT_TICK));
                                }
                            }
                        } catch (Exception e) { /* ignore */ }
                    }

                    // Heavy haptic — for important actions
                    @android.webkit.JavascriptInterface
                    public void hapticHeavy() {
                        try {
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                                Vibrator v;
                                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                                    VibratorManager vm = (VibratorManager) getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                                    v = vm != null ? vm.getDefaultVibrator() : null;
                                } else {
                                    v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                                }
                                if (v != null) {
                                    v.vibrate(VibrationEffect.createPredefined(VibrationEffect.EFFECT_HEAVY_CLICK));
                                }
                            }
                        } catch (Exception e) { /* ignore */ }
                    }

                    // Update PiP auto-enter status for Android 12+ (API 31+)
                    @android.webkit.JavascriptInterface
                    public void updatePipAutoEnter(boolean enabled) {
                        runOnUiThread(() -> {
                            pipAutoEnterEnabled = enabled;
                            if (!enabled) {
                                lastPipSourceRect = null;
                            }
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                                try {
                                    setPictureInPictureParams(buildPipParams(enabled));
                                } catch (Exception e) { e.printStackTrace(); }
                            }
                        });
                    }

                    // Update PiP SourceRectHint — tells Android exactly where the video is
                    // so the PiP floating window crops only the video, not the rest of the app!
                    @android.webkit.JavascriptInterface
                    public void updatePipSourceRect(int left, int top, int right, int bottom, int aspectWidth, int aspectHeight) {
                        runOnUiThread(() -> {
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                                try {
                                    if (aspectWidth > 0 && aspectHeight > 0) {
                                        float r = (float) aspectWidth / (float) aspectHeight;
                                        if (r >= 0.41841f && r <= 2.39f) {
                                            lastPipAspectRatio = new Rational(aspectWidth, aspectHeight);
                                        } else {
                                            lastPipAspectRatio = new Rational(16, 9);
                                        }
                                    } else {
                                        lastPipAspectRatio = new Rational(16, 9);
                                    }
                                    if (right > left && bottom > top) {
                                        lastPipSourceRect = new android.graphics.Rect(left, top, right, bottom);
                                    }
                                    if (pipAutoEnterEnabled && !_isInPip) {
                                        setPictureInPictureParams(buildPipParams(true));
                                    }
                                } catch (Exception e) { e.printStackTrace(); }
                            }
                        });
                    }

                    // Native Android Picture-in-Picture mode trigger
                    @android.webkit.JavascriptInterface
                    public void enterPip() {
                        runOnUiThread(() -> {
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                                try {
                                    WebView webView = getBridge().getWebView();
                                    if (webView != null) {
                                        webView.evaluateJavascript(
                                            "document.body.classList.add('in-pip-mode');" +
                                            "var vm=document.getElementById('videoModal');" +
                                            "if(vm){vm.classList.add('active');vm.classList.remove('modal-minimized');}" +
                                            "void 0;",
                                            res -> webView.postDelayed(() -> {
                                                try {
                                                    enterPipWithControls();
                                                } catch (Exception e) { e.printStackTrace(); }
                                            }, 60)
                                        );
                                    }
                                } catch (Exception e) { e.printStackTrace(); }
                            }
                        });
                    }

                    // Material You dynamic colors
                    @android.webkit.JavascriptInterface
                    public String getSystemColors() {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                            try {
                                int primary      = getResources().getColor(android.R.color.system_accent1_200, getTheme());
                                int primaryHover = getResources().getColor(android.R.color.system_accent1_300, getTheme());
                                int background   = getResources().getColor(android.R.color.system_neutral1_900, getTheme());
                                int surface      = getResources().getColor(android.R.color.system_neutral1_800, getTheme());
                                int surfaceLight = getResources().getColor(android.R.color.system_neutral2_700, getTheme());
                                int accent2      = getResources().getColor(android.R.color.system_accent2_200, getTheme());
                                int accent3      = getResources().getColor(android.R.color.system_accent3_200, getTheme());

                                return String.format(
                                    "{\"primary\":\"%s\",\"primaryHover\":\"%s\",\"background\":\"%s\"," +
                                    "\"surface\":\"%s\",\"surfaceLight\":\"%s\",\"accent2\":\"%s\",\"accent3\":\"%s\"}",
                                    hex(primary), hex(primaryHover), hex(background),
                                    hex(surface), hex(surfaceLight), hex(accent2), hex(accent3)
                                );
                            } catch (Exception e) { /* fallback */ }
                        }
                        return "{}";
                    }

                    // P5: Native keyboard trigger fallback
                    @android.webkit.JavascriptInterface
                    public void showKeyboard() {
                        runOnUiThread(() -> {
                            try {
                                WebView wv = getBridge().getWebView();
                                if (wv != null) {
                                    wv.requestFocus();
                                    InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
                                    if (imm != null) imm.showSoftInput(wv, InputMethodManager.SHOW_IMPLICIT);
                                }
                            } catch (Exception e) { e.printStackTrace(); }
                        });
                    }

                    // P1: Download APK and launch system package installer
                    @android.webkit.JavascriptInterface
                    public void downloadAndInstallApk(String url) {
                        new Thread(() -> {
                            try {
                                String currentUrl = url;
                                HttpURLConnection conn = null;
                                for (int redirects = 0; redirects < 5; redirects++) {
                                    URL apkUrl = new URL(currentUrl);
                                    conn = (HttpURLConnection) apkUrl.openConnection();
                                    conn.setInstanceFollowRedirects(true);
                                    conn.setConnectTimeout(15000);
                                    conn.setReadTimeout(120000);
                                    conn.setRequestProperty("User-Agent", "StreamHub-Android");
                                    int status = conn.getResponseCode();
                                    if (status == HttpURLConnection.HTTP_MOVED_TEMP
                                        || status == HttpURLConnection.HTTP_MOVED_PERM
                                        || status == 307 || status == 308) {
                                        String next = conn.getHeaderField("Location");
                                        conn.disconnect();
                                        if (next == null) break;
                                        currentUrl = next;
                                    } else {
                                        break;
                                    }
                                }
                                File cacheDir = getCacheDir();
                                File apkFile = new File(cacheDir, "streamhub-update.apk");
                                try (InputStream is = conn.getInputStream();
                                     FileOutputStream fos = new FileOutputStream(apkFile)) {
                                    byte[] buf = new byte[8192];
                                    int len;
                                    while ((len = is.read(buf)) != -1) fos.write(buf, 0, len);
                                }
                                conn.disconnect();
                                runOnUiThread(() -> {
                                    try {
                                        Uri apkUri = FileProvider.getUriForFile(
                                            MainActivity.this,
                                            getPackageName() + ".fileprovider",
                                            apkFile
                                        );
                                        Intent intent = new Intent(Intent.ACTION_VIEW);
                                        intent.setDataAndType(apkUri, "application/vnd.android.package-archive");
                                        intent.setFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                                        startActivity(intent);
                                        WebView wv = getBridge().getWebView();
                                        if (wv != null) wv.evaluateJavascript("window._onApkInstallStarted && window._onApkInstallStarted()", null);
                                    } catch (Exception e) {
                                        String msg = (e.getMessage() != null ? e.getMessage() : "Install error").replace("'", "").replace("\n", " ");
                                        WebView wv = getBridge().getWebView();
                                        if (wv != null) wv.evaluateJavascript("window._onApkInstallError && window._onApkInstallError('" + msg + "')", null);
                                    }
                                });
                            } catch (Exception e) {
                                String msg = (e.getMessage() != null ? e.getMessage() : "Download error").replace("'", "").replace("\n", " ");
                                runOnUiThread(() -> {
                                    WebView wv = getBridge().getWebView();
                                    if (wv != null) wv.evaluateJavascript("window._onApkDownloadError && window._onApkDownloadError('" + msg + "')", null);
                                });
                            }
                        }).start();
                    }
                }, "AndroidNativeTheme");
            }
        });

        hideSystemUI();
    }

    private static String hex(int color) {
        return String.format("#%06X", 0xFFFFFF & color);
    }

    @Override
    public void onResume() {
        super.onResume();
        hideSystemUI();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            if (!isInPictureInPictureMode()) {
                WebView webView = getBridge().getWebView();
                if (webView != null) {
                    webView.evaluateJavascript("document.body.classList.remove('in-pip-mode'); void 0;", null);
                }
            }
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemUI();
    }

    private void hideSystemUI() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.hide(WindowInsets.Type.systemBars());
                controller.setSystemBarsBehavior(
                    WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
                );
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_FULLSCREEN
            );
        }
    }

    @Override
    protected void onUserLeaveHint() {
        super.onUserLeaveHint();
        // On Android 12+ (API 31+), setAutoEnterEnabled(true) handles leaving the app natively.
        // On Android 8-11, we must enter PiP synchronously here before the Activity pauses.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
            if (pipAutoEnterEnabled && !_isInPip) {
                WebView webView = getBridge().getWebView();
                if (webView != null) {
                    webView.evaluateJavascript(
                        "document.body.classList.add('in-pip-mode');" +
                        "var vm=document.getElementById('videoModal');" +
                        "if(vm)vm.classList.remove('modal-minimized');" +
                        "void 0;",
                        null
                    );
                }
                enterPipWithControls();
            }
        }
    }

    // ── PiP helpers ──────────────────────────────────────────────────────────
    private PictureInPictureParams buildPipParams(boolean includeSourceRect) {
        PictureInPictureParams.Builder builder = new PictureInPictureParams.Builder();
        builder.setAspectRatio(lastPipAspectRatio != null ? lastPipAspectRatio : new Rational(16, 9));
        if (includeSourceRect && lastPipSourceRect != null
                && lastPipSourceRect.width() > 0 && lastPipSourceRect.height() > 0) {
            builder.setSourceRectHint(lastPipSourceRect);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            builder.setAutoEnterEnabled(pipAutoEnterEnabled);
            builder.setSeamlessResizeEnabled(false);
        }
        List<RemoteAction> actions = buildPipActions();
        if (!actions.isEmpty()) builder.setActions(actions);
        return builder.build();
    }

    private void enterPipWithControls() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        try {
            registerPipReceiver();
            enterPictureInPictureMode(buildPipParams(true));
        } catch (Exception e) {
            e.printStackTrace();
            WebView webView = getBridge().getWebView();
            if (webView != null) {
                webView.evaluateJavascript("document.body.classList.remove('in-pip-mode'); void 0;", null);
            }
        }
    }

    @SuppressWarnings("deprecation")
    private List<RemoteAction> buildPipActions() {
        List<RemoteAction> actions = new ArrayList<>();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return actions;
        try {
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;

            // Rewind 10s
            Intent rewindIntent = new Intent(ACTION_PIP_REWIND).setPackage(getPackageName());
            PendingIntent rewindPI = PendingIntent.getBroadcast(this, PIP_REQUEST_CODE + 1, rewindIntent, flags);
            RemoteAction rewindAction = new RemoteAction(
                Icon.createWithResource(this, android.R.drawable.ic_media_previous),
                "-10s", "Zurückspulen", rewindPI);
            actions.add(rewindAction);

            // Play/Pause
            Intent ppIntent = new Intent(ACTION_PIP_PLAY_PAUSE).setPackage(getPackageName());
            PendingIntent ppPI = PendingIntent.getBroadcast(this, PIP_REQUEST_CODE, ppIntent, flags);
            RemoteAction ppAction = new RemoteAction(
                Icon.createWithResource(this, android.R.drawable.ic_media_pause),
                "Pause/Play", "Pause / Abspielen", ppPI);
            actions.add(ppAction);

            // Forward 10s
            Intent fwdIntent = new Intent(ACTION_PIP_FORWARD).setPackage(getPackageName());
            PendingIntent fwdPI = PendingIntent.getBroadcast(this, PIP_REQUEST_CODE + 2, fwdIntent, flags);
            RemoteAction fwdAction = new RemoteAction(
                Icon.createWithResource(this, android.R.drawable.ic_media_next),
                "+10s", "Vorspulen", fwdPI);
            actions.add(fwdAction);
        } catch (Exception e) { e.printStackTrace(); }
        return actions;
    }

    private void registerPipReceiver() {
        if (pipActionReceiver != null) return;
        pipActionReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context ctx, Intent intent) {
                if (intent == null) return;
                WebView wv = getBridge().getWebView();
                if (wv == null) return;
                String action = intent.getAction();
                if (ACTION_PIP_PLAY_PAUSE.equals(action)) {
                    wv.evaluateJavascript(
                        "(function(){ var v=document.getElementById('videoPlayer'); if(!v) return;" +
                        "if(v.paused) v.play(); else v.pause(); })()", null);
                } else if (ACTION_PIP_REWIND.equals(action)) {
                    wv.evaluateJavascript(
                        "(function(){ var v=document.getElementById('videoPlayer'); if(v) v.currentTime=Math.max(0,v.currentTime-10); })()", null);
                } else if (ACTION_PIP_FORWARD.equals(action)) {
                    wv.evaluateJavascript(
                        "(function(){ var v=document.getElementById('videoPlayer'); if(v){ var t=v.currentTime+10; v.currentTime=isFinite(v.duration)?Math.min(v.duration,t):t; } })()", null);
                }
            }
        };
        IntentFilter filter = new IntentFilter();
        filter.addAction(ACTION_PIP_PLAY_PAUSE);
        filter.addAction(ACTION_PIP_REWIND);
        filter.addAction(ACTION_PIP_FORWARD);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerReceiver(pipActionReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            registerReceiver(pipActionReceiver, filter);
        }
    }

    private void unregisterPipReceiver() {
        if (pipActionReceiver != null) {
            try { unregisterReceiver(pipActionReceiver); } catch (Exception ignored) {}
            pipActionReceiver = null;
        }
    }

    @Override
    public void onPictureInPictureModeChanged(boolean isInPictureInPictureMode, android.content.res.Configuration newConfig) {
        super.onPictureInPictureModeChanged(isInPictureInPictureMode, newConfig);
        _isInPip = isInPictureInPictureMode;
        WebView webView = getBridge().getWebView();
        if (isInPictureInPictureMode) {
            registerPipReceiver();
            if (webView != null) {
                webView.evaluateJavascript(
                    "document.body.classList.add('in-pip-mode');" +
                    "var vm=document.getElementById('videoModal');if(vm)vm.classList.remove('modal-minimized');" +
                    "void 0;", null);
            }
        } else {
            // EXIT: restore UI
            unregisterPipReceiver();
            if (webView != null) {
                webView.evaluateJavascript(
                    "document.body.classList.remove('in-pip-mode');" +
                    "if(typeof window._updateAndroidPipBounds==='function')setTimeout(window._updateAndroidPipBounds,150);" +
                    "void 0;", null);
            }
        }
    }

    private void exitCustomFullscreenView() {
        runOnUiThread(() -> {
            if (customFullscreenView == null) return;
            try {
                ViewGroup rootContainer = (ViewGroup) getWindow().getDecorView();
                rootContainer.removeView(customFullscreenView);
            } catch (Exception ignored) {}
            customFullscreenView = null;
            if (customFullscreenCallback != null) {
                try { customFullscreenCallback.onCustomViewHidden(); } catch (Exception ignored) {}
                customFullscreenCallback = null;
            }
            if (webViewBackCallback != null) {
                webViewBackCallback.setEnabled(backWasEnabledBeforeFullscreen);
            }
            hideSystemUI();
            WebView webView = getBridge() != null ? getBridge().getWebView() : null;
            if (webView != null) {
                webView.evaluateJavascript(
                    "if(typeof window._syncNativeBackHandler==='function')window._syncNativeBackHandler();" +
                    "if(typeof window._refreshVideoCompositor==='function')setTimeout(window._refreshVideoCompositor,60);" +
                    "void 0;", null);
            }
        });
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        hideSystemUI();
        if (_isInPip) return;
        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView != null) {
            boolean isLandscape = newConfig.orientation == Configuration.ORIENTATION_LANDSCAPE;
            // 150 ms: genug Zeit für den WebView-Layout-Reflow nach der Rotation,
            // aber < 180 ms JS-Debounce → Java feuert zuerst; JS-Fallback überspringt via _lastOrientCallTs.
            webView.postDelayed(() -> {
                if (!isFinishing() && !isDestroyed()) {
                    hideSystemUI();
                    webView.evaluateJavascript(
                        "if(typeof window._onAndroidOrientationChange==='function')window._onAndroidOrientationChange(" + isLandscape + "); void 0;",
                        null
                    );
                }
            }, 150);
        }
    }

    @Override
    public void onDestroy() {
        exitCustomFullscreenView();
        unregisterPipReceiver();
        super.onDestroy();
    }
}
