import type {
  AuditActionCard,
  AuditCheckInputs,
  CampaignDraft,
  SearchTermRow,
} from "@/types/campaign";
import { formatEur } from "@/lib/benchmarks";

function escapeCsvCell(value: string | number | boolean): string {
  const s = String(value ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Esporta la bozza in formato CSV compatibile con Google Ads Editor.
 * La campagna viene esportata SEMPRE in stato Paused per sicurezza.
 */
export function buildGoogleAdsEditorCsv(draft: CampaignDraft): string {
  const { settings, grill, structure, ads } = draft;
  const rows: string[][] = [];

  const headers = [
    "Campaign",
    "Campaign Daily Budget",
    "Campaign Status",
    "Campaign Type",
    "Bid Strategy Type",
    "Networks",
    "Ad Group",
    "Keyword",
    "Criterion Type",
    "Final URL",
    "Path 1",
    "Path 2",
    "Headline 1",
    "Headline 2",
    "Headline 3",
    "Headline 4",
    "Headline 5",
    "Headline 6",
    "Headline 7",
    "Headline 8",
    "Headline 9",
    "Headline 10",
    "Headline 11",
    "Headline 12",
    "Headline 13",
    "Headline 14",
    "Headline 15",
    "Description 1",
    "Description 2",
    "Description 3",
    "Description 4",
  ];
  rows.push(headers);

  const networks =
    settings.campaignType === "SEARCH"
      ? [
          "Google search",
          settings.includeSearchPartners ? "Search partners" : null,
          settings.includeDisplayNetwork ? "Display Network" : null,
        ]
          .filter(Boolean)
          .join(";")
      : settings.campaignType;

  const bidLabelMap = {
    MAXIMIZE_CLICKS: "Maximize clicks",
    MAXIMIZE_CONVERSIONS: "Maximize conversions",
    TARGET_CPA: "Target CPA",
    MAXIMIZE_CONVERSION_VALUE: "Maximize conversion value",
    TARGET_ROAS: "Target ROAS",
    MANUAL_CPC: "Manual CPC",
    TARGET_CPM: "Target CPM",
  };

  // Riga Campagna (sempre Paused!)
  const campaignRow = new Array(headers.length).fill("");
  campaignRow[0] = settings.campaignName || "Nuova Campagna Anti-Spreco";
  campaignRow[1] = grill.dailyBudget.toFixed(2);
  campaignRow[2] = "Paused";
  campaignRow[3] =
    settings.campaignType === "PMAX"
      ? "Performance Max"
      : settings.campaignType.charAt(0) +
        settings.campaignType.slice(1).toLowerCase();
  campaignRow[4] = bidLabelMap[settings.biddingStrategy] || "Maximize clicks";
  campaignRow[5] = networks;
  rows.push(campaignRow);

  // Keyword positive (Search)
  if (settings.campaignType === "SEARCH") {
    for (const kw of structure.keywords) {
      const r = new Array(headers.length).fill("");
      r[0] = settings.campaignName || "Nuova Campagna Anti-Spreco";
      r[6] = kw.adGroup || structure.adGroups[0] || "Gruppo Principale";
      r[7] = kw.text;
      r[8] =
        kw.matchType === "EXACT"
          ? "Exact"
          : kw.matchType === "PHRASE"
            ? "Phrase"
            : "Broad";
      rows.push(r);
    }

    // Keyword negative a livello campagna
    for (const neg of structure.negativeKeywords) {
      const cleaned = neg.trim();
      if (!cleaned) continue;
      const r = new Array(headers.length).fill("");
      r[0] = settings.campaignName || "Nuova Campagna Anti-Spreco";
      r[7] = cleaned;
      r[8] = "Campaign Negative Phrase";
      rows.push(r);
    }

    // Annuncio RSA
    const adRow = new Array(headers.length).fill("");
    adRow[0] = settings.campaignName || "Nuova Campagna Anti-Spreco";
    adRow[6] = structure.adGroups[0] || "Gruppo Principale";
    adRow[9] = ads.finalUrl || grill.landingUrl;
    adRow[10] = ads.path1.slice(0, 15);
    adRow[11] = ads.path2.slice(0, 15);
    for (let i = 0; i < 15; i++) {
      adRow[12 + i] = (ads.headlines[i] || "").slice(0, 30);
    }
    for (let i = 0; i < 4; i++) {
      adRow[27 + i] = (ads.descriptions[i] || "").slice(0, 90);
    }
    rows.push(adRow);
  }

  return rows.map((row) => row.map(escapeCsvCell).join(",")).join("\n");
}

function parseNumberIt(raw: string): number {
  if (!raw) return 0;
  let cleaned = raw
    .replace(/[€$£%\s]/g, "")
    .replace(/"/g, "")
    .trim();
  // Gestione formato italiano 1.234,56 vs inglese 1,234.56
  if (cleaned.includes(",") && cleaned.includes(".")) {
    if (cleaned.lastIndexOf(",") > cleaned.lastIndexOf(".")) {
      cleaned = cleaned.replace(/\./g, "").replace(",", ".");
    } else {
      cleaned = cleaned.replace(/,/g, "");
    }
  } else if (cleaned.includes(",")) {
    cleaned = cleaned.replace(",", ".");
  }
  const num = Number.parseFloat(cleaned);
  return Number.isFinite(num) ? num : 0;
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

/**
 * Analizza report CSV "Termini di ricerca" esportati da Google Ads (IT o EN).
 */
export function parseSearchTermsCsv(rawText: string): SearchTermRow[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith("#"));
  if (lines.length < 2) return [];

  // Salta eventuali 1-2 righe di intestazione report di Google Ads
  let headerIdx = 0;
  for (let i = 0; i < Math.min(4, lines.length); i++) {
    const low = lines[i].toLowerCase();
    if (
      low.includes("termine di ricerca") ||
      low.includes("search term") ||
      low.includes("cost") ||
      low.includes("costo")
    ) {
      headerIdx = i;
      break;
    }
  }

  const headerLine = lines[headerIdx];
  const delimiter = headerLine.includes("\t")
    ? "\t"
    : headerLine.split(";").length > headerLine.split(",").length
      ? ";"
      : ",";

  const cols = splitCsvLine(headerLine, delimiter).map((c) => c.toLowerCase());
  const findCol = (patterns: string[]) =>
    cols.findIndex((c) => patterns.some((p) => c.includes(p)));

  const termIdx = findCol(["termine di ricerca", "search term", "query"]);
  const campIdx = findCol(["campagna", "campaign"]);
  const clickIdx = findCol(["clic", "clicks"]);
  const impIdx = findCol(["impression", "impr"]);
  const costIdx = findCol(["costo", "cost", "spesa"]);
  const convIdx = findCol(["conversioni", "conversions", "conv"]);

  if (termIdx === -1) return [];

  const results: SearchTermRow[] = [];
  for (let i = headerIdx + 1; i < lines.length; i++) {
    const cells = splitCsvLine(lines[i], delimiter);
    const term = (cells[termIdx] || "").replace(/"/g, "").trim();
    if (!term || term.toLowerCase().startsWith("totale") || term.toLowerCase().startsWith("total")) {
      continue;
    }
    const clicks = clickIdx >= 0 ? parseNumberIt(cells[clickIdx]) : 0;
    const impressions = impIdx >= 0 ? parseNumberIt(cells[impIdx]) : 0;
    const cost = costIdx >= 0 ? parseNumberIt(cells[costIdx]) : 0;
    const conversions = convIdx >= 0 ? parseNumberIt(cells[convIdx]) : 0;
    const ctr = impressions > 0 ? Math.round((clicks / impressions) * 1000) / 10 : 0;

    results.push({
      term,
      campaign: campIdx >= 0 ? cells[campIdx] || "Campagna" : "Campagna",
      clicks,
      impressions,
      cost,
      conversions,
      ctr,
    });
  }

  return results.sort((a, b) => b.cost - a.cost);
}

export const DEMO_SEARCH_TERMS_CSV = `Termine di ricerca,Campagna,Impressioni,Clic,Costo,Conversioni
riparazione caldaia milano,Search Caldaie Milano,420,46,98.40,6
assistenza caldaia urgente,Search Caldaie Milano,310,34,79.90,4
corso manutentore caldaia gratis,Search Caldaie Milano,290,28,54.60,0
manuale pdf caldaia vaillant,Search Caldaie Milano,380,31,49.20,0
lavoro idraulico milano subito,Search Caldaie Milano,210,19,43.70,0
caldaia usata subito it,Search Caldaie Milano,195,21,36.10,0
preventivo sostituzione caldaia,Search Caldaie Milano,180,22,52.80,3
errori e28 caldaia come risolvere fai da te,Search Caldaie Milano,340,26,38.50,0`;

export function buildAuditActionCards(
  inputs: AuditCheckInputs,
  terms: SearchTermRow[]
): AuditActionCard[] {
  const cards: AuditActionCard[] = [];

  if (inputs.displayNetworkOnSearch) {
    cards.push({
      id: "audit-display-trap",
      severity: "critical",
      category: "Impostazioni Rete",
      title: "Disattiva Rete Display dalla campagna Search",
      before: "Rete Display inclusa (default Google)",
      after: "Solo Rete di Ricerca Google",
      why: "Sposta parte del budget su siti e app con intenzione quasi nulla e clic accidentali.",
    });
  }

  if (inputs.geoPresenceOrInterest) {
    cards.push({
      id: "audit-geo-trap",
      severity: "critical",
      category: "Geografia",
      title: 'Cambia target località da "Presenza o interesse" a "Presenza"',
      before: "Presenza o interesse",
      after: "Solo persone che si trovano nelle località target",
      why: "Evita di pagare clic provenienti da altre regioni o dall'estero fuori dalla tua area servita.",
    });
  }

  if (inputs.searchPartnersUnmonitored) {
    cards.push({
      id: "audit-partners",
      severity: "warning",
      category: "Impostazioni Rete",
      title: "Valuta lo spegnimento dei Partner di ricerca",
      before: "Partner di ricerca attivi senza verifica",
      after: "Partner disattivati (focus solo su Google.it)",
      why: "Su campagne sotto i 50 €/giorno i partner spesso abbassano la qualità dei contatti.",
    });
  }

  // Termini che bruciano budget senza conversioni
  const wastingTerms = terms.filter((t) => t.conversions === 0 && t.cost >= 12);
  if (wastingTerms.length > 0) {
    const wastedSum = wastingTerms.reduce((acc, t) => acc + t.cost, 0);
    const negSuggestions = extractNegativeTokens(wastingTerms);
    cards.push({
      id: "audit-wasting-terms",
      severity: "critical",
      category: "Termini di ricerca",
      title: `Blocca ${wastingTerms.length} ricerche senza conversioni (${formatEur(wastedSum)} sprecati)`,
      before: `${wastingTerms.length} query improduttive attive`,
      after: `Aggiungi negative: ${negSuggestions.slice(0, 6).join(", ")}`,
      why: "Queste ricerche consumano budget senza generare richieste. Inserendole come keyword negative liberi subito budget.",
      copyPayload: negSuggestions.map((t) => `"${t}"`).join("\n"),
      copyLabel: "Copia negative",
    });
  }

  if (inputs.lowAdStrengthCount > 0) {
    cards.push({
      id: "audit-ad-strength",
      severity: "warning",
      category: "Annunci RSA",
      title: `Riscrivi ${inputs.lowAdStrengthCount} annunci con efficacia Scarsa/Media`,
      before: `${inputs.lowAdStrengthCount} annunci sotto la sufficienza`,
      after: "12–15 titoli vari + 4 descrizioni con benefit e CTA",
      why: "Annunci più pertinenti alzano il CTR e riducono il costo per clic medio.",
    });
  }

  if (inputs.avgQualityScore > 0 && inputs.avgQualityScore < 6) {
    cards.push({
      id: "audit-qs",
      severity: "warning",
      category: "Punteggio Qualità",
      title: `Punteggio qualità basso (${inputs.avgQualityScore}/10)`,
      before: `Media account ${inputs.avgQualityScore}/10`,
      after: "Allinea keyword → titolo annuncio → H1 landing page",
      why: "Ogni punto di Quality Score guadagnato riduce il CPC pagato nelle aste Google.",
    });
  }

  if (inputs.avgCpc > 0 && inputs.dailyBudget > 0) {
    const clicksDay = inputs.dailyBudget / inputs.avgCpc;
    if (clicksDay < 6) {
      cards.push({
        id: "audit-budget-low",
        severity: "warning",
        category: "Budget",
        title: `Budget disperso (${clicksDay.toFixed(1)} clic/giorno)`,
        before: `${formatEur(inputs.dailyBudget)}/giorno su CPC ${formatEur(inputs.avgCpc)}`,
        after: "Concentra su 1 solo gruppo di annunci o alza a 10 clic/giorno",
        why: "Con meno di 6 clic al giorno la campagna non riesce ad uscire dalla fase di apprendimento.",
      });
    }
  }

  if (inputs.totalSpend > 100 && inputs.totalConversions === 0) {
    cards.push({
      id: "audit-zero-conv",
      severity: "critical",
      category: "Conversioni & Landing",
      title: "Spesa rilevante con zero conversioni registrate",
      before: `${formatEur(inputs.totalSpend)} spesi → 0 conversioni`,
      after: "Verifica subito il tag di conversione e la velocità/chiarezza della landing",
      why: "Prima di aumentare il budget assicurati che il tracciamento funzioni e che il bottone/form sia visibile subito da smartphone.",
    });
  }

  if (cards.length === 0) {
    cards.push({
      id: "audit-clean",
      severity: "good",
      category: "Stato Account",
      title: "Struttura solida, nessuna trappola evidente",
      before: "Controllo completato",
      after: "Passa a test A/B annunci e revisione settimanale termini di ricerca",
      why: "Continua a controllare i termini di ricerca ogni 7 giorni per mantenere pulito il traffico.",
    });
  }

  return cards;
}

function extractNegativeTokens(wasting: SearchTermRow[]): string[] {
  const knownNoise = [
    "gratis",
    "gratuito",
    "free",
    "pdf",
    "manuale",
    "corso",
    "lavoro",
    "stipendio",
    "curriculum",
    "usata",
    "usato",
    "subito",
    "fai da te",
    "come risolvere",
    "tutorial",
    "youtube",
    "forum",
  ];
  const found = new Set<string>();
  for (const row of wasting) {
    const low = row.term.toLowerCase();
    for (const token of knownNoise) {
      if (low.includes(token)) found.add(token);
    }
  }
  if (found.size === 0) {
    for (const row of wasting.slice(0, 6)) {
      found.add(row.term.toLowerCase());
    }
  }
  return Array.from(found);
}
