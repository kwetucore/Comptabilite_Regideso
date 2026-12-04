package cd.regideso.goma.repo;

import cd.regideso.goma.web.Dto;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Données de sécurité : tentatives de connexion, verrouillage, secret TOTP,
 * jetons de réinitialisation et journal des courriels sortants.
 */
@Repository
public class SecurityRepo {

    public record SecurityUser(
            UUID id,
            String username,
            String fullName,
            String email,
            String role,
            boolean mustChangePassword,
            int failedAttempts,
            Instant lockedUntil,
            String totpSecret,
            boolean totpEnabled
    ) {
        public boolean locked() {
            return lockedUntil != null && lockedUntil.isAfter(Instant.now());
        }
    }

    public record ResetRow(UUID id, UUID userId, String codeHash, Instant expiresAt, Instant usedAt,
                           int attempts) {
    }

    private static final RowMapper<SecurityUser> USER_MAPPER = (rs, i) -> new SecurityUser(
            rs.getObject("id", UUID.class),
            rs.getString("username"),
            rs.getString("full_name"),
            rs.getString("email"),
            rs.getString("role"),
            rs.getBoolean("must_change_password"),
            rs.getInt("failed_attempts"),
            Jdbc.instant(rs, "locked_until"),
            rs.getString("totp_secret"),
            rs.getBoolean("totp_enabled"));

    private static final RowMapper<ResetRow> RESET_MAPPER = (rs, i) -> new ResetRow(
            rs.getObject("id", UUID.class),
            rs.getObject("user_id", UUID.class),
            rs.getString("code_hash"),
            Jdbc.instant(rs, "expires_at"),
            Jdbc.instant(rs, "used_at"),
            rs.getInt("attempts"));

    private final JdbcTemplate jdbc;

