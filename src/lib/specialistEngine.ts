import type {
  AutoSuggestion,
  CampaignDraft,
  CampaignPatch,
  KeywordItem,
  SectorId,
  WizardStepId,
} from "@/types/campaign";
import {
  analyzeBudgetAdequacy,
  detectTraps,
  formatEur,
  SECTOR_BENCHMARKS,
} from "@/lib/benchmarks";

const SECTOR_NEGATIVES: Record<SectorId, string[]> = {
  local_services: [
    "gratis",
    "fai da te",
    "corso",
    "lavoro",
    "stipendio",
    "manuale",
    "pdf",
    "youtube",
    "forum",
    "usato",
  ],
  medical_dental: [
    "gratis",
    "mutua",
    "asl",
    "università",
    "tirocinio",
    "lavoro",
    "stipendio",
    "tesi",
    "pdf",
    "wikipedia",
  ],
  professional: [
    "gratis",
    "fac simile",
    "modulo pdf",
    "lavoro",
    "stage",
    "concorso",
    "stipendio",
    "corso",
    "esempio gratis",
    "forum",
  ],
  ecommerce_general: [
    "gratis",
    "usato",
    "subito",
    "riparazione",
    "manuale",
    "pdf",
    "lavoro",
    "recensione negative",
    "ebay usato",
    "fai da te",
  ],
  ecommerce_fashion: [
    "gratis",
    "usato",
    "vinted",
    "contraffatto",
    "replica",
    "lavoro commessa",
    "cartamodello",
    "come lavare",
    "fai da te",
  ],
  b2b_saas: [
    "gratis",
    "open source",
    "crack",
    "torrent",
    "excel gratis",
    "lavoro",
    "stipendio",
    "tesi",
    "significato",
    "wikipedia",
  ],
  real_estate: [
    "gratis",
    "affitto stanze",
    "studenti",
    "case popolari",
    "lavoro",
    "corso",
    "giochi",
    "sim",
    "pdf",
  ],
  hospitality: [
    "lavoro",
    "cameriere",
    "receptionist",
    "stage",
    "stipendio",
    "recensioni negative",
    "foto wiki",
    "storia",
  ],
  education: [
    "gratis",
    "download",
    "pdf",
    "cracked",
    "lavoro docente",
    "concorso",
    "wikipedia",
    "riassunto gratis",
  ],
  other: [
    "gratis",
    "free",
    "lavoro",
    "stipendio",
    "corso",
    "pdf",
    "manuale",
    "usato",
    "tutorial",
    "forum",
  ],
};

const DANGLING_WORDS = new Set([
  "e",
  "ed",
  "o",
  "od",
  "a",
  "ad",
  "di",
  "da",
  "in",
  "con",
  "su",
  "per",
  "tra",
  "fra",
  "il",
  "lo",
  "la",
  "i",
  "gli",
  "le",
  "un",
  "uno",
  "una",
  "del",
  "della",
  "degli",
  "delle",
]);

function clamp(text: string, maxLen: number): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (cleaned.length <= maxLen) return cleaned;
  let sliced = cleaned.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(" ");
  if (lastSpace > maxLen * 0.45) {
    sliced = sliced.slice(0, lastSpace);
  }
  const words = sliced.trim().split(" ");
  while (
    words.length > 2 &&
    DANGLING_WORDS.has(words[words.length - 1].toLowerCase().replace(/[.,;:!?]/g, ""))
  ) {
    words.pop();
  }
  return words.join(" ").replace(/[,;:\s]+$/, "").trim();
}

function stripCityFromService(service: string, city: string): string {
  if (!city) return service;
  const escaped = city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return service
    .replace(new RegExp(`\\b(a|in|di)?\\s*${escaped}\\b`, "gi"), "")
    .replace(/\s+/g, " ")
    .trim();
}

