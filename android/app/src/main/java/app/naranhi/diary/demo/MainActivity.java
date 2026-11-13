package app.naranhi.diary.demo;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

import androidx.webkit.WebViewAssetLoader;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class MainActivity extends Activity {
    private static final String TAG = "NaranhiDemo";
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/assets/web/home.html";
    private static final int SAVE_PNG_REQUEST = 41;
    private static final int MAX_PNG_BYTES = 16 * 1024 * 1024;
    private static final int MAX_BASE64_CHARS = ((MAX_PNG_BYTES + 2) / 3) * 4 + 256;
    private static final byte[] PNG_SIGNATURE = {(byte) 137, 80, 78, 71, 13, 10, 26, 10};
    private static final String PAUSE_SCRIPT =
            "window.dispatchEvent(new Event('blur'));window.dispatchEvent(new Event('naranhi:pause'));";

    private final ExecutorService fileIo = Executors.newSingleThreadExecutor();
    private WebView web;
    private Button backButton;
    private LinearLayout errorPanel;
    private byte[] pendingPng;
    private boolean foreground;
    private boolean destroyed;
    private OnBackInvokedCallback backCallback;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        buildScreen();
        configureWebView();
        if (Build.VERSION.SDK_INT >= 33) {
            backCallback = this::goBack;
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, backCallback);
        }
        if (savedInstanceState == null || web.restoreState(savedInstanceState) == null
                || !isLocalPage(web.getUrl())) {
            web.loadUrl(HOME);
        }
        if (savedInstanceState != null && savedInstanceState.getBoolean("savePending")) {
            toast(R.string.save_interrupted);
        }
        hideSystemBars();
    }

    private void buildScreen() {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.rgb(8, 10, 17));
        LinearLayout toolbar = new LinearLayout(this);
        toolbar.setId(R.id.demo_toolbar);
        toolbar.setOrientation(LinearLayout.HORIZONTAL);
        toolbar.setGravity(Gravity.CENTER_VERTICAL);
        toolbar.setPadding(dp(8), 0, dp(8), 0);
        toolbar.setMinimumHeight(dp(48));
        backButton = new Button(this);
        backButton.setId(R.id.demo_back);
        backButton.setText(R.string.back);
        backButton.setContentDescription(getString(R.string.back_description));
        backButton.setAllCaps(false);
        backButton.setTextSize(16);
        backButton.setTextColor(Color.rgb(225, 235, 240));
        backButton.setPadding(0, 0, 0, 0);
        backButton.setMinimumHeight(dp(48));
        backButton.setMinimumWidth(dp(88));
        backButton.setEnabled(false);
        backButton.setOnClickListener(v -> {
            if (web != null && web.canGoBack()) web.goBack();
        });
        toolbar.addView(backButton, new LinearLayout.LayoutParams(dp(96), dp(48)));
        TextView notice = new TextView(this);
        notice.setId(R.id.demo_notice);
        notice.setText(R.string.demo_notice);
        notice.setTextColor(Color.rgb(196, 214, 224));
        notice.setTextSize(13);
        notice.setGravity(Gravity.CENTER);
        notice.setPadding(dp(8), dp(3), dp(8), dp(3));
        toolbar.addView(notice, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1));
        root.addView(toolbar, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(48)));

        FrameLayout content = new FrameLayout(this);
        root.addView(content, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        web = new WebView(this);
        web.setId(R.id.demo_web);
        web.setBackgroundColor(Color.rgb(8, 10, 17));
        web.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_YES);
        content.addView(web, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        errorPanel = new LinearLayout(this);
        errorPanel.setOrientation(LinearLayout.VERTICAL);
        errorPanel.setGravity(Gravity.CENTER);
        errorPanel.setPadding(dp(24), dp(24), dp(24), dp(24));
        errorPanel.setBackgroundColor(Color.rgb(8, 10, 17));
        TextView errorText = new TextView(this);
        errorText.setText(R.string.load_error);
        errorText.setTextColor(Color.WHITE);
        errorText.setTextSize(18);
        errorText.setGravity(Gravity.CENTER);
        errorPanel.addView(errorText);
        Button retry = new Button(this);
        retry.setText("처음 화면으로");
        retry.setOnClickListener(v -> {
            if (web != null) { errorPanel.setVisibility(View.GONE); web.loadUrl(HOME); }
            else recreate();
        });
        errorPanel.addView(retry);
        errorPanel.setVisibility(View.GONE);
        content.addView(errorPanel, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void configureWebView() {
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setGeolocationEnabled(false);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setSupportZoom(false);
        settings.setTextZoom(100);
        settings.setSafeBrowsingEnabled(true);
        settings.setUserAgentString(settings.getUserAgentString() + " NaranhiDemo/1.0");

        WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();
        web.addJavascriptInterface(new DemoBridge(), "NaranhiDemo");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (isLocalPage(request.getUrl().toString())) return false;
                toast(R.string.external_blocked);
                return true;
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (!request.isForMainFrame() && "https".equals(uri.getScheme())
                        && HOST.equals(uri.getHost()) && "/favicon.ico".equals(uri.getPath())) {
                    return emptyResponse(204, "No Content");
                }
                // Canvas exports and inline SVG icons are local generated content too.
                if (!request.isForMainFrame() && ("data".equals(uri.getScheme()) || "blob".equals(uri.getScheme()))) return null;
                if (!isLocalPage(uri.toString())) return emptyResponse(403, "Blocked");
                WebResourceResponse response = loader.shouldInterceptRequest(uri);
                return response != null ? response : emptyResponse(404, "Not Found");
            }

            @Override
            public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                errorPanel.setVisibility(View.GONE);
                updateBackButton();
                if (!isLocalPage(url)) { view.stopLoading(); showLoadError(); }
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                updateBackButton();
                if (isLocalPage(url)) Log.i(TAG, "Page ready: " + Uri.parse(url).getPath());
            }

            @Override
            public void doUpdateVisitedHistory(WebView view, String url, boolean isReload) {
                updateBackButton();
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                Log.e(TAG, "Resource error " + error.getErrorCode() + ": " + request.getUrl().getPath());
                if (request.isForMainFrame()) showLoadError();
            }

            @Override
            public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse response) {
                Log.e(TAG, "HTTP " + response.getStatusCode() + ": " + request.getUrl().getPath());
                if (request.isForMainFrame()) showLoadError();
            }

            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                Log.e(TAG, "Web renderer stopped; crash=" + detail.didCrash());
                ViewGroup parent = (ViewGroup) view.getParent();
                if (parent != null) parent.removeView(view);
                view.destroy();
                web = null;
                updateBackButton();
                showLoadError();
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage message) {
                String line = message.message() + " (" + message.sourceId() + ":" + message.lineNumber() + ")";
                if (message.messageLevel() == ConsoleMessage.MessageLevel.ERROR) Log.e(TAG, line);
                else if (message.messageLevel() == ConsoleMessage.MessageLevel.WARNING) Log.w(TAG, line);
                return true;
            }
        });
        web.setDownloadListener((url, userAgent, contentDisposition, mimeType, contentLength) ->
                toast(R.string.save_failed));
    }

    private static boolean isLocalPage(String value) {
        if (value == null) return false;
        Uri uri = Uri.parse(value);
        return "https".equals(uri.getScheme()) && HOST.equals(uri.getHost())
                && uri.getPort() == -1 && uri.getUserInfo() == null
                && uri.getPath() != null && uri.getPath().startsWith("/assets/web/");
    }

    private static WebResourceResponse emptyResponse(int code, String reason) {
        return new WebResourceResponse("text/plain", "UTF-8", code, reason,
                Collections.singletonMap("Cache-Control", "no-store"), new ByteArrayInputStream(new byte[0]));
    }

    public final class DemoBridge {
        @JavascriptInterface
        public void savePng(String filename, String base64) {
            if (base64 == null || base64.length() > MAX_BASE64_CHARS) {
                runOnUiThread(() -> toast(R.string.save_invalid));
                return;
            }
            byte[] bytes;
            try {
                bytes = Base64.decode(base64, Base64.DEFAULT);
                if (!isValidPng(bytes)) throw new IllegalArgumentException("Invalid PNG");
            } catch (IllegalArgumentException e) {
                runOnUiThread(() -> toast(R.string.save_invalid));
                return;
            }
            runOnUiThread(() -> chooseSaveLocation(safeFilename(filename), bytes));
        }
    }

    private void chooseSaveLocation(String filename, byte[] bytes) {
        if (destroyed || !foreground || web == null || !isLocalPage(web.getUrl())) return;
        if (pendingPng != null) { toast(R.string.save_busy); return; }
        pendingPng = bytes;
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType("image/png")
                .putExtra(Intent.EXTRA_TITLE, filename);
        ResolveInfo handler = getPackageManager().resolveActivity(intent, PackageManager.MATCH_DEFAULT_ONLY);
        String component = handler == null || handler.activityInfo == null ? ""
                : handler.activityInfo.packageName + "/" + handler.activityInfo.name;
        boolean usablePicker = !component.isEmpty() && !component.contains("frameworkpackagestubs")
                && !component.contains("DocumentsUIStub");
        if (!usablePicker && Build.VERSION.SDK_INT >= 29) {
            saveToGallery(filename, bytes);
            return;
        }
        try {
            startActivityForResult(intent, SAVE_PNG_REQUEST);
        } catch (ActivityNotFoundException e) {
            if (Build.VERSION.SDK_INT >= 29) saveToGallery(filename, bytes);
            else { pendingPng = null; toast(R.string.save_failed); }
        }
    }

    @android.annotation.TargetApi(29)
    private void saveToGallery(String filename, byte[] bytes) {
        fileIo.execute(() -> {
            Uri inserted = null;
            boolean success = false;
            try {
                ContentValues values = new ContentValues();
                values.put(MediaStore.Images.Media.DISPLAY_NAME, filename);
                values.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
                values.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/NaranhiDiary");
                values.put(MediaStore.Images.Media.IS_PENDING, 1);
                inserted = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
                if (inserted == null) throw new IOException("MediaStore did not create an image");
                try (OutputStream output = getContentResolver().openOutputStream(inserted, "w")) {
                    if (output == null) throw new IOException("No image output stream");
                    output.write(bytes);
                    output.flush();
                }
                ContentValues complete = new ContentValues();
                complete.put(MediaStore.Images.Media.IS_PENDING, 0);
                if (getContentResolver().update(inserted, complete, null, null) != 1) {
                    throw new IOException("MediaStore did not finish the image");
                }
                success = true;
                Log.i(TAG, "PNG saved: " + inserted + " name=" + filename);
            } catch (IOException | RuntimeException e) {
                Log.e(TAG, "PNG gallery save failed", e);
                if (inserted != null) {
                    try { getContentResolver().delete(inserted, null, null); }
                    catch (RuntimeException ignored) { }
                }
            }
            final boolean saved = success;
            runOnUiThread(() -> {
                pendingPng = null;
                if (!destroyed) toast(saved ? R.string.save_gallery_success : R.string.save_failed);
            });
        });
    }

    private static boolean isValidPng(byte[] bytes) {
        if (bytes.length < 33 || bytes.length > MAX_PNG_BYTES) return false;
        for (int i = 0; i < PNG_SIGNATURE.length; i++) if (bytes[i] != PNG_SIGNATURE[i]) return false;
        ByteBuffer header = ByteBuffer.wrap(bytes).order(ByteOrder.BIG_ENDIAN);
        if (header.getInt(8) != 13 || header.getInt(12) != 0x49484452) return false;
        int width = header.getInt(16), height = header.getInt(20);
        return width > 0 && height > 0 && width <= 8192 && height <= 8192
                && (long) width * height <= 32_000_000;
    }

    private static String safeFilename(String requested) {
        String name = requested == null ? "naranhi-wallpaper" : requested;
        name = name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").trim();
        if (name.toLowerCase(java.util.Locale.ROOT).endsWith(".png")) name = name.substring(0, name.length() - 4);
        if (name.isEmpty() || name.equals(".") || name.equals("..")) name = "naranhi-wallpaper";
        if (name.length() > 80) name = name.substring(0, 80);
        return name + ".png";
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != SAVE_PNG_REQUEST) return;
        byte[] bytes = pendingPng;
        pendingPng = null;
        if (resultCode != RESULT_OK) return;
        Uri uri = data == null ? null : data.getData();
        if (bytes == null || uri == null) { toast(R.string.save_interrupted); return; }
        fileIo.execute(() -> {
            boolean success = false;
            try (OutputStream output = getContentResolver().openOutputStream(uri, "w")) {
                if (output == null) throw new IOException("No output stream");
                output.write(bytes);
                output.flush();
                success = true;
            } catch (IOException | SecurityException e) {
                Log.e(TAG, "PNG save failed", e);
            }
            final boolean saved = success;
            runOnUiThread(() -> { if (!destroyed) toast(saved ? R.string.save_success : R.string.save_failed); });
        });
    }

    @Override
    protected void onResume() {
        super.onResume();
        foreground = true;
        if (web != null) {
            web.resumeTimers();
            web.onResume();
            web.evaluateJavascript("window.dispatchEvent(new Event('naranhi:resume'));", null);
        }
        hideSystemBars();
    }

    @Override
    protected void onPause() {
        foreground = false;
        if (web != null) {
            web.evaluateJavascript(PAUSE_SCRIPT, null);
            web.onPause();
            web.pauseTimers();
        }
        super.onPause();
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        if (web != null) web.saveState(outState);
        outState.putBoolean("savePending", pendingPng != null);
        super.onSaveInstanceState(outState);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() { goBack(); }

    private void goBack() {
        if (web != null && web.canGoBack()) web.goBack();
        else finish();
    }

    private void updateBackButton() {
        boolean enabled = web != null && web.canGoBack();
        backButton.setEnabled(enabled);
        backButton.setAlpha(enabled ? 1f : 0.45f);
    }

    private void hideSystemBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.hide(WindowInsets.Type.systemBars());
                controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
        }
    }

    private void showLoadError() { errorPanel.setVisibility(View.VISIBLE); }
    private void toast(int text) { if (!destroyed) Toast.makeText(this, text, Toast.LENGTH_SHORT).show(); }
    private int dp(int value) { return Math.round(value * getResources().getDisplayMetrics().density); }

    @Override
    protected void onDestroy() {
        destroyed = true;
        pendingPng = null;
        if (Build.VERSION.SDK_INT >= 33 && backCallback != null) {
            getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(backCallback);
        }
        if (web != null) {
            web.removeJavascriptInterface("NaranhiDemo");
            web.stopLoading();
            web.destroy();
            web = null;
        }
        fileIo.shutdown();
        super.onDestroy();
    }
}
