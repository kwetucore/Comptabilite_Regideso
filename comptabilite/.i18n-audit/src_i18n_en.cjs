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

// src/i18n/en.ts
var en_exports = {};
__export(en_exports, {
  en: () => en
});
module.exports = __toCommonJS(en_exports);
var en = {
  meta: {
    title: "REGIDESO Water distribution and billing, North Kivu",
    description: "REGIDESO, water utility in Goma: meter readings, billing per m\xB3 and payment at the counter in our service sites."
  },
  org: {
    legal: "Water distribution authority",
    city: "Goma",
    region: "North Kivu, Democratic Republic of the Congo",
    address: "Avenue du Lac, Les Volcans district, Goma",
    hours: "Monday to Friday, 7:30 \u2013 15:30",
    hoursSat: "Saturday, 8:00 \u2013 12:00"
  },
  common: {
    site: "Site",
    code: "Code",
    address: "Address",
    hours: "Opening hours",
    desk: "Counter",
    sample: "Sample"
  },
  nav: {
    home: "Home",
    about: "About",
    services: "Services",
    contact: "Contact",
    cta: "Contact the counter",
    ariaMain: "Main navigation",
    ariaMobile: "Mobile navigation",
    openMenu: "Open menu",
    closeMenu: "Close menu",
    logoHome: "REGIDESO, back to home",
    logoSub: "Water distribution \xB7 North Kivu",
    language: "Site language",
    french: "Fran\xE7ais",
    english: "English"
  },
  topbar: {
    desks: "Counters:"
  },
  footer: {
    tagline: "Reading, billing and collection for drinking water at the service sites of the city of Goma.",
    serviceHeading: "The service",
    linkAbout: "About",
    linkServices: "Subscriber services",
    linkBilling: "How bills are calculated",
    linkContact: "Contact us",
    sitesHeading: "Service sites",
    desksHeading: "Counters",
    rights: "All rights reserved.",
    currency: "Amounts are stated in Congolese francs (CDF)."
  },
  sites: [
    {
      name: "Goma centre",
      code: "GOM",
      address: "Avenue du Lac, Les Volcans district",
      hours: "7:30 \u2013 15:30",
      note: ""
    },
    {
      name: "Airport",
      code: "AER",
      address: "Airport road, Birere",
      hours: "7:30 \u2013 15:30",
      note: ""
    },
    {
      name: "Keshero",
      code: "KES",
      address: "Avenue Keshero, Himbi",
      hours: "7:30 \u2013 15:30",
      note: ""
    },
    {
      name: "Katindo",
      code: "KAT",
      address: "Avenue Katindo, Katindo",
      hours: "7:30 \u2013 15:30",
      note: ""
    },
    {
      name: "Karisimbi",
      code: "KAR",
      address: "Karisimbi district, Ndosho",
      hours: "7:30 \u2013 15:30",
      note: ""
    },
    {
      name: "Ndosho",
      code: "NDO",
      address: "Ndosho district, Goma",
      hours: "7:30 \u2013 15:30",
      note: ""
    },
    {
      name: "Special clients",
      code: "CSP",
      address: "Central office, Goma",
      hours: "7:30 \u2013 15:30",
      note: ""
    },
    {
      name: "Central office",
      code: "ADM",
      address: "Avenue du Lac, Goma",
      hours: "7:30 \u2013 15:30",
      note: "Administration, finance and receipts"
    }
  ],
  etapes: [
    {
      n: "01",
      titre: "Meter reading",
      texte: "The agent records the meter index at the subscriber\u2019s premises, on the round or from the service site."
    },
    {
      n: "02",
      titre: "Instant calculation",
      texte: "Consumption = reading index \u2212 previous index. The amount is applied according to the tariff in force, with no manual arithmetic."
    },
    {
      n: "03",
      titre: "Bill recorded",
      texte: "The bill is attached to the subscriber code, together with the period, the reading and the calculated amount."
    },
    {
      n: "04",
      titre: "Payment and receipt",
      texte: "At the counter, the subscriber code displays the name and the amount due. The receipt is printed and kept."
    }
  ],
  servicesAbonnes: [
    {
      titre: "Subscription and connection",
      texte: "Opening a subscriber account, issuing the code and fitting the meter. That one code then follows you through every request."
    },
    {
      titre: "Meter reading",
      texte: "A reading is taken each period by an agent from the site you belong to. Both the previous and the current index are kept."
    },
    {
      titre: "Billing per m\xB3",
      texte: "Your consumption is turned into an amount as soon as the reading is entered, according to the consumption bands in force."
    },
    {
      titre: "Payment at the counter",
      texte: "Present your subscriber code: your name, your address and the amount due appear. The receipt is printed immediately."
    },
    {
      titre: "Checks and complaints",
      texte: "You can ask for a bill to be broken down, report unusual consumption or have your meter inspected."
    },
    {
      titre: "Meter replacement",
      texte: "In the event of a fault or a replacement, the old meter\u2019s index is closed and the new meter\u2019s index is recorded."
    }
  ],
  servicesAgents: [
    {
      titre: "Administration",
      texte: "Management of subscribers, sites, agents and tariffs. Every change is recorded together with the person who made it."
    },
    {
      titre: "Cash desk and receipts",
      texte: "Taking payment at the counter, printing the receipt and closing the cash desk at the end of the day, by agent and by site."
    },
    {
      titre: "Control and finance",
      texte: "Tracking unpaid bills, reconciling collections and reporting by site, by period and by payment method."
    }
  ],
  moyensPaiement: [
    { nom: "Cash", detail: "Congolese francs or US dollars, at the site counter." },
    { nom: "Mobile money", detail: "Airtel Money, Orange Money, M-Pesa." },
    {
      nom: "Bank transfer",
      detail: "To the service account, with the subscriber code as reference."
    }
  ],
  faq: [
    {
      q: "How is the amount of my bill calculated?",
      r: "The amount depends on your actual consumption: the reading index minus the previous index, multiplied by the tariff in force per m\xB3. Consumption is split into bands, and each band is billed at its own price."
    },
    {
      q: "I have lost my subscriber code, what should I do?",
      r: "Go to the service site you belong to with an identity document and, if possible, your name and address. The agent finds your account and gives you your code."
    },
    {
      q: "Can I pay part of my bill?",
      r: "The counter records the amount you pay and updates your balance. The remaining amount appears on your record and on your receipt."
    },
    {
      q: "Can I pay online?",
      r: "Not yet. Payment is made at the counter or by mobile money. Online payment is not open at this date."
    },
    {
      q: "My meter is stuck or damaged.",
      r: "Report it to the service site. An agent comes to inspect the meter. If a replacement is needed, the final index of the old meter and the starting index of the new one are recorded."
    },
    {
      q: "My consumption seems too high.",
      r: "Ask for a check at the counter: the agent compares previous readings and can have the meter inspected or look for a leak."
    }
  ],
  objetsContact: [
    "Question about my bill",
    "Payment and receipt",
    "New connection",
    "Meter or leak",
    "Complaint",
    "Agent access request",
    "Other request"
  ],
  home: {
    heroEyebrow: "Water distribution authority \xB7 Goma",
    heroTitle: "Your water, measured. Your bill, clear.",
    heroIntro: "One subscriber code for your reading, your consumption and your payments. The amount is calculated as soon as the meter index is entered, at the counter and in the field.",
    ctaServices: "See our services",
    ctaDesk: "Find a counter",
    statSites: "Sites",
    statCodeLabel: "Subscriber code",
    statCodeValue: "Unique",
    statReceiptLabel: "Receipt",
    statReceiptValue: "With every payment",
    cardEyebrow: "Subscriber record",
    cardCode: "GOM-004821",
    cardSite: "Goma centre",
    cardPrevIndex: "Previous index",
    cardPrevValue: "1,248 m\xB3",
    cardReadIndex: "Reading index",
    cardReadValue: "1,262 m\xB3",
    cardUse: "Consumption",
    cardUseValue: "14 m\xB3",
    cardAmountLabel: "Calculated amount",
    cardAmountText: "14 m\xB3 at the tariff in force, calculated as soon as the reading is entered.",
    cardFootnote: "The final amount is calculated and stored by the system, never entered by hand.",
    facts: [
      {
        t: "One subscriber code",
        d: "Readings, bills and payments all attach to the same account, from the first day to a meter replacement."
      },
      {
        t: "Calculated at the reading",
        d: "Consumption becomes an amount immediately: no waiting and no arithmetic on paper."
      },
      {
        t: "Traceable receipt",
        d: "Every payment produces a numbered receipt, kept for the cash desk and for your own checks."
      }
    ],
    stepsEyebrow: "The journey",
    stepsTitle: "Four steps, from meter to receipt",
    stepsIntro: "Every subscriber follows the same path, whichever site they belong to. The reading is kept, the calculation is reproducible and the payment leaves a trace.",
    sitesEyebrow: "Our sites",
    sitesTitle: "Where you pay and where we read",
    sitesIntro: "Each site manages its own subscribers, readings and cash desk. Go to the site you belong to.",
    sitesLink: "See addresses and opening hours",
    billingEyebrow: "Billing",
    billingTitle: "The price follows the volume actually used",
    billingIntro: "You do not pay a flat fee decided at random: you pay the cubic metres read on your meter.",
    billingPoints: [
      {
        t: "Consumption = reading index \u2212 previous index",
        d: "Two numbers on the meter, one subtraction, nothing more."
      },
      {
        t: "One price per consumption band",
        d: "The first cubic metres and the ones after them are not billed at the same price. The breakdown appears on your bill."
      },
      {
        t: "A single calculation, on our side",
        d: "The amount is produced and stored by the system. No agent types it in by hand."
      }
    ],
    billingLink: "Understand the calculation",
    exampleTitle: "Worked example",
    exampleRead: "Reading index",
    exampleReadValue: "1,262 m\xB3",
    examplePrev: "Previous index",
    examplePrevValue: "1,248 m\xB3",
    exampleVolume: "Volume billed",
    exampleVolumeValue: "14 m\xB3",
    exampleNote: "This volume is then split across the consumption bands in force. The resulting amount is what appears at the counter when you present your subscriber code.",
    agentsEyebrow: "Agent area",
    agentsTitle: "One counter, one cash desk, one record",
    agentsIntro: "Agents work on their own accounts: readings entered by the reader, payments taken by the cashier, checks by the site and by finance.",
    agentsCta: "Request access",
    agentsNote: "Access is created by the service administrator."
  },
  about: {
    eyebrow: "About",
    title: "The water service, account by account",
    intro: "REGIDESO distributes and bills drinking water in the city of Goma. Our work comes down to one sentence: knowing how much water each subscriber has used, and letting them pay simply, with proof.",
    missionEyebrow: "Our mission",
    missionTitle: "Measure, bill, collect \u2014 without error",
    missionP1: "Water is not a product like any other: it needs maintained meters, regular readings and counters that work every day. One wrong bill, and the trust of a whole neighbourhood is lost.",
    missionP2: "That is why we built our management around a single identifier per subscriber. The reading, the consumption, the bill and the receipt all attach to it. An agent finds a record in seconds from the subscriber code, and the same payment is never counted twice.",
    missionP3: "Our commitment is simple: an amount on screen is an amount calculated by the service, and a payment taken is a payment that has its receipt.",
    figuresEyebrow: "In figures",
    figuresSites: "Service sites",
    figuresCode: "Subscriber code",
    figuresCodeValue: "One, for life",
    figuresReadings: "Readings kept",
    figuresReadingsValue: "Full history",
    figuresOnline: "Online payment",
    figuresOnlineValue: "Not available",
    figuresNote: "Payment is made at the counter or by mobile money. The service takes no card payment on this site.",
    orgEyebrow: "Our organisation",
    orgTitle: "One central office, local service sites",
    orgIntro: "The sites register subscribers, take readings and collect payment. The central office keeps the accounts, checks the cash desks and produces the reports.",
    orgCards: [
      {
        t: "The sites",
        d: "Receiving subscribers, reading meters, taking payment and printing receipts. Each site answers for its own cash desk."
      },
      {
        t: "The central office",
        d: "Administration of accounts and tariffs, checking of receipts and daily cash closings, finance."
      },
      {
        t: "Field agents",
        d: "Record indexes, report faulty meters and unusual consumption."
      }
    ],
    tableCaption: "Service sites and addresses",
    engagementsEyebrow: "Our commitments",
    engagementsTitle: "What we guarantee",
    engagements: [
      {
        titre: "Reliability",
        texte: "The reading, the bill and the receipt are kept and can no longer be changed without leaving a trace. An amount shown at the counter is an amount on record."
      },
      {
        titre: "Transparency",
        texte: "Any subscriber can ask for their bill to be broken down: previous index, reading index, volume and bands applied. Nothing is calculated out of sight."
      },
      {
        titre: "Data protection",
        texte: "A subscriber\u2019s name, address, phone number and consumption history are used for billing only. Access is limited to the agents who need it for their work."
      },
      {
        titre: "Proximity",
        texte: "Each service site manages its own subscribers. You are received where you pay, by agents who know your neighbourhood."
      }
    ],
    ctaTitle: "A question about your account?",
    ctaText: "Write to us or visit the service site you belong to.",
    ctaButton: "Contact us"
  },
  services: {
    eyebrow: "Services",
    title: "Everything about your water account",
    intro: "From the first connection to paying the bill, here is what you can ask for at the counter, and how your consumption becomes an amount to pay.",
    subscribeEyebrow: "For subscribers",
    subscribeTitle: "Six procedures, one code",
    subscribeIntro: "Your subscriber code follows you for the whole life of the account. Simply present it for any request.",
    billingEyebrow: "Billing",
    billingTitle: "How your consumption becomes an amount",
    billingIntro: "The principle is the same for every subscriber. Only the tariffs and the periods change, and they are displayed at the counter of each site.",
    step1Label: "Step 1 \u2014 the volume",
    step1Title: "Reading index \u2212 previous index",
    step1Text: "The difference between the two numbers on the meter gives the cubic metres used.",
    step2Label: "Step 2 \u2014 the bands",
    step2Title: "Each band has its own price per m\xB3",
    step2Text: "The volume is split into bands. The first cubic metres are billed at a lower price than the ones after them, which protects small consumers.",
    step3Label: "Step 3 \u2014 the amount",
    step3Title: "The system calculates, the agent enters nothing",
    step3Text: "The amount appears as soon as the reading is entered. It is stored with the bill and stays available, even if the tariffs change later.",
    readTitle: "How to read your bill",
    readCaption: "Elements of a water bill",
    readHeadElement: "Element",
    readHeadMeaning: "What it shows",
    readRows: [
      ["Period", "The month or period covered by the reading."],
      ["Previous index", "The meter figure at the previous reading."],
      ["Reading index", "The meter figure at this reading."],
      ["Volume billed", "The consumption charged, in cubic metres."],
      ["Bands", "How the volume is split and the price applied to each part."],
      ["Amount due", "The total calculated by the service."],
      ["Balance", "What remains due after your payments."]
    ],
    readNote: "Does an amount look wrong? Ask at the counter for a comparison with your last three readings. A leak or a faulty meter shows up immediately.",
    payEyebrow: "Payment",
    payTitle: "Pay at the counter, with your code",
    payIntro: "You present your subscriber code, the agent displays your name and the amount due, you pay, and the receipt is printed.",
    payNote: "Online payment is not available at this date. No card payment is taken on this site.",
    agentsEyebrow: "For agents",
    agentsTitle: "The tools of the service",
    agentsIntro: "Agents access the system with their own account, at their own site, and every action stays on record.",
    agentsLink: "Request agent access",
    faqEyebrow: "Frequently asked questions",
    faqTitle: "The answers people ask for most"
  },
  contact: {
    eyebrow: "Contact",
    title: "Write to us or come to the counter",
    intro: "For a bill, a payment, a connection or a leak, the service site is still the fastest route. For a written request, use the form below.",
    formTitle: "Request form",
    formIntro: "Fields marked with an asterisk are required. Give your subscriber code if your request concerns a bill.",
    labelName: "Full name *",
    labelPhone: "Phone *",
    labelCode: "Subscriber code",
    labelSubject: "Subject *",
    labelMessage: "Message *",
    placeholderPhone: "+243 \u2026",
    placeholderCode: "GOM-000000",
    submit: "Send request",
    submitNote: "Sending opens your email software with the message already filled in.",
    detailsEyebrow: "Contact details",
    detailAddress: "Address",
    detailPhone: "Phone",
    detailEmail: "Email",
    detailHours: "Opening hours",
    leakTitle: "Leak or damaged meter",
    leakText: "Do not use this form: call the service site or come to the counter. A leak is dealt with the same day.",
    sitesEyebrow: "Service sites",
    sitesTitle: "Counter addresses and opening hours",
    sitesIntro: "Your service site is determined by your address. If you do not know it, call us.",
    tableCaption: "Addresses and opening hours of the service sites",
    mailName: "Name",
    mailPhone: "Phone",
    mailCode: "Subscriber code",
    mailSubject: "Subject",
    mailNotProvided: "not provided",
    mailPrefix: "[Website]"
  },
  notFound: {
    eyebrow: "Error 404",
    title: "This page does not exist",
    text: "The link you followed may be out of date. Go back to the home page or write to us.",
    back: "Back to home"
  }
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  en
});
