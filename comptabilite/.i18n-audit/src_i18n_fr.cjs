"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/i18n/fr.ts
var fr_exports = {};
__export(fr_exports, {
  fr: () => fr
});
module.exports = __toCommonJS(fr_exports);
var fr = {
  meta: {
    title: "REGIDESO Distribution et facturation de l\u2019eau, Nord-Kivu",
    description: "REGIDESO, r\xE9gie de distribution d\u2019eau \xE0 Goma : relev\xE9 du compteur, facturation au m\xB3 et paiement au guichet dans nos sites de service."
  },
  org: {
    legal: "R\xE9gie de distribution d\u2019eau",
    city: "Goma",
    region: "Nord-Kivu, R\xE9publique d\xE9mocratique du Congo",
    address: "Avenue du Lac, quartier Les Volcans, Goma",
    hours: "Lundi au vendredi, 7h30 \u2013 15h30",
    hoursSat: "Samedi, 8h00 \u2013 12h00"
  },
  common: {
    site: "Site",
    code: "Code",
    address: "Adresse",
    hours: "Horaires",
    desk: "Guichet",
    sample: "Exemple"
  },
  nav: {
    home: "Accueil",
    about: "\xC0 propos",
    services: "Services",
    contact: "Contact",
    cta: "Contacter le guichet",
    ariaMain: "Navigation principale",
    ariaMobile: "Navigation mobile",
    openMenu: "Ouvrir le menu",
    closeMenu: "Fermer le menu",
    logoHome: "REGIDESO, retour \xE0 l\u2019accueil",
    logoSub: "Distribution de l\u2019eau \xB7 Nord-Kivu",
    language: "Langue du site",
    french: "Fran\xE7ais",
    english: "English"
  },
  topbar: {
    desks: "Guichets :"
  },
  footer: {
    tagline: "Relev\xE9, facturation et encaissement de l\u2019eau potable sur les sites de service de la ville de Goma.",
    serviceHeading: "Le service",
    linkAbout: "\xC0 propos",
    linkServices: "Services aux abonn\xE9s",
    linkBilling: "Calcul de la facture",
    linkContact: "Nous contacter",
    sitesHeading: "Sites de service",
    desksHeading: "Guichets",
    rights: "Tous droits r\xE9serv\xE9s.",
    currency: "Les montants sont exprim\xE9s en francs congolais (CDF)."
  },
  sites: [
    {
      name: "Goma centre",
      code: "GOM",
      address: "Avenue du Lac, quartier Les Volcans",
      hours: "7h30 \u2013 15h30",
      note: ""
    },
    {
      name: "A\xE9roport",
      code: "AER",
      address: "Route de l\u2019a\xE9roport, Birere",
      hours: "7h30 \u2013 15h30",
      note: ""
    },
    {
      name: "Keshero",
      code: "KES",
      address: "Avenue Keshero, Himbi",
      hours: "7h30 \u2013 15h30",
      note: ""
    },
    {
      name: "Katindo",
      code: "KAT",
      address: "Avenue Katindo, Katindo",
      hours: "7h30 \u2013 15h30",
      note: ""
    },
    {
      name: "Karisimbi",
      code: "KAR",
      address: "Quartier Karisimbi, Ndosho",
      hours: "7h30 \u2013 15h30",
      note: ""
    },
    {
      name: "Ndosho",
      code: "NDO",
      address: "Quartier Ndosho, Goma",
      hours: "7h30 \u2013 15h30",
      note: ""
    },
    {
      name: "Clients sp\xE9ciaux",
      code: "CSP",
      address: "Bureau central, Goma",
      hours: "7h30 \u2013 15h30",
      note: ""
    },
    {
      name: "Bureau central",
      code: "ADM",
      address: "Avenue du Lac, Goma",
      hours: "7h30 \u2013 15h30",
      note: "Administration, finances et re\xE7us"
    }
  ],
  etapes: [
    {
      n: "01",
      titre: "Relev\xE9 de l\u2019index",
      texte: "L\u2019agent rel\xE8ve l\u2019index du compteur chez l\u2019abonn\xE9, en tourn\xE9e ou depuis le site de service."
    },
    {
      n: "02",
      titre: "Calcul imm\xE9diat",
      texte: "Consommation = index relev\xE9 \u2212 index pr\xE9c\xE9dent. Le montant est appliqu\xE9 selon le tarif en vigueur, sans calcul manuel."
    },
    {
      n: "03",
      titre: "Facture enregistr\xE9e",
      texte: "La facture est rattach\xE9e au code abonn\xE9, avec la p\xE9riode, le relev\xE9 et le montant calcul\xE9."
    },
    {
      n: "04",
      titre: "Paiement et re\xE7u",
      texte: "Au guichet, le code abonn\xE9 affiche le nom et le montant \xE0 payer. Le re\xE7u est imprim\xE9 et conserv\xE9."
    }
  ],
  servicesAbonnes: [
    {
      titre: "Souscription et branchement",
      texte: "Ouverture d\u2019un compte abonn\xE9, attribution du code et pose du compteur. Un seul code vous suit ensuite pour toutes vos d\xE9marches."
    },
    {
      titre: "Relev\xE9 du compteur",
      texte: "Le relev\xE9 est effectu\xE9 chaque p\xE9riode par un agent du site dont vous d\xE9pendez. L\u2019index pr\xE9c\xE9dent et l\u2019index relev\xE9 sont conserv\xE9s."
    },
    {
      titre: "Facturation au m\xB3",
      texte: "Votre consommation est convertie en montant d\xE8s la saisie du relev\xE9, selon les tranches de tarif en vigueur."
    },
    {
      titre: "Paiement au guichet",
      texte: "Pr\xE9sentez votre code abonn\xE9 : votre nom, votre adresse et le montant \xE0 payer s\u2019affichent. Le re\xE7u est imprim\xE9 imm\xE9diatement."
    },
    {
      titre: "V\xE9rification et r\xE9clamation",
      texte: "Vous pouvez demander le d\xE9tail d\u2019une facture, signaler une consommation anormale ou faire contr\xF4ler votre compteur."
    },
    {
      titre: "Changement de compteur",
      texte: "En cas de panne ou de remplacement, l\u2019index de l\u2019ancien compteur est cl\xF4tur\xE9 et celui du nouveau compteur est enregistr\xE9."
    }
  ],
  servicesAgents: [
    {
      titre: "Administration",
      texte: "Gestion des abonn\xE9s, des sites, des agents et des tarifs. Chaque modification est enregistr\xE9e avec son auteur."
    },
    {
      titre: "Caisse et re\xE7us",
      texte: "Encaissement au guichet, impression du re\xE7u et arr\xEAt\xE9 de caisse en fin de journ\xE9e, par agent et par site."
    },
    {
      titre: "Contr\xF4le et finances",
      texte: "Suivi des impay\xE9s, rapprochement des encaissements et rapports par site, par p\xE9riode et par mode de paiement."
    }
  ],
  moyensPaiement: [
    { nom: "Esp\xE8ces", detail: "Francs congolais ou dollars, au guichet du site." },
    { nom: "Mobile money", detail: "Airtel Money, Orange Money, M-Pesa." },
    {
      nom: "Virement bancaire",
      detail: "Sur le compte du service, avec le code abonn\xE9 en r\xE9f\xE9rence."
    }
  ],
  faq: [
    {
      q: "Comment le montant de ma facture est-il calcul\xE9 ?",
      r: "Le montant d\xE9pend de votre consommation r\xE9elle : l\u2019index relev\xE9 moins l\u2019index pr\xE9c\xE9dent, multipli\xE9 par le tarif en vigueur au m\xB3. La consommation est d\xE9coup\xE9e en tranches, et chaque tranche est factur\xE9e \xE0 son prix."
    },
    {
      q: "J\u2019ai perdu mon code abonn\xE9, que faire ?",
      r: "Pr\xE9sentez-vous au site de service dont vous d\xE9pendez avec une pi\xE8ce d\u2019identit\xE9 et, si possible, votre nom et votre adresse. L\u2019agent retrouve votre compte et vous communique votre code."
    },
    {
      q: "Puis-je r\xE9gler une partie de ma facture ?",
      r: "Le guichet enregistre le versement que vous effectuez et met \xE0 jour votre solde. Le montant restant appara\xEEt sur votre fiche et sur votre re\xE7u."
    },
    {
      q: "Puis-je payer en ligne ?",
      r: "Pas encore. Le paiement se fait au guichet ou par mobile money. Le paiement en ligne n\u2019est pas ouvert \xE0 ce jour."
    },
    {
      q: "Mon compteur est bloqu\xE9 ou endommag\xE9.",
      r: "Signalez-le au site de service. Un agent vient constater l\u2019\xE9tat du compteur. Si un remplacement est n\xE9cessaire, l\u2019index final et l\u2019index initial du nouveau compteur sont enregistr\xE9s."
    },
    {
      q: "Ma consommation me semble trop \xE9lev\xE9e.",
      r: "Demandez une v\xE9rification au guichet : l\u2019agent compare les relev\xE9s pr\xE9c\xE9dents et peut faire contr\xF4ler le compteur ou rechercher une fuite."
    }
  ],
  objetsContact: [
    "Question sur ma facture",
    "Paiement et re\xE7u",
    "Nouveau branchement",
    "Compteur ou fuite",
    "R\xE9clamation",
    "Demande d\u2019acc\xE8s agent",
    "Autre demande"
  ],
  home: {
    heroEyebrow: "R\xE9gie de distribution d\u2019eau \xB7 Goma",
    heroTitle: "Votre eau, mesur\xE9e. Votre facture, claire.",
    heroIntro: "Un seul code abonn\xE9 pour votre relev\xE9, votre consommation et vos paiements. Le montant est calcul\xE9 d\xE8s que l\u2019index du compteur est saisi, au guichet comme sur le terrain.",
    ctaServices: "Voir les services",
    ctaDesk: "Trouver un guichet",
    statSites: "Sites",
    statCodeLabel: "Code abonn\xE9",
    statCodeValue: "Unique",
    statReceiptLabel: "Re\xE7u",
    statReceiptValue: "\xC0 chaque paiement",
    cardEyebrow: "Fiche abonn\xE9",
    cardCode: "GOM-004821",
    cardSite: "Goma centre",
    cardPrevIndex: "Index pr\xE9c\xE9dent",
    cardPrevValue: "1 248 m\xB3",
    cardReadIndex: "Index relev\xE9",
    cardReadValue: "1 262 m\xB3",
    cardUse: "Consommation",
    cardUseValue: "14 m\xB3",
    cardAmountLabel: "Montant calcul\xE9",
    cardAmountText: "14 m\xB3 au tarif en vigueur, calcul\xE9 d\xE8s la saisie du relev\xE9.",
    cardFootnote: "Le montant d\xE9finitif est calcul\xE9 et conserv\xE9 par le syst\xE8me, jamais saisi \xE0 la main.",
    facts: [
      {
        t: "Un seul code abonn\xE9",
        d: "Relev\xE9, facture et paiement sont rattach\xE9s au m\xEAme compte, du premier jour au changement de compteur."
      },
      {
        t: "Calcul au moment du relev\xE9",
        d: "La consommation est convertie en montant imm\xE9diatement : plus d\u2019attente ni de calcul sur papier."
      },
      {
        t: "Re\xE7u tra\xE7able",
        d: "Chaque encaissement produit un re\xE7u num\xE9rot\xE9, conserv\xE9 pour la caisse et pour vos v\xE9rifications."
      }
    ],
    stepsEyebrow: "Le parcours",
    stepsTitle: "Quatre \xE9tapes, du compteur au re\xE7u",
    stepsIntro: "Chaque abonn\xE9 suit le m\xEAme chemin, quel que soit le site. Le relev\xE9 est conserv\xE9, le calcul est reproductible et le paiement laisse une trace.",
    sitesEyebrow: "Nos sites",
    sitesTitle: "L\xE0 o\xF9 vous payez et o\xF9 l\u2019on rel\xE8ve",
    sitesIntro: "Chaque site g\xE8re ses abonn\xE9s, ses relev\xE9s et sa caisse. Pr\xE9sentez-vous au site dont vous d\xE9pendez.",
    sitesLink: "Voir adresses et horaires",
    billingEyebrow: "Facturation",
    billingTitle: "Le prix suit la quantit\xE9 r\xE9ellement consomm\xE9e",
    billingIntro: "Vous ne payez pas un forfait d\xE9cid\xE9 au hasard : vous payez les m\xE8tres cubes relev\xE9s sur votre compteur.",
    billingPoints: [
      {
        t: "Consommation = index relev\xE9 \u2212 index pr\xE9c\xE9dent",
        d: "Deux chiffres sur le compteur, une soustraction, rien de plus."
      },
      {
        t: "Un tarif par tranche de consommation",
        d: "Les premiers m\xE8tres cubes et les suivants ne sont pas factur\xE9s au m\xEAme prix. Le d\xE9tail figure sur votre facture."
      },
      {
        t: "Un seul calcul, c\xF4t\xE9 service",
        d: "Le montant est produit et conserv\xE9 par le syst\xE8me. Aucun agent ne le tape \xE0 la main."
      }
    ],
    billingLink: "Comprendre le calcul",
    exampleTitle: "Exemple de calcul",
    exampleRead: "Index relev\xE9",
    exampleReadValue: "1 262 m\xB3",
    examplePrev: "Index pr\xE9c\xE9dent",
    examplePrevValue: "1 248 m\xB3",
    exampleVolume: "Volume factur\xE9",
    exampleVolumeValue: "14 m\xB3",
    exampleNote: "Ce volume est ensuite r\xE9parti dans les tranches de tarif en vigueur. Le montant obtenu est celui qui s\u2019affiche au guichet quand vous pr\xE9sentez votre code abonn\xE9.",
    agentsEyebrow: "Espace agents",
    agentsTitle: "Un guichet, une caisse, une trace",
    agentsIntro: "Les agents travaillent sur leurs propres comptes : relev\xE9s saisis par le lecteur, encaissements par le caissier, contr\xF4le par le site et par les finances.",
    agentsCta: "Demander un acc\xE8s",
    agentsNote: "L\u2019acc\xE8s est cr\xE9\xE9 par l\u2019administrateur du service."
  },
  about: {
    eyebrow: "\xC0 propos",
    title: "Le service de l\u2019eau, compte par compte",
    intro: "REGIDESO distribue et facture l\u2019eau potable dans la ville de Goma. Notre travail tient en une phrase : savoir combien d\u2019eau chaque abonn\xE9 a consomm\xE9, et lui permettre de payer simplement, avec une preuve.",
    missionEyebrow: "Notre mission",
    missionTitle: "Mesurer, facturer, encaisser \u2014 sans erreur",
    missionP1: "L\u2019eau n\u2019est pas un produit comme un autre : elle demande des compteurs entretenus, des relev\xE9s r\xE9guliers et des guichets qui fonctionnent tous les jours. Une facture fausse, et c\u2019est la confiance de tout un quartier qui se perd.",
    missionP2: "C\u2019est pourquoi nous avons construit notre gestion autour d\u2019un seul identifiant par abonn\xE9. Le relev\xE9, la consommation, la facture et le re\xE7u s\u2019y rattachent. Un agent retrouve un dossier en quelques secondes \xE0 partir du code abonn\xE9, et jamais deux fois le m\xEAme paiement n\u2019est compt\xE9.",
    missionP3: "Notre engagement est simple : un montant affich\xE9 est un montant calcul\xE9 par le service, un paiement encaiss\xE9 est un paiement qui a son re\xE7u.",
    figuresEyebrow: "En chiffres",
    figuresSites: "Sites de service",
    figuresCode: "Code abonn\xE9",
    figuresCodeValue: "Un seul, \xE0 vie",
    figuresReadings: "Relev\xE9s conserv\xE9s",
    figuresReadingsValue: "Historique complet",
    figuresOnline: "Paiement en ligne",
    figuresOnlineValue: "Non disponible",
    figuresNote: "Le paiement se fait au guichet ou par mobile money. Le service n\u2019encaisse aucun paiement par carte sur ce site.",
    orgEyebrow: "Notre organisation",
    orgTitle: "Un bureau central, des sites de proximit\xE9",
    orgIntro: "Les sites enregistrent les abonn\xE9s, font les relev\xE9s et encaissent. Le bureau central tient les comptes, contr\xF4le les caisses et produit les rapports.",
    orgCards: [
      {
        t: "Les sites",
        d: "Accueil de l\u2019abonn\xE9, relev\xE9 du compteur, encaissement et impression du re\xE7u. Chaque site r\xE9pond de sa caisse."
      },
      {
        t: "Le bureau central",
        d: "Administration des comptes et des tarifs, contr\xF4le des re\xE7us et des arr\xEAt\xE9s de caisse, finances."
      },
      {
        t: "Les agents de terrain",
        d: "Rel\xE8vent les index, signalent les compteurs d\xE9fectueux et les consommations anormales."
      }
    ],
    tableCaption: "Sites de service et adresses",
    engagementsEyebrow: "Nos engagements",
    engagementsTitle: "Ce que nous tenons \xE0 garantir",
    engagements: [
      {
        titre: "Fiabilit\xE9",
        texte: "Le relev\xE9, la facture et le re\xE7u sont conserv\xE9s et ne peuvent plus \xEAtre modifi\xE9s sans laisser de trace. Un montant affich\xE9 au guichet est un montant enregistr\xE9."
      },
      {
        titre: "Transparence",
        texte: "Tout abonn\xE9 peut demander le d\xE9tail de sa facture : index pr\xE9c\xE9dent, index relev\xE9, volume et tranches appliqu\xE9es. Rien n\u2019est calcul\xE9 \xE0 l\u2019abri des regards."
      },
      {
        titre: "Protection des donn\xE9es",
        texte: "Le nom, l\u2019adresse, le t\xE9l\xE9phone et l\u2019historique de consommation d\u2019un abonn\xE9 ne servent qu\u2019\xE0 la facturation. L\u2019acc\xE8s est limit\xE9 aux agents qui en ont besoin pour leur travail."
      },
      {
        titre: "Proximit\xE9",
        texte: "Chaque site de service g\xE8re ses propres abonn\xE9s. Vous \xEAtes re\xE7u l\xE0 o\xF9 vous payez, par des agents qui connaissent votre quartier."
      }
    ],
    ctaTitle: "Une question sur votre compte ?",
    ctaText: "\xC9crivez-nous ou passez au site de service dont vous d\xE9pendez.",
    ctaButton: "Nous contacter"
  },
  services: {
    eyebrow: "Services",
    title: "Tout ce qui concerne votre abonnement \xE0 l\u2019eau",
    intro: "Du premier branchement au paiement de la facture, voici ce que vous pouvez demander au guichet, et comment votre consommation devient un montant \xE0 payer.",
    subscribeEyebrow: "Pour les abonn\xE9s",
    subscribeTitle: "Six d\xE9marches, un seul code",
    subscribeIntro: "Votre code abonn\xE9 vous suit pendant toute la vie du compte. Il suffit de le pr\xE9senter pour toute d\xE9marche.",
    billingEyebrow: "Facturation",
    billingTitle: "Comment votre consommation devient un montant",
    billingIntro: "Le principe est le m\xEAme pour tous les abonn\xE9s. Seuls les tarifs et les p\xE9riodes changent, et ils sont affich\xE9s au guichet de chaque site.",
    step1Label: "\xC9tape 1 \u2014 le volume",
    step1Title: "Index relev\xE9 \u2212 index pr\xE9c\xE9dent",
    step1Text: "La diff\xE9rence entre les deux chiffres du compteur donne les m\xE8tres cubes consomm\xE9s.",
    step2Label: "\xC9tape 2 \u2014 les tranches",
    step2Title: "Chaque tranche a son prix au m\xB3",
    step2Text: "Le volume est d\xE9coup\xE9 en tranches. Les premiers m\xE8tres cubes sont factur\xE9s moins cher que les suivants, ce qui prot\xE8ge les petites consommations.",
    step3Label: "\xC9tape 3 \u2014 le montant",
    step3Title: "Le syst\xE8me calcule, l\u2019agent ne saisit rien",
    step3Text: "Le montant appara\xEEt d\xE8s la saisie du relev\xE9. Il est enregistr\xE9 avec la facture et reste consultable, m\xEAme si les tarifs changent plus tard.",
    readTitle: "Comment lire votre facture",
    readCaption: "\xC9l\xE9ments d\u2019une facture d\u2019eau",
    readHeadElement: "\xC9l\xE9ment",
    readHeadMeaning: "Ce qu\u2019il indique",
    readRows: [
      ["P\xE9riode", "Le mois ou la p\xE9riode couverte par le relev\xE9."],
      ["Index pr\xE9c\xE9dent", "Le chiffre du compteur lors du dernier relev\xE9."],
      ["Index relev\xE9", "Le chiffre du compteur lors de ce relev\xE9."],
      ["Volume factur\xE9", "La consommation retenue, en m\xE8tres cubes."],
      ["Tranches", "La r\xE9partition du volume et le prix appliqu\xE9 \xE0 chacune."],
      ["Montant \xE0 payer", "Le total calcul\xE9 par le service."],
      ["Solde", "Ce qui reste d\xFB apr\xE8s vos paiements."]
    ],
    readNote: "Un montant vous para\xEEt anormal ? Demandez au guichet la comparaison avec vos trois derniers relev\xE9s. Une fuite ou un compteur d\xE9fectueux se voit tout de suite.",
    payEyebrow: "Paiement",
    payTitle: "Payer au guichet, avec votre code",
    payIntro: "Vous pr\xE9sentez votre code abonn\xE9, l\u2019agent affiche votre nom et le montant \xE0 payer, vous r\xE9glez, le re\xE7u est imprim\xE9.",
    payNote: "Le paiement en ligne n\u2019est pas disponible \xE0 ce jour. Aucun paiement par carte n\u2019est encaiss\xE9 sur ce site.",
    agentsEyebrow: "Pour les agents",
    agentsTitle: "Les outils du service",
    agentsIntro: "Les agents acc\xE8dent au syst\xE8me avec leur propre compte, sur leur site, et chaque action reste enregistr\xE9e.",
    agentsLink: "Demander un acc\xE8s agent",
    faqEyebrow: "Questions fr\xE9quentes",
    faqTitle: "Les r\xE9ponses les plus demand\xE9es"
  },
  contact: {
    eyebrow: "Contact",
    title: "\xC9crivez-nous ou passez au guichet",
    intro: "Pour une facture, un paiement, un branchement ou une fuite, le site de service reste le plus rapide. Pour une demande \xE9crite, utilisez le formulaire ci-dessous.",
    formTitle: "Formulaire de demande",
    formIntro: "Les champs marqu\xE9s d\u2019un ast\xE9risque sont obligatoires. Indiquez votre code abonn\xE9 si votre demande concerne une facture.",
    labelName: "Nom complet *",
    labelPhone: "T\xE9l\xE9phone *",
    labelCode: "Code abonn\xE9",
    labelSubject: "Objet *",
    labelMessage: "Message *",
    placeholderPhone: "+243 \u2026",
    placeholderCode: "GOM-000000",
    submit: "Envoyer la demande",
    submitNote: "L\u2019envoi ouvre votre logiciel de messagerie avec le message pr\xE9rempli.",
    detailsEyebrow: "Coordonn\xE9es",
    detailAddress: "Adresse",
    detailPhone: "T\xE9l\xE9phone",
    detailEmail: "Courriel",
    detailHours: "Horaires",
    leakTitle: "Fuite ou compteur endommag\xE9",
    leakText: "Ne remplissez pas ce formulaire : appelez le site de service ou pr\xE9sentez-vous au guichet. Une fuite se traite le jour m\xEAme.",
    sitesEyebrow: "Sites de service",
    sitesTitle: "Adresses et horaires des guichets",
    sitesIntro: "Le site de service est d\xE9termin\xE9 par votre adresse. Si vous ne le connaissez pas, appelez-nous.",
    tableCaption: "Adresses et horaires des sites de service",
    mailName: "Nom",
    mailPhone: "T\xE9l\xE9phone",
    mailCode: "Code abonn\xE9",
    mailSubject: "Objet",
    mailNotProvided: "non communiqu\xE9",
    mailPrefix: "[Site web]"
  },
  notFound: {
    eyebrow: "Erreur 404",
    title: "Cette page n\u2019existe pas",
    text: "Le lien que vous avez suivi est peut-\xEAtre ancien. Revenez \xE0 l\u2019accueil ou \xE9crivez-nous.",
    back: "Retour \xE0 l\u2019accueil"
  }
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  fr
});
