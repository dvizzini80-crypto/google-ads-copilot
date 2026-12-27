import type {
  BiddingStrategy,
  BudgetDiagnosis,
  CampaignDraft,
  CampaignType,
  GeoScope,
  GrillMeState,
  SectorId,
  TrapAlert,
} from "@/types/campaign";

export interface SectorBenchmark {
  label: string;
  cpcLow: number;
  cpcMid: number;
  cpcHigh: number;
  cvrLow: number;
  cvrHigh: number;
  exampleService: string;
}

/**
 * Stime indicative di mercato italiano (EUR) usate in assenza di Google Ads API.
 * Quando verrà collegato il Developer Token MCC (Opzione B), questi valori
 * saranno sostituiti in tempo reale da KeywordPlanIdeaService.
 */
export const SECTOR_BENCHMARKS: Record<SectorId, SectorBenchmark> = {
  local_services: {
    label: "Servizi locali (idraulico, fabbro, pulizie, officina)",
    cpcLow: 1.2,
    cpcMid: 2.8,
    cpcHigh: 5.5,
    cvrLow: 0.05,
    cvrHigh: 0.12,
    exampleService: "riparazione caldaie e pronto intervento idraulico",
  },
  medical_dental: {
    label: "Medico / Dentistico / Estetica / Studi",
    cpcLow: 1.5,
    cpcMid: 3.4,
    cpcHigh: 7.0,
    cvrLow: 0.03,
    cvrHigh: 0.08,
    exampleService: "implantologia dentale e visita specialistica",
  },
  professional: {
    label: "Professionisti (avvocato, commercialista, consulenza)",
    cpcLow: 1.4,
    cpcMid: 3.2,
    cpcHigh: 6.5,
    cvrLow: 0.025,
    cvrHigh: 0.065,
    exampleService: "consulenza fiscale per partite IVA e SRL",
  },
  ecommerce_general: {
    label: "E-commerce (casa, tech, sport, bricolage)",
    cpcLow: 0.35,
    cpcMid: 0.75,
    cpcHigh: 1.6,
    cvrLow: 0.012,
    cvrHigh: 0.032,
    exampleService: "accessori caffè espresso e ricambi online",
  },
  ecommerce_fashion: {
    label: "E-commerce Moda / Beauty / Accessori",
    cpcLow: 0.25,
    cpcMid: 0.6,
    cpcHigh: 1.35,
    cvrLow: 0.01,
    cvrHigh: 0.028,
    exampleService: "calzature artigianali in pelle made in Italy",
  },
  b2b_saas: {
    label: "B2B / Software / SaaS / Forniture aziende",
    cpcLow: 1.8,
    cpcMid: 4.5,
    cpcHigh: 9.5,
    cvrLow: 0.018,
    cvrHigh: 0.045,
    exampleService: "software gestionale cloud per PMI",
  },
  real_estate: {
    label: "Immobiliare / Edilizia / Ristrutturazioni",
    cpcLow: 0.9,
    cpcMid: 2.1,
    cpcHigh: 4.8,
    cvrLow: 0.02,
    cvrHigh: 0.05,
    exampleService: "ristrutturazione chiavi in mano appartamenti",
  },
  hospitality: {
    label: "Turismo / Hotel / Ristorazione / Eventi",
    cpcLow: 0.45,
    cpcMid: 1.1,
    cpcHigh: 2.4,
    cvrLow: 0.022,
    cvrHigh: 0.06,
    exampleService: "boutique hotel con spa e prenotazione diretta",
  },
  education: {
    label: "Corsi / Formazione / Scuole",
    cpcLow: 0.7,
    cpcMid: 1.8,
    cpcHigh: 3.9,
    cvrLow: 0.02,
    cvrHigh: 0.055,
    exampleService: "corso intensivo inglese business online",
  },
  other: {
    label: "Altro settore / Nicchia specifica",
    cpcLow: 0.6,
    cpcMid: 1.5,
    cpcHigh: 3.2,
    cvrLow: 0.02,
    cvrHigh: 0.05,
    exampleService: "servizio su misura per privati e aziende",
  },
};

