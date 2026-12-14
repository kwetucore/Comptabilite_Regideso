package cd.regideso.goma.repo;

import cd.regideso.goma.domain.Role;
import cd.regideso.goma.web.Dto;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

/**
 * Données de la collaboration interne : demandes d'approbation, messages
 * entre agents et notifications. Le filtrage par rang hiérarchique se fait
 * ici, à partir du rôle de l'auteur et de celui du lecteur.
 */
@Repository
public class CollaborationRepo {

    public record Person(UUID id, String username, String fullName, String role, String siteName) {
        public Role roleEnum() {
            return Role.valueOf(role);
        }
    }

    private static final RowMapper<Person> PERSON = (rs, i) -> new Person(
            rs.getObject("id", UUID.class),
            rs.getString("username"),
            rs.getString("full_name"),
            rs.getString("role"),
            rs.getString("site_name"));

    private static final RowMapper<Dto.ApprovalView> APPROVAL = (rs, i) -> {
        Role creatorRole = Role.valueOf(rs.getString("creator_role"));
        return new Dto.ApprovalView(
                rs.getObject("id", UUID.class),
                rs.getString("title"),
                rs.getString("detail"),
                rs.getObject("created_by", UUID.class),
                rs.getString("creator_name"),
                creatorRole.name(),
                rs.getString("status"),
                Jdbc.instant(rs, "created_at"),
                rs.getString("decider_name"),
                Jdbc.instant(rs, "decided_at"),
                rs.getString("decision_note"),
                false);
    };

    private static final RowMapper<Dto.MessageView> MESSAGE = (rs, i) -> new Dto.MessageView(
            rs.getObject("id", UUID.class),
            rs.getObject("sender_id", UUID.class),
            rs.getString("sender_name"),
            rs.getObject("recipient_id", UUID.class),
            rs.getString("recipient_name"),
            rs.getString("body"),
            Jdbc.instant(rs, "sent_at"),
            Jdbc.instant(rs, "read_at") != null,
            rs.getObject("sender_id", UUID.class).equals(rs.getObject("me", UUID.class)));

    private static final RowMapper<Dto.NotificationView> NOTIFICATION = (rs, i) -> new Dto.NotificationView(
            rs.getLong("id"),
            rs.getString("kind"),
            rs.getString("text"),
            Jdbc.instant(rs, "created_at"),
            Jdbc.instant(rs, "read_at") != null);

    private final JdbcTemplate jdbc;

