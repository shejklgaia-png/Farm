package jp.farm.pocketrally;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.PublicKey;
import java.security.Signature;

/** Pure Java validation shared by local cache and network updates. */
final class Release {
    final String record, name;
    final int version;
    private final byte[] digest;

    Release(String record, PublicKey key) throws GeneralSecurityException {
        String[] values = record.split("\n", -1);
        if (record.length() > 2048 || values.length != 6 || !values[5].isEmpty() ||
                !"jp.farm.pocketrally".equals(values[0]) ||
                !values[1].matches("[1-9][0-9]{0,8}") ||
                !values[2].matches("[0-9]{1,3}\\.[0-9]{1,3}\\.[0-9]{1,3}") ||
                values[3].length() != 64 || values[4].length() != 768) {
            throw new GeneralSecurityException("Invalid version record");
        }
        Signature verifier = Signature.getInstance("SHA256withRSA");
        verifier.initVerify(key);
        String signed = record.substring(0, record.length() - values[4].length() - 1);
        verifier.update(signed.getBytes(StandardCharsets.US_ASCII));
        if (!verifier.verify(decode(values[4]))) {
            throw new GeneralSecurityException("Invalid update signature");
        }
        version = Integer.parseInt(values[1]);
        name = values[2];
        digest = decode(values[3]);
        this.record = record;
    }

    void verify(byte[] game) throws GeneralSecurityException {
        byte[] hash = MessageDigest.getInstance("SHA-256").digest(game);
        if (!MessageDigest.isEqual(digest, hash)) {
            throw new GeneralSecurityException("Wrong content digest");
        }
    }

    private static byte[] decode(String hex) throws GeneralSecurityException {
        byte[] result = new byte[hex.length() / 2];
        for (int i = 0; i < result.length; i++) {
            int a = Character.digit(hex.charAt(2*i), 16);
            int b = Character.digit(hex.charAt(2*i+1), 16);
            if ((a | b) < 0) throw new GeneralSecurityException("Invalid hex");
            result[i] = (byte)((a << 4) | b);
        }
        return result;
    }
}
