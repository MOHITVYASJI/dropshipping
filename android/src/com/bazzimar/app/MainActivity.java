// The shop inside a WebView. shortcut: no push notifications or voice search (WebView has neither);
// move to a Trusted Web Activity when the app is built with Google's libraries.
package com.bazzimar.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.CookieManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

public class MainActivity extends Activity {
    private static final String HOME = "https://shopeeasy-sg.onrender.com/";
    private static final int PICK_FILE = 1;
    private WebView web;
    private ValueCallback<Uri[]> picked;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setUserAgentString(s.getUserAgentString() + " BazzimarApp");
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true); // payment pages need it
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return openOutside(url);
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (!request.isForMainFrame()) return;
                view.loadDataWithBaseURL(HOME, "<meta name=viewport content='width=device-width'>"
                        + "<body style='font-family:sans-serif;text-align:center;padding:30vh 24px'>"
                        + "<h2>No internet connection</h2><p><a href='" + HOME + "'>Try again</a></p>", "text/html", "utf-8", null);
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (picked != null) picked.onReceiveValue(null);
                picked = callback;
                Intent pick = params.createIntent();
                pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                try {
                    startActivityForResult(pick, PICK_FILE);
                } catch (ActivityNotFoundException e) {
                    picked = null;
                    return false;
                }
                return true;
            }
        });
        if (state == null || web.restoreState(state) == null) web.loadUrl(HOME);
    }

    /** Web pages stay in the app (payment and bank pages included); chat, social, UPI, phone and mail open their own apps. */
    private boolean openOutside(String url) {
        Uri uri = Uri.parse(url);
        String scheme = String.valueOf(uri.getScheme());
        String host = String.valueOf(uri.getHost()).replaceFirst("^www\\.", "");
        boolean web = scheme.equals("https") || scheme.equals("http");
        if (web && !host.matches("wa\\.me|api\\.whatsapp\\.com|instagram\\.com|facebook\\.com|youtube\\.com|youtu\\.be|t\\.me")) return false;
        try {
            Intent intent = scheme.equals("intent") ? Intent.parseUri(url, Intent.URI_INTENT_SCHEME) : new Intent(Intent.ACTION_VIEW, uri);
            // a page must not pick which component it starts
            intent.addCategory(Intent.CATEGORY_BROWSABLE);
            intent.setComponent(null);
            intent.setSelector(null);
            startActivity(intent);
        } catch (Exception e) {
            Toast.makeText(this, "No app on this phone can open this", Toast.LENGTH_SHORT).show();
        }
        return true;
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (request != PICK_FILE || picked == null) return;
        Uri[] files = WebChromeClient.FileChooserParams.parseResult(result, data);
        ClipData many = result == RESULT_OK && data != null ? data.getClipData() : null;
        if (many != null) {
            files = new Uri[many.getItemCount()];
            for (int i = 0; i < files.length; i++) files[i] = many.getItemAt(i).getUri();
        }
        picked.onReceiveValue(files);
        picked = null;
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        web.saveState(state);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }
}
