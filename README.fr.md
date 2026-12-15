# Présentation du système comptable REGIDESO

Guide pas à pas pour présenter l'application comptable aux parties prenantes, aux
auditeurs ou aux nouveaux utilisateurs. À lire de haut en bas, dans le même ordre
que l'écran est présenté : **d'abord l'en-tête, puis le rail de navigation à
gauche de haut en bas, puis les zones administration et collaboration.** Chaque
section indique ce que l'écran montre, pourquoi c'est nécessaire et comment
l'expliquer.

Ce document est rédigé pour des **non-informaticiens**. Quand un mot technique
est inévitable, il est expliqué en langage courant la première fois. Si vous êtes
développeur, les détails d'implémentation se trouvent dans `docs/SEPARATION.md`
et `docs/RESTAURATION.md`.

---

## 1. Le système en une phrase

REGIDESO Comptabilité est le **back-office de la régie d'eau** : il transforme
les factures et l'argent encaissé au guichet en une comptabilité générale
SYSCOHADA correcte, avec TVA, dettes fournisseurs, immobilisations, budgets,
clôture des périodes, piste d'audit et messagerie interne. Il partage une seule
base de données avec l'application de facturation (eau) mais tourne comme un
processus distinct, sur son propre port et sa propre session.

**Pourquoi c'est nécessaire :** la facturation dit *qui doit quoi* ; la
comptabilité dit *ce que l'entreprise a gagné, dépensé, possède et doit*, sous
une forme qu'une banque, l'administration fiscale ou un auditeur peut lire. Sans
elle, les encaissements sont enregistrés mais jamais rapprochés des livres.

---

## 2. Avant de présenter

- Démarrer PostgreSQL, puis l'API comptable (profil `accounting`, port 8081) et
  l'interface comptable (port 5174). Voir `docs/SEPARATION.md`, étapes 3 et 5.
- Se connecter avec un compte de rôle `ADMIN` pour que tous les onglets soient
  visibles. (Les autres rôles voient les mêmes onglets sauf *Administration*.)
- Choisir un site (par ex. Goma) et une période (mois courant) et les garder
  constants pendant toute la démonstration — la cohérence rend les chiffres
  compréhensibles.
- Mentionner la devise d'entrée de jeu : les montants sont en **FC (francs
  congolais)**, selon la norme SYSCOHADA affichée dans l'en-tête
  (`SYSCOHADA · FC`).

---

## 3. Barre supérieure (en-tête)

De gauche à droite :

| Élément | Ce qu'il fait | Pourquoi c'est important / comment l'expliquer |
| --- | --- | --- |
| **Marque + « REGIDESO / Comptabilité »** | Identifie l'application et l'espace comptable. | Rassurer l'audience : c'est l'espace comptable, distinct de l'application de facturation de l'eau. |
| **Recherche globale** | Cherche dans les factures, reçus, fournisseurs, charges, dépenses et ouvre la fiche correspondante ou saute au bon onglet. | Gain de temps en démonstration : au lieu de cliquer dans les onglets, taper le nom d'un fournisseur ou un numéro de facture. |
| **Sélecteur de langue (FR / EN)** | Bascule toute l'interface. | Montre que le système est bilingue pour le personnel et les auditeurs. |
| **Mode sombre / clair** | Changement de thème, mémorisé par navigateur. | Cosmétique, mais montre l'attention au confort pour les longues sessions de travail. |
| **Cloche de notifications** | Remonte les éléments en attente (approbations, messages). | Pointe vers le flux de collaboration ; cliquer pour aller à l'élément. |
| **Icône messages** | Ouvre l'onglet messagerie. | La communication interne vit dans l'application, pas dans les courriels. |
| **Menu compte (avatar)** | Affiche l'utilisateur connecté, son rôle, son site ; déconnexion. | Montre le contrôle d'accès par rôle et la sécurité de session (avertissement d'inactivité). |

**Point à souligner :** chaque action est limitée au rôle et au site de
l'utilisateur connecté ; la session expire après inactivité avec une invite
« continuer à travailler ».

---

## 4. Rail de navigation à gauche (de haut en bas)

Le rail regroupe les onglets en cinq sections. Les parcourir dans cet ordre.

### 4.1 Pilotage

**Situation (Overview)** — le tableau de bord.
- *Quoi :* indicateurs pour la période et le site sélectionnés : facturé vs encaissé,
  taux de recouvrement, dépenses, résultat net, plus graphiques de tendance et des
  dépenses par catégorie, et éléments d'attention (créances échues, dépassements de
  budget, blocages de clôture).
