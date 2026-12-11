package jp.farm.hiroba;

import android.content.Context;
import android.content.SharedPreferences;
import android.webkit.MimeTypeMap;
import android.webkit.WebResourceResponse;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import java.util.regex.*;

final class FarmUpdates {
    private static final String API = "https://api.github.com/repos/shejklgaia-png/Farm";
    private static final String RAW = "https://raw.githubusercontent.com/shejklgaia-png/Farm/";
    private static final long MAX_TOTAL = 64L * 1024 * 1024, MAX_FILE = 20L * 1024 * 1024;
    private static final Pattern SHA = Pattern.compile("[0-9a-f]{40}");
    private final Context context;
    private final SharedPreferences prefs;
    private final File root;
    private final String bundled;
    private volatile File active;

    static final class Entry {
        final String path, sha; final long size;
        Entry(String path, String sha, long size) { this.path=path; this.sha=sha; this.size=size; }
    }
    static final class Version {
        final String commit, id;
        final List<Entry> files;
        Version(String commit, String id, List<Entry> files) { this.commit=commit; this.id=id; this.files=files; }
    }
    FarmUpdates(Context context) {
        this.context=context.getApplicationContext();
        prefs=this.context.getSharedPreferences("farm_updates",Context.MODE_PRIVATE);
        root=new File(this.context.getFilesDir(),"farm_versions");
        root.mkdirs();
        String base="bundled";
        try(InputStream in=this.context.getAssets().open("farm-content-version.txt")) {
            base=new String(readLimited(in,256),StandardCharsets.UTF_8).trim();
        } catch(Exception ignored) {}
        bundled=base;
        String id=prefs.getString("active","");
        if (validId(id)) {
            File dir=new File(root,id);
            if(new File(dir,"index.html").isFile() && new File(dir,".complete").isFile())active=dir;
        }
    }
    String current() { File dir=active; return dir==null?bundled:dir.getName(); }
    boolean isBundled() { return active==null; }
    private static boolean validId(String id) { return id!=null && id.matches("[0-9a-f]{40}-[0-9a-f]{40}"); }
    private static String sha(String s) throws IOException { if(!SHA.matcher(s).matches())throw new IOException("invalid SHA");return s; }
    private static boolean allowed(String p) {
        if (p.equals("index.html")) return true;
        if (!p.startsWith("games/") || p.indexOf('\\')>=0 || p.indexOf('\0')>=0) return false;
        for(String part:p.split("/",-1)) if(part.isEmpty()||part.equals(".")||part.equals("..")||part.startsWith("."))return false;
        return true;
    }
    private static byte[] readLimited(InputStream in,long limit) throws IOException {
        ByteArrayOutputStream out=new ByteArrayOutputStream();
        byte[] buffer=new byte[16384];int n;long count=0;
        while((n=in.read(buffer))!=-1){count+=n;if(count>limit)throw new IOException("size limit");out.write(buffer,0,n);}
        return out.toByteArray();
    }
    private static HttpURLConnection connect(String url) throws IOException {
        HttpURLConnection c=(HttpURLConnection)new URL(url).openConnection();
        c.setConnectTimeout(10000);c.setReadTimeout(20000);
        c.setInstanceFollowRedirects(false);
        c.setRequestProperty("User-Agent","Farm-Hiroba-Android/1.1");
        c.setRequestProperty("Accept-Encoding","identity");
        c.setUseCaches(false);
        if(c.getResponseCode()!=200){int status=c.getResponseCode();c.disconnect();throw new IOException("HTTP "+status);}
        return c;
    }
    private static JSONObject json(String url) throws Exception {
        HttpURLConnection c=connect(url);
        try(InputStream in=c.getInputStream()){return new JSONObject(new String(readLimited(in,4*1024*1024),StandardCharsets.UTF_8));}
        finally{c.disconnect();}
    }
    Version check() throws Exception {
        JSONObject head=json(API+"/commits/main");
        String commit=sha(head.getString("sha"));
        String tree=sha(head.getJSONObject("commit").getJSONObject("tree").getString("sha"));
        JSONObject listing=json(API+"/git/trees/"+tree+"?recursive=1");
        if(listing.optBoolean("truncated"))throw new IOException("incomplete tree");
        JSONArray nodes=listing.getJSONArray("tree");
        String index=null,games=null;long total=0;
        List<Entry> entries=new ArrayList<>();
        for(int i=0;i<nodes.length();i++){
            JSONObject node=nodes.getJSONObject(i);String path=node.getString("path"),type=node.getString("type");
            if(path.equals("games")&&type.equals("tree"))games=sha(node.getString("sha"));
            if(!allowed(path)||!type.equals("blob"))continue;
            String mode=node.getString("mode");if(!mode.equals("100644")&&!mode.equals("100755"))throw new IOException("unsupported file");
            long size=node.getLong("size");if(size<0||size>MAX_FILE||(total+=size)>MAX_TOTAL||entries.size()>=512)throw new IOException("file limit");
            String blob=sha(node.getString("sha"));
            if(path.equals("index.html"))index=blob;
            entries.add(new Entry(path,blob,size));
        }
        if(index==null||games==null||entries.size()<2)throw new IOException("missing games");
        return new Version(commit,index+"-"+games,entries);
    }
    private static String hex(byte[] bytes) {
        StringBuilder s=new StringBuilder(bytes.length*2);
        for(byte b:bytes)s.append(String.format(Locale.ROOT,"%02x",b&255));return s.toString();
    }
    private static void delete(File f) {
        File[] children=f.listFiles();if(children!=null)for(File child:children)delete(child);
        f.delete();
    }
    private static File child(File dir,String path) throws IOException {
        File f=new File(dir,path);
        if(!f.getCanonicalPath().startsWith(dir.getCanonicalPath()+File.separator))throw new IOException("invalid path");
        return f;
    }
    private static String encodePath(String path) throws Exception {
        StringBuilder s=new StringBuilder();
        for(String part:path.split("/")){
            if(s.length()>0)s.append('/');
            s.append(URLEncoder.encode(part,"UTF-8").replace("+","%20"));
        }
        return s.toString();
    }
    private void fetch(Version v,Entry e,File dir) throws Exception {
        File dest=child(dir,e.path);File parent=dest.getParentFile();
        if(!parent.isDirectory()&&!parent.mkdirs())throw new IOException("mkdir");
        HttpURLConnection c=connect(RAW+v.commit+"/"+encodePath(e.path));
        MessageDigest hash=MessageDigest.getInstance("SHA-1");
        hash.update(("blob "+e.size+"\0").getBytes(StandardCharsets.UTF_8));
        try(InputStream in=c.getInputStream();FileOutputStream out=new FileOutputStream(dest)){
            byte[] buffer=new byte[16384];int n;long count=0;
            while((n=in.read(buffer))!=-1){count+=n;if(count>e.size)throw new IOException("file size changed");hash.update(buffer,0,n);out.write(buffer,0,n);}
            if(count!=e.size||!hex(hash.digest()).equals(e.sha))throw new IOException("content verification failed");
            out.getFD().sync();
        } finally { c.disconnect(); }
    }
    synchronized void install(Version v) throws Exception {
        if(!validId(v.id))throw new IOException("invalid version");
        if(v.id.equals(current()))return;
        File stage=new File(root,"staging"),dest=new File(root,v.id);
        delete(stage);if(!stage.mkdirs())throw new IOException("staging");
        try{
            for(Entry entry:v.files)fetch(v,entry,stage);
            String portal;
            try(InputStream in=new FileInputStream(child(stage,"index.html"))){portal=new String(readLimited(in,MAX_FILE),StandardCharsets.UTF_8);}
            Matcher links=Pattern.compile("href\\s*=\\s*[\"'](games/[^\"'?#]+\\.html)(?:[?#][^\"']*)?[\"']").matcher(portal);
            int count=0;
            while(links.find()){String path=links.group(1);if(!allowed(path)||!child(stage,path).isFile())throw new IOException("missing game: "+path);count++;}
            if(count==0)throw new IOException("no games");
            try(FileOutputStream out=new FileOutputStream(new File(stage,".complete"))){out.write(v.id.getBytes(StandardCharsets.UTF_8));out.getFD().sync();}
            if(dest.exists())delete(dest);
            if(!stage.renameTo(dest))throw new IOException("activation failed");
            if(!prefs.edit().putString("active",v.id).commit())throw new IOException("save failed");
            File previous=active;active=dest;
            File[] dirs=root.listFiles();if(dirs!=null)for(File f:dirs)if(!f.equals(dest)&&!f.equals(previous))delete(f);
        }finally{delete(stage);}
    }
    synchronized void restoreBundled() throws IOException {
        if(!prefs.edit().remove("active").commit())throw new IOException("save failed");
        active=null;
    }
    WebResourceResponse serve(String path) {
        File dir=active;if(dir==null)return null;
        try{
            if(!allowed(path))return missing();
            File file=child(dir,path);if(!file.isFile())return missing();
            String ext=MimeTypeMap.getFileExtensionFromUrl(path);
            String mime=MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext.toLowerCase(Locale.ROOT));
            if(path.endsWith(".html"))mime="text/html";
            if(path.endsWith(".js"))mime="application/javascript";
            if(path.endsWith(".css"))mime="text/css";
            if(mime==null)mime="application/octet-stream";
            boolean text=mime.startsWith("text/")||mime.contains("javascript")||mime.contains("json")||mime.contains("xml");
            Map<String,String> headers=new HashMap<>();headers.put("Cache-Control","no-store");
            return new WebResourceResponse(mime,text?"UTF-8":null,200,"OK",headers,new FileInputStream(file));
        }catch(Exception e){return missing();}
    }
    private static WebResourceResponse missing(){return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",null,new ByteArrayInputStream(new byte[0]));}
}