export const GEO_LABELS: Record<GeoScope, string> = {
  local: "Locale (raggio 5–20 km / città)",
  province: "Provincia",
  region: "Regione",
  national: "Italia intera",
  international: "Estero / Multi-paese",
};

const GEO_COMPETITION_MULTIPLIER: Record<GeoScope, number> = {
  local: 0.92,
  province: 0.96,
  region: 1.0,
  national: 1.12,
  international: 1.25,
};

export function formatEur(value: number): string {
  return new Intl.NumberFormat("it-IT", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: value < 10 ? 2 : 0,
  }).format(value);
}

export function analyzeBudgetAdequacy(grill: GrillMeState): BudgetDiagnosis {
  const bench = SECTOR_BENCHMARKS[grill.sector] ?? SECTOR_BENCHMARKS.other;
  const geoMult = GEO_COMPETITION_MULTIPLIER[grill.geoScope] ?? 1;

  const cpcLow = round2(bench.cpcLow * geoMult);
  const cpcMid = round2(bench.cpcMid * geoMult);
  const cpcHigh = round2(bench.cpcHigh * geoMult);

  const dailyBudget = Math.max(1, Number(grill.dailyBudget) || 0);
  const estimatedDailyClicks = round1(dailyBudget / cpcMid);
  const estimatedMonthlyBudget = Math.round(dailyBudget * 30.4);
  const monthlyClicks = estimatedDailyClicks * 30.4;

  const estimatedMonthlyConversionsLow = Math.max(
    0,
    Math.floor(monthlyClicks * bench.cvrLow)
  );
  const estimatedMonthlyConversionsHigh = Math.max(
    0,
    Math.ceil(monthlyClicks * bench.cvrHigh)
  );

  // Soglia pratica da esperto: minimo 8–10 clic/giorno per raccogliere dati utili.
  const minRecommendedClicks = grill.goal === "awareness" ? 15 : 8;
  const recommendedMinDailyBudget = Math.max(
    10,
    Math.ceil((cpcMid * minRecommendedClicks) / 5) * 5
  );

  let recommendedCampaignType: CampaignType = "SEARCH";
  if (grill.goal === "ecommerce") {
    recommendedCampaignType =
      grill.hasPastConversions && grill.monthlyConversionsCount >= 30 && dailyBudget >= 40
        ? "PMAX"
        : "SHOPPING";
  } else if (grill.goal === "awareness") {
    recommendedCampaignType = dailyBudget >= 20 ? "VIDEO" : "DISPLAY";
  } else {
    // leads o local_visits
    recommendedCampaignType = "SEARCH";
  }

  let recommendedBidding: BiddingStrategy = "MAXIMIZE_CLICKS";
  if (grill.goal === "awareness") {
    recommendedBidding = "TARGET_CPM";
  } else if (grill.hasPastConversions && grill.monthlyConversionsCount >= 30) {
    recommendedBidding =
      grill.goal === "ecommerce" ? "TARGET_ROAS" : "MAXIMIZE_CONVERSIONS";
  } else if (grill.hasPastConversions && grill.monthlyConversionsCount >= 15) {
    recommendedBidding = "MAXIMIZE_CONVERSIONS";
  }

  const breakevenCpa =
    grill.avgCustomerValue > 0
      ? grill.avgCustomerValue * Math.max(0.1, grill.marginPercent / 100)
      : 0;
  const marginNote =
    breakevenCpa > 0
      ? ` Margine unitario stimato: ${formatEur(breakevenCpa)} (non superare un CPA di ${formatEur(breakevenCpa * 0.6)}).`
      : "";

  let status: BudgetDiagnosis["status"] = "good";
  let summary = "";
  let why = "";

  if (estimatedDailyClicks < 4) {
    status = "critical";
    summary = `Budget insufficiente per raccogliere dati: con ${formatEur(dailyBudget)}/giorno ottieni circa ${estimatedDailyClicks} clic/giorno.`;
    why = `Sotto i 5 clic/giorno il budget si esaurisce prima di generare conversioni statisticamente utili.${marginNote}`;
  } else if (estimatedDailyClicks < 8) {
    status = "warning";
    summary = `Budget stretto: circa ${estimatedDailyClicks} clic/giorno stimati (~${formatEur(cpcMid)} CPC medio).`;
    why = `Funziona solo restringendo molto zona geografica e keyword a massima intenzione (Esatta/A frase).${marginNote}`;
  } else {
    status = "good";
    summary = `Budget adeguato: circa ${estimatedDailyClicks} clic/giorno (~${estimatedMonthlyConversionsLow}–${estimatedMonthlyConversionsHigh} conversioni/mese stimate).`;
    why = `Con almeno 8–10 clic/giorno puoi validare rapidamente annunci e parole chiave senza disperdere spesa.${marginNote}`;
  }

  const tightenedGeo: GeoScope =
    grill.geoScope === "international"
      ? "national"
      : grill.geoScope === "national"
        ? "region"
        : grill.geoScope === "region"
          ? "province"
          : "local";

  const tightenedType: CampaignType =
    grill.goal === "ecommerce" ? "SHOPPING" : "SEARCH";

  return {
    status,
    cpcLow,
    cpcMid,
    cpcHigh,
    estimatedDailyClicks,
    estimatedMonthlyBudget,
    recommendedMinDailyBudget,
    estimatedMonthlyConversionsLow,
    estimatedMonthlyConversionsHigh,
    recommendedCampaignType,
    recommendedBidding,
    summary,
    why,
    optionIncreaseBudget: {
      label: `Porta il budget a ${formatEur(recommendedMinDailyBudget)}/giorno`,
      newDailyBudget: recommendedMinDailyBudget,
      explanation: `Raggiunge almeno ${minRecommendedClicks} clic/giorno stimati (${formatEur(Math.round(recommendedMinDailyBudget * 30.4))}/mese) per dati affidabili.`,
    },
    optionTightenStrategy: {
      label: `Restringi a "${GEO_LABELS[tightenedGeo].split(" (")[0]}" + ${tightenedType}`,
      newGeoScope: tightenedGeo,
      newCampaignType: tightenedType,
      explanation:
        "Riduce la concorrenza e concentra ogni euro solo su chi cerca esattamente ciò che vendi.",
    },
    dataSourceNote:
      "Stima matematica su benchmark medi Italia (Modalità Opzione A). Collegando Google Ads API potrai sostituirla con il Keyword Planner reale.",
  };
}