export function generateStarterKeywords(draft: CampaignDraft): KeywordItem[] {
  const city = draft.grill.geoLocationsText.split(",")[0].trim();
  const baseRaw =
    draft.grill.productService.trim() ||
    SECTOR_BENCHMARKS[draft.grill.sector].exampleService;
  const rawWithoutCity = stripCityFromService(
    baseRaw.split(",")[0].split(" e ")[0],
    city
  );
  const shortService = clamp(rawWithoutCity || baseRaw, 30);
  const group = clamp(`Core — ${shortService}`, 40);

  const list: { text: string; matchType: KeywordItem["matchType"] }[] = [
    { text: shortService, matchType: "EXACT" },
    { text: `preventivo ${shortService}`, matchType: "PHRASE" },
    { text: `${shortService} prezzi`, matchType: "PHRASE" },
    { text: `migliore ${shortService}`, matchType: "PHRASE" },
  ];

  if (draft.grill.goal === "ecommerce") {
    list.push(
      { text: `acquista ${shortService}`, matchType: "EXACT" },
      { text: `${shortService} online`, matchType: "PHRASE" },
      { text: `offerte ${shortService}`, matchType: "PHRASE" }
    );
  } else {
    list.push(
      { text: `azienda ${shortService}`, matchType: "PHRASE" },
      { text: `${shortService} vicino a me`, matchType: "PHRASE" }
    );
  }

  if (city && city.toLowerCase() !== "italia") {
    list.push(
      { text: `${shortService} ${city.toLowerCase()}`, matchType: "EXACT" },
      { text: `preventivo ${shortService} ${city.toLowerCase()}`, matchType: "PHRASE" }
    );
  }

  return list.map((item, idx) => ({
    id: `kw-${Date.now()}-${idx}`,
    text: item.text.toLowerCase(),
    matchType: item.matchType,
    adGroup: group,
  }));
}

export function generateStarterNegatives(sector: SectorId): string[] {
  return [...(SECTOR_NEGATIVES[sector] ?? SECTOR_NEGATIVES.other)];
}

export function generateStarterRsa(draft: CampaignDraft): {
  headlines: string[];
  descriptions: string[];
  callouts: string[];
} {
  const city = draft.grill.geoLocationsText.split(",")[0].trim();
  const cityCap = city ? city.charAt(0).toUpperCase() + city.slice(1) : "";
  const rawInput =
    draft.grill.productService.trim().split(",")[0].split(" e ")[0] ||
    "Servizio Professionale";
  const rawService = stripCityFromService(rawInput, city) || rawInput;
  const capService = rawService.charAt(0).toUpperCase() + rawService.slice(1);
  const serviceShort = clamp(capService, 22);
  const brand = draft.grill.businessName.trim() || "Team Esperti";

  const isEcom = draft.grill.goal === "ecommerce";

  const headlines = [
    clamp(serviceShort, 30),
    clamp(cityCap ? `${serviceShort} ${cityCap}` : `${serviceShort} Italia`, 30),
    clamp(isEcom ? "Acquista Online Ora" : "Preventivo Rapido Gratis", 30),
    clamp(brand, 30),
    clamp("Risposta in Poche Ore", 30),
    clamp(isEcom ? "Spedizione Veloce 24/48h" : "Consulenza Senza Impegno", 30),
    clamp("Prezzi Chiari e Trasparenti", 30),
    clamp("Clienti Soddisfatti 5 Stelle", 30),
    clamp(isEcom ? "Reso Facile Garantito" : "Assistenza Dedicata Diretta", 30),
    clamp("Prenota Subito Online", 30),
    clamp("Qualità Certificata", 30),
    clamp("Richiedi Ora Informazioni", 30),
    clamp(isEcom ? "Scopri Le Offerte Di Oggi" : "Sopralluogo Su Appuntamento", 30),
    clamp("Zero Sorprese In Fattura", 30),
    clamp("Esperienza e Affidabilità", 30),
  ];

  const descriptions = [
    clamp(
      isEcom
        ? `Scopri ${rawService.toLowerCase()} con spedizione rapida. Ordina ora online su ${brand}.`
        : `${capService}${cityCap ? ` a ${cityCap}` : ""}: chiedi subito un preventivo chiaro e gratuito.`,
      90
    ),
    clamp(
      isEcom
        ? "Pagamenti sicuri, reso semplice e assistenza reale. Scopri le offerte attive oggi."
        : "Interventi rapidi, prezzi trasparenti e contatto diretto. Scrivici ora.",
      90
    ),
    clamp(
      "Soluzioni concrete e assistenza passo dopo passo prima e dopo la scelta.",
      90
    ),
    clamp(
      cityCap
        ? `Operativi a ${cityCap} e dintorni. Verifica la disponibilità in meno di 2 minuti.`
        : "Servizio professionale su misura. Compila il modulo e ricevi la proposta.",
      90
    ),
  ];

  const callouts = isEcom
    ? ["Spedizione Rapida", "Reso Facile", "Pagamenti Sicuri", "Supporto Italia"]
    : ["Preventivo Gratuito", "Risposta Rapida", "Prezzi Trasparenti", "Esperti Certificati"];

  return { headlines, descriptions, callouts };
}

