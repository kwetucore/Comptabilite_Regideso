package cd.regideso.goma.service;

import cd.regideso.goma.repo.AuditRepo;
import cd.regideso.goma.security.Actor;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Service;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

@Service
public class AuditService {

    private final AuditRepo repo;

    public AuditService(AuditRepo repo) {
        this.repo = repo;
    }

    public void log(Actor actor, String action, String entity, Object entityId, String detail) {
        repo.insert(
                actor == null ? null : actor.id(),
                actor == null ? "Système" : actor.name(),
                action,
                entity,
                entityId == null ? null : String.valueOf(entityId),
                abbreviate(detail),
                clientIp());
    }

    private String abbreviate(String detail) {
        if (detail == null) {
            return null;
        }
        return detail.length() <= 560 ? detail : detail.substring(0, 560);
    }

    private String clientIp() {
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attributes) {
            HttpServletRequest request = attributes.getRequest();
            String forwarded = request.getHeader("X-Forwarded-For");
            if (forwarded != null && !forwarded.isBlank()) {
                return forwarded.split(",")[0].trim();
            }
            return request.getRemoteAddr();
        }
        return null;
    }
}
