package cd.regideso.goma.domain;

public enum Role {
    ADMIN,
    DIRECTEUR,
    CAISSIER,
    CHEF_AGENCE,
    CHEF_RECETTES,
    FINANCE,
    COORDINATEUR_FINANCE;

    public String authority() {
        return "ROLE_" + name();
    }

    /** Rôles habilités à encaisser au guichet. */
    public boolean canCollect() {
        return this == ADMIN || this == DIRECTEUR || this == CAISSIER || this == CHEF_AGENCE || this == CHEF_RECETTES;
    }

    /** Rôles habilités à émettre des factures. */
    public boolean canBill() {
        return this == ADMIN || this == DIRECTEUR || this == CHEF_AGENCE || this == CHEF_RECETTES;
    }

    /**
     * Niveau hiérarchique : une demande est approuvée par un rôle strictement
     * supérieur à celui de son auteur. L'administrateur tranche en dernier
     * ressort.
     */
    public int approvalRank() {
        return switch (this) {
            case CAISSIER -> 1;
            case CHEF_AGENCE -> 2;
            case CHEF_RECETTES, FINANCE, COORDINATEUR_FINANCE -> 3;
            case ADMIN -> 4;
            case DIRECTEUR -> 5;
        };
    }
}
