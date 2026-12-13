import type { Lang } from "../i18n";

/**
 * Traduction des libellés produits par le serveur : plan comptable, écritures
 * générées, sites et prestations du jeu de données. Les codes sont stables
 * (cf. migrations V2/V5), les noms propres et les textes saisis restent tels quels.
 */

const ACCOUNTS_EN: Record<string, string> = {
  "1010": "Share capital",
  "1060": "Reserves",
  "1200": "Retained earnings",
  "1310": "Investment grants",
  "1610": "Bank loans",
  "2410": "Pumps, networks and reservoirs",
  "2450": "Equipment, furniture and IT",
  "2810": "Depreciation of fixed assets",
  "4010": "Suppliers",
  "4110": "Customers — receivables",
  "4210": "Staff — accrued pay",
  "4310": "Social bodies",
  "4421": "VAT collected",
  "4422": "VAT deductible on purchases",
  "4430": "VAT payable",
  "4710": "Sundry debtors",
  "4810": "Customer deposits received",
  "5210": "Banks",
  "5710": "Cash",
  "5850": "Internal transfers",
  "6010": "Water treatment products",
  "6050": "Pumping power and fuel",
  "6110": "Network maintenance and repair",
  "6130": "Rent and lease charges",
  "6135": "Transport and travel",
  "6210": "Salaries and staff costs",
  "6310": "Taxes, duties and levies",
  "6410": "Miscellaneous administrative costs",
  "6610": "Financial charges",
  "6810": "Depreciation expense",
  "7010": "Water sales to customers",
  "7060": "Connection and service fees",
  "7070": "Meter rental",
  "7080": "Ancillary income",
  "7714": "Late payment penalties",
};

export function accountLabel(account: string, fallback: string, lang: Lang): string {
  if (lang !== "en") return fallback;
  return ACCOUNTS_EN[account] ?? fallback;
}

const TEMPLATES: [RegExp, string][] = [
  [/^Facture fournisseur /, "Supplier invoice "],
  [/^Facture /, "Invoice "],
  [/^Encaissement /, "Receipt "],
  [/^Pénalité de retard — facture /, "Late payment penalty — invoice "],
  [/^Règlement fournisseur /, "Supplier payment "],
  [/^Versement en banque/, "Bank deposit"],
  [/^Dotation aux amortissements — /, "Depreciation — "],
];

/** Libellés d'écritures construits par AccountingService, traduits à l'affichage. */
export function entryLabel(label: string, lang: Lang): string {
  if (lang !== "en" || !label) return label;
  let out = label;
  for (const [pattern, replacement] of TEMPLATES) {
    out = out.replace(pattern, replacement);
  }
  return out.replace(/ — facture /g, " — invoice ");
}

/** Notifications écrites par le serveur : seul le préambule est traduisible. */
const NOTIFICATION_PREFIXES: [RegExp, string][] = [
  [/^Nouveau message de /, "New message from "],
  [/^Demande à approuver : /, "Request to approve: "],
  [/^Demande approuvée : /, "Request approved: "],
  [/^Demande refusée : /, "Request rejected: "],
];