export function detectTraps(draft: CampaignDraft): TrapAlert[] {
  const traps: TrapAlert[] = [];
  const { settings, tracking, structure, ads, grill } = draft;

  if (!tracking.hasPrimaryConversion && settings.campaignType !== "VIDEO") {
    traps.push({
      id: "no-primary-conv",
      step: "tracking",
      severity: "critical",
      title: "Nessuna conversione primaria tracciata",
      why: "Senza tracciare chiamate, form o acquisti, Google ottimizza solo per clic casuali e brucia il budget.",
    });
  }

  if (
    settings.campaignType === "SEARCH" &&
    settings.includeDisplayNetwork
  ) {
    traps.push({
      id: "search-display-trap",
      step: "settings",
      severity: "critical",
      title: "Trappola attiva: Rete Display inclusa nella Search",
      why: "Di default Google sposta parte del budget Search su banner a bassissima intenzione. Disattivala subito.",
      patchLabel: "Disattiva Rete Display",
      patch: { settings: { includeDisplayNetwork: false } },
    });
  }

  if (settings.geoOption === "PRESENCE_OR_INTEREST") {
    traps.push({
      id: "geo-interest-trap",
      step: "settings",
      severity: "critical",
      title: 'Trappola geo: "Presenza o interesse" attivo',
      why: "Mostra gli annunci anche a chi è all'estero o fuori zona ma ha cercato la tua città. Imposta solo Presenza.",
      patchLabel: 'Imposta solo "Presenza"',
      patch: { settings: { geoOption: "PRESENCE" } },
    });
  }

  if (
    settings.campaignType === "SEARCH" &&
    settings.includeSearchPartners &&
    !grill.hasPastConversions
  ) {
    traps.push({
      id: "search-partners-new",
      step: "settings",
      severity: "warning",
      title: "Partner di ricerca attivi su campagna nuova",
      why: "Per partire in sicurezza conviene disattivarli: spesso abbassano la qualità dei lead rispetto a Google.it puro.",
      patchLabel: "Disattiva Partner",
      patch: { settings: { includeSearchPartners: false } },
    });
  }

  if (
    settings.campaignType === "SEARCH" &&
    !grill.hasPastConversions &&
    (settings.biddingStrategy === "TARGET_CPA" ||
      settings.biddingStrategy === "TARGET_ROAS")
  ) {
    traps.push({
      id: "smart-bid-no-data",
      step: "bidding",
      severity: "warning",
      title: "tCPA / tROAS senza storico conversioni",
      why: "Senza almeno 15–30 conversioni recenti, l'algoritmo può bloccare la spesa. Meglio partire con Massimizza clic con CPC max.",
      patchLabel: "Usa Massimizza clic",
      patch: {
        settings: {
          biddingStrategy: "MAXIMIZE_CLICKS",
          maxCpcCap: round2(analyzeBudgetAdequacy(grill).cpcMid * 1.1),
        },
      },
    });
  }

  if (
    settings.campaignType === "PMAX" &&
    settings.urlExpansion
  ) {
    traps.push({
      id: "pmax-url-expansion",
      step: "settings",
      severity: "warning",
      title: "Espansione URL finale attiva su PMax",
      why: "Rischia di mandare traffico su pagine policy, privacy o articoli blog che non convertono.",
      patchLabel: "Disattiva Espansione URL",
      patch: { settings: { urlExpansion: false } },
    });
  }

  if (
    settings.campaignType === "SEARCH" &&
    structure.negativeKeywords.length < 5
  ) {
    traps.push({
      id: "few-negatives",
      step: "structure",
      severity: "warning",
      title: "Lista Keyword Negative troppo corta",
      why: 'Senza negative come "gratis", "lavoro", "corso" o "pdf", paghi clic di chi non vuole comprare.',
    });
  }

  if (
    settings.campaignType === "SEARCH" &&
    structure.keywords.some((k) => k.matchType === "BROAD") &&
    grill.monthlyConversionsCount < 30
  ) {
    traps.push({
      id: "broad-match-early",
      step: "structure",
      severity: "warning",
      title: "Corrispondenza generica (Broad) senza storico",
      why: "Con poche conversioni la Generica apre a ricerche vaghe. Parti con [Esatta] e \"A frase\" per controllare ogni clic.",
      patchLabel: "Converti Broad → Frase",
      patch: {
        structure: {
          keywords: structure.keywords.map((k) =>
            k.matchType === "BROAD" ? { ...k, matchType: "PHRASE" } : k
          ),
        },
      },
    });
  }

  if (
    (settings.campaignType === "DISPLAY" || settings.campaignType === "VIDEO") &&
    !structure.excludeMobileApps
  ) {
    traps.push({
      id: "mobile-apps-trap",
      step: "settings",
      severity: "critical",
      title: "App mobile / giochi non esclusi",
      why: "Sulle campagne Display/Video gran parte del budget finisce su clic accidentali dentro app gratuite e giochini.",
      patchLabel: "Escludi app mobile",
      patch: { structure: { excludeMobileApps: true } },
    });
  }

  if (
    settings.campaignType === "SHOPPING" &&
    (!structure.merchantCenterConnected || !structure.productFeedApproved)
  ) {
    traps.push({
      id: "merchant-missing",
      step: "structure",
      severity: "critical",
      title: "Merchant Center o feed prodotti non pronti",
      why: "Senza un account Google Merchant Center collegato e approvato, una campagna Shopping non può erogare.",
    });
  }

  if (settings.campaignType === "SEARCH") {
    const validHeadlines = ads.headlines.filter(
      (h) => h.trim().length > 0 && h.trim().length <= 30
    );
    if (validHeadlines.length < 8) {
      traps.push({
        id: "rsa-few-headlines",
        step: "ads",
        severity: "info",
        title: `Solo ${validHeadlines.length} titoli validi su 15`,
        why: "Almeno 10–15 titoli vari (beneficio, prova sociale, urgenza, zona) aumentano il CTR e abbassano il CPC.",
      });
    }
  }

  return traps;
}

