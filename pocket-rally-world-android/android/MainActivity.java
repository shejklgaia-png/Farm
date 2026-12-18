package jp.farm.pocketrally.world;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.*;
import android.widget.TextView;
import android.widget.Toast;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

@SuppressWarnings("deprecation")
public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://pocket-rally.invalid/";
    private static final int PICK_PHOTO = 790;
    private WebView game;
    private byte[] pending;

    private void message(String text) {
        if (!isFinishing() && !isDestroyed()) Toast.makeText(this, text, Toast.LENGTH_SHORT).show();
    }
    private void fullScreen() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.systemBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY |
                    View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN |
                    View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN |
                    View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    // Only a local, self-contained HTML game is loaded. The single bridge opens
    // the system document chooser, so the player chooses each output location.
    public final class Photos {
        @JavascriptInterface public void checkWorld(){runOnUiThread(MainActivity.this::check);}
        @JavascriptInterface public void savePng(String dataURL) {
            String tag="data:image/png;base64,";
            if (dataURL==null || !dataURL.startsWith(tag) || dataURL.length()>16777216) {
                runOnUiThread(() -> message("画像を確認できませんでした"));
                return;
            }
            try {
                final byte[] png = Base64.decode(dataURL.substring(tag.length()),Base64.DEFAULT);
                if (png.length < 24 || png[0]!=(byte)137 || png[1]!=80 || png[2]!=78 ||
                        png[3]!=71 || png[4]!=13 || png[5]!=10 || png[6]!=26 || png[7]!=10) {
                    throw new IllegalArgumentException();
                }
                runOnUiThread(() -> chooseFile(png));
            } catch (IllegalArgumentException ex) {
                runOnUiThread(() -> message("PNG を読み込めませんでした"));
            }
        }
    }
    private void chooseFile(byte[] png) {
        if (isFinishing() || isDestroyed() || game==null || pending!=null) return;
        pending = png;
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("image/png");
        intent.putExtra(Intent.EXTRA_TITLE, String.format(Locale.ROOT,"PocketRally_%d.png",System.currentTimeMillis()));
        try { startActivityForResult(intent,PICK_PHOTO); }
        catch (RuntimeException ex) { pending=null; message("保存先を選択できませんでした"); }
    }
    @Override protected void onActivityResult(int code,int result,Intent data) {
        super.onActivityResult(code,result,data);
        if (code!=PICK_PHOTO) return;
        final byte[] buffer=pending; pending=null;
        if (result!=RESULT_OK || data==null || data.getData()==null) return;
        if (buffer==null) { message("もう一度撮影してください");return; }
        final Uri uri=data.getData();
        if (!"content".equals(uri.getScheme())) { message("別の保存先を選んでください");return; }
        new Thread(() -> {
            try {
                try(OutputStream stream=getContentResolver().openOutputStream(uri,"wt")) {
                    if(stream==null)throw new IOException();
                    stream.write(buffer);
                }
                runOnUiThread(() -> message("写真を保存しました"));
            } catch (IOException | RuntimeException ex) {
                runOnUiThread(() -> message("保存できませんでした"));
            }
        },"ExportPNG").start();
    }

        private boolean checking;
    private static final String KEY="MIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEAzthvx0PJ7zknu4Gwevq1hyx5UXntpJQJ1qYI8qVQ0AQ5RDsXlth5ITzMB6C9Ah21zWFWavF+bTViKJMFwvrsXOd5Ru3/Zuq7GnClTOeEO8QqzRqIAsWGPx1XKPw4b4YS4ClWf2h7+SxoUnk2aq/R+slGYAg6WKInYAUBWbP3QV1PmDBDshkB9qjDd5t6f8P+plIl0aFqM1SnAFsdHakslaBKQSi3q7Nv3dFUjt6zkP6ptk2j7FrDXuelopthxCJKMRq3+MKr+sP9DbhTk78EVr7oskh/a5krW7FQu032JHOz1aE8jPKQNu/WAPz2W81Q0Zi/IsPcE7cK5CvF7fk8CTzkGwxSYVMveuv1RqirvaJUmKSALiY8FYOTJy5seUyFeR3nRT7+zOTTwj3YnGqOzhn/iGD1F4rpAgVLZY6NqOAko4nAES6xsV9aPSytFYAgguYWWQexm0DEL6dH9NMS0bZ5mk4cqXGKeV12uD5sUlM1MBD/V6sW8vTjD44Nu/BJAgMBAAE=";
    private static final String URL="https://raw.githubusercontent.com/shejklgaia-png/Farm/main/pocket-rally-world-android/world-update.txt";
    private int version=21005;
    private static byte[] readLimited(InputStream in) throws IOException{
        try(InputStream s=in;ByteArrayOutputStream b=new ByteArrayOutputStream()){
            byte[] buf=new byte[16384];int n;
            while((n=s.read(buf))!=-1){if(b.size()+n>8388608)throw new IOException();b.write(buf,0,n);}
            return b.toByteArray();
        }
    }
    static String[] verify(byte[] raw)throws Exception{
        int i=0;while(i<raw.length&&raw[i]!=10)i++;
        if(i!=512)throw new IOException();
        java.security.Signature v=java.security.Signature.getInstance("SHA256withRSA");
        v.initVerify(java.security.KeyFactory.getInstance("RSA").generatePublic(new java.security.spec.X509EncodedKeySpec(Base64.decode(KEY,0))));
        v.update(raw,i+1,raw.length-i-1);
        if(!v.verify(Base64.decode(raw,0,i,0)))throw new IOException();
        String[] parts=new String(raw,i+1,raw.length-i-1,StandardCharsets.UTF_8).split("\n",2);
        if(!parts[0].matches("WORLD1 [0-9]{1,3}[.][0-9]{1,2}[.][0-9]{1,2}")||!parts[1].contains("</html>"))throw new IOException();
        parts[0]=parts[0].substring(7);return parts;
    }
    static int code(String v){String[] x=v.split("[.]");return Integer.parseInt(x[0])*10000+Integer.parseInt(x[1])*100+Integer.parseInt(x[2]);}
    private android.util.AtomicFile file(){return new android.util.AtomicFile(new File(getFilesDir(),"world.bin"));}
    private String current()throws IOException{
        try{String[] p=verify(readLimited(file().openRead()));if(code(p[0])>version){version=code(p[0]);return p[1];}}catch(Exception ignored){}
        return asset();
    }
    private void note(String msg){Toast.makeText(this,msg,Toast.LENGTH_LONG).show();}
    private void check(){
        if(checking||isFinishing()||isDestroyed())return;
        checking=true;note("WORLD の更新を確認しています");
        new Thread(()->{
            try{
                javax.net.ssl.HttpsURLConnection con=(javax.net.ssl.HttpsURLConnection)new java.net.URL(URL+"?v="+System.currentTimeMillis()).openConnection();
                con.setConnectTimeout(12000);con.setReadTimeout(20000);con.setInstanceFollowRedirects(false);con.setUseCaches(false);
                byte[] raw;
                try{if(con.getResponseCode()!=200)throw new IOException();raw=readLimited(con.getInputStream());}finally{con.disconnect();}
                String[] p=verify(raw);
                runOnUiThread(()->{
                    if(isDestroyed()||isFinishing())return;
                    if(code(p[0])<=version){checking=false;note("現在の WORLD は最新版です");return;}
                    new android.app.AlertDialog.Builder(this).setTitle("WORLD "+p[0]).setMessage("ゲームを保存し、更新して再起動しますか？")
                    .setNegativeButton("キャンセル",null).setOnDismissListener(d->checking=false)
                    .setPositiveButton("更新する",(d,n)->game.evaluateJavascript("window.worldSave()",ok->{
                        if(!"true".equals(ok)){note("保存できませんでした");return;}
                        android.util.AtomicFile f=file();FileOutputStream out=null;
                        try{out=f.startWrite();out.write(raw);f.finishWrite(out);recreate();}
                        catch(Exception e){if(out!=null)f.failWrite(out);note("更新できませんでした");}
                    })).show();
                });
            }catch(Exception e){runOnUiThread(()->{checking=false;note("通信または署名の確認に失敗しました。現在の版を継続します。");});}
        }).start();
    }
    private String asset() throws IOException {
        try (InputStream f=getAssets().open("index.html"); ByteArrayOutputStream out=new ByteArrayOutputStream()) {
            byte[] buf=new byte[16384];int n;
            while ((n=f.read(buf))!=-1) out.write(buf,0,n);
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        }
    }
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        try {
            String html=current();
            game=new WebView(this);
            game.setBackgroundColor(Color.rgb(20,37,74));
            WebSettings s=game.getSettings();
            s.setJavaScriptEnabled(true);
            s.setDomStorageEnabled(true);
            s.setUseWideViewPort(true);
            s.setTextZoom(100);
            s.setAllowContentAccess(false);
            s.setAllowFileAccess(false);
            s.setBlockNetworkLoads(true);
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
            s.setJavaScriptCanOpenWindowsAutomatically(false);
            game.setWebViewClient(new WebViewClient() {
                @Override public boolean shouldOverrideUrlLoading(WebView view,String url) { return true; }
                @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest req) { return true; }
            });
            game.setWebChromeClient(new WebChromeClient());
            game.addJavascriptInterface(new Photos(),"PrAndroid");
            setContentView(game);
            game.loadDataWithBaseURL(ORIGIN,html,"text/html","UTF-8",ORIGIN);
            fullScreen();
        } catch (IOException | RuntimeException ex) {
            TextView text=new TextView(this);
            text.setText("ゲームを開けませんでした。Android System WebView を確認してください。");
            setContentView(text);
        }
    }
    @Override public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus); if(hasFocus)fullScreen();
    }
    @Override protected void onPause() {
        if (game!=null) { game.evaluateJavascript("window.dispatchEvent(new Event('blur'));",null);game.onPause(); }
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume(); if(game!=null)game.onResume();
    }
    @Override public void onBackPressed() {
        if(game==null){finish();return;}
        game.evaluateJavascript("(function(){var d=document.getElementById('drive'),o=document.getElementById('overlay');if(d&&o&&d.hidden&&o.hidden)return false;window.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape'}));return true})()",
                result -> { if (!"true".equals(result)) finish(); });
    }
    @Override protected void onDestroy() {
        if(game!=null){game.removeJavascriptInterface("PrAndroid");game.destroy();game=null;}
        pending=null;super.onDestroy();
    }
}