- *Pourquoi :* un responsable a besoin d'une réponse en un écran à la question
  « comment se passe ce mois ? ».
- *Comment présenter :* choisir le mois courant, pointer le taux de recouvrement
  et la liste d'attention ; expliquer que les éléments rouges sont actionnables
  (cliquer pour ouvrir l'onglet concerné).

**Recouvrement (Collection)** — ancienneté des créances.
- *Quoi :* créances classées par ancienneté (0 / 30 / 60 / 90 / 180+ jours),
  paramètres de pénalité et lancement des pénalités de retard.
- *Pourquoi :* le cash est le nerf de la régie ; c'est ici qu'on relance les
  impayés et qu'on applique les pénalités contractuelles.
- *Comment présenter :* montrer les tranches, puis le bouton de lancement des
  pénalités (boîte de confirmation) et comment elles sont comptabilisées.

### 4.2 Comptabilité générale

**Journaux (Journals)** — le journal.
- *Quoi :* toutes les écritures comptables pour une plage de dates (facturé,
  encaissé, dépenses, écritures manuelles), avec référence de pièce, compte,
  libellé, débit/crédit ; export CSV ; paginé.
- *Pourquoi :* le journal est la source de vérité légale ; chaque chiffre
  ailleurs se rattache à une ligne ici.
- *Comment présenter :* filtrer une semaine, ouvrir une écriture manuelle,
  montrer l'équilibre débit/crédit.

**Balance (Trial balance)** — balance.
- *Quoi :* totaux débit/crédit et solde par compte pour une période.
- *Pourquoi :* vérifie l'équilibre des livres (débits = crédits) et montre la
  position de chaque compte.
- *Comment présenter :* pointer la ligne des totaux ; s'ils correspondent, les
  livres sont arithmétiquement sains.

**États financiers (Financial statements)** — états.
- *Quoi :* compte de résultat et bilan générés à partir du grand livre pour une
  période.
- *Pourquoi :* la sortie formelle pour la direction, les banques et les auditeurs.
- *Comment présenter :* montrer le chiffre d'affaires, les charges, le résultat
  net ; préciser que c'est dérivé, pas ressaisi.

**TVA (VAT)** — déclaration de TVA.
- *Quoi :* TVA collectée vs TVA déductible et TVA nette à payer/récupérer.
- *Pourquoi :* conformité fiscale ; le chiffre alimente la déclaration de TVA.
- *Comment présenter :* montrer les deux colonnes et le montant net dû.

### 4.3 Charges & tiers

**Dépenses (Expenses)** — registre des dépenses.
- *Quoi :* dépenses enregistrées avec catégorie, fournisseur, montant HT, TVA,
  payé/impayé, payé par banque/caisse ; créer/modifier/supprimer (catégories
  réservées à l'admin).
- *Pourquoi :* capte les coûts d'exploitation pour les imputer au bon compte de
  charge et à la TVA.
- *Comment présenter :* créer une dépense, montrer qu'elle passe au journal et au
  graphique des dépenses par catégorie.

**Fournisseurs (Suppliers)** — fichier fournisseurs et dettes.
- *Quoi :* données maîtres des fournisseurs (créer/modifier/activer/désactiver),
  factures fournisseurs avec échéances, et paiements qui comptabilisent la sortie
  de trésorerie.
- *Pourquoi :* suit ce que la régie doit à ses prestataires et quand ; ancienneté
  par fournisseur.
- *Comment présenter :* ajouter un fournisseur, enregistrer une facture, la payer
  partiellement, montrer le solde restant et le rapport d'ancienneté fournisseur
  (export CSV).

**Immobilisations (Fixed assets)** — immobilisations.
- *Quoi :* registre des immobilisations avec coût, valeur résiduelle, durée de
  vie, compte d'amortissement ; activer/désactiver (sortie).
- *Pourquoi :* les investissements capitalisés et leur amortissement sont une part
  majeure du bilan ; évite de passer une pompe ou un compteur en charges en une
  fois.
- *Comment présenter :* ajouter une immobilisation, montrer les paramètres
  d'amortissement.

### 4.4 Budget & clôture

**Budget** — budget annuel.
- *Quoi :* montants annuels par compte, modifiables ; comparaison avec le réel.
- *Pourquoi :* planification et contrôle ; les dépassements apparaissent dans la
  vue d'ensemble.
- *Comment présenter :* modifier une ligne, enregistrer, puis montrer l'élément
  d'attention dans la vue d'ensemble.

**Clôture (Closing)** — clôture de période.
- *Quoi :* liste des périodes comptables (ouvertes/clôturées), versements
  bancaires enregistrés et liste de contrôle de clôture pour le mois sélectionné.
- *Pourquoi :* formalise la fin de mois : une fois clôturée, une période est
  verrouillée ; les versements rattachent le cash à la banque.
- *Comment présenter :* montrer la liste de contrôle validée, clôturer une
  période, montrer qu'elle devient verrouillée.

**Prestations (Services/charges)** — catalogue de services.
- *Quoi :* catalogue des services facturables (code, libellé, type, montant par
  défaut, taux de TVA) pour facturer les services liés à l'eau ;
  activer/désactiver/supprimer (admin).
- *Pourquoi :* standardise la tarification et la reconnaissance du revenu pour les
  services non liés à l'eau.
- *Comment présenter :* montrer une prestation, sa TVA, et comment la
  désactivation conserve l'historique.

### 4.5 Collaboration

**Approbations (Approvals)** — flux d'approbation.
- *Quoi :* approbations en attente pour les éléments créés/désactivés par des
  utilisateurs non-admin.
- *Pourquoi :* garde les données maîtres propres : seuls le coordonnateur et
  l'admin approuvent les nouveaux fournisseurs, charges, catégories, sites.
- *Comment présenter :* soumettre un élément en tant que non-admin, passer en
  admin, l'approuver.

**Messages** — messagerie interne.
- *Quoi :* conversations entre agents ; les messages sont interrogés toutes les
  quelques secondes pour que l'expéditeur et le destinataire les voient sans
  rafraîchir.
- *Pourquoi :* garde la discussion opérationnelle attachée au système de référence.
- *Comment présenter :* envoyer un message depuis un compte, montrer qu'il
  apparaît de l'autre côté.

### 4.6 Administration (réservé à l'admin)

**Utilisateurs (Users)** — gestion des comptes.
- *Quoi :* comptes, rôles, sites, réinitialisation de mot de passe ; accès au
  fichier fournisseurs.
- *Pourquoi :* contrôle d'accès centralisé ; qui peut faire quoi est défini ici.

**Audit** — piste d'audit.
- *Quoi :* journal des actions sensibles (qui, quand, quoi) pour la conformité.
- *Pourquoi :* responsabilité et traçabilité pour les auditeurs et les régulateurs.

---

## 5. Ordre de présentation suggéré (10–15 minutes)

1. Connexion → rôle/site affiché → note sur la session inactive (1 min).
2. En-tête : recherche, langue, thème, compte (1 min).
3. **Situation** — le tableau de bord, le « et alors » (2 min).
4. **Recouvrement** — poursuivre le cash (2 min).
5. **Journaux → Balance → États financiers → TVA** — les livres (3 min).
6. **Dépenses → Fournisseurs** — les dettes (2 min).
7. **Budget → Clôture** — contrôle et fin de mois (2 min).
8. **Messages** — collaboration (1 min).
9. **Administration → Audit** — gouvernance (1 min).

Clôturer en résumant : une base de données, deux applications, accès par rôle,
bilingue, SYSCOHADA en FC.

---

## 6. Questions fréquentes et réponses

- **« Est-ce distinct de l'application de facturation de l'eau ? »** Oui : port
  propre (8081), cookie de session propre, interface propre (5174), mais une
  seule base PostgreSQL partagée pour que la comptabilité puisse lire les
  factures et reçus produits par la facturation.
- **« Un caissier peut-il l'utiliser ? »** Non — réservé aux rôles comptables et
  à l'administrateur ; les autres voient un écran « accès refusé ».
- **« D'où viennent les chiffres ? »** Des écritures du grand livre, générées par
  les événements de facturation et par les saisies manuelles ; rien n'est ressaisi
  dans les états.
- **« Quelle devise ? »** FC (francs congolais), norme SYSCOHADA.
- **« Qui approuve les nouvelles données maîtres ? »** Seulement
  l'administrateur (et la coordination pour certains éléments) ; les non-admins
  peuvent proposer, l'admin approuve.
- **« Y a-t-il une piste d'audit ? »** Oui, dans l'onglet Audit, plus des boîtes
  de confirmation avant les actions destructives.

---

## 7. À ne pas oublier de mentionner

- Les données sont filtrées par **site** (Goma, etc.) et par **période** via les
  filtres de la barre d'outils.
- Les listes sont **paginées** (journal 100, balance 50, dépenses 50) pour la
  performance.
- Les exports sont en **CSV** (UTF-8 avec BOM) pour Excel.
- **Amortissements, budgets, taux de TVA** sont configurables par compte/immobilisation.
- Tout est **bilingue (FR/EN)** et prend en charge le **mode sombre**.

---

## 8. Comment bien l'utiliser (pour non-développeurs)

Cette section est un manuel en langage courant. Elle s'adresse à un guichetier,
un comptable, un chef d'agence ou un directeur — pas à un programmeur. Suivez-la
pas à pas la première fois ; ensuite cela devient routine.

### 8.1 Les règles d'or

1. **Une seule source de vérité.** Chaque chiffre du système vient du grand
   livre. Si un nombre semble faux, ne modifiez pas l'état — trouvez l'écriture
   qui l'a produit et corrigez l'écriture. Les rapports sont des *vues*, pas des
   tableurs.
2. **Ne ressaisissez jamais un total.** Si vous copiez un chiffre de l'écran dans
   Word ou Excel, copiez-le depuis l'export (bouton CSV/Word), pas à la main. Les
   chiffres saisis à la main dérivent.
3. **Clôturez le mois seulement quand il est juste.** Une fois une période
   clôturée, elle est verrouillée. La rouvrir exige un admin et laisse une
   entrée d'audit. Traitez la clôture comme une signature sur le mois.
4. **Un site, une période à la fois.** Les filtres de la barre d'outils (site +
   mois) pilotent tous les onglets. Vérifiez-les avant de lire ou de saisir quoi
   que ce soit ; un mauvais filtre est la cause la plus fréquente de « mes
   chiffres ne concordent pas ».
5. **Confirmez avant les actions destructives.** Supprimer, désactiver, clôturer
   une période et lancer les pénalités affichent une boîte de confirmation. Lisez-la.
   En cas de doute, annulez et demandez.

### 8.2 Une journée normale, pas à pas

**Matin — vérifier le tableau de bord (Situation).**
- Ouvrir l'application, se connecter. Le tableau de bord charge pour votre site
  par défaut et le mois courant.
- Lire les indicateurs : facturé, encaissé, taux de recouvrement, dépenses,
  résultat net.
- Lire la liste *d'attention* (éléments rouges). C'est votre liste de tâches du
  jour : créances échues, dépassements de budget, blocages de clôture.
- Cliquer sur un élément rouge — il ouvre l'onglet où agir.

**Dans la journée — enregistrer ce qui se passe.**
- Un fournisseur livre des marchandises → *Fournisseurs* : enregistrer la facture
  fournisseur (montant HT, TVA, échéance). Le système crée la dette et
  l'écriture au journal.
- Vous payez un fournisseur → *Fournisseurs* : enregistrer le paiement (banque ou
  caisse). La dette diminue ; le cash/la banque diminue.

**Saisie des dépenses.**
- *Dépenses* : choisir la catégorie, le fournisseur, le montant HT, la TVA, le
  mode de paiement. Enregistrer. L'écriture est générée ; la TVA déductible est
  mise à jour.

**Poursuite du recouvrement.**
- *Recouvrement* : consulter les tranches d'ancienneté. Relancer les abonnés en
  retard. Lancer les pénalités quand la période de grâce est dépassée (boîte de
  confirmation). Vérifier que les pénalités apparaissent dans le journal.

**Fin de journée.**
- *Recouvrement* : noter le total à recouvrer du jour.
- *Clôture* : enregistrer les versements bancaires du jour (dépôts).
- Se déconnecter (ou laisser la session expirer — elle se verrouille après
  inactivité).

### 8.3 Fin de mois — la clôture, pas à pas

1. **Vérifier que toutes les factures du mois sont émises** (facturation lancée).
2. **Vérifier que tous les relevés sont saisis** (pas de relevés manquants).
3. **Rapprocher les encaissements** : total encaissé au guichet vs total au
   journal.
4. **Vérifier la balance** : débits = crédits.
5. **Consulter la TVA** : montant à payer/déduire.
6. **Enregistrer les versements bancaires** restants.
7. **Lancer la liste de contrôle de clôture** (onglet Clôture) : tous les points
   doivent être verts.
8. **Clôturer la période** (confirmation). Elle devient verrouillée.
9. **Produire les états financiers** pour le mois clôturé.
10. **Archiver** : exporter le journal et la balance en CSV, sauvegarder la base
    (`bash scripts/backup.sh`).

### 8.4 Erreurs fréquentes et comment les éviter

| Erreur | Cause | Remède |
| --- | --- | --- |
| « Mes chiffres ne concordent pas » | Mauvais filtre site ou période | Vérifier la barre d'outils ; remettre le bon site et le bon mois |
| Écriture manquante au journal | Action faite mais pas enregistrée (réseau) | Vérifier la confirmation ; recharger la page |
| Impossible de clôturer | Liste de contrôle incomplète | Lire les points rouges ; compléter les éléments manquants |
| Solde négatif inattendu | Paiement enregistré en double | Vérifier les paiements par facture ; annuler le doublon |
| TVA incohérente | Taux de TVA erroné sur une charge | Corriger la charge ; la TVA se recalcule |
| Accès refusé | Rôle insuffisant | Demander à l'admin d'ajuster le rôle |

### 8.5 Glossaire (mots techniques expliqués)

- **Grand livre** : le registre principal où chaque opération est enregistrée en
  débit et crédit. C'est la source de tous les rapports.
- **Écriture** : une ligne (ou un groupe de lignes) qui enregistre une
  opération. Toujours équilibrée : débit = crédit.
- **Débit / Crédit** : les deux côtés d'une écriture. En comptabilité, ce ne sont
  pas « plus » et « moins » au sens courant ; c'est la structure de la partie
  double.
- **Balance** : liste de tous les comptes avec leurs totaux débit/crédit et leur
  solde. Sert à vérifier l'équilibre.
- **Compte de résultat** : revenus moins charges sur une période = résultat net.
- **Bilan** : ce que l'entreprise possède (actif) et doit (passif) à un moment
  donné.
- **TVA collectée** : TVA facturée aux clients, à reverser à l'État.
- **TVA déductible** : TVA payée aux fournisseurs, récupérable.
- **Immobilisation** : un bien durable (pompe, véhicule, compteur) qu'on
  amortit sur plusieurs années au lieu de le passer en charge d'un coup.
- **Amortissement** : la part annuelle du coût d'une immobilisation.
- **Période clôturée** : un mois verrouillé ; plus aucune écriture ne peut y
  être ajoutée sans réouverture par un admin.
- **Piste d'audit** : l'historique de qui a fait quoi et quand.

---

## 9. Pourquoi ce système plutôt que l'ancienne comptabilité

L'ancienne comptabilité de la régie se faisait **à la main** : registres papier,
cahiers de caisse, calculs à la calculatrice, rapprochements mensuels sur feuilles
Excel non liées. Les conséquences :

- **Erreurs et incohérences** : un chiffre recopié à la main dérive ; deux
  personnes arrivent à deux totaux pour le même mois.
- **Pas de traçabilité** : on ne sait plus qui a saisi quoi, ni quand.
- **Rapprochement difficile** : les encaissements du guichet et les livres
  compta ne se croisent pas automatiquement.
- **Délais** : produire un bilan prend des jours ; les décisions se prennent sur
  des données périmées.
- **Fraude facilitée** : sans piste d'audit ni contrôle d'accès, une modification
  passe inaperçue.
- **Dépendance à une personne** : seul le comptable historique comprend les
  cahiers.

Ce système apporte le contraire :

- **Dérivation automatique** : facture → écriture → TVA → balance → états, sans
  ressaisie.
- **Traçabilité complète** : chaque action est journalisée (qui, quand, quoi) ;
  confirmations avant les actions destructives.
- **Rapprochement intégré** : encaissements et livres partagent la même base ;
  les écarts se voient tout de suite.
- **Rapidité** : un bilan se produit en secondes pour n'importe quelle période.
- **Contrôle d'accès** : rôles et sites ; chacun ne voit que ce qui le concerne.
- **Continuité** : la connaissance est dans le système, pas dans la tête d'une
  personne.

**En une phrase :** on passe d'une comptabilité artisanale et fragile à une
comptabilité industrielle, fiable et auditable.

---

## 10. Pourquoi posséder son propre système

- **Maîtrise des données** : les données de la régie (abonnés, factures,
  encaissements, comptabilité) restent chez vous, sur votre propre serveur et
  votre propre base. Pas de dépendance à un éditeur externe qui peut fermer,
  augmenter ses prix ou perdre vos données.
- **Adaptation** : le système est aux couleurs et aux règles de la REGIDESO
  (sites, tarifs, comptes, rôles). Pas de contournement pour faire entrer votre
  réalité dans un logiciel générique.
- **Évolutivité** : vous pouvez ajouter des modules (nouveaux rapports, nouveaux
  sites, nouvelles prestations) sans attendre un éditeur.
- **Coût** : pas de licence par utilisateur, pas de frais récurrents à un
  fournisseur. Le coût est l'hébergement et la maintenance, que vous contrôlez.
- **Sécurité et confidentialité** : les données sensibles (comptes, mots de
  passe chiffrés, TOTP) restent sur votre infrastructure.
- **Formation et autonomie** : votre équipe apprend le système et devient
  autonome ; pas de dépendance à un consultant externe pour chaque question.
- **Pérennité** : le code est le vôtre ; vous pouvez le maintenir, le faire
  évoluer ou le faire auditer par qui vous voulez.

**En une phrase :** posséder son système, c'est posséder sa mémoire et sa
capacité d'agir.

---

## 11. Ce qui reste à ajouter (de la démo à la production)

Le système actuel est une **démo solide** : toutes les fonctions principales
marchent, mais plusieurs éléments sont à finaliser avant une exploitation
commerciale pleine.

- **Plan comptable** : vérifier que le plan de comptes correspond au SYSCOHADA et
  aux exigences de votre régulateur ; ajuster les comptes si besoin.
- **Tarifs** : faire valider la grille tarifaire par la direction avant toute
  exploitation commerciale.
- **Données de démonstration** : désactiver `DEMO_DATA` en production et saisir
  les vrais abonnés, relevés et historiques.
- **Coordonnées de la société** : renseigner téléphone, courriel, adresse légale
  (Administration → Courriels / paramètres) pour qu'elles apparaissent sur les
  états.
- **Sauvegardes** : mettre en place les sauvegardes automatiques (`scripts/backup.sh`)
  et tester la restauration (`docs/RESTAURATION.md`).
- **Hébergement** : déployer le front-end sur Cloudflare Pages et le back-end
  sur un serveur dédié ; voir `docs/SEPARATION.md`.
- **Sécurité** : clé secrète d'application, mots de passe forts, 2FA pour les
  administrateurs.
- **Formation** : former les caissiers, chefs d'agence et comptables sur le
  système avant la mise en production.
- **Tests** : exécuter les scénarios de bout en bout (facturation → comptabilité
  → clôture) et vérifier les totaux.
- **Performance** : tester avec le volume réel d'abonnés et de factures.
- **Intégrations** : si besoin, connecter à d'autres systèmes (banque, mobile
  money) via API.

**Ne pas** ajouter un second standard comptable ; le SYSCOHADA est la norme,
gardez-la.

---

## 12. Fiche de référence rapide

- **Devise :** FC (francs congolais). **Norme :** SYSCOHADA.
- **Sauvegarde :** `bash scripts/backup.sh`. **Restauration :** `docs/RESTAURATION.md`.
- **Ports :** facturation 8080/5173, comptabilité 8081/5174. **Base :** PostgreSQL 55432.
- **Rôles :** admin, directeur, chef d'agence, chef des recettes, finance,
  coordinateur finance, caissier.
- **Langues :** FR / EN. **Thème :** clair / sombre.
- **Exports :** CSV (UTF-8 BOM), Word (.docx).

---

*Ce document est la version française du guide de présentation. La version
anglaise est dans `README.md`.*