export function createDefaultDraft(): CampaignDraft {
  const base: CampaignDraft = {
    id: `draft-${Date.now()}`,
    updatedAt: new Date().toISOString(),
    level: "beginner",
    grill: {
      completed: false,
      currentQuestionIndex: 0,
      businessName: "",
      sector: "local_services",
      productService: "",
      landingUrl: "",
      goal: "leads",
      geoScope: "province",
      geoLocationsText: "Milano",
      avgCustomerValue: 250,
      marginPercent: 40,
      dailyBudget: 25,
      hasPastConversions: false,
      monthlyConversionsCount: 0,
    },
    tracking: {
      hasGa4OrGtag: false,
      hasPrimaryConversion: false,
      enhancedConversions: false,
      consentModeV2: true,
      primaryActionName: "Invio modulo contatti",
      conversionValueType: "fixed",
    },
    settings: {
      campaignName: "Search — Servizi | Anti-Spreco",
      campaignType: "SEARCH",
      biddingStrategy: "MAXIMIZE_CLICKS",
      maxCpcCap: 3.0,
      targetCpa: 25,
      targetRoas: 350,
      includeSearchPartners: false,
      includeDisplayNetwork: true, // Lasciato attivo di default per mostrare l'alert Anti-Spreco!
      geoOption: "PRESENCE_OR_INTEREST", // Trappola classica Google Ads
      languages: ["Italiano"],
      schedulePreset: "business_hours",
      scheduleNote: "Lun–Sab 08:00–20:00",
      mobileBidAdjust: 0,
      desktopBidAdjust: 0,
      tabletBidAdjust: -20,
      urlExpansion: true,
      autoCreatedAssets: false,
      brandExclusionApplied: false,
      frequencyCapPerDay: 3,
    },
    structure: {
      adGroups: ["Gruppo Principale"],
      keywords: [
        {
          id: "kw-init-1",
          text: "preventivo servizio professionale",
          matchType: "PHRASE",
          adGroup: "Gruppo Principale",
        },
        {
          id: "kw-init-2",
          text: "servizio professionale milano",
          matchType: "EXACT",
          adGroup: "Gruppo Principale",
        },
      ],
      negativeKeywords: ["gratis", "lavoro", "corso", "pdf"],
      pmaxAssetGroupName: "Asset Group Principale",
      pmaxSearchThemes: [],
      pmaxAudienceSignals: "Visitatori sito ultimi 30gg + utenti in-market",
      merchantCenterConnected: false,
      productFeedApproved: false,
      shoppingPriority: "MEDIUM",
      shoppingProductGroups: ["Prodotti Alto Margine", "Bestseller"],
      excludeMobileApps: false,
      excludeSensitiveCategories: true,
      excludeKidsChannels: true,
      audienceTargeting: "Segmenti personalizzati per intento di ricerca",
      youtubeVideoUrl: "",
      videoFormat: "SKIPPABLE_INSTREAM",
    },
    ads: {
      finalUrl: "",
      path1: "preventivo",
      path2: "rapido",
      headlines: [
        "Preventivo Rapido Gratis",
        "Risposta in Poche Ore",
        "Prezzi Chiari e Onesti",
        "Assistenza Dedicata",
        "Richiedi Info Oggi",
        "Qualità Certificata",
      ],
      descriptions: [
        "Richiedi un preventivo chiaro e gratuito senza impegno. Risposta rapida da esperti reali.",
        "Prezzi trasparenti e zero sorprese. Contattaci in meno di 2 minuti dal modulo online.",
      ],
      longHeadlines: [
        "Richiedi un preventivo chiaro e gratuito: risposta rapida e zero sorprese",
      ],
      businessNameAd: "",
      videoHook: "Stai perdendo clienti o tempo cercando la soluzione giusta? Ecco come risolverlo subito.",
      videoCta: "Scopri ora",
      sitelinks: [
        {
          id: "sl-1",
          text: "Richiedi Preventivo",
          desc1: "Risposta rapida in giornata",
          desc2: "Senza alcun impegno",
          url: "",
        },
        {
          id: "sl-2",
          text: "Chi Siamo",
          desc1: "Scopri il nostro metodo",
          desc2: "Esperienza e recensioni",
          url: "",
        },
      ],
      callouts: ["Preventivo Gratuito", "Risposta Rapida", "Zero Sorprese"],
      structuredSnippetsHeader: "Servizi",
      structuredSnippetsValues: ["Consulenza", "Intervento Rapido", "Preventivi"],
      phoneExtension: "",
    },
    launchConfirmedPaused: true,
  };
  return base;
}

