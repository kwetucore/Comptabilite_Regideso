package cd.regideso.goma.security;

import cd.regideso.goma.domain.Role;
import cd.regideso.goma.web.ApiException;

import java.util.UUID;

/**
 * Utilisateur qui exécute une opération, avec son périmètre.
 *
 * Les rôles de guichet et de chef d'agence ne voient et ne modifient que leur
 * propre site : le filtre est appliqué ici, jamais décidé par le client.
 */
public record Actor(UUID id, String name, Role role, UUID siteId) {

    public static Actor from(AppUserPrincipal principal) {
        return new Actor(principal.id(), principal.fullName(), principal.role(), principal.siteId());
    }

    /** Acteur technique utilisé par les traitements automatiques. */
    public static Actor system() {
        return new Actor(null, "Système", Role.ADMIN, null);
    }

    public boolean siteScoped() {
        return role == Role.CAISSIER || role == Role.CHEF_AGENCE;
    }

    public boolean canManage() {
        return role == Role.ADMIN || role == Role.DIRECTEUR;
    }

    public UUID siteFilter(UUID requested) {
        return siteScoped() ? siteId : requested;
    }

    public void requireAccessTo(UUID targetSite) {
        if (siteScoped() && (siteId == null || !siteId.equals(targetSite))) {
            throw ApiException.forbidden("auth.siteForbidden");
        }
    }

    public void requireBill() {
        if (!role.canBill()) {
            throw ApiException.forbidden("auth.forbidden");
        }
    }

    public void requireCollect() {
        if (!role.canCollect()) {
            throw ApiException.forbidden("auth.forbidden");
        }
    }
}
