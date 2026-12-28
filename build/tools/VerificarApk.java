import com.android.apksig.ApkVerifier;
import java.io.File;
import java.security.MessageDigest;
import java.security.cert.X509Certificate;

/** Verifica la firma v2 de un APK e imprime el SHA-256 del certificado. */
public class VerificarApk {
    static String hex(byte[] d) {
        StringBuilder sb = new StringBuilder();
        for (byte b : d) sb.append(String.format("%02x", b));
        return sb.toString();
    }

    public static void main(String[] args) throws Exception {
        if (args.length != 1) {
            System.err.println("uso: VerificarApk <apk>");
            System.exit(2);
        }
        ApkVerifier.Result r = new ApkVerifier.Builder(new File(args[0])).build().verify();
        System.out.println("verified=" + r.isVerified());
        System.out.println("v2=" + r.isVerifiedUsingV2Scheme());
        System.out.println("errors=" + r.getAllErrors());
        for (X509Certificate c : r.getSignerCertificates()) {
            byte[] d = MessageDigest.getInstance("SHA-256").digest(c.getEncoded());
            System.out.println("cert=" + hex(d));
        }
        if (!r.isVerified() || !r.isVerifiedUsingV2Scheme() || !r.getAllErrors().toString().equals("[]")) {
            System.exit(1);
        }
    }
}