/**
 * Genera in tempo reale il box automatico "Scelta Consigliata & Perché"
 * (usato immediatamente e come fallback affidabile quando Gemini non è configurato).
 */
export function buildLocalAutoSuggestion(
  draft: CampaignDraft,
  step: WizardStepId | "audit"
): AutoSuggestion {
  const expert = draft.level === "expert";
  const diag = analyzeBudgetAdequacy(draft.grill);
  const traps = detectTraps(draft);

  if (step === "audit") {
    return {
      step: "audit",
      severity: "warning",
      headline: "Parti dai termini che spendono senza convertire",
      recommendation:
        "Incolla il report CSV 'Termini di ricerca' (o carica l'esempio) per individuare subito clic inutili e trappole attive.",
      why: "Eliminare query improduttive e Rete Display su Search recupera in media il 15–30% del budget senza alzare la spesa.",
      nextStepHint: "Dopo aver bloccato le negative, controlla Punteggio Qualità e annunci deboli.",
      source: "local",
    };
  }

  if (step === "grill") {
    return {
      step: "grill",
      severity: diag.status,
      headline:
        diag.status === "critical"
          ? "Budget troppo basso: correggi prima di creare"
          : diag.status === "warning"
            ? "Budget stretto: restringi area e keyword"
            : `Impostazione sana: parti con ${diag.recommendedCampaignType}`,
      recommendation:
        diag.status === "good"
          ? `Usa ${diag.recommendedCampaignType} con ${formatEur(draft.grill.dailyBudget)}/giorno (~${diag.estimatedDailyClicks} clic/g).`
          : `Alza il budget a ${formatEur(diag.recommendedMinDailyBudget)}/g oppure restringi la zona geografica.`,
      why: expert
        ? `CPC stimato ${formatEur(diag.cpcMid)} (range ${formatEur(diag.cpcLow)}–${formatEur(diag.cpcHigh)}). Servono ~8–10 clic/g per uscita learning.`
        : diag.why,
      nextStepHint: "Completato il Grill-Me passiamo alla verifica del tracking conversioni.",
      patchLabel:
        diag.status === "critical"
          ? `Porta budget a ${formatEur(diag.recommendedMinDailyBudget)}/g`
          : undefined,
      patch:
        diag.status === "critical"
          ? { grill: { dailyBudget: diag.recommendedMinDailyBudget } }
          : undefined,
      source: "local",
    };
  }

  if (step === "tracking") {
    const ok = draft.tracking.hasPrimaryConversion;
    return {
      step: "tracking",
      severity: ok ? "good" : "critical",
      headline: ok
        ? "Tracking conversioni pronto"
        : "Prima di spendere 1 €, traccia almeno 1 conversione",
      recommendation: ok
        ? "Verifica che solo le azioni reali (lead/vendita/chiamata) siano 'Primarie' e lascia attive le Conversioni Avanzate."
        : "Configura Google Tag / GA4 e definisci un'azione primaria (es. invio modulo, clic telefono o acquisto).",
      why: "Senza segnali di conversione Google non capisce quali clic generano clienti veri e continua a ottimizzare a vuoto.",
      nextStepHint: "Prossimo passo: scegli tipo campagna e strategia di offerta.",
      patchLabel: !draft.tracking.enhancedConversions
        ? "Spunta Conversioni Avanzate"
        : undefined,
      patch: !draft.tracking.enhancedConversions
        ? { tracking: { enhancedConversions: true } }
        : undefined,
      source: "local",
    };
  }

  if (step === "bidding") {
    const hasMismatch =
      draft.settings.campaignType !== diag.recommendedCampaignType ||
      draft.settings.biddingStrategy !== diag.recommendedBidding;
    const capSuggested = Math.round(diag.cpcMid * 1.15 * 100) / 100;
    return {
      step: "bidding",
      severity: hasMismatch ? "warning" : "good",
      headline: `Consiglio: ${diag.recommendedCampaignType} + ${biddingShort(diag.recommendedBidding)}`,
      recommendation:
        diag.recommendedBidding === "MAXIMIZE_CLICKS"
          ? `Imposta Massimizza clic con CPC massimo ${formatEur(capSuggested)} per proteggere i primi test.`
          : `Imposta ${biddingShort(diag.recommendedBidding)} sfruttando lo storico delle conversioni (${draft.grill.monthlyConversionsCount}/mese).`,
      why: expert
        ? "Avoid Smart Bidding targets con <15–30 conv/30gg: limita le aste e gonfia il CPC."
        : "Partire con offerte troppo automatiche senza storico rischia di bloccare la campagna o strapagare i clic.",
      nextStepHint: "Prossimo passo: spegni le trappole di default di Google Ads.",
      patchLabel: hasMismatch ? "Applica strategia consigliata" : undefined,
      patch: hasMismatch
        ? {
            settings: {
              campaignType: diag.recommendedCampaignType,
              biddingStrategy: diag.recommendedBidding,
              maxCpcCap: capSuggested,
            },
          }
        : undefined,
      source: "local",
    };
  }

  if (step === "settings") {
    const settingsTraps = traps.filter((t) => t.step === "settings");
    if (settingsTraps.length > 0) {
      const fixPatch: CampaignPatch = {
        settings: {
          includeDisplayNetwork: false,
          includeSearchPartners: false,
          geoOption: "PRESENCE",
          urlExpansion: false,
        },
        structure: {
          excludeMobileApps: true,
        },
      };
      return {
        step: "settings",
        severity: "critical",
        headline: `${settingsTraps.length} trappole di default attive!`,
        recommendation:
          "Spegni Rete Display sulla Search, Partner di ricerca, espansione URL e imposta Geo solo su 'Presenza'.",
        why: "Sono le impostazioni predefinite che fanno sprecare più budget ai principianti nelle prime 2 settimane.",
        nextStepHint: "Una volta pulite le impostazioni, passa a keyword/struttura.",
        patchLabel: "Correggi tutte in 1 clic",
        patch: fixPatch,
        source: "local",
      };
    }
    return {
      step: "settings",
      severity: "good",
      headline: "Impostazioni Anti-Spreco blindate",
      recommendation:
        "Controlla solo la pianificazione oraria se rispondi al telefono in fasce specifiche.",
      why: "Mostrare annunci quando nessuno può rispondere ai lead abbassa drasticamente il tasso di chiusura.",
      nextStepHint: "Prossimo passo: struttura keyword, segnali o feed prodotti.",
      source: "local",
    };
  }

  if (step === "structure") {
    if (draft.settings.campaignType === "SEARCH") {
      const needsNeg = draft.structure.negativeKeywords.length < 8;
      return {
        step: "structure",
        severity: needsNeg ? "warning" : "good",
        headline: "Usa [Esatta] + \"A frase\" e blindala con negative",
        recommendation:
          "Carica subito il pacchetto iniziale di keyword commerciali + lista negative anti-spreco per il tuo settore.",
        why: "La corrispondenza Esatta/A frase evita che Google mostri i tuoi annunci per ricerche informative o di lavoro.",
        nextStepHint: "Prossimo passo: scrivi titoli/descrizioni RSA e sitelink.",
        patchLabel: "Genera keyword + negative",
        patch: {
          structure: {
            keywords: generateStarterKeywords(draft),
            negativeKeywords: generateStarterNegatives(draft.grill.sector),
          },
        },
        source: "local",
      };
    }
    if (draft.settings.campaignType === "PMAX") {
      return {
        step: "structure",
        severity: "warning",
        headline: "Dai segnali precisi a Performance Max",
        recommendation:
          "Inserisci almeno 5–10 temi di ricerca specifici e pubblico personalizzato basato sulle tue migliori keyword.",
        why: "Più sono generici i segnali iniziali, più PMax spreca tempo in display e brand traffic facile.",
        nextStepHint: "Prossimo passo: carica testi, asset e callout.",
        source: "local",
      };
    }
    if (draft.settings.campaignType === "SHOPPING") {
      const ready =
        draft.structure.merchantCenterConnected &&
        draft.structure.productFeedApproved;
      return {
        step: "structure",
        severity: ready ? "good" : "critical",
        headline: ready
          ? "Dividi i prodotti per margine"
          : "Prima collega Merchant Center",
        recommendation: ready
          ? "Separa i prodotti ad alto margine dai bestseller per non spingere solo articoli che rendono poco."
          : "Senza account Merchant Center e feed approvato, la campagna Shopping non erogherà.",
        why: "Titoli prodotto chiari (marca + modello + taglia/uso) contano quanto le keyword nella Search.",
        nextStepHint: "Prossimo passo: controlla gli asset e la checklist finale.",
        source: "local",
      };
    }
    return {
      step: "structure",
      severity: draft.structure.excludeMobileApps ? "good" : "critical",
      headline: "Escludi app mobile e canali bambini",
      recommendation:
        "Mantieni attive tutte le esclusioni posizionamenti spazzatura e punta a segmenti in-market o remarketing.",
      why: "Su Display e Video oltre metà dei clic non filtrati arriva da giochi su smartphone o visualizzazioni involontarie.",
      nextStepHint: "Prossimo passo: prepara hook, testi e CTA.",
      patchLabel: !draft.structure.excludeMobileApps
        ? "Attiva tutte le esclusioni"
        : undefined,
      patch: !draft.structure.excludeMobileApps
        ? {
            structure: {
              excludeMobileApps: true,
              excludeSensitiveCategories: true,
              excludeKidsChannels: true,
            },
          }
        : undefined,
      source: "local",
    };
  }

  if (step === "ads") {
    const validH = draft.ads.headlines.filter(
      (h) => h.trim().length > 0 && h.trim().length <= 30
    ).length;
    const starter = generateStarterRsa(draft);
    return {
      step: "ads",
      severity: validH >= 10 ? "good" : "warning",
      headline:
        validH >= 10
          ? "Annunci ricchi: aggiungi sitelink e callout"
          : `Completa i titoli RSA (${validH}/15 pronti)`,
      recommendation:
        "Alterna keyword principale, beneficio concreto, prova sociale e CTA diretta, più almeno 2 sitelink e 4 callout.",
      why: "Gli asset raddoppiano lo spazio visivo su smartphone e alzano il CTR abbassando il costo per clic.",
      nextStepHint: "Prossimo passo: checklist finale ed export CSV in stato PAUSED.",
      patchLabel: "Genera 15 titoli + 4 descrizioni",
      patch: {
        ads: {
          headlines: starter.headlines,
          descriptions: starter.descriptions,
          callouts: starter.callouts,
        },
      },
      source: "local",
    };
  }

  // launch
  const critCount = traps.filter((t) => t.severity === "critical").length;
  return {
    step: "launch",
    severity: critCount > 0 ? "critical" : "good",
    headline:
      critCount > 0
        ? `Fermati: restano ${critCount} errori critici`
        : "Tutto pronto: crea la campagna in stato PAUSA",
    recommendation:
      critCount > 0
        ? "Risolvi le voci rosse prima di esportare in Google Ads."
        : "Esporta il CSV per Google Ads Editor oppure copia i blocchi aprendo Google Ads affiancato, lasciando lo stato PAUSED.",
    why: "Rileggere la bozza in pausa prima di attivarla azzera gli errori di budget o di URL sbagliato.",
    nextStepHint: "Dopo 48–72 ore online, apri la modalità Audit e controlla i primi termini di ricerca.",
    source: "local",
  };
}

