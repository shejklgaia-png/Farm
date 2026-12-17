package jp.farm.pocketrally;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyPairGenerator;
import java.security.PublicKey;
import java.util.Arrays;
import java.util.jar.JarEntry;
import java.util.jar.JarFile;

/** Use the actual v1 signer of the compiled APK, not a test-only public key. */
public final class ReleaseTest {
    private static void reject(String record, PublicKey key, byte[] game) {
        try {
            new Release(record, key).verify(game);
            throw new AssertionError("Invalid update accepted");
        } catch (GeneralSecurityException expected) { }
    }

    public static void main(String[] args) throws Exception {
        String record = new String(Files.readAllBytes(Paths.get(args[1])), StandardCharsets.US_ASCII);
        try (JarFile jar = new JarFile(args[0], true)) {
            JarEntry entry = jar.getJarEntry("assets/index.html");
            ByteArrayOutputStream buffer = new ByteArrayOutputStream();
            try (InputStream input = jar.getInputStream(entry)) {
                byte[] block = new byte[16384];
                for (int n; (n = input.read(block)) != -1;) buffer.write(block, 0, n);
            }
            byte[] data = buffer.toByteArray();
            PublicKey signer = entry.getCertificates()[0].getPublicKey();
            Release release = new Release(record, signer);
            release.verify(data);
            if (release.version != Integer.parseInt(args[2]) || !release.name.equals(args[3])) {
                throw new AssertionError("Wrong embedded version");
            }
            reject(record, signer, Arrays.copyOf(data, data.length - 1));
            reject(record.substring(0, record.length() - 2), signer, data);
            reject(record.replace("\n"+release.version+"\n", "\n"+(release.version+1)+"\n"), signer, data);
            KeyPairGenerator keys = KeyPairGenerator.getInstance("RSA");
            keys.initialize(3072);
            reject(record, keys.generateKeyPair().getPublic(), data);
            data[data.length/2] ^= 1;
            reject(record, signer, data);
            System.out.println("Signed content OK, 5 invalid cases rejected.");
        }
    }
}
