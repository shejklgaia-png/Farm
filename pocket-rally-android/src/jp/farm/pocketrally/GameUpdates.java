package jp.farm.pocketrally;

import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.util.AtomicFile;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.PublicKey;
import java.security.cert.CertificateFactory;
import javax.net.ssl.HttpsURLConnection;

final class GameUpdates {
    private static final String BASE = "https://raw.githubusercontent.com/shejklgaia-png/Farm/main/";
    private static final int MAX_GAME = 4 * 1024 * 1024;
    private final PublicKey signer;
    private final AtomicFile cache;
    private volatile int version;
    volatile String name;

    GameUpdates(Context context) throws Exception {
        PackageInfo info = context.getPackageManager().getPackageInfo(context.getPackageName(),
                PackageManager.GET_SIGNATURES);
        signer = CertificateFactory.getInstance("X.509").generateCertificate(
                new ByteArrayInputStream(info.signatures[0].toByteArray())).getPublicKey();
        version = info.versionCode;
        name = info.versionName;
        cache = new AtomicFile(new File(context.getFilesDir(), "game.bin"));
    }

    private static byte[] read(InputStream in, int limit) throws IOException {
        byte[] buf = new byte[16384];
        ByteArrayOutputStream data = new ByteArrayOutputStream();
        for (int n; (n = in.read(buf)) != -1;) {
            if (data.size() + n > limit) throw new IOException("File too large");
            data.write(buf, 0, n);
        }
        return data.toByteArray();
    }

    private static byte[] fetch(String path, int limit) throws IOException {
        HttpsURLConnection conn = (HttpsURLConnection) new URL(BASE + path).openConnection();
        conn.setConnectTimeout(8000);
        conn.setReadTimeout(12000);
        conn.setInstanceFollowRedirects(false);
        conn.setUseCaches(false);
        try {
            if (conn.getResponseCode() != 200) throw new IOException("Update unavailable");
            try (InputStream in = conn.getInputStream()) { return read(in, limit); }
        } finally { conn.disconnect(); }
    }

    synchronized byte[] current() {
        try (DataInputStream in = new DataInputStream(cache.openRead())) {
            Release saved = new Release(in.readUTF(), signer);
            if (saved.version <= version) return null;
            byte[] bytes = read(in, MAX_GAME);
            saved.verify(bytes);
            version = saved.version;
            name = saved.name;
            return bytes;
        } catch (Exception ignored) { return null; }
    }

    Release check() throws Exception {
        Release found = new Release(new String(fetch("pocket-rally-android/release.txt", 2048),
                StandardCharsets.US_ASCII), signer);
        return found.version > version ? found : null;
    }

    synchronized byte[] install(Release found) throws Exception {
        if (found.version <= version) throw new IOException("Older version");
        byte[] bytes = fetch("games/pocket-rally/index.html", MAX_GAME);
        found.verify(bytes);
        FileOutputStream file = cache.startWrite();
        try {
            DataOutputStream out = new DataOutputStream(file);
            out.writeUTF(found.record);
            out.write(bytes);
            out.flush();
            cache.finishWrite(file);
        } catch (IOException e) {
            cache.failWrite(file);
            throw e;
        }
        version = found.version;
        name = found.name;
        return bytes;
    }
}
