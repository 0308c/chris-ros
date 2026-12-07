package com.chris.rosurvivors;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.res.AssetManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.webkit.WebViewAssetLoader;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START_URL = "https://" + HOST + "/index.html";

    private WebView webView;
    private WebViewAssetLoader assetLoader;

    // Saves window: save / load the DCS1 save code as a .txt file (Storage Access Framework, no permissions)
    private static final int REQ_SAVE_FILE = 4101;
    private static final int REQ_OPEN_FILE = 4102;
    private static final int REQ_FILE_CHOOSER = 4103;
    private static final int MAX_FILE_BYTES = 2000000;
    private String pendingSaveText;
    private ValueCallback<Uri[]> fileCallback;

    /** Serves files from assets/www/ with correct MIME types (ES modules need text/javascript). */
    private static final class GamePathHandler implements WebViewAssetLoader.PathHandler {
        private final AssetManager assets;

        GamePathHandler(AssetManager assets) { this.assets = assets; }

        @Nullable
        @Override
        public WebResourceResponse handle(@NonNull String path) {
            if (path.isEmpty() || path.endsWith("/")) path = path + "index.html";
            if (path.equals("sw.js") || path.endsWith("/sw.js")) return notFound();
            try {
                InputStream in = assets.open("www/" + path, AssetManager.ACCESS_STREAMING);
                WebResourceResponse r = new WebResourceResponse(mime(path), null, in);
                Map<String, String> h = new HashMap<>();
                h.put("Access-Control-Allow-Origin", "*");
                h.put("Cache-Control", "no-cache");
                r.setResponseHeaders(h);
                return r;
            } catch (IOException e) {
                return notFound();
            }
        }

        private static WebResourceResponse notFound() {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                    new HashMap<>(), new ByteArrayInputStream(new byte[0]));
        }

        private static String mime(String path) {
            String p = path.toLowerCase(Locale.ROOT);
            int dot = p.lastIndexOf('.');
            String ext = dot >= 0 ? p.substring(dot + 1) : "";
            switch (ext) {
                case "html": case "htm": return "text/html";
                case "js": case "mjs": return "text/javascript";
                case "css": return "text/css";
                case "json": case "webmanifest": return "application/json";
                case "png": return "image/png";
                case "jpg": case "jpeg": return "image/jpeg";
                case "gif": return "image/gif";
                case "webp": return "image/webp";
                case "svg": return "image/svg+xml";
                case "ico": return "image/x-icon";
                case "wav": return "audio/wav";
                case "mp3": return "audio/mpeg";
                case "ogg": return "audio/ogg";
                case "woff2": return "font/woff2";
                case "woff": return "font/woff";
                case "ttf": return "font/ttf";
                case "txt": return "text/plain";
                case "wasm": return "application/wasm";
                default: return "application/octet-stream";
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Window w = getWindow();
        w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            w.getAttributes().layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }

        assetLoader = new WebViewAssetLoader.Builder()
                .setDomain(HOST)
                .addPathHandler("/", new GamePathHandler(getAssets()))
                .build();

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#8fa8de"));
        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);

        // "Exit game" in the game options calls window.AndroidApp.exit() after the game has saved
        webView.addJavascriptInterface(new ExitBridge(), "AndroidApp");
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                try {
                    startActivityForResult(i, REQ_FILE_CHOOSER);
                } catch (Exception e) {
                    fileCallback = null;
                    callback.onReceiveValue(null);
                }
                return true;
            }
        });
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if (HOST.equals(u.getHost())) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, u));
                } catch (Exception ignored) { }
                return true;
            }
        });

        setContentView(webView);
        hideSystemBars();
        if (savedInstanceState != null) webView.restoreState(savedInstanceState);
        else webView.loadUrl(START_URL);
    }

    /** JS bridge: closes the app. Delayed a little so the game's localStorage save is written first. */
    private final class ExitBridge {
        @JavascriptInterface
        public void exit() {
            runOnUiThread(() -> {
                if (webView != null) webView.postDelayed(MainActivity.this::finishAndRemoveTask, 600);
                else finishAndRemoveTask();
            });
        }

        /** Asks where to save a text file (system "save as" screen), then writes it. Result: window.roSaveFileDone(ok, msg). */
        @JavascriptInterface
        public void saveTextFile(final String name, final String text) {
            runOnUiThread(() -> {
                pendingSaveText = text;
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("text/plain");
                i.putExtra(Intent.EXTRA_TITLE, (name == null || name.isEmpty()) ? "DCSurvivors-save.txt" : name);
                try {
                    startActivityForResult(i, REQ_SAVE_FILE);
                } catch (Exception e) {
                    pendingSaveText = null;
                    jsCallback("roSaveFileDone", false, "no file app");
                }
            });
        }

        /** Lets the player pick a file and returns its text. Result: window.roOpenFileDone(ok, textOrError). */
        @JavascriptInterface
        public void openTextFile() {
            runOnUiThread(() -> {
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                try {
                    startActivityForResult(i, REQ_OPEN_FILE);
                } catch (Exception e) {
                    jsCallback("roOpenFileDone", false, "no file app");
                }
            });
        }
    }

    private void jsCallback(String fn, boolean ok, String value) {
        if (webView == null) return;
        String js = "window." + fn + "&&window." + fn + "(" + (ok ? "true" : "false") + ","
                + JSONObject.quote(value == null ? "" : value) + ")";
        webView.evaluateJavascript(js, null);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_FILE_CHOOSER) {
            if (fileCallback != null) {
                fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
                fileCallback = null;
            }
            return;
        }
        Uri uri = (resultCode == RESULT_OK && data != null) ? data.getData() : null;
        if (requestCode == REQ_SAVE_FILE) {
            String text = pendingSaveText;
            pendingSaveText = null;
            if (uri == null || text == null) {
                jsCallback("roSaveFileDone", false, "cancel");
                return;
            }
            try (OutputStream out = getContentResolver().openOutputStream(uri, "w")) {
                if (out == null) throw new IOException("cannot open file");
                out.write(text.getBytes(StandardCharsets.UTF_8));
                out.flush();
                jsCallback("roSaveFileDone", true, "");
            } catch (Exception e) {
                jsCallback("roSaveFileDone", false, String.valueOf(e.getMessage()));
            }
        } else if (requestCode == REQ_OPEN_FILE) {
            if (uri == null) {
                jsCallback("roOpenFileDone", false, "");
                return;
            }
            try (InputStream in = getContentResolver().openInputStream(uri)) {
                if (in == null) throw new IOException("cannot open file");
                ByteArrayOutputStream buf = new ByteArrayOutputStream();
                byte[] chunk = new byte[8192];
                int n;
                while ((n = in.read(chunk)) > 0) {
                    buf.write(chunk, 0, n);
                    if (buf.size() > MAX_FILE_BYTES) throw new IOException("file too big");
                }
                jsCallback("roOpenFileDone", true, new String(buf.toByteArray(), StandardCharsets.UTF_8));
            } catch (Exception e) {
                jsCallback("roOpenFileDone", false, String.valueOf(e.getMessage()));
            }
        }
    }

    @SuppressWarnings("deprecation")
    private void hideSystemBars() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                            | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) webView.saveState(outState);
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (webView != null) webView.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) webView.onResume();
        hideSystemBars();
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            // keep the game alive in the background instead of killing a run
            moveTaskToBack(true);
        }
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
