package org.proginschool.code;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.JavascriptInterface;
import android.webkit.JsPromptResult;
import android.webkit.JsResult;
import android.webkit.ServiceWorkerClient;
import android.webkit.ServiceWorkerController;
import android.webkit.ServiceWorkerWebSettings;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

public class MainActivity extends Activity {

    // Live GitHub Pages URL — all site updates appear automatically inside the app
    public static final String APP_URL = "https://proginschool.github.io/code/";

    private static final int FILE_CHOOSER_REQUEST_CODE = 1001;
    private static final String NATIVE_STDIN_SUFFIX = "/__ide_native_stdin__";

    private static final class StdinWaiter {
        final CountDownLatch latch = new CountDownLatch(1);
        volatile String value = "";
        volatile boolean eof = false;
    }

    private final ConcurrentHashMap<String, StdinWaiter> pendingStdin = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, String> earlyStdinJson = new ConcurrentHashMap<>();

    private FrameLayout rootContainer;
    private WebView webView;
    private LinearLayout offlineOverlay;
    private ValueCallback<Uri[]> filePathCallback;
    private long lastBackPressMs = 0L;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        configureWindow();

        rootContainer = new FrameLayout(this);
        rootContainer.setBackgroundColor(Color.parseColor("#F3F5F9"));
        rootContainer.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));

        setupKeyboardInsets(rootContainer);

        webView = new WebView(this);
        webView.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));

        // Prevent Android Password Manager / Credit Card autofill bars in terminal & editor
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            webView.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        }

        configureWebSettings(webView);
        configureWebClients(webView);
        webView.addJavascriptInterface(new AndroidDownloadBridge(), "AndroidIDE");

        offlineOverlay = createOfflineView();
        offlineOverlay.setVisibility(View.GONE);

        rootContainer.addView(webView);
        rootContainer.addView(offlineOverlay);
        setContentView(rootContainer);

        enableImmersiveFullscreen();

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else {
            webView.loadUrl(APP_URL);
        }
    }

    private void configureWindow() {
        Window window = getWindow();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = window.getAttributes();
            lp.layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            window.setAttributes(lp);
        }
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    private void setupKeyboardInsets(final View target) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            target.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
                @Override
                public WindowInsets onApplyWindowInsets(View v, WindowInsets insets) {
                    int imeBottom = insets.getInsets(WindowInsets.Type.ime()).bottom;
                    v.setPadding(0, 0, 0, imeBottom);
                    return insets;
                }
            });
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void configureWebSettings(WebView wv) {
        WebSettings settings = wv.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setSaveFormData(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(wv, true);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            try {
                ServiceWorkerController swController = ServiceWorkerController.getInstance();
                ServiceWorkerWebSettings swSettings = swController.getServiceWorkerWebSettings();
                swSettings.setAllowContentAccess(true);
                swSettings.setAllowFileAccess(true);
                swSettings.setBlockNetworkLoads(false);
                swSettings.setCacheMode(WebSettings.LOAD_DEFAULT);

                swController.setServiceWorkerClient(new ServiceWorkerClient() {
                    @Override
                    public WebResourceResponse shouldInterceptRequest(WebResourceRequest request) {
                        return maybeHandleNativeStdin(request);
                    }
                });
            } catch (Throwable ignored) {
                // Some WebView implementations may not expose SW controller
            }
        }
    }

    private static String escapeJsonString(String input) {
        if (input == null) return "";
        StringBuilder sb = new StringBuilder(input.length() + 16);
        for (int i = 0; i < input.length(); i++) {
            char c = input.charAt(i);
            switch (c) {
                case '"':  sb.append("\\\""); break;
                case '\\': sb.append("\\\\"); break;
                case '\b': sb.append("\\b"); break;
                case '\f': sb.append("\\f"); break;
                case '\n': sb.append("\\n"); break;
                case '\r': sb.append("\\r"); break;
                case '\t': sb.append("\\t"); break;
                default:
                    if (c < 0x20) {
                        sb.append(String.format("\\u%04x", (int) c));
                    } else {
                        sb.append(c);
                    }
            }
        }
        return sb.toString();
    }

    private static String buildStdinJson(String value, boolean eof) {
        return "{\"eof\":" + (eof ? "true" : "false") + ",\"value\":\"" + escapeJsonString(value) + "\"}";
    }

    private static WebResourceResponse makeNoCacheResponse(String mimeType, String body) {
        byte[] data = body.getBytes(StandardCharsets.UTF_8);
        Map<String, String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-store, no-cache, must-revalidate");
        headers.put("Pragma", "no-cache");
        headers.put("Access-Control-Allow-Origin", "*");
        return new WebResourceResponse(
                mimeType,
                "UTF-8",
                200,
                "OK",
                headers,
                new ByteArrayInputStream(data)
        );
    }

    /**
     * Native synchronous stdin bridge for Dedicated Web Workers (Python Pyodide & C/C++ JSCPP).
     * Runs on WebView's IO thread (never the UI thread), allowing interactive input()/cin/scanf
     * without requiring SharedArrayBuffer (which Android WebView does not expose via COOP/COEP).
     */
    private WebResourceResponse maybeHandleNativeStdin(WebResourceRequest request) {
        if (request == null || request.getUrl() == null) return null;
        Uri uri = request.getUrl();
        String path = uri.getPath();
        if (path == null || !path.endsWith(NATIVE_STDIN_SUFFIX)) {
            return null;
        }

        if ("1".equals(uri.getQueryParameter("ping"))) {
            return makeNoCacheResponse("text/plain", "ok");
        }

        String id = uri.getQueryParameter("id");
        if (id == null || id.isEmpty()) {
            return makeNoCacheResponse("application/json", buildStdinJson("", true));
        }

        String early = earlyStdinJson.remove(id);
        if (early != null) {
            return makeNoCacheResponse("application/json", early);
        }

        StdinWaiter waiter = new StdinWaiter();
        pendingStdin.put(id, waiter);

        // Re-check in case submitStdin raced between early check and put
        early = earlyStdinJson.remove(id);
        if (early != null) {
            pendingStdin.remove(id);
            return makeNoCacheResponse("application/json", early);
        }

        try {
            boolean completed = waiter.latch.await(15, TimeUnit.MINUTES);
            pendingStdin.remove(id);
            if (!completed) {
                return makeNoCacheResponse("application/json", buildStdinJson("", true));
            }
            return makeNoCacheResponse("application/json", buildStdinJson(waiter.value, waiter.eof));
        } catch (InterruptedException e) {
            pendingStdin.remove(id);
            Thread.currentThread().interrupt();
            return makeNoCacheResponse("application/json", buildStdinJson("", true));
        }
    }

    private void cancelAllStdinInternal() {
        for (Map.Entry<String, StdinWaiter> entry : pendingStdin.entrySet()) {
            StdinWaiter w = entry.getValue();
            if (w != null) {
                w.eof = true;
                w.value = "";
                w.latch.countDown();
            }
        }
        pendingStdin.clear();
        earlyStdinJson.clear();
    }

    private void configureWebClients(WebView wv) {
        wv.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                WebResourceResponse nativeResp = maybeHandleNativeStdin(request);
                if (nativeResp != null) return nativeResp;
                return super.shouldInterceptRequest(view, request);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri == null) return false;
                String host = uri.getHost();
                if (host != null && (host.endsWith("proginschool.github.io") || host.endsWith("proginschool.org"))) {
                    return false;
                }
                // Open external links in system browser
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    return true;
                } catch (Throwable ignored) {
                    return false;
                }
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                offlineOverlay.setVisibility(View.GONE);
                enableImmersiveFullscreen();
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                super.onReceivedError(view, request, error);
                if (request != null && request.isForMainFrame()) {
                    offlineOverlay.setVisibility(View.VISIBLE);
                }
            }
        });

        wv.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(
                    WebView webView,
                    ValueCallback<Uri[]> callback,
                    FileChooserParams params
            ) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = callback;

                Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");
                intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);

                try {
                    startActivityForResult(Intent.createChooser(intent, "Select file"), FILE_CHOOSER_REQUEST_CODE);
                } catch (Throwable e) {
                    filePathCallback = null;
                    return false;
                }
                return true;
            }

            @Override
            public boolean onJsPrompt(
                    WebView view,
                    String url,
                    String message,
                    String defaultValue,
                    final JsPromptResult result
            ) {
                final EditText input = new EditText(MainActivity.this);
                input.setSingleLine(true);
                if (defaultValue != null) {
                    input.setText(defaultValue);
                    input.setSelection(defaultValue.length());
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    input.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
                }

                int pad = dp(18);
                FrameLayout box = new FrameLayout(MainActivity.this);
                box.setPadding(pad, dp(8), pad, 0);
                box.addView(input);

                new AlertDialog.Builder(MainActivity.this)
                        .setMessage(message)
                        .setView(box)
                        .setPositiveButton(android.R.string.ok, (d, which) -> result.confirm(input.getText().toString()))
                        .setNegativeButton(android.R.string.cancel, (d, which) -> result.cancel())
                        .setOnCancelListener(d -> result.cancel())
                        .show();
                return true;
            }

            @Override
            public boolean onJsAlert(WebView view, String url, String message, final JsResult result) {
                new AlertDialog.Builder(MainActivity.this)
                        .setMessage(message)
                        .setPositiveButton(android.R.string.ok, (d, which) -> result.confirm())
                        .setOnCancelListener(d -> result.cancel())
                        .show();
                return true;
            }

            @Override
            public boolean onJsConfirm(WebView view, String url, String message, final JsResult result) {
                new AlertDialog.Builder(MainActivity.this)
                        .setMessage(message)
                        .setPositiveButton(android.R.string.ok, (d, which) -> result.confirm())
                        .setNegativeButton(android.R.string.cancel, (d, which) -> result.cancel())
                        .setOnCancelListener(d -> result.cancel())
                        .show();
                return true;
            }
        });

        wv.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(
                    String url,
                    String userAgent,
                    String contentDisposition,
                    String mimeType,
                    long contentLength
            ) {
                if (url != null && url.startsWith("data:")) {
                    int comma = url.indexOf(',');
                    if (comma > 0) {
                        String b64 = url.substring(comma + 1);
                        String ext = mimeType != null && mimeType.contains("png") ? "png" : "txt";
                        saveBytesToDownloads("proginschool_" + System.currentTimeMillis() + "." + ext,
                                Base64.decode(b64, Base64.DEFAULT),
                                mimeType != null ? mimeType : "application/octet-stream");
                    }
                }
            }
        });
    }

    private LinearLayout createOfflineView() {
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setGravity(Gravity.CENTER);
        layout.setBackgroundColor(Color.parseColor("#F3F5F9"));
        int pad = dp(32);
        layout.setPadding(pad, pad, pad, pad);

        TextView title = new TextView(this);
        title.setText("proginschool.code");
        title.setTextSize(22f);
        title.setTextColor(Color.parseColor("#1E293B"));
        title.setGravity(Gravity.CENTER);

        TextView subtitle = new TextView(this);
        subtitle.setText("Немає підключення до інтернету.\nNo internet connection.");
        subtitle.setTextSize(14f);
        subtitle.setTextColor(Color.parseColor("#475569"));
        subtitle.setGravity(Gravity.CENTER);
        subtitle.setPadding(0, dp(10), 0, dp(20));

        Button retryBtn = new Button(this);
        retryBtn.setText("Оновити / Retry");
        retryBtn.setTextColor(Color.WHITE);
        retryBtn.setBackgroundColor(Color.parseColor("#3747A6"));
        retryBtn.setPadding(dp(24), dp(10), dp(24), dp(10));
        retryBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                offlineOverlay.setVisibility(View.GONE);
                webView.loadUrl(APP_URL);
            }
        });

        layout.addView(title);
        layout.addView(subtitle);
        layout.addView(retryBtn);
        return layout;
    }

    private void enableImmersiveFullscreen() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                controller.setSystemBarsBehavior(
                        WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
                );
            }
        } else {
            @SuppressWarnings("deprecation")
            int flags = View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN;
            getWindow().getDecorView().setSystemUiVisibility(flags);
        }
    }

    private void saveBytesToDownloads(final String filename, final byte[] bytes, final String mimeType) {
        final String safeName = (filename == null || filename.trim().isEmpty())
                ? "proginschool_file.txt"
                : filename.replaceAll("[\\\\/:*?\"<>|]", "_");

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentValues values = new ContentValues();
                values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                values.put(MediaStore.Downloads.MIME_TYPE,
                        mimeType != null && !mimeType.isEmpty() ? mimeType : "application/octet-stream");
                values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);

                ContentResolver resolver = getContentResolver();
                Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                if (uri != null) {
                    try (OutputStream out = resolver.openOutputStream(uri)) {
                        if (out != null) out.write(bytes);
                    }
                }
            } else {
                File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                if (!dir.exists()) dir.mkdirs();
                File outFile = new File(dir, safeName);
                try (FileOutputStream fos = new FileOutputStream(outFile)) {
                    fos.write(bytes);
                }
            }
            runOnUiThread(() ->
                    Toast.makeText(MainActivity.this, "Downloads/" + safeName, Toast.LENGTH_SHORT).show()
            );
        } catch (final Throwable err) {
            runOnUiThread(() ->
                    Toast.makeText(MainActivity.this, "Download error: " + err.getMessage(), Toast.LENGTH_LONG).show()
            );
        }
    }

    private class AndroidDownloadBridge {
        @JavascriptInterface
        public void saveBase64File(String filename, String base64Data, String mimeType) {
            if (base64Data == null) return;
            byte[] decoded = Base64.decode(base64Data, Base64.DEFAULT);
            saveBytesToDownloads(filename, decoded, mimeType);
        }

        @JavascriptInterface
        public boolean hasStdinBridge() {
            return true;
        }

        @JavascriptInterface
        public void submitStdin(String id, String value, boolean eof) {
            if (id == null || id.isEmpty()) return;
            String safeVal = value != null ? value : "";
            StdinWaiter waiter = pendingStdin.remove(id);
            if (waiter != null) {
                waiter.value = safeVal;
                waiter.eof = eof;
                waiter.latch.countDown();
            } else {
                earlyStdinJson.put(id, buildStdinJson(safeVal, eof));
            }
        }

        @JavascriptInterface
        public void cancelAllStdin() {
            cancelAllStdinInternal();
        }
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            enableImmersiveFullscreen();
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_CHOOSER_REQUEST_CODE && filePathCallback != null) {
            Uri[] results = null;
            if (resultCode == RESULT_OK && data != null) {
                if (data.getClipData() != null) {
                    int count = data.getClipData().getItemCount();
                    results = new Uri[count];
                    for (int i = 0; i < count; i++) {
                        results[i] = data.getClipData().getItemAt(i).getUri();
                    }
                } else if (data.getData() != null) {
                    results = new Uri[]{ data.getData() };
                }
            }
            filePathCallback.onReceiveValue(results);
            filePathCallback = null;
        }
    }

    @Override
    public void onBackPressed() {
        long now = System.currentTimeMillis();
        if (now - lastBackPressMs < 2000L) {
            super.onBackPressed();
        } else {
            lastBackPressMs = now;
            Toast.makeText(this, "Натисніть ще раз для виходу / Press back again to exit", Toast.LENGTH_SHORT).show();
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) {
            webView.saveState(outState);
        }
    }

    @Override
    protected void onDestroy() {
        cancelAllStdinInternal();
        super.onDestroy();
    }
}
