package cd.regideso.goma.security;

import cd.regideso.goma.config.SecurityProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.security.SecureRandom;
import java.util.Base64;

/**
 * Chiffrement au repos des secrets TOTP (AES-256-GCM).
 *
 * La clé vient de APP_SECRET_KEY. Si elle n'est pas fournie, une clé est
 * générée une seule fois dans un fichier local (secrets/app.key, hors dépôt) :
 * le secret d'authentification n'est jamais écrit en clair en base.
 */
@Component
public class SecretBox {

    private static final Logger log = LoggerFactory.getLogger(SecretBox.class);
    private static final int IV_BYTES = 12;
    private static final int TAG_BITS = 128;

    private final SecretKeySpec key;

    public SecretBox(SecurityProperties properties) {
        this.key = new SecretKeySpec(loadKey(properties), "AES");
    }

    public String encrypt(String plain) {
        if (plain == null || plain.isBlank()) {
            return null;
        }
        try {
            byte[] iv = new byte[IV_BYTES];
            new SecureRandom().nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, iv));
            byte[] sealed = cipher.doFinal(plain.getBytes(StandardCharsets.UTF_8));
            byte[] payload = new byte[iv.length + sealed.length];
            System.arraycopy(iv, 0, payload, 0, iv.length);
            System.arraycopy(sealed, 0, payload, iv.length, sealed.length);
            return Base64.getEncoder().encodeToString(payload);
        } catch (Exception ex) {
            throw new IllegalStateException("Chiffrement du secret impossible", ex);
        }
    }

    public String decrypt(String stored) {
        if (stored == null || stored.isBlank()) {
            return null;
        }
        try {
            byte[] payload = Base64.getDecoder().decode(stored.trim());
            byte[] iv = new byte[IV_BYTES];
            System.arraycopy(payload, 0, iv, 0, IV_BYTES);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, iv));
            byte[] plain = cipher.doFinal(payload, IV_BYTES, payload.length - IV_BYTES);
            return new String(plain, StandardCharsets.UTF_8);
        } catch (Exception ex) {
            throw new IllegalStateException("Déchiffrement du secret impossible", ex);
        }
    }

    private byte[] loadKey(SecurityProperties properties) {
        String configured = properties.secretKey();
        if (configured != null && !configured.isBlank()) {
            return decode(configured);
        }

        Path file = Paths.get(properties.keyFile());
        try {
            if (Files.exists(file)) {
                return decode(Files.readString(file));
            }
            byte[] fresh = new byte[32];
            new SecureRandom().nextBytes(fresh);
            if (file.toAbsolutePath().getParent() != null) {
                Files.createDirectories(file.toAbsolutePath().getParent());
            }
            Files.writeString(file, Base64.getEncoder().encodeToString(fresh));
            log.warn("Clé de chiffrement locale créée dans {} — conservez-la avec les sauvegardes.", file);
            return fresh;
        } catch (IOException ex) {
            throw new IllegalStateException(
                    "Clé de chiffrement indisponible : renseignez APP_SECRET_KEY (32 octets base64)", ex);
        }
    }

    private byte[] decode(String value) {
        byte[] raw = Base64.getDecoder().decode(value.trim());
        if (raw.length != 32) {
            throw new IllegalStateException("APP_SECRET_KEY doit contenir exactement 32 octets encodés en base64");
        }
        return raw;
    }
}
