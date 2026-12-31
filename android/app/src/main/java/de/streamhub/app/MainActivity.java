package de.streamhub.app;

import android.app.DownloadManager;
import android.app.PendingIntent;
import android.app.PictureInPictureParams;
import android.app.RemoteAction;
import android.content.BroadcastReceiver;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.database.Cursor;
import android.graphics.Color;
import android.graphics.drawable.Icon;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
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

    // Native streaming downloader tracking (streams via 64KB buffer directly to Downloads/, zero RAM limit, never stalls in pending queue)
    private final java.util.Map<String, java.util.concurrent.atomic.AtomicBoolean> activeStreamCancelFlags = new java.util.concurrent.ConcurrentHashMap<>();
    private final java.util.Map<String, Uri> completedStreamUris = new java.util.concurrent.ConcurrentHashMap<>();
    private final Handler dlPollHandler = new Handler(Looper.getMainLooper());
    private final java.util.Map<Long, String> activeNativeDownloads = new java.util.concurrent.ConcurrentHashMap<>();
    private final Runnable dlPollRunnable = new Runnable() {
        @Override
        public void run() {
            pollNativeDownloads();
            if (!activeNativeDownloads.isEmpty() && !isFinishing() && !isDestroyed()) {
                dlPollHandler.postDelayed(this, 800);
            }
        }
    };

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

                    // Native Android streaming downloader — writes directly into public Downloads/ via 64 KB buffer
                    // (Zero WebView RAM limit, works for 2GB+ films, live progress & speed, never stalls in STATUS_PENDING)
                    @android.webkit.JavascriptInterface
                    public void startNativeDownload(String reqId, String urlStr, String filename, String mimeType) {
                        final String safeReqId = (reqId != null && !reqId.isEmpty()) ? reqId : ("dl_" + System.currentTimeMillis());
                        final String cleanUrl = urlStr != null ? urlStr.trim() : "";
                        if (!cleanUrl.startsWith("http://") && !cleanUrl.startsWith("https://")) {
                            emitNativeDownloadUpdate(safeReqId, "failed", 0, 0, -1, "Ungültige Download-URL");
                            return;
                        }
                        final String safeName = sanitizeDownloadFilename(filename);
                        final String resolvedMime = (mimeType != null && !mimeType.trim().isEmpty())
                            ? mimeType.trim() : guessMimeType(safeName);

                        java.util.concurrent.atomic.AtomicBoolean cancelled = new java.util.concurrent.atomic.AtomicBoolean(false);
                        activeStreamCancelFlags.put(safeReqId, cancelled);
                        final String taskId = String.valueOf(Math.abs(safeReqId.hashCode() % 100000) + 10000);
                        emitNativeDownloadUpdateStr(safeReqId, "active", 0, 0, safeReqId, "");

                        new Thread(() -> runStreamingDownload(safeReqId, cleanUrl, safeName, resolvedMime, cancelled, Integer.parseInt(taskId)),
                            "StreamHubDL-" + safeReqId).start();
                    }

                    @android.webkit.JavascriptInterface
                    public void cancelNativeDownload(String idOrDmId) {
                        if (idOrDmId == null || idOrDmId.isEmpty()) return;
                        java.util.concurrent.atomic.AtomicBoolean flag = activeStreamCancelFlags.remove(idOrDmId);
                        if (flag != null) {
                            flag.set(true);
                            return;
                        }
                        try {
                            long dmId = Long.parseLong(idOrDmId);
                            activeNativeDownloads.remove(dmId);
                            DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
                            if (dm != null) dm.remove(dmId);
                        } catch (Exception e) {
                            android.util.Log.w("StreamHubDL", "cancel failed: " + e.getMessage());
                        }
                    }

                    @android.webkit.JavascriptInterface
                    public void queryNativeDownload(String reqId, String idOrDmId) {
                        if (reqId != null && activeStreamCancelFlags.containsKey(reqId)) {
                            return; // active thread emits live updates automatically
                        }
                        if (idOrDmId != null && activeStreamCancelFlags.containsKey(idOrDmId)) {
                            return;
                        }
                        try {
                            long dmId = Long.parseLong(idOrDmId);
                            activeNativeDownloads.put(dmId, reqId != null ? reqId : "");
                            dlPollHandler.removeCallbacks(dlPollRunnable);
                            dlPollHandler.post(dlPollRunnable);
                        } catch (Exception e) {
                            emitNativeDownloadUpdateStr(reqId != null ? reqId : "", "failed", 0, 0, "", "Durch Neustart unterbrochen");
                        }
                    }

                    @android.webkit.JavascriptInterface
                    public void openNativeDownload(String idOrDmId) {
                        runOnUiThread(() -> {
                            try {
                                Uri cached = (idOrDmId != null) ? completedStreamUris.get(idOrDmId) : null;
                                if (cached == null && idOrDmId != null && (idOrDmId.startsWith("content://") || idOrDmId.startsWith("file://"))) {
                                    cached = Uri.parse(idOrDmId);
                                }
                                if (cached != null) {
                                    Intent viewIntent = new Intent(Intent.ACTION_VIEW);
                                    viewIntent.setDataAndType(cached, "video/*");
                                    viewIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                                    startActivity(viewIntent);
                                    return;
                                }
                                long dmId = Long.parseLong(idOrDmId);
                                DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
                                Uri fileUri = dm != null ? dm.getUriForDownloadedFile(dmId) : null;
                                if (fileUri != null) {
                                    String mime = dm.getMimeTypeForDownloadedFile(dmId);
                                    Intent viewIntent = new Intent(Intent.ACTION_VIEW);
                                    viewIntent.setDataAndType(fileUri, (mime != null && !mime.isEmpty()) ? mime : "video/*");
                                    viewIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                                    startActivity(viewIntent);
                                    return;
                                }
                            } catch (Exception e) {
                                android.util.Log.w("StreamHubDL", "open file fallback: " + e.getMessage());
                            }
                            openDownloadsFolder();
                        });
                    }

                    @android.webkit.JavascriptInterface
                    public void openDownloadsFolder() {
                        runOnUiThread(() -> {
                            try {
                                Intent i = new Intent(DownloadManager.ACTION_VIEW_DOWNLOADS);
                                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                                startActivity(i);
                            } catch (Exception e) {
                                android.util.Log.w("StreamHubDL", "openDownloadsFolder failed: " + e.getMessage());
                            }
                        });
                    }

                    // CORS-free native HTTP GET with an optional custom header (e.g. ZDF Api-Auth Bearer token)
                    @android.webkit.JavascriptInterface
                    public void fetchUrlWithHeader(String reqId, String urlStr, String userAgent, String headerName, String headerValue) {
                        String defaultUa = "StreamHub/3.1.4";
                        try {
                            String vn = getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
                            if (vn != null && !vn.isEmpty()) defaultUa = "StreamHub/" + vn;
                        } catch (Exception ignored) {}
                        final String ua = (userAgent != null && !userAgent.isEmpty()) ? userAgent : defaultUa;
                        final String safeId = (reqId != null ? reqId : "").replace("'", "");
                        new Thread(() -> {
                            HttpURLConnection conn = null;
                            try {
                                URL u = new URL(urlStr);
                                conn = (HttpURLConnection) u.openConnection();
                                conn.setInstanceFollowRedirects(true);
                                conn.setConnectTimeout(7000);
                                conn.setReadTimeout(12000);
                                conn.setRequestProperty("User-Agent", ua);
                                if (headerName != null && !headerName.isEmpty() && headerValue != null) {
                                    conn.setRequestProperty(headerName, headerValue);
                                }
                                int code = conn.getResponseCode();
                                if (code >= 200 && code < 300) {
                                    java.io.ByteArrayOutputStream baos = new java.io.ByteArrayOutputStream();
                                    try (InputStream is = conn.getInputStream()) {
                                        byte[] buf = new byte[4096];
                                        int len;
                                        while ((len = is.read(buf)) != -1) baos.write(buf, 0, len);
                                    }
                                    String b64 = android.util.Base64.encodeToString(baos.toByteArray(), android.util.Base64.NO_WRAP);
                                    runOnUiThread(() -> {
                                        WebView wv = getBridge().getWebView();
                                        if (wv != null) wv.evaluateJavascript(
                                            "window._onNativeFetch && window._onNativeFetch('" + safeId + "', true, '" + b64 + "')", null);
                                    });
                                } else {
                                    runOnUiThread(() -> {
                                        WebView wv = getBridge().getWebView();
                                        if (wv != null) wv.evaluateJavascript(
                                            "window._onNativeFetch && window._onNativeFetch('" + safeId + "', false, '')", null);
                                    });
                                }
                            } catch (Exception e) {
                                runOnUiThread(() -> {
                                    WebView wv = getBridge().getWebView();
                                    if (wv != null) wv.evaluateJavascript(
                                        "window._onNativeFetch && window._onNativeFetch('" + safeId + "', false, '')", null);
                                });
                            } finally {
                                if (conn != null) conn.disconnect();
                            }
                        }).start();
                    }

                    // Native InnerTube stream resolver (uses ANDROID_VR client — returns real direct progressive MP4 URLs!)
                    @android.webkit.JavascriptInterface
                    public void resolveYoutubeStream(String reqId, String videoId) {
                        final String safeId = (reqId != null ? reqId : "").replace("'", "");
                        final String cleanVid = videoId != null ? videoId.trim() : "";
                        new Thread(() -> {
                            String outJson = null;
                            String[][] clients = {
                                { "ANDROID_VR", "1.60.19", "com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip", "32" },
                                { "ANDROID",    "19.44.38", "com.google.android.youtube/19.44.38 (Linux; U; Android 14) gzip", "34" }
                            };
                            for (String[] cl : clients) {
                                try {
                                    org.json.JSONObject clientObj = new org.json.JSONObject();
                                    clientObj.put("clientName", cl[0]);
                                    clientObj.put("clientVersion", cl[1]);
                                    clientObj.put("hl", "de");
                                    clientObj.put("gl", "DE");
                                    if (!cl[3].isEmpty()) clientObj.put("androidSdkVersion", Integer.parseInt(cl[3]));
                                    org.json.JSONObject ctxObj = new org.json.JSONObject();
                                    ctxObj.put("client", clientObj);
                                    org.json.JSONObject bodyObj = new org.json.JSONObject();
                                    bodyObj.put("context", ctxObj);
                                    bodyObj.put("videoId", cleanVid);

                                    HttpURLConnection conn = null;
                                    try {
                                        conn = (HttpURLConnection) new URL("https://www.youtube.com/youtubei/v1/player?prettyPrint=false").openConnection();
                                        conn.setRequestMethod("POST");
                                        conn.setDoOutput(true);
                                        conn.setConnectTimeout(8000);
                                        conn.setReadTimeout(12000);
                                        conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
                                        conn.setRequestProperty("User-Agent", cl[2]);
                                        byte[] payload = bodyObj.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8);
                                        conn.setFixedLengthStreamingMode(payload.length);
                                        try (java.io.OutputStream os = conn.getOutputStream()) { os.write(payload); }
                                        int statusCode = conn.getResponseCode();
                                        if (statusCode >= 200 && statusCode < 300) {
                                            java.io.ByteArrayOutputStream baos = new java.io.ByteArrayOutputStream();
                                            try (InputStream is = conn.getInputStream()) {
                                                byte[] buf = new byte[8192];
                                                int len;
                                                while ((len = is.read(buf)) != -1) baos.write(buf, 0, len);
                                            }
                                            org.json.JSONObject root = new org.json.JSONObject(baos.toString("UTF-8"));
                                            org.json.JSONObject sd = root.optJSONObject("streamingData");
                                            org.json.JSONArray formats = sd != null ? sd.optJSONArray("formats") : null;
                                            String bestUrl = "";
                                            int bestHeight = -1;
                                            if (formats != null) {
                                                for (int i = 0; i < formats.length(); i++) {
                                                    org.json.JSONObject f = formats.optJSONObject(i);
                                                    if (f == null) continue;
                                                    String u = f.optString("url", "");
                                                    String mime = f.optString("mimeType", "");
                                                    int h = f.optInt("height", 0);
                                                    if (!u.isEmpty() && mime.contains("video/mp4") && h >= bestHeight) {
                                                        bestHeight = h;
                                                        bestUrl = u;
                                                    }
                                                }
                                            }
                                            if (!bestUrl.isEmpty()) {
                                                org.json.JSONObject vd = root.optJSONObject("videoDetails");
                                                org.json.JSONObject res = new org.json.JSONObject();
                                                res.put("title", vd != null ? vd.optString("title", "YouTube Video") : "YouTube Video");
                                                res.put("channel", vd != null ? vd.optString("author", "YouTube") : "YouTube");
                                                res.put("duration", vd != null ? vd.optInt("lengthSeconds", 0) : 0);
                                                res.put("url_video", bestUrl);
                                                res.put("url_video_hd", bestUrl);
                                                res.put("url_video_low", bestUrl);
                                                outJson = res.toString();
                                                android.util.Log.d("StreamHubYT", "Resolved " + cleanVid + " via " + cl[0] + " (" + bestHeight + "p)");
                                                break;
                                            } else {
                                                org.json.JSONObject ps = root.optJSONObject("playabilityStatus");
                                                android.util.Log.w("StreamHubYT", cl[0] + " no direct mp4 for " + cleanVid + " status=" + (ps != null ? ps.optString("status") : "?"));
                                            }
                                        } else {
                                            android.util.Log.w("StreamHubYT", cl[0] + " HTTP " + statusCode + " for " + cleanVid);
                                        }
                                    } finally {
                                        if (conn != null) conn.disconnect();
                                    }
                                } catch (Exception e) {
                                    android.util.Log.w("StreamHubYT", "resolve " + cl[0] + " failed: " + e.getMessage());
                                }
                            }
                            if (outJson != null) {
                                String b64 = android.util.Base64.encodeToString(
                                    outJson.getBytes(java.nio.charset.StandardCharsets.UTF_8), android.util.Base64.NO_WRAP);
                                runOnUiThread(() -> {
                                    WebView wv = getBridge().getWebView();
                                    if (wv != null) wv.evaluateJavascript(
                                        "window._onNativeFetch && window._onNativeFetch('" + safeId + "', true, '" + b64 + "')", null);
                                });
                            } else {
                                runOnUiThread(() -> {
                                    WebView wv = getBridge().getWebView();
                                    if (wv != null) wv.evaluateJavascript(
                                        "window._onNativeFetch && window._onNativeFetch('" + safeId + "', false, '')", null);
                                });
                            }
                        }).start();
                    }

                    // CORS-free native HTTP GET helper for EPG JSON (F-Droid safe)
                    // userAgent ist optional — wird von JS übergeben (z.B. TVSpielfilm-UA)
                    @android.webkit.JavascriptInterface
                    public void fetchUrl(String reqId, String urlStr, String userAgent) {
                        String defaultUa = "StreamHub/3.1.4";
                        try {
                            String vn = getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
                            if (vn != null && !vn.isEmpty()) defaultUa = "StreamHub/" + vn;
                        } catch (Exception ignored) {}
                        final String ua = (userAgent != null && !userAgent.isEmpty())
                            ? userAgent : defaultUa;
                        new Thread(() -> {
                            HttpURLConnection conn = null;
                            try {
                                String currentUrl = urlStr;
                                for (int redirects = 0; redirects < 5; redirects++) {
                                    URL u = new URL(currentUrl);
                                    conn = (HttpURLConnection) u.openConnection();
                                    conn.setInstanceFollowRedirects(true);
                                    conn.setConnectTimeout(6000);
                                    conn.setReadTimeout(10000);
                                    conn.setRequestProperty("User-Agent", ua);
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
                                int code = conn.getResponseCode();
                                if (code >= 200 && code < 300) {
                                    java.io.ByteArrayOutputStream baos = new java.io.ByteArrayOutputStream();
                                    try (InputStream is = conn.getInputStream()) {
                                        byte[] buf = new byte[4096];
                                        int len;
                                        while ((len = is.read(buf)) != -1) baos.write(buf, 0, len);
                                    }
                                    String body = baos.toString("UTF-8");
                                    String b64 = android.util.Base64.encodeToString(body.getBytes("UTF-8"), android.util.Base64.NO_WRAP);
                                    String safeId = reqId.replace("'", "");
                                    runOnUiThread(() -> {
                                        WebView wv = getBridge().getWebView();
                                        if (wv != null) wv.evaluateJavascript(
                                            "window._onNativeFetch && window._onNativeFetch('" + safeId + "', true, '" + b64 + "')", null);
                                    });
                                } else {
                                    String safeId = reqId.replace("'", "");
                                    runOnUiThread(() -> {
                                        WebView wv = getBridge().getWebView();
                                        if (wv != null) wv.evaluateJavascript(
                                            "window._onNativeFetch && window._onNativeFetch('" + safeId + "', false, '')", null);
                                    });
                                }
                            } catch (Exception e) {
                                String safeId = reqId.replace("'", "");
                                runOnUiThread(() -> {
                                    WebView wv = getBridge().getWebView();
                                    if (wv != null) wv.evaluateJavascript(
                                        "window._onNativeFetch && window._onNativeFetch('" + safeId + "', false, '')", null);
                                });
                            } finally {
                                if (conn != null) conn.disconnect();
                            }
                        }).start();
                    }

                    // Native Android Push-/System-Benachrichtigung bei neuem GitHub-Release
                    @android.webkit.JavascriptInterface
                    public void showUpdateNotification(String title, String body, String url) {
                        runOnUiThread(() -> {
                            try {
                                String channelId = "streamhub_updates";
                                android.app.NotificationManager nm = (android.app.NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                                if (nm == null) return;
                                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                                    android.app.NotificationChannel ch = new android.app.NotificationChannel(
                                        channelId,
                                        "StreamHub Updates",
                                        android.app.NotificationManager.IMPORTANCE_DEFAULT
                                    );
                                    ch.setDescription("Benachrichtigungen über neue StreamHub-Versionen");
                                    nm.createNotificationChannel(ch);
                                }
                                Intent viewIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(url != null && !url.isEmpty() ? url : "https://github.com/brawllaunchchannel22/streamhub/releases/latest"));
                                viewIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                                int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
                                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) piFlags |= PendingIntent.FLAG_IMMUTABLE;
                                PendingIntent pi = PendingIntent.getActivity(MainActivity.this, 9912, viewIntent, piFlags);

                                android.app.Notification.Builder nb = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                                    ? new android.app.Notification.Builder(MainActivity.this, channelId)
                                    : new android.app.Notification.Builder(MainActivity.this);
                                nb.setSmallIcon(android.R.drawable.stat_sys_download_done)
                                    .setContentTitle(title != null ? title : "StreamHub Update verfügbar")
                                    .setContentText(body != null ? body : "Tippen zum Herunterladen")
                                    .setContentIntent(pi)
                                    .setAutoCancel(true);
                                nm.notify(9912, nb.build());
                            } catch (Exception e) {
                                android.util.Log.w("StreamHubUpdate", "Notification error: " + e.getMessage());
                            }
                        });
                    }

                    // CORS-free native YouTube search & playlist parser via InnerTube JSON API
                    // (zero consent wall, tiny response, works reliably on EU mobile/WiFi IPs)
                    @android.webkit.JavascriptInterface
                    public void fetchYoutubeParsed(String reqId, String mode, String queryOrId, String acceptLang) {
                        final String safeId = reqId.replace("'", "");
                        final String rawInput = queryOrId == null ? "" : queryOrId.trim();
                        final String lang = (acceptLang != null && !acceptLang.isEmpty())
                            ? acceptLang : "de-DE,de;q=0.9,en-US;q=0.8,en;q=0.7";
                        final String hl = lang.length() >= 2 ? lang.substring(0, 2).toLowerCase() : "de";
                        final String gl = "en".equals(hl) ? "US" : hl.toUpperCase();
                        new Thread(() -> {
                            String outJson = null;
                            try {
                                // 1) Primary: InnerTube JSON API (fast, no consent redirect)
                                String apiUrl = "playlist".equals(mode)
                                    ? "https://www.youtube.com/youtubei/v1/browse?prettyPrint=false"
                                    : "https://www.youtube.com/youtubei/v1/search?prettyPrint=false";
                                org.json.JSONObject clientObj = new org.json.JSONObject();
                                clientObj.put("clientName", "WEB");
                                clientObj.put("clientVersion", "2.20250312.04.00");
                                clientObj.put("hl", hl);
                                clientObj.put("gl", gl);
                                org.json.JSONObject ctxObj = new org.json.JSONObject();
                                ctxObj.put("client", clientObj);
                                org.json.JSONObject bodyObj = new org.json.JSONObject();
                                bodyObj.put("context", ctxObj);
                                String cleanPlId = rawInput.startsWith("VL") ? rawInput.substring(2) : rawInput;
                                if ("playlist".equals(mode)) {
                                    bodyObj.put("browseId", "VL" + cleanPlId);
                                } else {
                                    bodyObj.put("query", rawInput);
                                }

                                org.json.JSONObject root = ytPostJson(apiUrl, bodyObj.toString(), lang);
                                if (root != null) {
                                    if ("playlist".equals(mode)) {
                                        org.json.JSONArray vids = new org.json.JSONArray();
                                        java.util.HashSet<String> seen = new java.util.HashSet<>();
                                        ytWalkPlaylist(root, cleanPlId, vids, seen);
                                        android.util.Log.d("StreamHubYT", "InnerTube playlist " + cleanPlId + " -> " + vids.length() + " videos");
                                        if (vids.length() > 0) outJson = vids.toString();
                                    } else {
                                        org.json.JSONArray vids = new org.json.JSONArray();
                                        org.json.JSONArray pls = new org.json.JSONArray();
                                        java.util.HashSet<String> seenV = new java.util.HashSet<>();
                                        java.util.HashSet<String> seenP = new java.util.HashSet<>();
                                        ytWalkSearch(root, vids, pls, seenV, seenP);
                                        android.util.Log.d("StreamHubYT", "InnerTube search '" + rawInput + "' -> " + vids.length() + "v " + pls.length() + "p");
                                        if (vids.length() > 0 || pls.length() > 0) {
                                            org.json.JSONObject res = new org.json.JSONObject();
                                            res.put("videos", vids);
                                            res.put("playlists", pls);
                                            outJson = res.toString();
                                        }
                                    }
                                }

                                // 2) Fallback: HTML fetch with EU consent cookie if InnerTube returned empty
                                if (outJson == null) {
                                    String encoded = java.net.URLEncoder.encode(cleanPlId, "UTF-8");
                                    String urlStr = "playlist".equals(mode)
                                        ? "https://www.youtube.com/playlist?list=" + encoded
                                        : "https://www.youtube.com/results?search_query=" + java.net.URLEncoder.encode(rawInput, "UTF-8");
                                    HttpURLConnection conn = null;
                                    try {
                                        conn = (HttpURLConnection) new URL(urlStr).openConnection();
                                        conn.setInstanceFollowRedirects(true);
                                        conn.setConnectTimeout(8000);
                                        conn.setReadTimeout(12000);
                                        conn.setRequestProperty("User-Agent",
                                            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36");
                                        conn.setRequestProperty("Accept-Language", lang);
                                        conn.setRequestProperty("Cookie", "CONSENT=YES+cb; SOCS=CAESEwgDEgk0ODE3Nzk3MjQaAmRlIAEaBgiA_LyaBg");
                                        int code = conn.getResponseCode();
                                        if (code >= 200 && code < 300) {
                                            java.io.ByteArrayOutputStream baos = new java.io.ByteArrayOutputStream();
                                            try (InputStream is = conn.getInputStream()) {
                                                byte[] buf = new byte[8192];
                                                int len;
                                                while ((len = is.read(buf)) != -1) baos.write(buf, 0, len);
                                            }
                                            String html = baos.toString("UTF-8");
                                            String marker = "var ytInitialData = ";
                                            int start = html.indexOf(marker);
                                            if (start != -1) {
                                                start += marker.length();
                                                int end = html.indexOf(";</script>", start);
                                                if (end != -1) {
                                                    org.json.JSONObject htmlRoot = new org.json.JSONObject(html.substring(start, end));
                                                    if ("playlist".equals(mode)) {
                                                        org.json.JSONArray vids = new org.json.JSONArray();
                                                        java.util.HashSet<String> seen = new java.util.HashSet<>();
                                                        ytWalkPlaylist(htmlRoot, cleanPlId, vids, seen);
                                                        outJson = vids.toString();
                                                        android.util.Log.d("StreamHubYT", "HTML playlist " + cleanPlId + " -> " + vids.length() + " videos");
                                                    } else {
                                                        org.json.JSONArray vids = new org.json.JSONArray();
                                                        org.json.JSONArray pls = new org.json.JSONArray();
                                                        java.util.HashSet<String> seenV = new java.util.HashSet<>();
                                                        java.util.HashSet<String> seenP = new java.util.HashSet<>();
                                                        ytWalkSearch(htmlRoot, vids, pls, seenV, seenP);
                                                        org.json.JSONObject res = new org.json.JSONObject();
                                                        res.put("videos", vids);
                                                        res.put("playlists", pls);
                                                        outJson = res.toString();
                                                        android.util.Log.d("StreamHubYT", "HTML search '" + rawInput + "' -> " + vids.length() + "v " + pls.length() + "p");
                                                    }
                                                }
                                            }
                                        }
                                    } finally {
                                        if (conn != null) conn.disconnect();
                                    }
                                }

                                if (outJson != null) {
                                    String b64 = android.util.Base64.encodeToString(
                                        outJson.getBytes("UTF-8"), android.util.Base64.NO_WRAP);
                                    runOnUiThread(() -> {
                                        WebView wv = getBridge().getWebView();
                                        if (wv != null) wv.evaluateJavascript(
                                            "window._onNativeFetch && window._onNativeFetch('" + safeId + "', true, '" + b64 + "')", null);
                                    });
                                    return;
                                }
                            } catch (Exception e) {
                                android.util.Log.e("StreamHubYT", mode + " error: " + e.getMessage());
                            }
                            runOnUiThread(() -> {
                                WebView wv = getBridge().getWebView();
                                if (wv != null) wv.evaluateJavascript(
                                    "window._onNativeFetch && window._onNativeFetch('" + safeId + "', false, '')", null);
                            });
                        }).start();
                    }
                }, "AndroidNativeTheme");
            }
        });

        hideSystemUI();
    }

    private static org.json.JSONObject ytPostJson(String urlStr, String jsonBody, String acceptLang) {
        HttpURLConnection conn = null;
        try {
            conn = (HttpURLConnection) new URL(urlStr).openConnection();
            conn.setRequestMethod("POST");
            conn.setDoOutput(true);
            conn.setInstanceFollowRedirects(true);
            conn.setConnectTimeout(8000);
            conn.setReadTimeout(12000);
            conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
            conn.setRequestProperty("User-Agent",
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36");
            conn.setRequestProperty("Accept-Language", acceptLang);
            conn.setRequestProperty("Origin", "https://www.youtube.com");
            conn.setRequestProperty("Referer", "https://www.youtube.com/");
            byte[] payload = jsonBody.getBytes("UTF-8");
            conn.setFixedLengthStreamingMode(payload.length);
            try (java.io.OutputStream os = conn.getOutputStream()) {
                os.write(payload);
            }
            int code = conn.getResponseCode();
            if (code >= 200 && code < 300) {
                java.io.ByteArrayOutputStream baos = new java.io.ByteArrayOutputStream();
                try (InputStream is = conn.getInputStream()) {
                    byte[] buf = new byte[8192];
                    int len;
                    while ((len = is.read(buf)) != -1) baos.write(buf, 0, len);
                }
                return new org.json.JSONObject(baos.toString("UTF-8"));
            }
            android.util.Log.w("StreamHubYT", "InnerTube HTTP " + code + " for " + urlStr);
        } catch (Exception e) {
            android.util.Log.w("StreamHubYT", "InnerTube err: " + e.getMessage());
        } finally {
            if (conn != null) conn.disconnect();
        }
        return null;
    }

    private static String ytExtractText(Object obj) {
        if (obj == null) return "";
        if (obj instanceof String) return (String) obj;
        if (obj instanceof org.json.JSONObject) {
            org.json.JSONObject jo = (org.json.JSONObject) obj;
            if (jo.has("content") && !jo.isNull("content")) return jo.optString("content", "");
            if (jo.has("simpleText") && !jo.isNull("simpleText")) return jo.optString("simpleText", "");
            org.json.JSONArray runs = jo.optJSONArray("runs");
            if (runs != null) {
                StringBuilder sb = new StringBuilder();
                for (int i = 0; i < runs.length(); i++) {
                    org.json.JSONObject r = runs.optJSONObject(i);
                    if (r != null) sb.append(r.optString("text", ""));
                }
                return sb.toString();
            }
        }
        return "";
    }

    private static void ytWalkSearch(Object node, org.json.JSONArray vids, org.json.JSONArray pls,
                                     java.util.HashSet<String> seenV, java.util.HashSet<String> seenP) {
        if (node == null || (vids.length() >= 24 && pls.length() >= 12)) return;
        if (node instanceof org.json.JSONArray) {
            org.json.JSONArray arr = (org.json.JSONArray) node;
            for (int i = 0; i < arr.length(); i++) ytWalkSearch(arr.opt(i), vids, pls, seenV, seenP);
            return;
        }
        if (!(node instanceof org.json.JSONObject)) return;
        org.json.JSONObject jo = (org.json.JSONObject) node;
        try {
            org.json.JSONObject vr = jo.optJSONObject("videoRenderer");
            if (vr != null && vids.length() < 24) {
                String vid = vr.optString("videoId", "");
                if (vid.length() == 11 && seenV.add(vid)) {
                    org.json.JSONObject item = new org.json.JSONObject();
                    item.put("type", "video");
                    item.put("videoId", vid);
                    String vTitle = ytExtractText(vr.opt("title"));
                    String vChan = ytExtractText(vr.opt("ownerText"));
                    item.put("title", vTitle.isEmpty() ? "YouTube Video" : vTitle);
                    item.put("channel", vChan.isEmpty() ? "YouTube" : vChan);
                    item.put("duration", ytExtractText(vr.opt("lengthText")));
                    item.put("views", ytExtractText(vr.opt("shortViewCountText")));
                    item.put("thumbnail", "https://i.ytimg.com/vi/" + vid + "/hqdefault.jpg");
                    item.put("url", "https://www.youtube.com/watch?v=" + vid);
                    vids.put(item);
                }
            }
            org.json.JSONObject pr = jo.optJSONObject("playlistRenderer");
            if (pr != null && pls.length() < 12) {
                String pid = pr.optString("playlistId", "");
                if (!pid.isEmpty() && seenP.add(pid)) {
                    String thumb = "";
                    org.json.JSONArray thumbsArr = pr.optJSONArray("thumbnails");
                    if (thumbsArr != null && thumbsArr.length() > 0) {
                        org.json.JSONObject t0 = thumbsArr.optJSONObject(0);
                        org.json.JSONArray ts = t0 != null ? t0.optJSONArray("thumbnails") : null;
                        if (ts != null && ts.length() > 0) thumb = ts.optJSONObject(ts.length() - 1).optString("url", "");
                    }
                    org.json.JSONObject item = new org.json.JSONObject();
                    item.put("type", "playlist");
                    item.put("playlistId", pid);
                    String pTitle = ytExtractText(pr.opt("title"));
                    String ch = ytExtractText(pr.opt("longBylineText"));
                    if (ch.isEmpty()) ch = ytExtractText(pr.opt("shortBylineText"));
                    item.put("title", pTitle.isEmpty() ? "Playlist" : pTitle);
                    item.put("channel", ch.isEmpty() ? "YouTube" : ch);
                    item.put("videoCount", pr.optString("videoCount", ""));
                    item.put("thumbnail", thumb);
                    item.put("url", "https://www.youtube.com/playlist?list=" + pid);
                    pls.put(item);
                }
            }
            org.json.JSONObject lm = jo.optJSONObject("lockupViewModel");
            if (lm != null && pls.length() < 12 && "LOCKUP_CONTENT_TYPE_PLAYLIST".equals(lm.optString("contentType", ""))) {
                String pid = lm.optString("contentId", "");
                if (!pid.isEmpty() && seenP.add(pid)) {
                    org.json.JSONObject metaVM = lm.optJSONObject("metadata") != null
                        ? lm.optJSONObject("metadata").optJSONObject("lockupMetadataViewModel") : null;
                    String title = metaVM != null ? ytExtractText(metaVM.opt("title")) : "Playlist";
                    String channel = "YouTube";
                    if (metaVM != null && metaVM.optJSONObject("metadata") != null) {
                        org.json.JSONObject cm = metaVM.optJSONObject("metadata").optJSONObject("contentMetadataViewModel");
                        org.json.JSONArray rows = cm != null ? cm.optJSONArray("metadataRows") : null;
                        if (rows != null && rows.length() > 0) {
                            org.json.JSONArray parts = rows.optJSONObject(0).optJSONArray("metadataParts");
                            if (parts != null && parts.length() > 0) {
                                String c = ytExtractText(parts.optJSONObject(0).opt("text"));
                                if (!c.isEmpty()) channel = c;
                            }
                        }
                    }
                    String thumb = "";
                    String videoCount = "";
                    org.json.JSONObject ci = lm.optJSONObject("contentImage");
                    org.json.JSONObject ctv = ci != null ? ci.optJSONObject("collectionThumbnailViewModel") : null;
                    org.json.JSONObject pt = ctv != null ? ctv.optJSONObject("primaryThumbnail") : null;
                    org.json.JSONObject tvm = pt != null ? pt.optJSONObject("thumbnailViewModel") : null;
                    if (tvm != null) {
                        org.json.JSONObject img = tvm.optJSONObject("image");
                        org.json.JSONArray srcs = img != null ? img.optJSONArray("sources") : null;
                        if (srcs != null && srcs.length() > 0) thumb = srcs.optJSONObject(srcs.length() - 1).optString("url", "");
                        org.json.JSONArray ovs = tvm.optJSONArray("overlays");
                        if (ovs != null) {
                            for (int i = 0; i < ovs.length(); i++) {
                                org.json.JSONObject ob = ovs.optJSONObject(i).optJSONObject("thumbnailOverlayBadgeViewModel");
                                org.json.JSONArray bs = ob != null ? ob.optJSONArray("thumbnailBadges") : null;
                                if (bs != null && bs.length() > 0) {
                                    org.json.JSONObject b = bs.optJSONObject(0).optJSONObject("thumbnailBadgeViewModel");
                                    if (b != null && !b.optString("text", "").isEmpty()) { videoCount = b.optString("text"); break; }
                                }
                            }
                        }
                    }
                    org.json.JSONObject item = new org.json.JSONObject();
                    item.put("type", "playlist");
                    item.put("playlistId", pid);
                    item.put("title", title.isEmpty() ? "Playlist" : title);
                    item.put("channel", channel);
                    item.put("videoCount", videoCount);
                    item.put("thumbnail", thumb);
                    item.put("url", "https://www.youtube.com/playlist?list=" + pid);
                    pls.put(item);
                }
            }
        } catch (Exception ignored) {}
        java.util.Iterator<String> keys = jo.keys();
        while (keys.hasNext()) {
            ytWalkSearch(jo.opt(keys.next()), vids, pls, seenV, seenP);
        }
    }

    private static void ytWalkPlaylist(Object node, String playlistId,
                                       org.json.JSONArray vids, java.util.HashSet<String> seen) {
        if (node == null || vids.length() >= 100) return;
        if (node instanceof org.json.JSONArray) {
            org.json.JSONArray arr = (org.json.JSONArray) node;
            for (int i = 0; i < arr.length(); i++) ytWalkPlaylist(arr.opt(i), playlistId, vids, seen);
            return;
        }
        if (!(node instanceof org.json.JSONObject)) return;
        org.json.JSONObject jo = (org.json.JSONObject) node;
        try {
            org.json.JSONObject lm = jo.optJSONObject("lockupViewModel");
            if (lm != null) {
                String vid = lm.optString("contentId", "");
                String ct = lm.optString("contentType", "");
                if (vid.length() == 11 && (ct.isEmpty() || "LOCKUP_CONTENT_TYPE_VIDEO".equals(ct)) && seen.add(vid)) {
                    org.json.JSONObject metaVM = lm.optJSONObject("metadata") != null
                        ? lm.optJSONObject("metadata").optJSONObject("lockupMetadataViewModel") : null;
                    String title = metaVM != null ? ytExtractText(metaVM.opt("title")) : "Video";
                    String channel = "YouTube";
                    String views = "";
                    if (metaVM != null && metaVM.optJSONObject("metadata") != null) {
                        org.json.JSONObject cm = metaVM.optJSONObject("metadata").optJSONObject("contentMetadataViewModel");
                        org.json.JSONArray rows = cm != null ? cm.optJSONArray("metadataRows") : null;
                        if (rows != null && rows.length() > 0) {
                            org.json.JSONArray p0 = rows.optJSONObject(0).optJSONArray("metadataParts");
                            if (p0 != null && p0.length() > 0) {
                                String c = ytExtractText(p0.optJSONObject(0).opt("text"));
                                if (!c.isEmpty()) channel = c;
                            }
                            if (rows.length() > 1) {
                                org.json.JSONArray p1 = rows.optJSONObject(1).optJSONArray("metadataParts");
                                if (p1 != null && p1.length() > 0) views = ytExtractText(p1.optJSONObject(0).opt("text"));
                            }
                        }
                    }
                    String duration = "";
                    org.json.JSONObject ci = lm.optJSONObject("contentImage");
                    org.json.JSONObject tvm = ci != null ? ci.optJSONObject("thumbnailViewModel") : null;
                    org.json.JSONArray ovs = tvm != null ? tvm.optJSONArray("overlays") : null;
                    if (ovs != null) {
                        for (int i = 0; i < ovs.length(); i++) {
                            org.json.JSONObject btm = ovs.optJSONObject(i).optJSONObject("thumbnailBottomOverlayViewModel");
                            org.json.JSONArray bs = btm != null ? btm.optJSONArray("badges") : null;
                            if (bs != null && bs.length() > 0) {
                                org.json.JSONObject b = bs.optJSONObject(0).optJSONObject("thumbnailBadgeViewModel");
                                if (b != null && !b.optString("text", "").isEmpty()) { duration = b.optString("text"); break; }
                            }
                        }
                    }
                    org.json.JSONObject item = new org.json.JSONObject();
                    item.put("type", "video");
                    item.put("videoId", vid);
                    item.put("title", title.isEmpty() ? "Video" : title);
                    item.put("channel", channel);
                    item.put("duration", duration);
                    item.put("views", views);
                    item.put("thumbnail", "https://i.ytimg.com/vi/" + vid + "/hqdefault.jpg");
                    item.put("url", "https://www.youtube.com/watch?v=" + vid + "&list=" + playlistId);
                    vids.put(item);
                    return;
                }
            }
            org.json.JSONObject pv = jo.optJSONObject("playlistVideoRenderer");
            if (pv == null) pv = jo.optJSONObject("playlistPanelVideoRenderer");
            if (pv != null) {
                String vid = pv.optString("videoId", "");
                if (vid.length() == 11 && seen.add(vid)) {
                    org.json.JSONObject item = new org.json.JSONObject();
                    item.put("type", "video");
                    item.put("videoId", vid);
                    String pvt = ytExtractText(pv.opt("title"));
                    String pvc = ytExtractText(pv.opt("shortBylineText"));
                    item.put("title", pvt.isEmpty() ? "Video" : pvt);
                    item.put("channel", pvc.isEmpty() ? "YouTube" : pvc);
                    item.put("duration", ytExtractText(pv.opt("lengthText")));
                    item.put("views", "");
                    item.put("thumbnail", "https://i.ytimg.com/vi/" + vid + "/hqdefault.jpg");
                    item.put("url", "https://www.youtube.com/watch?v=" + vid + "&list=" + playlistId);
                    vids.put(item);
                    return;
                }
            }
        } catch (Exception ignored) {}
        java.util.Iterator<String> keys = jo.keys();
        while (keys.hasNext()) {
            ytWalkPlaylist(jo.opt(keys.next()), playlistId, vids, seen);
        }
    }

    private static String sanitizeDownloadFilename(String raw) {
        String s = (raw == null ? "" : raw.trim())
            .replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]+", "-")
            .replaceAll("^\\.+", "")
            .trim();
        if (s.isEmpty()) s = "video.mp4";
        if (s.length() > 120) {
            int dot = s.lastIndexOf('.');
            if (dot > 0 && s.length() - dot <= 5) {
                String ext = s.substring(dot);
                s = s.substring(0, 120 - ext.length()) + ext;
            } else {
                s = s.substring(0, 120);
            }
        }
        return s;
    }

    private static String guessMimeType(String filename) {
        String lower = filename == null ? "" : filename.toLowerCase(java.util.Locale.ROOT);
        if (lower.endsWith(".mp4") || lower.endsWith(".m4v")) return "video/mp4";
        if (lower.endsWith(".webm")) return "video/webm";
        if (lower.endsWith(".mkv")) return "video/x-matroska";
        if (lower.endsWith(".mp3")) return "audio/mpeg";
        if (lower.endsWith(".m4a")) return "audio/mp4";
        if (lower.endsWith(".srt")) return "application/x-subrip";
        if (lower.endsWith(".vtt")) return "text/vtt";
        return "application/octet-stream";
    }

    private static String downloadFailureMessage(int reason) {
        switch (reason) {
            case DownloadManager.ERROR_CANNOT_RESUME: return "Download kann nicht fortgesetzt werden";
            case DownloadManager.ERROR_DEVICE_NOT_FOUND: return "Speicher nicht gefunden";
            case DownloadManager.ERROR_FILE_ALREADY_EXISTS: return "Datei existiert bereits";
            case DownloadManager.ERROR_FILE_ERROR: return "Dateisystemfehler";
            case DownloadManager.ERROR_HTTP_DATA_ERROR: return "HTTP-Datenübertragungsfehler";
            case DownloadManager.ERROR_INSUFFICIENT_SPACE: return "Nicht genügend Speicherplatz";
            case DownloadManager.ERROR_TOO_MANY_REDIRECTS: return "Zu viele Weiterleitungen";
            case DownloadManager.ERROR_UNHANDLED_HTTP_CODE: return "Server-Fehler";
            case DownloadManager.ERROR_UNKNOWN:
            default:
                return reason >= 400 && reason < 600 ? ("HTTP " + reason) : "Download fehlgeschlagen";
        }
    }

    private void emitNativeDownloadUpdateStr(String reqId, String status, long loaded, long total, String refId, String extra) {
        final String js = "window._onNativeDownloadUpdate && window._onNativeDownloadUpdate("
            + org.json.JSONObject.quote(reqId != null ? reqId : "") + ","
            + org.json.JSONObject.quote(status != null ? status : "failed") + ","
            + loaded + ","
            + total + ","
            + org.json.JSONObject.quote(refId != null ? refId : "") + ","
            + org.json.JSONObject.quote(extra != null ? extra : "")
            + ");";
        runOnUiThread(() -> {
            WebView wv = getBridge() != null ? getBridge().getWebView() : null;
            if (wv != null) wv.evaluateJavascript(js, null);
        });
    }

    private void emitNativeDownloadUpdate(String reqId, String status, long loaded, long total, long dmId, String extra) {
        emitNativeDownloadUpdateStr(reqId, status, loaded, total, dmId > 0 ? String.valueOf(dmId) : "", extra);
    }

    private void updateDownloadNotification(int notifId, String title, String text, int pct, boolean ongoing, Uri openUri, String mime) {
        try {
            String channelId = "streamhub_downloads";
            android.app.NotificationManager nm = (android.app.NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                android.app.NotificationChannel ch = new android.app.NotificationChannel(
                    channelId, "StreamHub Downloads", android.app.NotificationManager.IMPORTANCE_LOW);
                ch.setDescription("Fortschritt und Abschluss von Video-Downloads");
                nm.createNotificationChannel(ch);
            }
            Intent clickIntent = openUri != null
                ? new Intent(Intent.ACTION_VIEW).setDataAndType(openUri, mime != null ? mime : "video/*")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK)
                : new Intent(DownloadManager.ACTION_VIEW_DOWNLOADS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            int piFlags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
            PendingIntent pi = PendingIntent.getActivity(this, notifId, clickIntent, piFlags);

            android.app.Notification.Builder nb = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? new android.app.Notification.Builder(this, channelId)
                : new android.app.Notification.Builder(this);
            nb.setSmallIcon(ongoing ? android.R.drawable.stat_sys_download : android.R.drawable.stat_sys_download_done)
                .setContentTitle(title)
                .setContentText(text)
                .setContentIntent(pi)
                .setOngoing(ongoing)
                .setAutoCancel(!ongoing);
            if (ongoing) nb.setProgress(100, Math.max(0, Math.min(100, pct)), pct < 0);
            nm.notify(notifId, nb.build());
        } catch (Exception ignored) {}
    }

    private void runStreamingDownload(String reqId, String urlStr, String safeName, String mimeType,
                                      java.util.concurrent.atomic.AtomicBoolean cancelled, int notifId) {
        HttpURLConnection conn = null;
        Uri outUri = null;
        File outFile = null;
        ContentResolver resolver = getContentResolver();
        try {
            String appVer = "3.1.4";
            try {
                String vn = getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
                if (vn != null && !vn.isEmpty()) appVer = vn;
            } catch (Exception ignored) {}

            // Follow up to 6 HTTP/HTTPS redirects manually (supports cross-protocol redirects)
            String currentUrl = urlStr;
            int code = -1;
            for (int hop = 0; hop < 6; hop++) {
                if (cancelled.get()) {
                    emitNativeDownloadUpdateStr(reqId, "cancelled", 0, 0, reqId, "Abgebrochen");
                    return;
                }
                conn = (HttpURLConnection) new URL(currentUrl).openConnection();
                conn.setInstanceFollowRedirects(true);
                conn.setConnectTimeout(15000);
                conn.setReadTimeout(30000);
                conn.setRequestProperty("User-Agent",
                    currentUrl.contains("googlevideo.com")
                        ? "com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip"
                        : ("Mozilla/5.0 (Linux; Android 14) StreamHub/" + appVer));
                conn.setRequestProperty("Accept", "*/*");
                code = conn.getResponseCode();
                if (code == HttpURLConnection.HTTP_MOVED_TEMP || code == HttpURLConnection.HTTP_MOVED_PERM
                        || code == 303 || code == 307 || code == 308) {
                    String loc = conn.getHeaderField("Location");
                    conn.disconnect();
                    conn = null;
                    if (loc == null || loc.isEmpty()) break;
                    currentUrl = new URL(new URL(currentUrl), loc).toString();
                    continue;
                }
                break;
            }

            if (conn == null || code < 200 || code >= 300) {
                emitNativeDownloadUpdateStr(reqId, "failed", 0, 0, reqId, "HTTP " + code);
                updateDownloadNotification(notifId, safeName, "Download fehlgeschlagen (HTTP " + code + ")", 0, false, null, mimeType);
                return;
            }

            long total = Build.VERSION.SDK_INT >= Build.VERSION_CODES.N
                ? conn.getContentLengthLong()
                : conn.getContentLength();
            if (total < 0) total = 0;

            java.io.OutputStream os;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentValues cv = new ContentValues();
                cv.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                cv.put(MediaStore.Downloads.MIME_TYPE, mimeType);
                cv.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                cv.put(MediaStore.Downloads.IS_PENDING, 1);
                outUri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                if (outUri == null) throw new java.io.IOException("MediaStore Downloads konnte nicht angelegt werden");
                os = resolver.openOutputStream(outUri);
                if (os == null) throw new java.io.IOException("Ausgabestream konnte nicht geöffnet werden");
            } else {
                File dir = checkSelfPermission(android.Manifest.permission.WRITE_EXTERNAL_STORAGE) == PackageManager.PERMISSION_GRANTED
                    ? Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
                    : getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                if (dir != null && !dir.exists()) dir.mkdirs();
                outFile = new File(dir, safeName);
                outUri = Uri.fromFile(outFile);
                os = new FileOutputStream(outFile);
            }

            long loaded = 0;
            long lastEmit = 0;
            byte[] buf = new byte[65536];
            updateDownloadNotification(notifId, safeName, "Download läuft…", total > 0 ? 0 : -1, true, null, mimeType);
            try (InputStream is = conn.getInputStream(); java.io.OutputStream out = os) {
                int len;
                while ((len = is.read(buf)) != -1) {
                    if (cancelled.get()) {
                        throw new InterruptedException("cancelled");
                    }
                    out.write(buf, 0, len);
                    loaded += len;
                    long now = System.currentTimeMillis();
                    if (now - lastEmit >= 350) {
                        lastEmit = now;
                        int pct = total > 0 ? (int) Math.min(100, (loaded * 100L) / total) : -1;
                        emitNativeDownloadUpdateStr(reqId, "active", loaded, total, reqId, "");
                        updateDownloadNotification(notifId, safeName,
                            pct >= 0 ? (pct + "% heruntergeladen") : "Wird heruntergeladen…",
                            pct, true, null, mimeType);
                    }
                }
                out.flush();
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && outUri != null) {
                ContentValues done = new ContentValues();
                done.put(MediaStore.Downloads.IS_PENDING, 0);
                resolver.update(outUri, done, null, null);
            }
            if (outUri != null) {
                completedStreamUris.put(reqId, outUri);
                completedStreamUris.put(outUri.toString(), outUri);
            }
            long finalTotal = total > 0 ? total : loaded;
            emitNativeDownloadUpdateStr(reqId, "completed", loaded, finalTotal, reqId, outUri != null ? outUri.toString() : "");
            updateDownloadNotification(notifId, safeName, "Download abgeschlossen", 100, false, outUri, mimeType);
        } catch (InterruptedException ie) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && outUri != null) {
                try { resolver.delete(outUri, null, null); } catch (Exception ignored) {}
            } else if (outFile != null && outFile.exists()) {
                outFile.delete();
            }
            try {
                android.app.NotificationManager nm = (android.app.NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm != null) nm.cancel(notifId);
            } catch (Exception ignored) {}
            emitNativeDownloadUpdateStr(reqId, "cancelled", 0, 0, reqId, "Abgebrochen");
        } catch (Exception e) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && outUri != null) {
                try { resolver.delete(outUri, null, null); } catch (Exception ignored) {}
            } else if (outFile != null && outFile.exists()) {
                outFile.delete();
            }
            String err = e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName();
            android.util.Log.e("StreamHubDL", "stream failed: " + err);
            emitNativeDownloadUpdateStr(reqId, "failed", 0, 0, reqId, err);
            updateDownloadNotification(notifId, safeName, "Fehler: " + err, 0, false, null, mimeType);
        } finally {
            activeStreamCancelFlags.remove(reqId);
            if (conn != null) conn.disconnect();
        }
    }

    private void pollNativeDownloads() {
        if (activeNativeDownloads.isEmpty()) return;
        DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
        if (dm == null) return;
        for (java.util.Map.Entry<Long, String> entry : new ArrayList<>(activeNativeDownloads.entrySet())) {
            long dmId = entry.getKey();
            String reqId = entry.getValue();
            Cursor c = null;
            try {
                DownloadManager.Query q = new DownloadManager.Query().setFilterById(dmId);
                c = dm.query(q);
                if (c != null && c.moveToFirst()) {
                    int status = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                    long loaded = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR));
                    long total = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES));
                    if (total < 0) total = 0;
                    if (loaded < 0) loaded = 0;
                    if (status == DownloadManager.STATUS_SUCCESSFUL) {
                        String localUri = "";
                        try {
                            int uriIdx = c.getColumnIndex(DownloadManager.COLUMN_LOCAL_URI);
                            if (uriIdx >= 0 && !c.isNull(uriIdx)) localUri = c.getString(uriIdx);
                        } catch (Exception ignored) {}
                        activeNativeDownloads.remove(dmId);
                        emitNativeDownloadUpdate(reqId, "completed", loaded, total > 0 ? total : loaded, dmId, localUri);
                    } else if (status == DownloadManager.STATUS_FAILED) {
                        int reason = 0;
                        try {
                            int rIdx = c.getColumnIndex(DownloadManager.COLUMN_REASON);
                            if (rIdx >= 0 && !c.isNull(rIdx)) reason = c.getInt(rIdx);
                        } catch (Exception ignored) {}
                        activeNativeDownloads.remove(dmId);
                        emitNativeDownloadUpdate(reqId, "failed", loaded, total, dmId, downloadFailureMessage(reason));
                    } else if (status == DownloadManager.STATUS_PENDING || status == DownloadManager.STATUS_PAUSED) {
                        emitNativeDownloadUpdate(reqId, "queued", loaded, total, dmId, "");
                    } else {
                        emitNativeDownloadUpdate(reqId, "active", loaded, total, dmId, "");
                    }
                } else {
                    activeNativeDownloads.remove(dmId);
                    emitNativeDownloadUpdate(reqId, "cancelled", 0, 0, dmId, "Abgebrochen");
                }
            } catch (Exception e) {
                android.util.Log.w("StreamHubDL", "poll error for " + dmId + ": " + e.getMessage());
            } finally {
                if (c != null) c.close();
            }
        }
    }

    private static String hex(int color) {
        return String.format("#%06X", 0xFFFFFF & color);
    }

    @Override
    public void onResume() {
        super.onResume();
        hideSystemUI();
        if (!activeNativeDownloads.isEmpty()) {
            dlPollHandler.removeCallbacks(dlPollRunnable);
            dlPollHandler.post(dlPollRunnable);
        }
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
        dlPollHandler.removeCallbacksAndMessages(null);
        exitCustomFullscreenView();
        unregisterPipReceiver();
        super.onDestroy();
    }
}