    public SecurityRepo(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<SecurityUser> findByUsername(String username) {
        return jdbc.query("""
                select id, username, full_name, email, role, must_change_password,
                       failed_attempts, locked_until, totp_secret, totp_enabled
                from app_user
                where lower(username) = lower(?)
                """, USER_MAPPER, username).stream().findFirst();
    }

    public Optional<SecurityUser> findById(UUID id) {
        return jdbc.query("""
                select id, username, full_name, email, role, must_change_password,
                       failed_attempts, locked_until, totp_secret, totp_enabled
                from app_user
                where id = ?
                """, USER_MAPPER, id).stream().findFirst();
    }

    public Optional<SecurityUser> findByLogin(String login) {
        return jdbc.query("""
                select id, username, full_name, email, role, must_change_password,
                       failed_attempts, locked_until, totp_secret, totp_enabled
                from app_user
                where lower(username) = lower(?) or lower(coalesce(email, '')) = lower(?)
                """, USER_MAPPER, login, login).stream().findFirst();
    }

    /** Compte déjà lié à un identifiant Google. */
    public Optional<SecurityUser> findByGoogleSub(String sub) {
        return jdbc.query("""
                select id, username, full_name, email, role, must_change_password,
                       failed_attempts, locked_until, totp_secret, totp_enabled
                from app_user
                where google_sub = ?
                """, USER_MAPPER, sub).stream().findFirst();
    }

    /** Compte portant cette adresse courriel, quel que soit l'identifiant saisi. */
    public Optional<SecurityUser> findByEmail(String email) {
        return jdbc.query("""
                select id, username, full_name, email, role, must_change_password,
                       failed_attempts, locked_until, totp_secret, totp_enabled
                from app_user
                where lower(coalesce(email, '')) = lower(?)
                """, USER_MAPPER, email).stream().findFirst();
    }

    /** Mémorise le lien Google à la première connexion réussie. */
    public void linkGoogle(UUID id, String sub) {
        jdbc.update("update app_user set google_sub = ? where id = ? and google_sub is null", sub, id);
    }

    // --- Tentatives et verrouillage ---------------------------------------

    public void recordAttempt(String username, String ip, boolean success, String reason) {
        jdbc.update("""
                insert into login_attempt (username, ip, success, reason)
                values (?, ?, ?, ?)
                """, username == null ? "" : username, ip, success, reason);
    }

    public int failuresSince(String username, Instant since) {
        Integer count = jdbc.queryForObject("""
                select count(*) from login_attempt
                where lower(username) = lower(?) and not success and at >= ?
                """, Integer.class, username, Timestamp.from(since));
        return count == null ? 0 : count;
    }

    public void registerFailure(UUID id, Instant lockUntil) {
        jdbc.update("""
                update app_user
                set failed_attempts = failed_attempts + 1,
                    locked_until = coalesce(?, locked_until)
                where id = ?
                """, lockUntil == null ? null : Timestamp.from(lockUntil), id);
    }

    public void unlock(UUID id) {
        jdbc.update("update app_user set failed_attempts = 0, locked_until = null where id = ?", id);
    }

    public void lockUntil(UUID id, Instant until) {
        jdbc.update("update app_user set locked_until = ? where id = ?", Timestamp.from(until), id);
    }

    // --- Mot de passe -----------------------------------------------------

    public void setPassword(UUID id, String hash, boolean mustChange) {
        jdbc.update("""
                update app_user
                set password_hash = ?, must_change_password = ?, password_changed_at = now(),
                    failed_attempts = 0, locked_until = null
                where id = ?
                """, hash, mustChange, id);
    }

    public void requireChange(UUID id, String hash) {
        jdbc.update("""
                update app_user
                set password_hash = ?, must_change_password = true, password_changed_at = now(),
                    failed_attempts = 0, locked_until = null
                where id = ?
                """, hash, id);
    }

    // --- Double authentification ------------------------------------------

    public void storePendingTotp(UUID id, String encryptedSecret) {
        jdbc.update("""
                update app_user set totp_secret = ?, totp_enabled = false, totp_confirmed_at = null
                where id = ?
                """, encryptedSecret, id);
    }

    public void confirmTotp(UUID id) {
        jdbc.update("update app_user set totp_enabled = true, totp_confirmed_at = now() where id = ?", id);
    }

    public void clearTotp(UUID id) {
        jdbc.update("""
                update app_user set totp_secret = null, totp_enabled = false, totp_confirmed_at = null
                where id = ?
                """, id);
    }

    // --- Réinitialisation --------------------------------------------------

    public void createReset(UUID userId, String tokenHash, String codeHash, Instant expiresAt) {
        jdbc.update("""
                insert into password_reset (user_id, token_hash, code_hash, expires_at)
                values (?, ?, ?, ?)
                """, userId, tokenHash, codeHash, Timestamp.from(expiresAt));
    }

    public Optional<ResetRow> findReset(String tokenHash) {
        return jdbc.query("""
                select id, user_id, code_hash, expires_at, used_at, attempts
                from password_reset where token_hash = ?
                """, RESET_MAPPER, tokenHash).stream().findFirst();
    }

    /** Dernière demande encore utilisable pour un compte (code à six chiffres). */
    public Optional<ResetRow> findActiveReset(UUID userId) {
        return jdbc.query("""
                select id, user_id, code_hash, expires_at, used_at, attempts
                from password_reset
                where user_id = ? and used_at is null
                order by created_at desc
                limit 1
                """, RESET_MAPPER, userId).stream().findFirst();
    }

    public void registerResetAttempt(UUID id) {
        jdbc.update("update password_reset set attempts = attempts + 1 where id = ?", id);
    }

    public void consumeReset(UUID id) {
        jdbc.update("update password_reset set used_at = now() where id = ?", id);
    }

    public void purgeResets(UUID userId) {
        jdbc.update("delete from password_reset where user_id = ? and used_at is not null", userId);
    }

    // --- Courriels --------------------------------------------------------

    public void logMail(String recipient, String subject, String status, String error) {
        jdbc.update("""
                insert into mail_log (recipient, subject, status, error)
                values (?, ?, ?, ?)
                """, recipient, subject, status, error);
    }

    public List<Dto.MailEntry> recentMail(int limit) {
        return jdbc.query("""
                select id, at, recipient, subject, status, error
                from mail_log order by at desc, id desc limit ?
                """,
                (rs, i) -> new Dto.MailEntry(
                        rs.getLong("id"),
                        Jdbc.instant(rs, "at"),
                        rs.getString("recipient"),
                        rs.getString("subject"),
                        rs.getString("status"),
                        rs.getString("error")),
                limit);
    }

    public List<Dto.LoginAttemptView> loginAttempts(int limit, int offset) {
        return jdbc.query("""
                select id, at, username, ip, success, reason
                from login_attempt order by at desc, id desc limit ? offset ?
                """,
                (rs, i) -> new Dto.LoginAttemptView(
                        rs.getLong("id"),
                        Jdbc.instant(rs, "at"),
                        rs.getString("username"),
                        rs.getString("ip"),
                        rs.getBoolean("success"),
                        rs.getString("reason")),
                limit, offset);
    }
}