export function computeAntiWasteScore(draft: CampaignDraft): {
  score: number;
  label: string;
  tone: "good" | "warning" | "critical";
} {
  const traps = detectTraps(draft);
  let score = 100;
  for (const trap of traps) {
    if (trap.severity === "critical") score -= 22;
    else if (trap.severity === "warning") score -= 10;
    else score -= 4;
  }
  const budgetDiag = analyzeBudgetAdequacy(draft.grill);
  if (budgetDiag.status === "critical") score -= 15;
  else if (budgetDiag.status === "warning") score -= 6;

  if (draft.tracking.enhancedConversions) score += 3;
  if (draft.tracking.consentModeV2) score += 2;
  if (draft.ads.sitelinks.length >= 2) score += 2;
  if (draft.ads.callouts.length >= 4) score += 2;

  score = Math.max(0, Math.min(100, score));
  if (score >= 85) return { score, label: "Pronta Anti-Spreco", tone: "good" };
  if (score >= 60) return { score, label: "Da rifinire", tone: "warning" };
  return { score, label: "Rischio spreco elevato", tone: "critical" };
}

export function estimateAdStrength(draft: CampaignDraft): {
  label: "Eccellente" | "Buona" | "Media" | "Scarsa";
  percent: number;
  tips: string[];
} {
  const validH = draft.ads.headlines.filter(
    (h) => h.trim().length > 0 && h.trim().length <= 30
  );
  const validD = draft.ads.descriptions.filter(
    (d) => d.trim().length > 0 && d.trim().length <= 90
  );
  const uniqueStarts = new Set(
    validH.map((h) => h.trim().toLowerCase().split(" ")[0])
  );
  const tips: string[] = [];
  let points = 0;

  if (validH.length >= 12) points += 35;
  else if (validH.length >= 8) {
    points += 24;
    tips.push("Aggiungi altri titoli fino a 12–15 per dare più combinazioni a Google.");
  } else {
    points += 10;
    tips.push("Inserisci almeno 8 titoli sotto i 30 caratteri.");
  }

  if (validD.length >= 4) points += 25;
  else if (validD.length >= 2) {
    points += 15;
    tips.push("Completa tutte e 4 le descrizioni (max 90 caratteri).");
  } else {
    tips.push("Scrivi almeno 2 descrizioni con beneficio + invito all'azione.");
  }

  if (uniqueStarts.size >= 6) points += 20;
  else tips.push("Varia l'inizio dei titoli: non ripetere sempre la stessa parola.");

  if (draft.ads.sitelinks.length >= 2 && draft.ads.callouts.length >= 3) {
    points += 15;
  } else {
    tips.push("Aggiungi almeno 2 sitelink e 3 callout per occupare più spazio in pagina.");
  }

  if (draft.ads.path1.trim().length > 0) points += 5;

  const percent = Math.min(100, points);
  if (percent >= 88) return { label: "Eccellente", percent, tips };
  if (percent >= 70) return { label: "Buona", percent, tips };
  if (percent >= 48) return { label: "Media", percent, tips };
  return { label: "Scarsa", percent, tips };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
