import com.android.apksig.ApkSigner;
import java.io.File;
import java.io.FileInputStream;
import java.security.KeyStore;
import java.security.PrivateKey;
import java.security.cert.Certificate;
import java.security.cert.X509Certificate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** Firma v2 de un APK con una llave JKS. Las contraseñas llegan por variables de entorno. */
public class FirmarApk {
    static String req(String name) {
        String v = System.getenv(name);
        if (v == null || v.isEmpty()) throw new IllegalStateException("Falta la variable de entorno " + name);
        return v;
    }

    public static void main(String[] args) throws Exception {
        if (args.length != 4) {
            System.err.println("uso: FirmarApk <entrada.apk> <salida.apk> <keystore.jks> <alias>");
            System.exit(2);
        }
        String in = args[0], out = args[1], ksFile = args[2], alias = args[3];
        char[] ksPass = req("FINCA_STORE_PASS").toCharArray();
        char[] keyPass = req("FINCA_KEY_PASS").toCharArray();
        KeyStore ks = KeyStore.getInstance("JKS");
        try (FileInputStream fis = new FileInputStream(ksFile)) {
            ks.load(fis, ksPass);
        }
        if (!ks.isKeyEntry(alias)) throw new IllegalStateException("alias no encontrado");
        PrivateKey key = (PrivateKey) ks.getKey(alias, keyPass);
        List<X509Certificate> chain = new ArrayList<>();
        for (Certificate c : ks.getCertificateChain(alias)) chain.add((X509Certificate) c);
        ApkSigner.SignerConfig sc = new ApkSigner.SignerConfig.Builder("CERT", key, chain).build();
        ApkSigner signer = new ApkSigner.Builder(Collections.singletonList(sc))
                .setInputApk(new File(in))
                .setOutputApk(new File(out))
                .setV1SigningEnabled(false)
                .setV2SigningEnabled(true)
                .setV3SigningEnabled(false)
                .setV4SigningEnabled(false)
                .setAlignmentPreserved(true)
                .build();
        signer.sign();
        System.out.println("FIRMADO OK " + out);
    }
}