export function notificationText(text: string, lang: Lang): string {
  if (lang !== "en" || !text) return text;
  let out = text;
  for (const [pattern, replacement] of NOTIFICATION_PREFIXES) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

const SITES_EN: Record<string, string> = {
  AER: "Airport",
  BCE: "Head office",
  CSP: "Special clients",
  GOM: "Goma",
  KAR: "Karisimbi",
  KAT: "Katindo",
  KES: "Keshero",
  NDO: "Ndosho",
};

export function siteLabel(code: string | null | undefined, fallback: string, lang: Lang): string {
  if (lang !== "en" || !code) return fallback;
  return SITES_EN[code] ?? fallback;
}

const CHARGE_LABELS_EN: Record<string, string> = {
  "Frais de branchement au réseau": "Network connection fee",
  "Frais de réouverture du service": "Service reconnection fee",
  "Caution de garantie de paiement": "Payment guarantee deposit",
  "Vente d'un compteur": "Meter sale",
  "Frais de coupure pour impayé": "Non-payment disconnection fee",
};

/** Prestations du jeu de données initial ; une prestation personnalisée garde son libellé. */
export function chargeLabel(label: string, lang: Lang): string {
  if (lang !== "en") return label;
  return CHARGE_LABELS_EN[label] ?? label;
}

/**
 * Actions du journal d'audit, telles que le serveur les enregistre. La paire
 * contient le libellé français puis anglais ; un code inconnu reste affiché
 * tel quel pour ne rien masquer à l'administrateur.
 */
const AUDIT_ACTIONS: Record<string, [string, string]> = {
  ABONNE_COUPE: ["Abonné coupé", "Subscriber disconnected"],
  ABONNE_CREE: ["Abonné créé", "Subscriber created"],
  ABONNE_MODIFIE: ["Abonné modifié", "Subscriber updated"],
  ABONNE_REOUVERT: ["Abonné réouvert", "Subscriber reconnected"],
  APPROBATION_ACCORDEE: ["Approbation accordée", "Approval granted"],
  APPROBATION_DEMANDEE: ["Approbation demandée", "Approval requested"],
  APPROBATION_REFUSEE: ["Approbation refusée", "Approval rejected"],
  BUDGET_ENREGISTRE: ["Budget enregistré", "Budget saved"],
  CAISSE_CLOTUREE: ["Caisse clôturée", "Cash desk closed"],
  COMPTE_DEVERROUILLE: ["Compte déverrouillé", "Account unlocked"],
  COMPTE_VERROUILLE: ["Compte verrouillé", "Account locked"],
  CONNEXION: ["Connexion", "Sign-in"],
  CONNEXION_ECHEC: ["Échec de connexion", "Failed sign-in"],
  CONNEXION_GOOGLE: ["Connexion avec Google", "Google sign-in"],
  COURRIEL_CONFIG_MODIFIE: ["Réglages d’envoi modifiés", "Mail settings changed"],
  COURRIEL_TEST: ["Courriel de test", "Test email"],
  DECONNEXION: ["Déconnexion", "Sign-out"],
  DEPENSE_ENREGISTREE: ["Dépense enregistrée", "Expense created"],
  DEPENSE_MODIFIEE: ["Dépense modifiée", "Expense updated"],
  DEPENSE_SUPPRIMEE: ["Dépense supprimée", "Expense deleted"],
  DOUBLE_AUTH_ACTIVEE: ["Double authentification activée", "Two-factor enabled"],
  DOUBLE_AUTH_DESACTIVEE: ["Double authentification désactivée", "Two-factor disabled"],
  DOUBLE_AUTH_REINITIALISEE: ["Double authentification réinitialisée", "Two-factor reset"],
  ECRITURE_DIVERSE: ["Écriture diverse", "Journal entry"],
  ECRITURE_SUPPRIMEE: ["Écriture supprimée", "Journal entry deleted"],
  ENCAISSEMENT: ["Encaissement", "Payment received"],
  FACTURATION_LANCEE: ["Facturation lancée", "Billing run"],
  FACTURE_ANNULEE: ["Facture annulée", "Invoice cancelled"],
  FACTURE_DIVERSE: ["Facture diverse", "Miscellaneous invoice"],
  FACTURE_FOURNISSEUR: ["Facture fournisseur", "Supplier invoice"],
  FACTURE_FOURNISSEUR_MODIFIEE: ["Facture fournisseur modifiée", "Supplier invoice updated"],
  FACTURE_FOURNISSEUR_SUPPRIMEE: ["Facture fournisseur supprimée", "Supplier invoice deleted"],
  FOURNISSEUR_DESACTIVE: ["Fournisseur désactivé", "Supplier deactivated"],
  FOURNISSEUR_ENREGISTRE: ["Fournisseur enregistré", "Supplier created"],
  FOURNISSEUR_MODIFIE: ["Fournisseur modifié", "Supplier updated"],
  FOURNISSEUR_REACTIVE: ["Fournisseur réactivé", "Supplier reactivated"],
  IMMOBILISATION_ENREGISTREE: ["Immobilisation enregistrée", "Fixed asset created"],
  IMMOBILISATION_MODIFIEE: ["Immobilisation modifiée", "Fixed asset updated"],
  IMMOBILISATION_REACTIVEE: ["Immobilisation réactivée", "Fixed asset reactivated"],
  IMMOBILISATION_SORTIE: ["Immobilisation sortie", "Fixed asset retired"],
  INVITATION_ECHEC: ["Invitation échouée", "Invitation failed"],
  INVITATION_ENVOYEE: ["Invitation envoyée", "Invitation sent"],
  MESSAGE_ENVOYE: ["Message envoyé", "Message sent"],
  MOT_DE_PASSE_CHANGE: ["Mot de passe changé", "Password changed"],
  MOT_DE_PASSE_REINITIALISE: ["Mot de passe réinitialisé", "Password reset"],
  MOT_DE_PASSE_TEMPORAIRE: ["Mot de passe temporaire", "Temporary password"],
  PENALITES_EMISES: ["Pénalités émises", "Penalties issued"],
  PENALITES_LANCEES: ["Pénalités lancées", "Penalties run"],
  PENALITES_PARAMETREES: ["Pénalités paramétrées", "Penalty settings changed"],
  PERIODE_CLOTUREE: ["Période clôturée", "Period closed"],
  PRESTATION_DESACTIVEE: ["Prestation désactivée", "Billable service deactivated"],
  PRESTATION_ENREGISTREE: ["Prestation enregistrée", "Billable service saved"],
  PRESTATION_MODIFIEE: ["Prestation modifiée", "Billable service updated"],
  PRESTATION_REACTIVEE: ["Prestation réactivée", "Billable service reactivated"],
  PRESTATION_SUPPRIMEE: ["Prestation supprimée", "Billable service deleted"],
  LOYER_COMPTEUR_PARAMETRE: ["Loyer de compteur paramétré", "Meter rental updated"],
  REGLEMENT_FOURNISSEUR: ["Règlement fournisseur", "Supplier payment"],
  REINITIALISATION_DEMANDEE: ["Réinitialisation demandée", "Reset requested"],
  RELEVE_SAISI: ["Relevé saisi", "Meter reading recorded"],
  SITE_CREE: ["Site créé", "Site created"],
  SITE_MODIFIE: ["Site modifié", "Site updated"],
  TARIF_CREE: ["Grille tarifaire créée", "Tariff created"],
  TARIF_DESACTIVE: ["Grille tarifaire retirée", "Tariff deactivated"],
  UTILISATEUR_CREE: ["Utilisateur créé", "User created"],
  UTILISATEUR_DESACTIVE: ["Utilisateur désactivé", "User deactivated"],
  UTILISATEUR_MODIFIE: ["Utilisateur modifié", "User updated"],
  VERSEMENT_BANQUE: ["Versement en banque", "Bank deposit"],
  VERSEMENT_COMPTE: ["Versement sur compte", "Account deposit"],
};

export function auditActionLabel(action: string, lang: Lang): string {
  const pair = AUDIT_ACTIONS[action];
  if (!pair) return action;
  return lang === "en" ? pair[1] : pair[0];
}

/** Objets techniques signalés dans le journal, en clair pour l'administrateur. */
const AUDIT_ENTITIES: Record<string, [string, string]> = {
  app_user: ["Agent", "User"],
  service_site: ["Site", "Site"],
  tariff: ["Grille tarifaire", "Tariff"],
  subscriber: ["Abonné", "Subscriber"],
  invoice: ["Facture", "Invoice"],
  payment: ["Encaissement", "Payment"],
  meter_reading: ["Relevé", "Meter reading"],
  cash_session: ["Session de caisse", "Cash session"],
  approval_request: ["Demande d’approbation", "Approval request"],
  app_message: ["Message", "Message"],
  app_setting: ["Réglage applicatif", "Application setting"],
  mail_log: ["Courriel", "Email"],
  accounting_expense: ["Dépense", "Expense"],
  accounting_supplier: ["Fournisseur", "Supplier"],
  accounting_supplier_invoice: ["Facture fournisseur", "Supplier invoice"],
  accounting_asset: ["Immobilisation", "Fixed asset"],
  accounting_entry: ["Écriture", "Journal entry"],
  accounting_deposit: ["Versement", "Deposit"],
  accounting_period: ["Période", "Period"],
  accounting_penalty: ["Pénalité", "Penalty"],
  accounting_setting: ["Paramètre comptable", "Accounting setting"],
  accounting_charge: ["Prestation", "Billable service"],
  accounting_budget: ["Budget", "Budget"],
};

export function auditEntityLabel(entity: string | null, lang: Lang): string {
  if (!entity) return "—";
  const pair = AUDIT_ENTITIES[entity];
  if (!pair) return entity;
  return lang === "en" ? pair[1] : pair[0];
}

const LINE_PREFIXES: [RegExp, string][] = [
  [/^Tranche /, "Band "],
  [/^Redevance fixe$/, "Fixed charge"],
  [/^TVA /, "VAT "],
];

/** Lignes de facture produites par BillingService (tranches, redevance, TVA). */
export function invoiceLineLabel(label: string, lang: Lang): string {
  if (lang !== "en" || !label) return label;
  let out = label;
  for (const [pattern, replacement] of LINE_PREFIXES) {
    out = out.replace(pattern, replacement);
  }
  return chargeLabel(out, lang);
}
