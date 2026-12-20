package io.github.tbhwl.txtsplitter;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.view.View;
import android.webkit.*;
import android.widget.FrameLayout;
import java.io.*;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net/";
    private static final int PICK = 10, SAVE = 11;
    private ValueCallback<Uri[]> chooser;
    private WebView web;
    private final Exporter exporter = new Exporter();

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(Color.rgb(248,247,241));
        frame.setOnApplyWindowInsetsListener((v, insets) -> {
            v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
        web = new WebView(this);
        frame.addView(web);
        setContentView(frame);
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                String url = req.getUrl().toString();
                for (String asset : Arrays.asList("index.html", "style.css", "core.js", "app.js")) {
                    if (!url.equals(ORIGIN + asset)) continue;
                    String mime = asset.endsWith("js") ? "application/javascript" :
                        asset.endsWith("css") ? "text/css" : "text/html";
                    try {
                        return new WebResourceResponse(mime, "UTF-8", getAssets().open(asset));
                    } catch (IOException ignored) { break; }
                }
                return new WebResourceResponse("text/plain", "UTF-8", null);
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                                     FileChooserParams params) {
                if (chooser != null) chooser.onReceiveValue(null);
                chooser = callback;
                Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                try { startActivityForResult(pick, PICK); }
                catch (RuntimeException e) {
                    chooser.onReceiveValue(null);
                    chooser = null;
                    notifyPage("无法打开文件选择器");
                }
                return true;
            }
        });
        web.addJavascriptInterface(exporter, "PaperAndroid");
        web.loadUrl(ORIGIN + "index.html");
    }

    private void notifyPage(String message) {
        runOnUiThread(() -> {
            if (web != null) web.evaluateJavascript("window.saved(" + org.json.JSONObject.quote(message) + ")", null);
        });
    }

    // Only local application assets can call this interface. No JS-supplied paths are opened.
    public final class Exporter {
        private File file;
        private OutputStream output;
        private String name;
        private long size;
        private boolean waiting;
        @JavascriptInterface public synchronized boolean begin(String target) {
            if (waiting || target == null || !(target.endsWith(".zip") || target.endsWith(".txt"))) return false;
            cancel();
            try {
                file = File.createTempFile("paper-", ".part", getCacheDir());
                output = new BufferedOutputStream(new FileOutputStream(file));
                name = target.replace('/', '_').replace('\\', '_');
                size = 0;
                return true;
            } catch (IOException e) { cancel(); return false; }
        }
        @JavascriptInterface public synchronized boolean append(String chunk) {
            if (output == null || chunk.length() > 32768) return false;
            try {
                byte[] bytes = Base64.decode(chunk, Base64.NO_WRAP);
                size += bytes.length;
                if (size > 72L * 1024 * 1024) return false;
                output.write(bytes);
                return true;
            } catch (IOException | IllegalArgumentException e) { return false; }
        }
        @JavascriptInterface public synchronized void finish() {
            if (output == null) { notifyPage("没有可保存的数据"); return; }
            try { output.close(); }
            catch (IOException e) { cancel(); notifyPage("临时文件写入失败"); return; }
            output = null;
            waiting = true;
            Intent save = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType(name.endsWith(".zip") ? "application/zip" : "text/plain")
                .putExtra(Intent.EXTRA_TITLE, name);
            runOnUiThread(() -> {
                try { startActivityForResult(save, SAVE); }
                catch (RuntimeException e) { cancel(); notifyPage("无法选择保存位置"); }
            });
        }
        @JavascriptInterface public synchronized void cancel() {
            if (output != null) try { output.close(); } catch (IOException ignored) {}
            output = null;
            if (file != null) file.delete();
            file = null;
            waiting = false;
        }
        synchronized void writeTo(Uri destination) {
            if (file == null || !waiting) { notifyPage("请重新导出"); return; }
            try (InputStream in = new FileInputStream(file);
                 OutputStream out = getContentResolver().openOutputStream(destination,"w")) {
                if (out == null) throw new IOException();
                byte[] data = new byte[32768];
                int n;
                while ((n = in.read(data)) != -1) out.write(data,0,n);
            } catch (IOException | RuntimeException e) {
                notifyPage("保存失败，请检查目标位置和可用空间");
                return;
            } finally { cancel(); }
            notifyPage("已保存到所选位置");
        }
    }

    private boolean valid(Uri uri) { return uri != null && "content".equals(uri.getScheme()); }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        boolean ok = result == RESULT_OK && data != null;
        if (code == PICK && chooser != null) {
            List<Uri> files = new ArrayList<>();
            if (ok) {
                ClipData clip = data.getClipData();
                if (clip != null) {
                    for (int i=0; i<clip.getItemCount(); i++) {
                        Uri uri = clip.getItemAt(i).getUri();
                        if (valid(uri)) files.add(uri);
                    }
                } else if (valid(data.getData())) files.add(data.getData());
            }
            chooser.onReceiveValue(files.isEmpty() ? null : files.toArray(new Uri[0]));
            chooser = null;
        } else if (code == SAVE) {
            if (ok && valid(data.getData())) {
                Uri uri = data.getData();
                new Thread(() -> exporter.writeTo(uri)).start();
            } else {
                exporter.cancel();
                notifyPage("已取消保存");
            }
        }
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("(()=>{const d=document.querySelector('dialog[open]');if(d)d.close();return !!d})()",
            handled -> { if (!"true".equals(handled)) finish(); });
    }
    @Override protected void onDestroy() {
        if (chooser != null) chooser.onReceiveValue(null);
        exporter.cancel();
        web.destroy();
        web = null;
        super.onDestroy();
    }
}