export function buildLocalChatReply(
  userQuestion: string,
  draft: CampaignDraft,
  step: WizardStepId | "audit"
): { text: string; suggestedPatch?: { label: string; patch: CampaignPatch } } {
  const q = userQuestion.toLowerCase();
  const diag = analyzeBudgetAdequacy(draft.grill);
  const expert = draft.level === "expert";

  if (q.includes("budget") || q.includes("spend") || q.includes("quanto") || q.includes("costo")) {
    return {
      text: `**Diagnosi pratica budget (${formatEur(draft.grill.dailyBudget)}/g → ${formatEur(diag.estimatedMonthlyBudget)}/mese):**\n- CPC medio stimato nel tuo settore: **${formatEur(diag.cpcMid)}** (range ${formatEur(diag.cpcLow)}–${formatEur(diag.cpcHigh)})\n- Clic giornalieri attesi: **${diag.estimatedDailyClicks} clic/giorno**\n- Conversioni/mese stimate: **${diag.estimatedMonthlyConversionsLow}–${diag.estimatedMonthlyConversionsHigh}**\n\n**Cosa ti consiglio:** ${diag.status === "good" ? "il budget è sano per partire." : `porta il budget ad almeno **${formatEur(diag.recommendedMinDailyBudget)}/g** oppure restringi l'area geografica e usa solo keyword Esatta/A frase.`}`,
      suggestedPatch:
        diag.status !== "good"
          ? {
              label: `Imposta ${formatEur(diag.recommendedMinDailyBudget)}/g`,
              patch: { grill: { dailyBudget: diag.recommendedMinDailyBudget } },
            }
          : undefined,
    };
  }

  if (q.includes("titol") || q.includes("annunc") || q.includes("copy") || q.includes("descriz") || q.includes("rsa")) {
    const starter = generateStarterRsa(draft);
    return {
      text: `Ho preparato un set completo su misura per **${draft.grill.productService || "il tuo servizio"}** (tutti entro 30/90 caratteri):\n- Titoli chiave: ${starter.headlines.slice(0, 5).map((h) => `\`${h}\``).join(", ")}\n- Prima descrizione: *"${starter.descriptions[0]}"*\n\n**Perché funziona:** mescola parola chiave esatta, beneficio immediato e chiamata all'azione chiara senza frasi vaghe.`,
      suggestedPatch: {
        label: "Applica 15 titoli + 4 descrizioni",
        patch: {
          ads: {
            headlines: starter.headlines,
            descriptions: starter.descriptions,
            callouts: starter.callouts,
          },
        },
      },
    };
  }

  if (q.includes("keyword") || q.includes("parol") || q.includes("negativ")) {
    const kws = generateStarterKeywords(draft);
    const negs = generateStarterNegatives(draft.grill.sector);
    return {
      text: `Ecco una partenza pulita Anti-Spreco:\n- **Positive (${kws.length})**: ${kws.slice(0, 5).map((k) => (k.matchType === "EXACT" ? `[${k.text}]` : `"${k.text}"`)).join(", ")}\n- **Negative (${negs.length})**: ${negs.slice(0, 8).join(", ")}\n\n**Perché:** ${expert ? "niente Broad senza segnale conversioni consolidato; escludi subito query informative/lavoro." : "blocchi da subito chi cerca gratis, lavoro o manuali invece di voler acquistare."}`,
      suggestedPatch: {
        label: "Carica keyword + negative",
        patch: {
          structure: {
            keywords: kws,
            negativeKeywords: negs,
          },
        },
      },
    };
  }

  if (q.includes("display") || q.includes("trappol") || q.includes("error") || q.includes("impostaz") || q.includes("geo")) {
    return {
      text: `Le **3 trappole** da spegnere subito prima di pubblicare:\n1. **Rete Display nella Search** → spegnila (porta clic freddi).\n2. **Geo "Presenza o interesse"** → metti solo **Presenza**.\n3. **Partner di ricerca** → spegnili finché non hai dati storici solidi.\n\nVuoi che applichi queste correzioni subito sulla sinistra?`,
      suggestedPatch: {
        label: "Blinda tutte le impostazioni",
        patch: {
          settings: {
            includeDisplayNetwork: false,
            includeSearchPartners: false,
            geoOption: "PRESENCE",
            urlExpansion: false,
          },
          structure: { excludeMobileApps: true },
        },
      },
    };
  }

  if (q.includes("pmax") || q.includes("performance") || q.includes("search") || q.includes("shopping") || q.includes("video")) {
    return {
      text: `Per il tuo obiettivo (**${goalLabel(draft.grill.goal)}**) e budget (**${formatEur(draft.grill.dailyBudget)}/g**), la scelta migliore è **${diag.recommendedCampaignType}**.\n\n**Perché in 2 righe:** ${
        diag.recommendedCampaignType === "SEARCH"
          ? "intercetta chi sta già cercando attivamente il tuo servizio adesso, con controllo totale su parole chiave e spesa."
          : diag.recommendedCampaignType === "SHOPPING"
            ? "mostra foto e prezzo prima del clic, filtrando i curiosi più velocemente rispetto a PMax su budget medi."
            : "hai già uno storico sufficiente per lasciare che l'algoritmo spinga il volume su più posizionamenti."
      }`,
      suggestedPatch:
        draft.settings.campaignType !== diag.recommendedCampaignType
          ? {
              label: `Passa a ${diag.recommendedCampaignType}`,
              patch: { settings: { campaignType: diag.recommendedCampaignType } },
            }
          : undefined,
    };
  }

  const auto = buildLocalAutoSuggestion(draft, step);
  return {
    text: `**Modalità Guida Esperta Locale** *(aggiungi la chiave gratuita \`GEMINI_API_KEY\` di Google AI Studio su Netlify per risposte AI libere personalizzate)*.\n\nPer lo step attuale (**${step}**):\n- **Fai questo:** ${auto.recommendation}\n- **Perché:** ${auto.why}\n- **Prossima mossa:** ${auto.nextStepHint}\n\nPuoi chiedermi in modo rapido: *"controlla il budget"*, *"genera titoli e descrizioni"*, *"suggerisci keyword e negative"* oppure *"quali trappole devo spegnere?"*.`,
    suggestedPatch:
      auto.patch && auto.patchLabel
        ? { label: auto.patchLabel, patch: auto.patch }
        : undefined,
  };
}

function biddingShort(b: string): string {
  const map: Record<string, string> = {
    MAXIMIZE_CLICKS: "Massimizza clic",
    MAXIMIZE_CONVERSIONS: "Massimizza conversioni",
    TARGET_CPA: "CPA target",
    MAXIMIZE_CONVERSION_VALUE: "Valore conversioni",
    TARGET_ROAS: "ROAS target",
    MANUAL_CPC: "CPC manuale",
    TARGET_CPM: "CPM target",
  };
  return map[b] || b;
}

export function goalLabel(goal: string): string {
  const map: Record<string, string> = {
    leads: "Contatti / Preventivi (Lead)",
    ecommerce: "Vendite E-commerce",
    local_visits: "Clienti in negozio / Locale",
    awareness: "Notorietà / Copertura",
  };
  return map[goal] || goal;
}
