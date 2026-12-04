package cd.regideso.goma.security;

import cd.regideso.goma.domain.Role;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/**
 * Utilisateur authentifié, chargé une fois par session.
 * Le site de rattachement est porté ici : aucune requête ne peut le choisir
 * à la place du serveur.
 */
public record AppUserPrincipal(
        UUID id,
        String username,
        String passwordHash,
        String fullName,
        Role role,
        UUID siteId,
        String siteCode,
        String siteName,
        boolean enabled
) implements UserDetails {

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return List.of(new SimpleGrantedAuthority(role.authority()));
    }

    @Override
    public String getPassword() {
        return passwordHash;
    }

    @Override
    public String getUsername() {
        return username;
    }

    @Override
    public boolean isEnabled() {
        return enabled;
    }
}
