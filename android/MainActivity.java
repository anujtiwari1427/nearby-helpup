package app.nearbyhelpup.mobile;

import android.app.Activity;
import android.content.*;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import android.widget.*;

public final class MainActivity extends Activity {
    private static final String SITE = "https://nearby-helpup-chi.vercel.app";
    private static final String LOCATION = android.Manifest.permission.ACCESS_COARSE_LOCATION;
    private WebView page;
    private ValueCallback<Uri[]> picker;
    private GeolocationPermissions.Callback location;
    private String origin;

    private boolean trusted(Uri uri) {
        return uri != null && "https".equals(uri.getScheme())
                && "nearby-helpup-chi.vercel.app".equals(uri.getHost())
                && (uri.getPort() == -1 || uri.getPort() == 443);
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(0xff365548);
        frame.setOnApplyWindowInsetsListener((view, insets) -> {
            view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
        setContentView(frame);
        page = new WebView(this);
        frame.addView(page);
        ProgressBar progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        frame.addView(progress, new FrameLayout.LayoutParams(-1, 10, Gravity.TOP));
        LinearLayout offline = new LinearLayout(this);
        offline.setGravity(Gravity.CENTER);
        offline.setOrientation(LinearLayout.VERTICAL);
        offline.setBackgroundColor(0xfff3f4ef);
        TextView message = new TextView(this);
        message.setText("Nearby HelpUp couldn’t connect.\nCheck your connection and try again.");
        message.setGravity(Gravity.CENTER);
        message.setTextColor(0xff253d32);
        message.setTextSize(17);
        offline.addView(message);
        Button retry = new Button(this);
        retry.setText("Try again");
        retry.setOnClickListener(v -> { offline.setVisibility(View.GONE); page.reload(); });
        offline.addView(retry);
        offline.setVisibility(View.GONE);
        frame.addView(offline);
        WebSettings settings = page.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        page.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri url = req.getUrl();
                if (!req.isForMainFrame() || trusted(url)) return false;
                if ("https".equals(url.getScheme()) || "mailto".equals(url.getScheme()) || "tel".equals(url.getScheme())) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, url)); }
                    catch (ActivityNotFoundException e) { Toast.makeText(MainActivity.this, "No app available", Toast.LENGTH_SHORT).show(); }
                }
                return true;
            }
            @Override public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError error) {
                if (req.isForMainFrame()) offline.setVisibility(View.VISIBLE);
            }
        });
        page.setWebChromeClient(new WebChromeClient() {
            @Override public void onProgressChanged(WebView view, int value) {
                progress.setProgress(value);
                progress.setVisibility(value >= 100 ? View.GONE : View.VISIBLE);
            }
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (picker != null || view.getUrl() == null || !trusted(Uri.parse(view.getUrl()))) return false;
                picker = callback;
                try { startActivityForResult(params.createIntent(), 10); }
                catch (ActivityNotFoundException e) { picker = null; return false; }
                return true;
            }
            @Override public void onGeolocationPermissionsShowPrompt(String url, GeolocationPermissions.Callback callback) {
                if (!trusted(Uri.parse(url)) || location != null) { callback.invoke(url, false, false); return; }
                if (checkSelfPermission(LOCATION) == PackageManager.PERMISSION_GRANTED) {
                    callback.invoke(url, true, false);
                } else {
                    location = callback;
                    origin = url;
                    requestPermissions(new String[]{LOCATION}, 11);
                }
            }
        });
        if (state == null || page.restoreState(state) == null) page.loadUrl(SITE + "/");
    }

    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code == 11 && location != null) {
            location.invoke(origin, results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED, false);
            location = null;
        }
    }
    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code == 10 && picker != null) {
            Uri[] files = WebChromeClient.FileChooserParams.parseResult(result, data);
            if (files != null) for (Uri uri : files) {
                if (uri == null || !"content".equals(uri.getScheme())) { files = null; break; }
            }
            picker.onReceiveValue(files);
            picker = null;
        }
    }
    @Override protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        page.saveState(state);
    }
    @Override public void onBackPressed() {
        if (page.canGoBack()) page.goBack(); else super.onBackPressed();
    }
    @Override protected void onDestroy() {
        if (picker != null) picker.onReceiveValue(null);
        page.destroy();
        super.onDestroy();
    }
}
