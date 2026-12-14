package cd.regideso.goma.service;

import cd.regideso.goma.domain.Role;
import cd.regideso.goma.repo.SearchRepo;
import cd.regideso.goma.security.Actor;
import cd.regideso.goma.web.ApiException;
import cd.regideso.goma.web.Dto.SearchHit;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;

/**
 * Recherche globale de l'espace comptable : abonnés, factures d'abonnés et
 * encaissements du guichet, fournisseurs, factures fournisseurs, dépenses,
 * écritures, immobilisations, comptes, prestations, versements en banque,
 * utilisateurs (administrateur) et demandes d'approbation.
 *
 * Le périmètre suit celui de l'espace comptable : un chef d'agence ne cherche
 * que dans son site ; les fiches de paie et comptes utilisateurs restent
 * réservés à l'administrateur.
 */
@Service
public class SearchService {

    /** Nombre maximal de résultats par famille, pour un aperçu lisible. */
    private static final int MAX_PER_KIND = 10;

    private final SearchRepo repo;

    public SearchService(SearchRepo repo) {
        this.repo = repo;
    }

    public List<SearchHit> search(Actor actor, String query, Integer limit) {
        Role role = actor.role();
        if (role != Role.ADMIN && role != Role.DIRECTEUR && role != Role.FINANCE && role != Role.COORDINATEUR_FINANCE
                && role != Role.CHEF_RECETTES && role != Role.CHEF_AGENCE) {
            throw ApiException.forbidden("auth.forbidden");
        }
        String text = query == null ? "" : query.trim();
        if (text.length() < 2) {
            return List.of();
        }
        int perKind = limit == null ? 5 : Math.max(1, Math.min(limit, MAX_PER_KIND));
        String pattern = "%" + escapeLike(text) + "%";

        List<SearchHit> hits = new ArrayList<>();
        hits.addAll(repo.subscribers(pattern, actor.siteFilter(null), perKind));
        hits.addAll(repo.invoices(pattern, actor.siteFilter(null), perKind));
        hits.addAll(repo.payments(pattern, actor.siteFilter(null), perKind));
        hits.addAll(repo.supplierInvoices(pattern, perKind));
        hits.addAll(repo.suppliers(pattern, perKind));
        hits.addAll(repo.expenses(pattern, perKind));
        hits.addAll(repo.entries(pattern, perKind));
        hits.addAll(repo.assets(pattern, perKind));
        hits.addAll(repo.accounts(pattern, perKind));
        hits.addAll(repo.charges(pattern, perKind));
        hits.addAll(repo.deposits(pattern, actor.siteFilter(null), perKind));
        if (actor.canManage()) {
            hits.addAll(repo.users(pattern, perKind));
        }
        hits.addAll(repo.approvals(pattern, actor.id(), actor.canManage(), perKind));
        return hits;
    }

    /** `%` et `_` saisis par l'agent sont cherchés littéralement. */
    private String escapeLike(String value) {
        return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
