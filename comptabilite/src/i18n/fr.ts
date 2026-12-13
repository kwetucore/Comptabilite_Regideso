/**
 * Source de vérité du contenu français.
 * Le type `Dictionary` est déduit de cet objet : si une clé manque dans
 * `en.ts`, la compilation échoue. C’est la garantie d’une traduction à 100 %.
 */

export const fr = {
  meta: {
    title: "REGIDESO NK Distribution et facturation de l’eau, Nord-Kivu",
    description:
      "REGIDESO NK, régie de distribution d’eau à Goma : relevé du compteur, facturation au m³ et paiement au guichet dans nos sites de service.",
  },

  org: {
    legal: "Régie de distribution d’eau",
    city: "Goma",
    region: "Nord-Kivu, République démocratique du Congo",
    address: "Avenue du Lac, quartier Les Volcans, Goma",
    hours: "Lundi au vendredi, 7h30 – 15h30",
    hoursSat: "Samedi, 8h00 – 12h00",
  },

  common: {
    site: "Site",
    code: "Code",
    address: "Adresse",
    hours: "Horaires",
    desk: "Guichet",
    sample: "Exemple",
  },

  nav: {
    home: "Accueil",
    about: "À propos",
    services: "Services",
    contact: "Contact",
    cta: "Contacter le guichet",
    ariaMain: "Navigation principale",
    ariaMobile: "Navigation mobile",
    openMenu: "Ouvrir le menu",
    closeMenu: "Fermer le menu",
    logoHome: "REGIDESO NK, retour à l’accueil",
    logoSub: "Distribution de l’eau · Nord-Kivu",
    language: "Langue du site",
    french: "Français",
    english: "English",
  },

  topbar: {
    desks: "Guichets :",
  },

  footer: {
    tagline:
      "Relevé, facturation et encaissement de l’eau potable sur les sites de service de la ville de Goma.",
    serviceHeading: "Le service",
    linkAbout: "À propos",
    linkServices: "Services aux abonnés",
    linkBilling: "Calcul de la facture",
    linkContact: "Nous contacter",
    sitesHeading: "Sites de service",
    desksHeading: "Guichets",
    rights: "Tous droits réservés.",
    currency: "Les montants sont exprimés en francs congolais (CDF).",
  },

  sites: [
    {
      name: "Goma centre",
      code: "GOM",
      address: "Avenue du Lac, quartier Les Volcans",
      hours: "7h30 – 15h30",
      note: "",
    },
    {
      name: "Aéroport",
      code: "AER",
      address: "Route de l’aéroport, Birere",
      hours: "7h30 – 15h30",
      note: "",
    },
    {
      name: "Keshero",
      code: "KES",
      address: "Avenue Keshero, Himbi",
      hours: "7h30 – 15h30",
      note: "",
    },
    {
      name: "Katindo",
      code: "KAT",
      address: "Avenue Katindo, Katindo",
      hours: "7h30 – 15h30",
      note: "",
    },
    {
      name: "Karisimbi",
      code: "KAR",
      address: "Quartier Karisimbi, Ndosho",
      hours: "7h30 – 15h30",
      note: "",
    },
    {
      name: "Ndosho",
      code: "NDO",
      address: "Quartier Ndosho, Goma",
      hours: "7h30 – 15h30",
      note: "",
    },
    {
      name: "Clients spéciaux",
      code: "CSP",
      address: "Bureau central, Goma",
      hours: "7h30 – 15h30",
      note: "",
    },
    {
      name: "Bureau central",
      code: "ADM",
      address: "Avenue du Lac, Goma",
      hours: "7h30 – 15h30",
      note: "Administration, finances et reçus",
    },
  ],

  etapes: [
    {
      n: "01",
      titre: "Relevé de l’index",
      texte:
        "L’agent relève l’index du compteur chez l’abonné, en tournée ou depuis le site de service.",
    },
    {
      n: "02",
      titre: "Calcul immédiat",
      texte:
        "Consommation = index relevé − index précédent. Le montant est appliqué selon le tarif en vigueur, sans calcul manuel.",
    },
    {
      n: "03",
      titre: "Facture enregistrée",
      texte:
        "La facture est rattachée au code abonné, avec la période, le relevé et le montant calculé.",
    },
    {
      n: "04",
      titre: "Paiement et reçu",
      texte:
        "Au guichet, le code abonné affiche le nom et le montant à payer. Le reçu est imprimé et conservé.",
    },
  ],

  servicesAbonnes: [
    {
      titre: "Souscription et branchement",
      texte:
        "Ouverture d’un compte abonné, attribution du code et pose du compteur. Un seul code vous suit ensuite pour toutes vos démarches.",
    },
    {
      titre: "Relevé du compteur",
      texte:
        "Le relevé est effectué chaque période par un agent du site dont vous dépendez. L’index précédent et l’index relevé sont conservés.",
    },
    {
      titre: "Facturation au m³",
      texte:
        "Votre consommation est convertie en montant dès la saisie du relevé, selon les tranches de tarif en vigueur.",
    },
    {
      titre: "Paiement au guichet",
      texte:
        "Présentez votre code abonné : votre nom, votre adresse et le montant à payer s’affichent. Le reçu est imprimé immédiatement.",
    },
    {
      titre: "Vérification et réclamation",
      texte:
        "Vous pouvez demander le détail d’une facture, signaler une consommation anormale ou faire contrôler votre compteur.",
    },
    {
      titre: "Changement de compteur",
      texte:
        "En cas de panne ou de remplacement, l’index de l’ancien compteur est clôturé et celui du nouveau compteur est enregistré.",
    },
  ],

  servicesAgents: [
    {
      titre: "Administration",
      texte:
        "Gestion des abonnés, des sites, des agents et des tarifs. Chaque modification est enregistrée avec son auteur.",
    },
    {
      titre: "Caisse et reçus",
      texte:
        "Encaissement au guichet, impression du reçu et arrêté de caisse en fin de journée, par agent et par site.",
    },
    {
      titre: "Contrôle et finances",
      texte:
        "Suivi des impayés, rapprochement des encaissements et rapports par site, par période et par mode de paiement.",
    },
  ],

  moyensPaiement: [
    { nom: "Espèces", detail: "Francs congolais ou dollars, au guichet du site." },
    { nom: "Mobile money", detail: "Airtel Money, Orange Money, M-Pesa." },
    {
      nom: "Virement bancaire",
      detail: "Sur le compte du service, avec le code abonné en référence.",
    },
  ],

  faq: [
    {
      q: "Comment le montant de ma facture est-il calculé ?",
      r: "Le montant dépend de votre consommation réelle : l’index relevé moins l’index précédent, multiplié par le tarif en vigueur au m³. La consommation est découpée en tranches, et chaque tranche est facturée à son prix.",
    },
    {
      q: "J’ai perdu mon code abonné, que faire ?",
      r: "Présentez-vous au site de service dont vous dépendez avec une pièce d’identité et, si possible, votre nom et votre adresse. L’agent retrouve votre compte et vous communique votre code.",
    },
    {
      q: "Puis-je régler une partie de ma facture ?",
      r: "Le guichet enregistre le versement que vous effectuez et met à jour votre solde. Le montant restant apparaît sur votre fiche et sur votre reçu.",
    },
    {
      q: "Puis-je payer en ligne ?",
      r: "Pas encore. Le paiement se fait au guichet ou par mobile money. Le paiement en ligne n’est pas ouvert à ce jour.",
    },
    {
      q: "Mon compteur est bloqué ou endommagé.",
      r: "Signalez-le au site de service. Un agent vient constater l’état du compteur. Si un remplacement est nécessaire, l’index final et l’index initial du nouveau compteur sont enregistrés.",
    },
    {
      q: "Ma consommation me semble trop élevée.",
      r: "Demandez une vérification au guichet : l’agent compare les relevés précédents et peut faire contrôler le compteur ou rechercher une fuite.",
    },
  ],

  objetsContact: [
    "Question sur ma facture",
    "Paiement et reçu",
    "Nouveau branchement",
    "Compteur ou fuite",
    "Réclamation",
    "Demande d’accès agent",
    "Autre demande",
  ],

  home: {
    heroEyebrow: "Régie de distribution d’eau · Goma",
    heroTitle: "Votre eau, mesurée. Votre facture, claire.",
    heroIntro:
      "Un seul code abonné pour votre relevé, votre consommation et vos paiements. Le montant est calculé dès que l’index du compteur est saisi, au guichet comme sur le terrain.",
    ctaServices: "Voir les services",
    ctaDesk: "Trouver un guichet",
    statSites: "Sites",
    statCodeLabel: "Code abonné",
    statCodeValue: "Unique",
    statReceiptLabel: "Reçu",
    statReceiptValue: "À chaque paiement",

    cardEyebrow: "Fiche abonné",
    cardCode: "GOM-004821",
    cardSite: "Goma centre",
    cardPrevIndex: "Index précédent",
    cardPrevValue: "1 248 m³",
    cardReadIndex: "Index relevé",
    cardReadValue: "1 262 m³",
    cardUse: "Consommation",
    cardUseValue: "14 m³",
    cardAmountLabel: "Montant calculé",
    cardAmountText: "14 m³ au tarif en vigueur, calculé dès la saisie du relevé.",
    cardFootnote: "Le montant définitif est calculé et conservé par le système, jamais saisi à la main.",

    facts: [
      {
        t: "Un seul code abonné",
        d: "Relevé, facture et paiement sont rattachés au même compte, du premier jour au changement de compteur.",
      },
      {
        t: "Calcul au moment du relevé",
        d: "La consommation est convertie en montant immédiatement : plus d’attente ni de calcul sur papier.",
      },
      {
        t: "Reçu traçable",
        d: "Chaque encaissement produit un reçu numéroté, conservé pour la caisse et pour vos vérifications.",
      },
    ],

    stepsEyebrow: "Le parcours",
    stepsTitle: "Quatre étapes, du compteur au reçu",
    stepsIntro:
      "Chaque abonné suit le même chemin, quel que soit le site. Le relevé est conservé, le calcul est reproductible et le paiement laisse une trace.",

    sitesEyebrow: "Nos sites",
    sitesTitle: "Là où vous payez et où l’on relève",
    sitesIntro:
      "Chaque site gère ses abonnés, ses relevés et sa caisse. Présentez-vous au site dont vous dépendez.",
    sitesLink: "Voir adresses et horaires",

    billingEyebrow: "Facturation",
    billingTitle: "Le prix suit la quantité réellement consommée",
    billingIntro:
      "Vous ne payez pas un forfait décidé au hasard : vous payez les mètres cubes relevés sur votre compteur.",
    billingPoints: [
      {
        t: "Consommation = index relevé − index précédent",
        d: "Deux chiffres sur le compteur, une soustraction, rien de plus.",
      },
      {
        t: "Un tarif par tranche de consommation",
        d: "Les premiers mètres cubes et les suivants ne sont pas facturés au même prix. Le détail figure sur votre facture.",
      },
      {
        t: "Un seul calcul, côté service",
        d: "Le montant est produit et conservé par le système. Aucun agent ne le tape à la main.",
      },
    ],
    billingLink: "Comprendre le calcul",

    exampleTitle: "Exemple de calcul",
    exampleRead: "Index relevé",
    exampleReadValue: "1 262 m³",
    examplePrev: "Index précédent",
    examplePrevValue: "1 248 m³",
    exampleVolume: "Volume facturé",
    exampleVolumeValue: "14 m³",
    exampleNote:
      "Ce volume est ensuite réparti dans les tranches de tarif en vigueur. Le montant obtenu est celui qui s’affiche au guichet quand vous présentez votre code abonné.",

    agentsEyebrow: "Espace agents",
    agentsTitle: "Un guichet, une caisse, une trace",
    agentsIntro:
      "Les agents travaillent sur leurs propres comptes : relevés saisis par le lecteur, encaissements par le caissier, contrôle par le site et par les finances.",
    agentsCta: "Demander un accès",
    agentsNote: "L’accès est créé par l’administrateur du service.",
  },

  about: {
    eyebrow: "À propos",
    title: "Le service de l’eau, compte par compte",
    intro:
      "REGIDESO distribue et facture l’eau potable dans la ville de Goma. Notre travail tient en une phrase : savoir combien d’eau chaque abonné a consommé, et lui permettre de payer simplement, avec une preuve.",

    missionEyebrow: "Notre mission",
    missionTitle: "Mesurer, facturer, encaisser — sans erreur",
    missionP1:
      "L’eau n’est pas un produit comme un autre : elle demande des compteurs entretenus, des relevés réguliers et des guichets qui fonctionnent tous les jours. Une facture fausse, et c’est la confiance de tout un quartier qui se perd.",
    missionP2:
      "C’est pourquoi nous avons construit notre gestion autour d’un seul identifiant par abonné. Le relevé, la consommation, la facture et le reçu s’y rattachent. Un agent retrouve un dossier en quelques secondes à partir du code abonné, et jamais deux fois le même paiement n’est compté.",
    missionP3:
      "Notre engagement est simple : un montant affiché est un montant calculé par le service, un paiement encaissé est un paiement qui a son reçu.",

    figuresEyebrow: "En chiffres",
    figuresSites: "Sites de service",
    figuresCode: "Code abonné",
    figuresCodeValue: "Un seul, à vie",
    figuresReadings: "Relevés conservés",
    figuresReadingsValue: "Historique complet",
    figuresOnline: "Paiement en ligne",
    figuresOnlineValue: "Non disponible",
    figuresNote:
      "Le paiement se fait au guichet ou par mobile money. Le service n’encaisse aucun paiement par carte sur ce site.",

    orgEyebrow: "Notre organisation",
    orgTitle: "Un bureau central, des sites de proximité",
    orgIntro:
      "Les sites enregistrent les abonnés, font les relevés et encaissent. Le bureau central tient les comptes, contrôle les caisses et produit les rapports.",
    orgCards: [
      {
        t: "Les sites",
        d: "Accueil de l’abonné, relevé du compteur, encaissement et impression du reçu. Chaque site répond de sa caisse.",
      },
      {
        t: "Le bureau central",
        d: "Administration des comptes et des tarifs, contrôle des reçus et des arrêtés de caisse, finances.",
      },
      {
        t: "Les agents de terrain",
        d: "Relèvent les index, signalent les compteurs défectueux et les consommations anormales.",
      },
    ],
    tableCaption: "Sites de service et adresses",

    engagementsEyebrow: "Nos engagements",
    engagementsTitle: "Ce que nous tenons à garantir",
    engagements: [
      {
        titre: "Fiabilité",
        texte:
          "Le relevé, la facture et le reçu sont conservés et ne peuvent plus être modifiés sans laisser de trace. Un montant affiché au guichet est un montant enregistré.",
      },
      {
        titre: "Transparence",
        texte:
          "Tout abonné peut demander le détail de sa facture : index précédent, index relevé, volume et tranches appliquées. Rien n’est calculé à l’abri des regards.",
      },
      {
        titre: "Protection des données",
        texte:
          "Le nom, l’adresse, le téléphone et l’historique de consommation d’un abonné ne servent qu’à la facturation. L’accès est limité aux agents qui en ont besoin pour leur travail.",
      },
      {
        titre: "Proximité",
        texte:
          "Chaque site de service gère ses propres abonnés. Vous êtes reçu là où vous payez, par des agents qui connaissent votre quartier.",
      },
    ],

    ctaTitle: "Une question sur votre compte ?",
    ctaText: "Écrivez-nous ou passez au site de service dont vous dépendez.",
    ctaButton: "Nous contacter",
  },

  services: {
    eyebrow: "Services",
    title: "Tout ce qui concerne votre abonnement à l’eau",
    intro:
      "Du premier branchement au paiement de la facture, voici ce que vous pouvez demander au guichet, et comment votre consommation devient un montant à payer.",

    subscribeEyebrow: "Pour les abonnés",
    subscribeTitle: "Six démarches, un seul code",
    subscribeIntro:
      "Votre code abonné vous suit pendant toute la vie du compte. Il suffit de le présenter pour toute démarche.",

    billingEyebrow: "Facturation",
    billingTitle: "Comment votre consommation devient un montant",
    billingIntro:
      "Le principe est le même pour tous les abonnés. Seuls les tarifs et les périodes changent, et ils sont affichés au guichet de chaque site.",
    step1Label: "Étape 1 — le volume",
    step1Title: "Index relevé − index précédent",
    step1Text:
      "La différence entre les deux chiffres du compteur donne les mètres cubes consommés.",
    step2Label: "Étape 2 — les tranches",
    step2Title: "Chaque tranche a son prix au m³",
    step2Text:
      "Le volume est découpé en tranches. Les premiers mètres cubes sont facturés moins cher que les suivants, ce qui protège les petites consommations.",
    step3Label: "Étape 3 — le montant",
    step3Title: "Le système calcule, l’agent ne saisit rien",
    step3Text:
      "Le montant apparaît dès la saisie du relevé. Il est enregistré avec la facture et reste consultable, même si les tarifs changent plus tard.",

    readTitle: "Comment lire votre facture",
    readCaption: "Éléments d’une facture d’eau",
    readHeadElement: "Élément",
    readHeadMeaning: "Ce qu’il indique",
    readRows: [
      ["Période", "Le mois ou la période couverte par le relevé."],
      ["Index précédent", "Le chiffre du compteur lors du dernier relevé."],
      ["Index relevé", "Le chiffre du compteur lors de ce relevé."],
      ["Volume facturé", "La consommation retenue, en mètres cubes."],
      ["Tranches", "La répartition du volume et le prix appliqué à chacune."],
      ["Montant à payer", "Le total calculé par le service."],
      ["Solde", "Ce qui reste dû après vos paiements."],
    ],
    readNote:
      "Un montant vous paraît anormal ? Demandez au guichet la comparaison avec vos trois derniers relevés. Une fuite ou un compteur défectueux se voit tout de suite.",

    payEyebrow: "Paiement",
    payTitle: "Payer au guichet, avec votre code",
    payIntro:
      "Vous présentez votre code abonné, l’agent affiche votre nom et le montant à payer, vous réglez, le reçu est imprimé.",
    payNote:
      "Le paiement en ligne n’est pas disponible à ce jour. Aucun paiement par carte n’est encaissé sur ce site.",

    agentsEyebrow: "Pour les agents",
    agentsTitle: "Les outils du service",
    agentsIntro:
      "Les agents accèdent au système avec leur propre compte, sur leur site, et chaque action reste enregistrée.",
    agentsLink: "Demander un accès agent",

    faqEyebrow: "Questions fréquentes",
    faqTitle: "Les réponses les plus demandées",
  },

  contact: {
    eyebrow: "Contact",
    title: "Écrivez-nous ou passez au guichet",
    intro:
      "Pour une facture, un paiement, un branchement ou une fuite, le site de service reste le plus rapide. Pour une demande écrite, utilisez le formulaire ci-dessous.",

    formTitle: "Formulaire de demande",
    formIntro:
      "Les champs marqués d’un astérisque sont obligatoires. Indiquez votre code abonné si votre demande concerne une facture.",
    labelName: "Nom complet *",
    labelPhone: "Téléphone *",
    labelCode: "Code abonné",
    labelSubject: "Objet *",
    labelMessage: "Message *",
    placeholderPhone: "+243 …",
    placeholderCode: "GOM-000000",
    submit: "Envoyer la demande",
    submitNote: "L’envoi ouvre votre logiciel de messagerie avec le message prérempli.",

    detailsEyebrow: "Coordonnées",
    detailAddress: "Adresse",
    detailPhone: "Téléphone",
    detailEmail: "Courriel",
    detailHours: "Horaires",

    leakTitle: "Fuite ou compteur endommagé",
    leakText:
      "Ne remplissez pas ce formulaire : appelez le site de service ou présentez-vous au guichet. Une fuite se traite le jour même.",

    sitesEyebrow: "Sites de service",
    sitesTitle: "Adresses et horaires des guichets",
    sitesIntro:
      "Le site de service est déterminé par votre adresse. Si vous ne le connaissez pas, appelez-nous.",
    tableCaption: "Adresses et horaires des sites de service",

    mailName: "Nom",
    mailPhone: "Téléphone",
    mailCode: "Code abonné",
    mailSubject: "Objet",
    mailNotProvided: "non communiqué",
    mailPrefix: "[Site web]",
  },

  notFound: {
    eyebrow: "Erreur 404",
    title: "Cette page n’existe pas",
    text: "Le lien que vous avez suivi est peut-être ancien. Revenez à l’accueil ou écrivez-nous.",
    back: "Retour à l’accueil",
  },
};

export type Dictionary = typeof fr;
