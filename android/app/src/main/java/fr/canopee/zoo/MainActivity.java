package fr.canopee.zoo;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedDispatcher;
import androidx.webkit.WebViewAssetLoader;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;

/** Héberge le jeu dans une WebView plein écran. Tout est embarqué : aucune connexion n'est utilisée. */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private WebView web;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams p = getWindow().getAttributes();
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(p);
        }
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(22, 39, 30));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setLongClickable(false);
        web.setOnLongClickListener(v -> true);
        web.setHapticFeedbackEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder().setDomain(HOST)
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return loader.shouldInterceptRequest(r.getUrl()); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !HOST.equals(r.getUrl().getHost()); }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                // Mémoire saturée : on relance proprement, la sauvegarde automatique est intacte.
                startActivity(new Intent(MainActivity.this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TASK | Intent.FLAG_ACTIVITY_NEW_TASK));
                finish();
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(), "Canopee");
        setContentView(web);
        hideBars();
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        web.loadUrl(Uri.parse("https://" + HOST + "/assets/index.html").toString());
    }

    @SuppressWarnings("deprecation")
    private void hideBars() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    private void back() { web.evaluateJavascript("window.onBack ? onBack() : false", r -> { if (!"true".equals(r)) moveTaskToBack(true); }); }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() { back(); }
    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) hideBars(); }
    @Override protected void onPause() { super.onPause(); web.evaluateJavascript("window.onHide && onHide()", r -> { }); }
    @Override protected void onStop() { super.onStop(); web.onPause(); }
    @Override protected void onStart() { super.onStart(); web.onResume(); }
    @Override protected void onResume() { super.onResume(); hideBars(); web.evaluateJavascript("window.onShow && onShow()", null); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }

    /** Sauvegardes dans les fichiers privés de l'application. */
    private class Bridge {
        private File file(String k) { return new File(getFilesDir(), "save-" + k.replaceAll("[^a-z0-9]", "") + ".json"); }
        @JavascriptInterface public boolean save(String k, String v) {
            File f = file(k), t = new File(f.getPath() + ".tmp");
            try (FileOutputStream o = new FileOutputStream(t)) { o.write(v.getBytes(StandardCharsets.UTF_8)); o.getFD().sync(); } catch (Exception e) { return false; }
            return t.renameTo(f);
        }
        @JavascriptInterface public String load(String k) {
            try { File f = file(k); return f.exists() ? new String(Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8) : ""; } catch (Exception e) { return ""; }
        }
        @JavascriptInterface public void remove(String k) { file(k).delete(); }
        @JavascriptInterface public void vibrate(int ms) {
            Vibrator v = getSystemService(Vibrator.class);
            if (v != null && v.hasVibrator()) v.vibrate(VibrationEffect.createOneShot(Math.max(1, Math.min(60, ms)), 70));
        }
    }
}