    public CollaborationRepo(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // --- Personnes --------------------------------------------------------

    public Optional<Person> person(UUID id) {
        return jdbc.query("""
                select u.id, u.username, u.full_name, u.role, s.name as site_name
                from app_user u
                left join service_site s on s.id = u.site_id
                where u.id = ? and u.active
                """, PERSON, id).stream().findFirst();
    }

    public List<Person> activePeople() {
        return jdbc.query("""
                select u.id, u.username, u.full_name, u.role, s.name as site_name
                from app_user u
                left join service_site s on s.id = u.site_id
                where u.active
                order by u.full_name, u.username
                """, PERSON);
    }

    // --- Approbations -----------------------------------------------------

    private static final String APPROVAL_SELECT = """
            select r.id, r.title, r.detail, r.created_by, r.status, r.created_at,
                   r.decided_at, r.decision_note,
                   creator.full_name as creator_name, creator.role as creator_role,
                   decider.full_name as decider_name
            from approval_request r
            join app_user creator on creator.id = r.created_by
            left join app_user decider on decider.id = r.decided_by
            """;

    public UUID createApproval(UUID author, String title, String detail) {
        return jdbc.queryForObject("""
                insert into approval_request (title, detail, created_by)
                values (?, ?, ?)
                returning id
                """, (rs, i) -> rs.getObject(1, UUID.class), title, detail, author);
    }

    public Optional<Dto.ApprovalView> approval(UUID id) {
        return jdbc.query(APPROVAL_SELECT + " where r.id = ?", APPROVAL, id).stream().findFirst();
    }

    /**
     * Demandes visibles : celles que l'on a soi-même soumises, et celles que
     * l'on est en droit d'approuver (auteur de rang inférieur).
     */
    public List<Dto.ApprovalView> approvalsFor(UUID reader, int readerRank) {
        return jdbc.query(APPROVAL_SELECT + """
                 order by (r.status = 'PENDING') desc, r.created_at desc
                 limit 300
                """, APPROVAL).stream()
                .filter(row -> row.createdBy().equals(reader)
                        || ("PENDING".equals(row.status())
                        && Role.valueOf(row.createdByRole()).approvalRank() < readerRank))
                .map(row -> new Dto.ApprovalView(row.id(), row.title(), row.detail(), row.createdBy(),
                        row.createdByName(), row.createdByRole(), row.status(), row.createdAt(),
                        row.decidedByName(), row.decidedAt(), row.decisionNote(),
                        "PENDING".equals(row.status())
                                && !row.createdBy().equals(reader)
                                && Role.valueOf(row.createdByRole()).approvalRank() < readerRank))
                .toList();
    }

    public boolean decide(UUID id, boolean approved, UUID decider, String note) {
        int updated = jdbc.update("""
                update approval_request
                set status = ?, decided_by = ?, decided_at = now(), decision_note = ?
                where id = ? and status = 'PENDING'
                """, approved ? "APPROVED" : "REJECTED", decider, note, id);
        return updated > 0;
    }

    public int pendingApprovalsFor(int readerRank) {
        Integer count = jdbc.queryForObject("""
                select count(*)
                from approval_request r
                join app_user creator on creator.id = r.created_by
                where r.status = 'PENDING'
                  and case creator.role
                        when 'CAISSIER' then 1
                        when 'CHEF_AGENCE' then 2
                        when 'CHEF_RECETTES' then 3
                        when 'FINANCE' then 3
                        when 'COORDINATEUR_FINANCE' then 3
                        else 4 end < ?
                """, Integer.class, readerRank);
        return count == null ? 0 : count;
    }

    // --- Messages ---------------------------------------------------------

    public List<Dto.MessageView> thread(UUID me, UUID other) {
        return jdbc.query("""
                select m.id, m.sender_id, sender.full_name as sender_name,
                       m.recipient_id, recipient.full_name as recipient_name,
                       m.body, m.sent_at, m.read_at, ?::uuid as me
                from app_message m
                join app_user sender on sender.id = m.sender_id
                join app_user recipient on recipient.id = m.recipient_id
                where (m.sender_id = ? and m.recipient_id = ?)
                   or (m.sender_id = ? and m.recipient_id = ?)
                order by m.sent_at, m.id
                """, MESSAGE, me, me, other, other, me);
    }

    public UUID send(UUID sender, UUID recipient, String body) {
        return jdbc.queryForObject("""
                insert into app_message (sender_id, recipient_id, body)
                values (?, ?, ?)
                returning id
                """, (rs, i) -> rs.getObject(1, UUID.class), sender, recipient, body);
    }

    public void markThreadRead(UUID me, UUID other) {
        jdbc.update("""
                update app_message set read_at = now()
                where recipient_id = ? and sender_id = ? and read_at is null
                """, me, other);
    }

    public int unreadMessages(UUID me) {
        Integer count = jdbc.queryForObject(
                "select count(*) from app_message where recipient_id = ? and read_at is null",
                Integer.class, me);
        return count == null ? 0 : count;
    }

    /** Dernier message échangé avec chaque interlocuteur, pour la liste. */
    public List<Dto.MessageView> conversations(UUID me) {
        List<Dto.MessageView> all = jdbc.query("""
                select m.id, m.sender_id, sender.full_name as sender_name,
                       m.recipient_id, recipient.full_name as recipient_name,
                       m.body, m.sent_at, m.read_at, ?::uuid as me
                from app_message m
                join app_user sender on sender.id = m.sender_id
                join app_user recipient on recipient.id = m.recipient_id
                where m.sender_id = ? or m.recipient_id = ?
                order by m.sent_at desc, m.id desc
                """, MESSAGE, me, me, me);

        List<Dto.MessageView> latest = new java.util.ArrayList<>();
        java.util.Set<UUID> seen = new java.util.HashSet<>();
        for (Dto.MessageView message : all) {
            UUID other = message.senderId().equals(me) ? message.recipientId() : message.senderId();
            if (seen.add(other)) {
                latest.add(message);
            }
        }
        return latest;
    }

    /** Nombre de messages non lus venant d'un interlocuteur donné. */
    public int unreadFrom(UUID me, UUID other) {
        Integer count = jdbc.queryForObject("""
                select count(*) from app_message
                where recipient_id = ? and sender_id = ? and read_at is null
                """, Integer.class, me, other);
        return count == null ? 0 : count;
    }

    // --- Notifications ----------------------------------------------------

    public void notify(UUID user, String kind, UUID refId, String text) {
        jdbc.update("""
                insert into app_notification (user_id, kind, ref_id, text)
                values (?, ?, ?, ?)
                """, user, kind, refId, text);
    }

    public List<Dto.NotificationView> notifications(UUID me, int limit) {
        jdbc.update("delete from app_notification where user_id = ? and created_at < now() - interval '7 days'", me);
        return jdbc.query("""
                select id, kind, text, created_at, read_at
                from app_notification where user_id = ?
                order by created_at desc, id desc limit ?
                """, NOTIFICATION, me, limit);
    }

    public int unreadNotifications(UUID me) {
        Integer count = jdbc.queryForObject(
                "select count(*) from app_notification where user_id = ? and read_at is null",
                Integer.class, me);
        return count == null ? 0 : count;
    }

    public void markNotificationsRead(UUID me) {
        jdbc.update("update app_notification set read_at = now() where user_id = ? and read_at is null", me);
    }

    /** Évite les doublons de notification pour un même message. */
    public boolean notificationExists(UUID user, String kind, UUID refId) {
        Integer count = jdbc.queryForObject("""
                select count(*) from app_notification where user_id = ? and kind = ? and ref_id = ?
                """, Integer.class, user, kind, refId);
        return count != null && count > 0;
    }

    public static boolean samePerson(Person left, Person right) {
        return left != null && right != null && Objects.equals(left.id(), right.id());
    }
}
