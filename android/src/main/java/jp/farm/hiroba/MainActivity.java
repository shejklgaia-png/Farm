package jp.farm.hiroba;

import android.app.Activity;
import android.app.ActivityManager;
import android.content.ComponentName;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.app.AlertDialog;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Gravity;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.Toast;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.text.InputType;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.*;
import androidx.webkit.WebViewAssetLoader;
import java.io.ByteArrayInputStream;

public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/assets/index.html";
    private static final String SERA_PACKAGE = "org.shejklgaia.sera.release";
    private static final String SERA_PAGE = "https://" + HOST + "/assets/games/sera/index.html";
    private static final int PICK_FILE = 81;
    private WebView web;
    private ValueCallback<Uri[]> pendingFile;
    private AlertDialog backDialog, adminDialog;
    private FarmUpdates updates;
    private FarmKiosk kiosk;
    private boolean kioskRestored;
    private Button admin, sera;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private boolean checking, installing, checkedAtStartup;
    private FarmUpdates.Version available;
    private String checkError;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().setStatusBarColor(0xff142b25);
        getWindow().setNavigationBarColor(0xff142b25);
        updates = new FarmUpdates(this);
        kiosk = new FarmKiosk(this);
        web = new WebView(this);
        web.setBackgroundColor(0xff142b25);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setHorizontalScrollBarEnabled(false);
        web.setVerticalScrollBarEnabled(false);
        web.setOnLongClickListener(v -> true);
        web.setHapticFeedbackEnabled(false);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(false);
        settings.setTextZoom(100);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setMediaPlaybackRequiresUserGesture(true);

        WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
            .build();
        web.setWebViewClient(new WebViewClient() {
            private boolean internal(Uri uri) {
                return "https".equals(uri.getScheme()) && HOST.equals(uri.getHost())
                    && uri.getPath() != null && uri.getPath().startsWith("/assets/");
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !internal(request.getUrl());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return !internal(Uri.parse(url));
            }
            @Override public void onPageStarted(WebView view, String url, android.graphics.Bitmap icon) {
                if(admin != null) admin.setVisibility(View.GONE);
                if(sera != null) sera.setVisibility(View.GONE);
            }
            @Override public void onPageFinished(WebView view, String url) {
                updateSeraButton();
                if(admin != null){admin.setVisibility(View.VISIBLE);admin.setText(isHome(url)?(available!=null?"管理・更新あり":"管理"):"ひろば");}
                if((HOME+"#world-update").equals(url)){
                    view.evaluateJavascript("history.replaceState(null,'',location.pathname)",null);
                    view.post(() -> { if(usable()&&isHome(web.getUrl()))openAdmin(); });
                }
                if(isHome(url)&&!checkedAtStartup){checkedAtStartup=true;checkUpdates(false);}
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (internal(uri)) {
                    WebResourceResponse updated = updates.serve(uri.getPath().substring("/assets/".length()));
                    if(updated != null) return updated;
                    WebResourceResponse response = loader.shouldInterceptRequest(uri);
                    if (response != null) return response;
                    return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",null,new ByteArrayInputStream(new byte[0]));
                }
                // The packing game's operator-initiated texture download may use Wikimedia.
                if ("https".equals(uri.getScheme()) && "thumb.wikimedia.org".equals(uri.getHost())
                        && !request.isForMainFrame()) return null;
                if ("data".equals(uri.getScheme()) || "blob".equals(uri.getScheme()) || "about".equals(uri.getScheme())) return null;
                return new WebResourceResponse("text/plain","UTF-8",403,"Blocked",null,new ByteArrayInputStream(new byte[0]));
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (pendingFile != null) pendingFile.onReceiveValue(null);
                pendingFile = callback;
                try { startActivityForResult(params.createIntent(), PICK_FILE); }
                catch (Exception e) { pendingFile.onReceiveValue(null); pendingFile = null; }
                return true;
            }
        });
        FrameLayout frame = new FrameLayout(this);
        frame.addView(web,new FrameLayout.LayoutParams(-1,-1));
        admin = new Button(this);
        admin.setText("管理");
        admin.setTextSize(13);
        admin.setAllCaps(false);
        admin.setVisibility(View.GONE);
        admin.setContentDescription("管理者用メニュー。長押しで開く");
        FrameLayout.LayoutParams ap = new FrameLayout.LayoutParams(-2,-2,Gravity.BOTTOM|Gravity.END);
        int pad=(int)(12*getResources().getDisplayMetrics().density+.5f);
        ap.setMargins(pad,pad,pad,pad);
        frame.addView(admin,ap);
        admin.setOnClickListener(v -> Toast.makeText(this,isHome(web.getUrl())?"管理メニューは長押しで開きます":"長押しでひろばに戻ります",Toast.LENGTH_SHORT).show());
        admin.setOnLongClickListener(v -> {
            if(isHome(web.getUrl()))openAdmin();
            else new AlertDialog.Builder(this).setTitle("ひろばに戻りますか？")
                .setNegativeButton("続ける",null).setPositiveButton("戻る",(d,w)->web.loadUrl(HOME)).show();
            return true;
        });
        sera = new Button(this);
        sera.setText("SERA アプリを開く");
        sera.setAllCaps(false);
        sera.setVisibility(View.GONE);
        sera.setOnClickListener(v -> launchSera());
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.addView(frame, new LinearLayout.LayoutParams(-1, 0, 1));
        root.addView(sera, new LinearLayout.LayoutParams(-1, -2));
        setContentView(root);
        if (state == null || web.restoreState(state) == null) web.loadUrl(HOME);
        immersive();
    }
    private boolean canLeaveFarm() {
        ActivityManager manager = (ActivityManager) getSystemService(ACTIVITY_SERVICE);
        return manager != null && manager.getLockTaskModeState() == ActivityManager.LOCK_TASK_MODE_NONE;
    }
    private void updateSeraButton() {
        if (sera != null) sera.setVisibility(usable() && SERA_PAGE.equals(web.getUrl()) && canLeaveFarm()
                ? View.VISIBLE : View.GONE);
    }
    private void launchSera() {
        if (!usable() || !SERA_PAGE.equals(web.getUrl()) || !canLeaveFarm()) return;
        PackageManager packages = getPackageManager();
        try {
            Intent launch = packages.getLaunchIntentForPackage(SERA_PACKAGE);
            ComponentName component = launch != null ? launch.getComponent() : null;
            if (component == null || !SERA_PACKAGE.equals(component.getPackageName())) {
                showSeraUnavailable();
                return;
            }
            ActivityInfo target = packages.getActivityInfo(component, 0);
            if (!target.enabled || !target.exported || !target.applicationInfo.enabled
                    || !SERA_PACKAGE.equals(target.packageName)) {
                showSeraUnavailable();
                return;
            }
            startActivity(launch);
        } catch (PackageManager.NameNotFoundException | android.content.ActivityNotFoundException | SecurityException e) {
            showSeraUnavailable();
        }
    }
    private void showSeraUnavailable() {
        new AlertDialog.Builder(this).setTitle("SERA アプリを開けません")
            .setMessage("この端末にSERAのAndroid版がインストールされ、有効になっていることを確認してください。")
            .setPositiveButton("OK", null).show();
    }
    private boolean isHome(String url) {
        if(url==null)return false;
        Uri uri=Uri.parse(url);
        return HOST.equals(uri.getHost())&&"/assets/index.html".equals(uri.getPath());
    }
    private boolean usable() { return !isFinishing()&&!isDestroyed()&&web!=null; }
    private void updateBadge() {
        if(admin==null)return;
        if(!isHome(web.getUrl()))return;
        admin.setText(installing?"更新中":available!=null?"管理・更新あり":"管理");
    }
    private void checkUpdates(boolean showMenu) {
        if(installing||checking){if(showMenu)Toast.makeText(this,"更新情報を確認中です",Toast.LENGTH_SHORT).show();return;}
        checking=true;checkError=null;
        worker.execute(() -> {
            FarmUpdates.Version latest=null;String error=null;
            try{latest=updates.check();}catch(Exception e){error="通信または更新情報の確認に失敗しました。";}
            final FarmUpdates.Version result=latest;final String failure=error;
            runOnUiThread(() -> {
                checking=false;if(!usable())return;
                checkError=failure;available=result!=null&&!result.id.equals(updates.current())?result:null;
                updateBadge();
                if(showMenu&&isHome(web.getUrl()))showAdmin();
            });
        });
    }
    private void openAdmin() {
        if(installing){Toast.makeText(this,"更新中です",Toast.LENGTH_SHORT).show();return;}
        if(kiosk.hasPin()) authenticate(this::showAdmin);
        else showAdmin();
    }
    private EditText pinField(String hint) {
        EditText field=new EditText(this);
        field.setInputType(InputType.TYPE_CLASS_NUMBER|InputType.TYPE_NUMBER_VARIATION_PASSWORD);
        field.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(12)});
        field.setHint(hint);
        return field;
    }
    private void authenticate(Runnable action) {
        EditText pin=pinField("管理者PIN");
        AlertDialog dialog=new AlertDialog.Builder(this).setTitle("管理者認証").setView(pin)
            .setNegativeButton("キャンセル",null).setPositiveButton("確認",null).create();
        dialog.setOnDismissListener(d->immersive());
        dialog.show();
        dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{
            if(kiosk.waitSeconds()>0){pin.setError(kiosk.waitSeconds()+"秒後に再試行してください");return;}
            if(!kiosk.verify(pin.getText().toString())){pin.setText("");pin.setError("PINが違います");return;}
            dialog.dismiss();action.run();
        });
    }
    private void createPin(Runnable action) {
        LinearLayout box=new LinearLayout(this);box.setOrientation(LinearLayout.VERTICAL);
        int pad=(int)(20*getResources().getDisplayMetrics().density);box.setPadding(pad,0,pad,0);
        EditText pin=pinField("6〜12桁の数字"),repeat=pinField("もう一度入力");
        box.addView(pin);box.addView(repeat);
        AlertDialog dialog=new AlertDialog.Builder(this).setTitle("管理者PINを設定")
            .setMessage("解除に必要なPINです。職員が安全な場所に記録してください。")
            .setView(box).setNegativeButton("キャンセル",null).setPositiveButton("保存",null).create();
        dialog.setOnDismissListener(d->immersive());dialog.show();
        dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{
            String value=pin.getText().toString();
            if(!value.matches("[0-9]{6,12}")||!value.equals(repeat.getText().toString())){repeat.setError("6〜12桁の同じ数字を入力");return;}
            try{kiosk.setPin(value);dialog.dismiss();action.run();}
            catch(Exception e){repeat.setError("保存できませんでした");}
        });
    }
    private void kioskAction() {
        if(kiosk.locked()){
            try{kiosk.exit();immersive();Toast.makeText(this,"キオスク解除",Toast.LENGTH_SHORT).show();}
            catch(Exception e){Toast.makeText(this,"解除に失敗しました",Toast.LENGTH_LONG).show();}
            return;
        }
        if(!kiosk.owner()){
            new AlertDialog.Builder(this).setTitle("端末管理者設定が必要です")
                .setMessage("施設の管理者がPCからADBでDevice Ownerを設定してください。通常の全画面モードは引き続き使用できます。")
                .setPositiveButton("OK",null).show();return;
        }
        Runnable enter=()->{
            try{kiosk.enter();immersive();Toast.makeText(this,"キオスク開始",Toast.LENGTH_SHORT).show();}
            catch(Exception e){Toast.makeText(this,"キオスクを開始できませんでした",Toast.LENGTH_LONG).show();}
        };
        if(!kiosk.hasPin())createPin(enter);else enter.run();
    }
    private void releaseOwner() {
        new AlertDialog.Builder(this).setTitle("端末管理権限を解除しますか？")
            .setMessage("再びキオスクを使うにはPCで端末管理者設定が必要です。")
            .setNegativeButton("キャンセル",null).setPositiveButton("解除",(d,w)->{
                try{kiosk.releaseOwner();immersive();Toast.makeText(this,"端末管理権限を解除しました",Toast.LENGTH_SHORT).show();}
                catch(Exception e){Toast.makeText(this,"解除できませんでした。端末管理者に確認してください",Toast.LENGTH_LONG).show();}
            }).show();
    }
    private void showAdmin() {
        if(!usable()||!isHome(web.getUrl()))return;
        if(adminDialog!=null&&adminDialog.isShowing())adminDialog.dismiss();
        String version=updates.current();
        if(version.length()>12)version=version.substring(0,12);
        String status=checking?"確認中":checkError!=null?checkError:available!=null?"新しいゲームデータがあります。":"最新の確認結果：更新なし";
        java.util.ArrayList<String> labels=new java.util.ArrayList<>();
        java.util.ArrayList<Runnable> actions=new java.util.ArrayList<>();
        labels.add(available!=null?"ゲームを更新する":"最新版を確認");actions.add(()->{if(available!=null)confirmUpdate(available);else checkUpdates(true);});
        if(!updates.isBundled()){labels.add("内蔵版に戻す");actions.add(this::confirmRestore);}
        labels.add(kiosk.locked()?"キオスクを解除":"キオスクを開始");actions.add(this::kioskAction);
        if(kiosk.hasPin()){labels.add("管理者PINを変更");actions.add(()->createPin(this::showAdmin));}
        if(kiosk.owner()&&!kiosk.locked()){labels.add("端末管理権限を解除");actions.add(this::releaseOwner);}
        adminDialog=new AlertDialog.Builder(this).setTitle("管理者メニュー｜"+(kiosk.locked()?"キオスク中":"通常"))
            .setItems(labels.toArray(new String[0]),(d,w)->actions.get(w).run())
            .setNegativeButton("閉じる",null).create();
        adminDialog.setOnDismissListener(d->immersive());adminDialog.show();
        Toast.makeText(this,status+" / "+version,Toast.LENGTH_SHORT).show();
    }
    private void confirmUpdate(FarmUpdates.Version version) {
        if(!isHome(web.getUrl())||installing)return;
        new AlertDialog.Builder(this).setTitle("ゲームデータを更新しますか？")
            .setMessage("通信を使用します。更新が完了するまでこの画面を開いてください。")
            .setNegativeButton("キャンセル",null).setPositiveButton("更新",(d,w)->installUpdate(version)).show();
    }
    private void installUpdate(FarmUpdates.Version version) {
        if(installing||!isHome(web.getUrl()))return;
        installing=true;updateBadge();
        AlertDialog progress=new AlertDialog.Builder(this).setTitle("更新中").setMessage("ゲームデータを取得・検証しています。").setCancelable(false).create();
        progress.show();
        worker.execute(()->{
            String err=null;try{updates.install(version);}catch(Exception e){err="更新できませんでした。今までのデータを維持しています。";}
            final String failure=err;
            runOnUiThread(()->{
                installing=false;if(!usable())return;progress.dismiss();
                if(failure==null){available=null;web.clearCache(false);web.loadUrl(HOME);}
                updateBadge();
                new AlertDialog.Builder(this).setTitle(failure==null?"更新完了":"更新失敗")
                    .setMessage(failure==null?"新しいゲームデータで遊べます。":failure).setPositiveButton("OK",(d,w)->immersive()).show();
            });
        });
    }
    private void confirmRestore() {
        new AlertDialog.Builder(this).setTitle("内蔵版に戻しますか？").setMessage("ゲームの内容だけを初回インストール時の版に戻します。")
            .setNegativeButton("キャンセル",null).setPositiveButton("戻す",(d,w)->{
                try{updates.restoreBundled();available=null;web.clearCache(false);web.loadUrl(HOME);updateBadge();checkUpdates(false);}
                catch(Exception e){Toast.makeText(this,"復元できませんでした",Toast.LENGTH_SHORT).show();}
            }).show();
    }
    private void immersive() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                c.hide(WindowInsets.Type.systemBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN |
                View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN |
                View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
        }
    }
    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) { immersive(); updateSeraButton(); }
    }
    @Override protected void onResume() {
        super.onResume();if(web!=null)web.onResume();immersive();updateSeraButton();
        if(!kioskRestored){kioskRestored=true;
            if(kiosk.owner()&&kiosk.hasPin()&&kiosk.wanted())getWindow().getDecorView().post(()->{
                if(!usable())return;
                try{kiosk.enter();immersive();updateSeraButton();}catch(Exception e){Toast.makeText(this,"キオスク再開に失敗しました",Toast.LENGTH_LONG).show();}
            });
        }
    }
    @Override protected void onPause() { if (web != null) web.onPause(); super.onPause(); }
    @Override protected void onSaveInstanceState(Bundle state) { if (web != null) web.saveState(state); super.onSaveInstanceState(state); }
    @Override public void onBackPressed() {
        if (web == null || (backDialog != null && backDialog.isShowing())) return;
        if(kiosk.locked()) return;
        String url = web.getUrl();
        if (url == null || "/assets/index.html".equals(Uri.parse(url).getPath())) return;
        backDialog = new AlertDialog.Builder(this)
            .setTitle("ゲームひろばへ戻りますか？")
            .setMessage("途中のゲームは終了します。")
            .setNegativeButton("ゲームを続ける", (d,w) -> immersive())
            .setPositiveButton("ひろばへ戻る", (d,w) -> { web.loadUrl(HOME); immersive(); })
            .create();
        backDialog.setOnDismissListener(d -> immersive());
        backDialog.show();
    }
    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == PICK_FILE && pendingFile != null) {
            pendingFile.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,data));
            pendingFile = null;
        }
    }
    @Override protected void onDestroy() {
        worker.shutdownNow();
        if (pendingFile != null) { pendingFile.onReceiveValue(null); pendingFile = null; }
        if (web != null) { web.stopLoading(); web.destroy(); web = null; }
        super.onDestroy();
    }
}
