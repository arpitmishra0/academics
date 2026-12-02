package com.demo.studentportal;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Shell: shows the bundled student portal page (assets/www/index.html) in a full-screen WebView.
 *  The page itself shows "No internet" / "Can't reach the server" on its login screen.
 *  If the page itself cannot open, the app shows its own screen instead of Android's "Webpage not available". */
public class MainActivity extends Activity {
    private static final String START = "file:///android_asset/www/index.html";
    private WebView web;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(Color.parseColor("#0D2A62"));

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);   // keeps the "stay signed in" option working
        s.setAllowFileAccess(true);     // needed for file:///android_asset on some WebView versions

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                if ("file".equals(u.getScheme())) return false;      // stay inside the app
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
                return true;                                          // outside links open in the browser
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError err) {
                if (req.isForMainFrame()) showProblem(view, String.valueOf(err.getDescription()));
            }
        });
        setContentView(web);

        if (state != null && web.restoreState(state) != null) return;
        web.loadUrl(START);
    }

    /** Our own screen in place of Android's error page, with a button that tries again. */
    private void showProblem(WebView view, String detail) {
        String html = "<!doctype html><html><head><meta charset='utf-8'>"
            + "<meta name='viewport' content='width=device-width,initial-scale=1'>"
            + "<style>body{margin:0;font:15px/1.5 system-ui,sans-serif;background:#F2F4F9;color:#1F232C}"
            + "header{background:#0D2A62;color:#fff;padding:20px 16px;border-bottom:3px solid #CB3438;font-weight:700;font-size:20px}"
            + "main{padding:24px 16px}.box{background:#fff;border:1px solid #DDE2EC;border-radius:12px;padding:18px;max-width:420px;margin:0 auto}"
            + "h1{font-size:18px;margin:0 0 8px}p{margin:0 0 14px;color:#5B6476}small{color:#5B6476}"
            + "a{display:block;text-align:center;background:#0D2A62;color:#fff;padding:12px;border-radius:8px;text-decoration:none;font-weight:700}</style>"
            + "</head><body><header>Student Progress Portal</header><main><div class='box'>"
            + "<h1>The app couldn't open</h1><p>Close the app and open it again. If this keeps happening, reinstall the latest version.</p>"
            + "<a href='" + START + "'>Try again</a><p></p><small>Details: " + android.text.Html.escapeHtml(detail) + "</small>"
            + "</div></main></body></html>";
        view.loadDataWithBaseURL("file:///android_asset/", html, "text/html", "utf-8", null);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();   // back button moves between tabs first
        else super.onBackPressed();
    }
}
