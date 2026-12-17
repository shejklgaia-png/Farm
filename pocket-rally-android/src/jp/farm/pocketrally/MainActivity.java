package jp.farm.pocketrally;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.TextView;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

public final class MainActivity extends Activity {
    // Keep this origin stable between releases so localStorage survives upgrades.
    private static final String ORIGIN = "https://pocket-rally.invalid/";
    private WebView game;
    private GameUpdates updates;
    private boolean busy;
    private AlertDialog progress;

    private String readGame() throws IOException {
        try (InputStream input = getAssets().open("index.html");
             ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[16384];
            int count;
            while ((count = input.read(buffer)) != -1) {
                bytes.write(buffer, 0, count);
            }
            return new String(bytes.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    private void load(String page) {
        game.loadDataWithBaseURL(ORIGIN, page, "text/html", "UTF-8", ORIGIN);
    }

    private void checkUpdate(final Release request) {
        if (busy || updates == null) return;
        busy = true;
        toast(request == null ? "更新を確認中…" : "ダウンロード中…");
        new Thread(new Runnable() {
            @Override public void run() {
                try {
                    if (request == null) {
                        final Release found = updates.check();
                        runOnUiThread(new Runnable() {
                            @Override public void run() {
                                busy = false;
                                if (isFinishing() || isDestroyed()) return;
                                if (found == null) { toast("最新版です  v" + updates.name); return; }
                                // Ask only on the title screen. Never restart an active drive.
                                game.evaluateJavascript("document.getElementById('drive').hidden", new android.webkit.ValueCallback<String>() {
                                    @Override public void onReceiveValue(String title) {
                                        if (isFinishing() || isDestroyed()) return;
                                        if (!"true".equals(title)) {
                                            toast("更新があります。タイトルの「更新」から適用できます。");
                                            return;
                                        }
                                        confirm(found);
                                    }
                                });
                            }
                        });
                    } else {
                        final String page = new String(updates.install(request), StandardCharsets.UTF_8);
                        runOnUiThread(new Runnable() {
                            @Override public void run() {
                                busy = false;
                                if (isFinishing() || isDestroyed()) return;
                                progress.dismiss();
                                load(page);
                                toast("v" + updates.name + " に更新しました");
                            }
                        });
                    }
                } catch (Exception e) {
                    runOnUiThread(new Runnable() {
                        @Override public void run() {
                            busy = false;
                            if (isFinishing() || isDestroyed()) return;
                            if (progress != null) progress.dismiss();
                            toast("更新を確認できません。現在の版で遊べます。");
                        }
                    });
                }
            }
        }, "pocket-rally-update").start();
    }

    private void confirm(final Release found) {
        new AlertDialog.Builder(this).setTitle("ポケットラリーの更新")
                .setMessage("v" + updates.name + " → v" + found.name + "\nセーブを残して更新しますか？")
                .setNegativeButton("あとで", null)
                .setPositiveButton("更新する", new android.content.DialogInterface.OnClickListener() {
                    @Override public void onClick(android.content.DialogInterface dialog, int which) {
                        progress = new AlertDialog.Builder(MainActivity.this)
                                .setMessage("更新データを確認しています…").setCancelable(false).show();
                        checkUpdate(found);
                    }
                }).show();
    }

    private void toast(String message) {
        android.widget.Toast.makeText(this, message, android.widget.Toast.LENGTH_SHORT).show();
    }

    @Override
    @SuppressLint("SetJavaScriptEnabled")
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        final String source;
        try {
            source = readGame();
        } catch (IOException e) {
            TextView message = new TextView(this);
            message.setText("ゲームを読み込めませんでした。APKをもう一度インストールしてください。");
            setContentView(message);
            return;
        }
        game = new WebView(this);
        game.setBackgroundColor(Color.rgb(20, 37, 74));
        WebSettings options = game.getSettings();
        options.setDomStorageEnabled(true);
        options.setAllowContentAccess(false);
        options.setAllowFileAccess(false);
        options.setBlockNetworkLoads(true);
        options.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        options.setJavaScriptCanOpenWindowsAutomatically(false);
        options.setJavaScriptEnabled(true);
        options.setTextZoom(100);
        options.setUseWideViewPort(true);
        game.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return true;
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return true;
            }
        });
        setContentView(game);
        byte[] active = null;
        try {
            updates = new GameUpdates(this);
            active = updates.current();
        } catch (Exception ignored) { updates = null; }
        game.setWebChromeClient(new android.webkit.WebChromeClient() {
            @Override public boolean onJsAlert(WebView view, String url, String message,
                                                android.webkit.JsResult result) {
                result.confirm();
                if ("pocket-rally:update".equals(message)) {
                    if (updates != null) checkUpdate(null);
                    else toast("更新を利用できません");
                }
                return true;
            }
        });
        load(active == null ? source : new String(active, StandardCharsets.UTF_8));
    }

    @Override public void onWindowFocusChanged(boolean active) {
        super.onWindowFocusChanged(active);
        if (active) {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION |
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        }
    }

    @Override public void onBackPressed() {
        if (game == null) { finish(); return; }
        game.evaluateJavascript(
            "(function(){var dialog=document.getElementById('overlay');" +
            "var drive=document.getElementById('drive');" +
            "if(!dialog||!drive||(dialog.hidden&&drive.hidden))return false;" +
            "window.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape'}));return true;})()",
            new android.webkit.ValueCallback<String>() {
                @Override public void onReceiveValue(String result) {
                    if ("false".equals(result)) finish();
                }
            });
    }

    @Override protected void onPause() {
        if (game != null) {
            game.evaluateJavascript("window.dispatchEvent(new Event('blur'))", null);
            game.onPause();
        }
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        if (game != null) game.onResume();
    }

    @Override protected void onDestroy() {
        if (progress != null) progress.dismiss();
        if (game != null) {
            setContentView(new View(this));
            game.destroy();
            game = null;
        }
        super.onDestroy();
    }
}
