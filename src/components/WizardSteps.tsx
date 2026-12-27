"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  ExternalLink,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import type {
  BiddingStrategy,
  CampaignDraft,
  CampaignPatch,
  CampaignType,
  KeywordMatchType,
  WizardStepId,
} from "@/types/campaign";
import {
  analyzeBudgetAdequacy,
  computeAntiWasteScore,
  detectTraps,
  estimateAdStrength,
  formatEur,
} from "@/lib/benchmarks";
import {
  generateStarterKeywords,
  generateStarterNegatives,
  generateStarterRsa,
} from "@/lib/specialistEngine";
import { buildGoogleAdsEditorCsv } from "@/lib/googleAdsCsv";
import { CopyButton } from "@/components/CopyButton";

interface WizardStepsProps {
  step: Exclude<WizardStepId, "grill">;
  draft: CampaignDraft;
  onUpdateDraft: (updater: (prev: CampaignDraft) => CampaignDraft) => void;
  onApplyPatch: (patch: CampaignPatch, label: string) => void;
  onNavigate: (step: WizardStepId) => void;
  onLogApplied: (action: string, after: string) => void;
}

const CAMPAIGN_TYPES: { id: CampaignType; title: string; desc: string }[] = [
  { id: "SEARCH", title: "Search", desc: "Chi cerca già il tuo servizio ora." },
  { id: "PMAX", title: "Performance Max", desc: "Multi-canale AI con storico." },
  { id: "SHOPPING", title: "Shopping", desc: "Prodotti con foto e prezzo." },
  { id: "DISPLAY", title: "Display", desc: "Banner visivi / Remarketing." },
  { id: "VIDEO", title: "Video", desc: "YouTube / Shorts / Copertura." },
];

const BIDDING_OPTIONS: { id: BiddingStrategy; label: string; hint: string }[] = [
  {
    id: "MAXIMIZE_CLICKS",
    label: "Massimizza clic (con CPC max)",
    hint: "Scelta più sicura per partire senza storico.",
  },
  {
    id: "MAXIMIZE_CONVERSIONS",
    label: "Massimizza conversioni",
    hint: "Consigliato dopo almeno 15–30 conversioni/mese.",
  },
  {
    id: "TARGET_CPA",
    label: "CPA target",
    hint: "Richiede storico stabile per non bloccare le aste.",
  },
  {
    id: "MAXIMIZE_CONVERSION_VALUE",
    label: "Massimizza valore conversioni",
    hint: "Per e-commerce con valori d'ordine dinamici.",
  },
  {
    id: "TARGET_ROAS",
    label: "ROAS target",
    hint: "Richiede 30+ vendite/mese tracciate.",
  },
  {
    id: "MANUAL_CPC",
    label: "CPC manuale",
    hint: "Controllo totale da esperto su ogni keyword.",
  },
  {
    id: "TARGET_CPM",
    label: "CPM target",
    hint: "Solo per campagne Video / Notorietà.",
  },
];

const ORDERED_STEPS: WizardStepId[] = [
  "grill",
  "tracking",
  "bidding",
  "settings",
  "structure",
  "ads",
  "launch",
];

function getPrevNext(step: WizardStepId) {
  const idx = ORDERED_STEPS.indexOf(step);
  return {
    prev: idx > 0 ? ORDERED_STEPS[idx - 1] : null,
    next: idx < ORDERED_STEPS.length - 1 ? ORDERED_STEPS[idx + 1] : null,
  };
}

export function WizardSteps({
  step,
  draft,
  onUpdateDraft,
  onApplyPatch,
  onNavigate,
  onLogApplied,
}: WizardStepsProps) {
  const [newKwText, setNewKwText] = useState("");
  const [newKwMatch, setNewKwMatch] = useState<KeywordMatchType>("PHRASE");
  const [newNegText, setNewNegText] = useState("");
  const [exportSuccess, setExportSuccess] = useState(false);

  const diag = useMemo(() => analyzeBudgetAdequacy(draft.grill), [draft.grill]);
  const traps = useMemo(() => detectTraps(draft), [draft]);
  const scoreInfo = useMemo(() => computeAntiWasteScore(draft), [draft]);
  const adStrength = useMemo(() => estimateAdStrength(draft), [draft]);
  const { prev, next } = getPrevNext(step);

  const googleAdsSnippet = `<!-- Google tag (gtag.js) — esempio da sostituire con il tuo ID AW-XXXXXXXXX -->
<script async src="https://www.googletagmanager.com/gtag/js?id=AW-XXXXXXXXX"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', 'AW-XXXXXXXXX');
</script>`;

  function handleDownloadCsv() {
    const csv = buildGoogleAdsEditorCsv(draft);
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const safeName = (draft.settings.campaignName || "campagna-google-ads")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");
    link.download = `${safeName}-paused.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setExportSuccess(true);
    onLogApplied("Export CSV Google Ads Editor", "Stato Paused obbligatorio");
    window.setTimeout(() => setExportSuccess(false), 3000);
  }

  function addKeyword() {
    const cleaned = newKwText.trim().toLowerCase();
    if (!cleaned) return;
    onUpdateDraft((d) => ({
      ...d,
      structure: {
        ...d.structure,
        keywords: [
          ...d.structure.keywords,
          {
            id: `kw-${Date.now()}`,
            text: cleaned,
            matchType: newKwMatch,
            adGroup: d.structure.adGroups[0] || "Gruppo Principale",
          },
        ],
      },
    }));
    setNewKwText("");
  }

  function addNegative() {
    const cleaned = newNegText.trim().toLowerCase();
    if (!cleaned) return;
    onUpdateDraft((d) => ({
      ...d,
      structure: {
        ...d.structure,
        negativeKeywords: Array.from(
          new Set([...d.structure.negativeKeywords, cleaned])
        ),
      },
    }));
    setNewNegText("");
  }

  const formattedKeywordsBlock = draft.structure.keywords
    .map((k) =>
      k.matchType === "EXACT"
        ? `[${k.text}]`
        : k.matchType === "PHRASE"
          ? `"${k.text}"`
          : k.text
    )
    .join("\n");

  const formattedNegativesBlock = draft.structure.negativeKeywords
    .map((n) => `"${n}"`)
    .join("\n");

  const fullSummaryBlueprint = `CAMPAGNA (CREA IN STATO PAUSED)
Nome: ${draft.settings.campaignName}
Tipo: ${draft.settings.campaignType}
Budget giornaliero: ${formatEur(draft.grill.dailyBudget)}/giorno
Offerta: ${draft.settings.biddingStrategy}${draft.settings.biddingStrategy === "MAXIMIZE_CLICKS" ? ` (CPC max ${formatEur(draft.settings.maxCpcCap)})` : ""}
Reti: ${draft.settings.campaignType === "SEARCH" ? `Solo Google Search (Display: ${draft.settings.includeDisplayNetwork ? "ON ⚠️" : "OFF"}, Partner: ${draft.settings.includeSearchPartners ? "ON" : "OFF"})` : draft.settings.campaignType}
Geografia: ${draft.grill.geoLocationsText} — Opzione: ${draft.settings.geoOption}
Orari: ${draft.settings.scheduleNote}

KEYWORD (${draft.structure.keywords.length}):
${formattedKeywordsBlock}

NEGATIVE (${draft.structure.negativeKeywords.length}):
${formattedNegativesBlock}

TITOLI RSA (${draft.ads.headlines.filter(Boolean).length}):
${draft.ads.headlines.filter(Boolean).join("\n")}

DESCRIZIONI RSA (${draft.ads.descriptions.filter(Boolean).length}):
${draft.ads.descriptions.filter(Boolean).join("\n")}`;

  return (
    <div>
      {/* STEP 1 — TRACKING */}
      {step === "tracking" && (
        <>
          <div className="workspace-header">
            <div>
              <h1 className="page-title">Step 1 · Tracking Conversioni & Salute Account</h1>
              <p className="page-subtitle">
                Prima di spendere il primo euro su Google Ads, verifica che ogni richiesta o
                vendita sia misurata correttamente.
              </p>
            </div>
            <span
              className={`badge ${
                draft.tracking.hasPrimaryConversion ? "badge-good" : "badge-crit"
              }`}
            >
              {draft.tracking.hasPrimaryConversion ? "Tracking OK" : "Azione richiesta"}
            </span>
          </div>

          <div className="card">
            <h2 className="section-title">Checklist obbligatoria pre-campagna</h2>

            <label
              className={`toggle-item ${draft.tracking.hasGa4OrGtag ? "safe" : ""}`}
            >
              <div>
                <div style={{ fontWeight: 600, fontSize: 13 }}>
                  Google Tag (gtag.js) o Google Tag Manager installato
                </div>
                <div className="helper-note">
                  Controlla su Google Ads → Obiettivi → Impostazioni → Diagnostica tag.
                </div>
              </div>
              <span className="toggle-switch">
                <input
                  type="checkbox"
                  checked={draft.tracking.hasGa4OrGtag}
                  onChange={(e) =>
                    onUpdateDraft((d) => ({
                      ...d,
                      tracking: { ...d.tracking, hasGa4OrGtag: e.target.checked },
                    }))
                  }
                />
                <span className="toggle-track">
                  <span className="toggle-thumb" />
                </span>
              </span>
            </label>

            <label
              className={`toggle-item ${draft.tracking.hasPrimaryConversion ? "safe" : "trap"}`}
            >
              <div>
                <div style={{ fontWeight: 600, fontSize: 13 }}>
                  Almeno 1 azione di conversione &ldquo;Primaria&rdquo; attiva
                </div>
                <div className="helper-note">
                  Es. Invio modulo, Clic su telefono/WhatsApp o Acquisto confermato.
                </div>
              </div>
              <span className="toggle-switch">
                <input
                  id="chk-primary-conv"
                  type="checkbox"
                  checked={draft.tracking.hasPrimaryConversion}
                  onChange={(e) =>
                    onUpdateDraft((d) => ({
                      ...d,
                      tracking: {
                        ...d.tracking,
                        hasPrimaryConversion: e.target.checked,
                      },
                    }))
                  }
                />
                <span className="toggle-track">
                  <span className="toggle-thumb" />
                </span>
              </span>
            </label>

            <label className={`toggle-item ${draft.tracking.enhancedConversions ? "safe" : ""}`}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 13 }}>
                  Conversioni avanzate attive (Enhanced Conversions)
                </div>
                <div className="helper-note">
                  Recupera conversioni perse per i blocchi cookie e migliora lo Smart Bidding.
                </div>
              </div>
              <span className="toggle-switch">
                <input
                  type="checkbox"
                  checked={draft.tracking.enhancedConversions}
                  onChange={(e) =>
                    onUpdateDraft((d) => ({
                      ...d,
                      tracking: {
                        ...d.tracking,
                        enhancedConversions: e.target.checked,
                      },
                    }))
                  }
                />
                <span className="toggle-track">
                  <span className="toggle-thumb" />
                </span>
              </span>
            </label>

            <label className={`toggle-item ${draft.tracking.consentModeV2 ? "safe" : ""}`}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 13 }}>
                  Consent Mode v2 attivo sul banner cookie (UE / Italia)
                </div>
                <div className="helper-note">
                  Obbligatorio in Europa per misurare e fare remarketing senza perdere segnali.
                </div>
              </div>
              <span className="toggle-switch">
                <input
                  type="checkbox"
                  checked={draft.tracking.consentModeV2}
                  onChange={(e) =>
                    onUpdateDraft((d) => ({
                      ...d,
                      tracking: { ...d.tracking, consentModeV2: e.target.checked },
                    }))
                  }
                />
                <span className="toggle-track">
                  <span className="toggle-thumb" />
                </span>
              </span>
            </label>

            <div className="field-row" style={{ marginTop: 12 }}>
              <div className="field" style={{ marginBottom: 0 }}>
                <label className="label" htmlFor="conv-action-name">
                  Nome azione primaria su Google Ads
                </label>
                <input
                  id="conv-action-name"
                  className="input"
                  value={draft.tracking.primaryActionName}
                  onChange={(e) =>
                    onUpdateDraft((d) => ({
                      ...d,
                      tracking: { ...d.tracking, primaryActionName: e.target.value },
                    }))
                  }
                />
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label className="label" htmlFor="conv-val-type">
                  Valore conversione
                </label>
                <select
                  id="conv-val-type"
                  className="select"
                  value={draft.tracking.conversionValueType}
                  onChange={(e) =>
                    onUpdateDraft((d) => ({
                      ...d,
                      tracking: {
                        ...d.tracking,
                        conversionValueType: e.target.value as
                          | "fixed"
                          | "dynamic"
                          | "none",
                      },
                    }))
                  }
                >
                  <option value="fixed">Valore fisso stimato (Lead)</option>
                  <option value="dynamic">Valore dinamico ordine (E-commerce)</option>
                  <option value="none">Nessun valore</option>
                </select>
              </div>
            </div>
          </div>

          <div className="card card-compact">
            <div className="card-header" style={{ marginBottom: 8 }}>
              <span style={{ fontWeight: 700, fontSize: 13 }}>
                Snippet esempio Google Tag (da inserire nell&apos;&lt;head&gt;)
              </span>
              <CopyButton value={googleAdsSnippet} label="Copia codice" />
            </div>
            <pre className="code-block" style={{ margin: 0 }}>
              {googleAdsSnippet}
            </pre>
          </div>
        </>
      )}

      {/* STEP 2 — BIDDING & TYPE */}
      {step === "bidding" && (
        <>
          <div className="workspace-header">
            <div>
              <h1 className="page-title">Step 2 · Tipo Campagna, Budget & Offerta</h1>
              <p className="page-subtitle">
                Scegli la struttura più adatta ai tuoi dati attuali per non sovraccaricare
                l&apos;algoritmo.
              </p>
            </div>
            <span className="badge badge-blue">
              Consigliata: {diag.recommendedCampaignType}
            </span>
          </div>

          <div className="card">
            <div className="field">
              <div className="label-row">
                <label className="label" htmlFor="camp-name">
                  Nome campagna (chiaro e leggibile)
                </label>
                <CopyButton value={draft.settings.campaignName} />
              </div>
              <input
                id="camp-name"
                className="input"
                value={draft.settings.campaignName}
                onChange={(e) =>
                  onUpdateDraft((d) => ({
                    ...d,
                    settings: { ...d.settings, campaignName: e.target.value },
                  }))
                }
              />
            </div>

            <div className="field">
              <span className="label" style={{ display: "block", marginBottom: 6 }}>
                Tipologia di campagna Google Ads
              </span>
              <div className="choice-grid-5">
                {CAMPAIGN_TYPES.map((ct) => (
                  <button
                    key={ct.id}
                    id={`btn-type-${ct.id.toLowerCase()}`}
                    type="button"
                    className={`choice-card ${
                      draft.settings.campaignType === ct.id ? "selected" : ""
                    }`}
                    onClick={() =>
                      onUpdateDraft((d) => ({
                        ...d,
                        settings: {
                          ...d.settings,
                          campaignType: ct.id,
                          campaignName: `${ct.title} — ${d.grill.productService || "Servizi"} | Anti-Spreco`,
                        },
                      }))
                    }
                  >
                    <span className="choice-card-title">{ct.title}</span>
                    <span className="choice-card-desc">{ct.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="field-row">
              <div className="field" style={{ marginBottom: 0 }}>
                <div className="label-row">
                  <label className="label" htmlFor="bid-budget">
                    Budget giornaliero (€)
                  </label>
                  <CopyButton value={String(draft.grill.dailyBudget)} />
                </div>
                <input
                  id="bid-budget"
                  className="input"
                  type="number"
                  min={1}
                  value={draft.grill.dailyBudget}
                  onChange={(e) =>
                    onUpdateDraft((d) => ({
                      ...d,
                      grill: {
                        ...d.grill,
                        dailyBudget: Math.max(1, Number(e.target.value)),
                      },
                    }))
                  }
                />
                <div className="label-hint">
                  ~{diag.estimatedDailyClicks} clic/g stimati (CPC medio{" "}
                  {formatEur(diag.cpcMid)})
                </div>
              </div>

              <div className="field" style={{ marginBottom: 0 }}>
                <label className="label" htmlFor="bid-strategy">
                  Strategia di offerta
                </label>
                <select
                  id="bid-strategy"
                  className="select"
                  value={draft.settings.biddingStrategy}
                  onChange={(e) =>
                    onUpdateDraft((d) => ({
                      ...d,
                      settings: {
                        ...d.settings,
                        biddingStrategy: e.target.value as BiddingStrategy,
                      },
                    }))
                  }
                >
                  {BIDDING_OPTIONS.map((bo) => (
                    <option key={bo.id} value={bo.id}>
                      {bo.label}
                    </option>
                  ))}
                </select>
                <div className="label-hint">
                  {
                    BIDDING_OPTIONS.find((b) => b.id === draft.settings.biddingStrategy)
                      ?.hint
                  }
                </div>
              </div>
            </div>

            {draft.settings.biddingStrategy === "MAXIMIZE_CLICKS" && (
              <div className="field" style={{ marginTop: 12, marginBottom: 0 }}>
                <div className="label-row">
                  <label className="label" htmlFor="bid-max-cpc">
                    Limite massimo CPC (€) — protezione anti-picco
                  </label>
                  <CopyButton value={String(draft.settings.maxCpcCap)} />
                </div>
                <input
                  id="bid-max-cpc"
                  className="input"
                  type="number"
                  min={0.1}
                  step={0.1}
                  value={draft.settings.maxCpcCap}
                  onChange={(e) =>
                    onUpdateDraft((d) => ({
                      ...d,
                      settings: {
                        ...d.settings,
                        maxCpcCap: Math.max(0.1, Number(e.target.value)),
                      },
                    }))
                  }
                />
                <div className="label-hint">
                  Consigliato: circa +15% sul CPC medio stimato ({formatEur(diag.cpcMid * 1.15)}).
                </div>
              </div>
            )}

            {draft.settings.biddingStrategy === "TARGET_CPA" && (
              <div className="field" style={{ marginTop: 12, marginBottom: 0 }}>
                <label className="label" htmlFor="bid-tcpa">
                  CPA target (€ per contatto/vendita)
                </label>
                <input
                  id="bid-tcpa"
                  className="input"
                  type="number"
                  min={1}
                  value={draft.settings.targetCpa}
                  onChange={(e) =>
                    onUpdateDraft((d) => ({
                      ...d,
                      settings: { ...d.settings, targetCpa: Number(e.target.value) },
                    }))
                  }
                />
              </div>
            )}

            {draft.settings.biddingStrategy === "TARGET_ROAS" && (
              <div className="field" style={{ marginTop: 12, marginBottom: 0 }}>
                <label className="label" htmlFor="bid-troas">
                  ROAS target (%) — es. 350% = 3,5€ ricavi per 1€ speso
                </label>
                <input
                  id="bid-troas"
                  className="input"
                  type="number"
                  min={50}
                  step={10}
                  value={draft.settings.targetRoas}
                  onChange={(e) =>
                    onUpdateDraft((d) => ({
                      ...d,
                      settings: { ...d.settings, targetRoas: Number(e.target.value) },
                    }))
                  }
                />
              </div>
            )}
          </div>
        </>
      )}

      {/* STEP 3 — ANTI-SPRECO SETTINGS */}
      {step === "settings" && (
        <>
          <div className="workspace-header">
            <div>
              <h1 className="page-title">Step 3 · Impostazioni Anti-Spreco</h1>
              <p className="page-subtitle">
                Qui Google attiva di default le opzioni che fanno sprecare più budget. Spegnile
                una per una (o in 1 clic dal Copilot a destra).
              </p>
            </div>
            <span
              className={`badge ${
                traps.filter((t) => t.step === "settings").length > 0
                  ? "badge-crit"
                  : "badge-good"
              }`}
            >
              {traps.filter((t) => t.step === "settings").length} trappole attive
            </span>
          </div>

          <div className="card">
            <h2 className="section-title">Reti & Località (le trappole più costose)</h2>

            {draft.settings.campaignType === "SEARCH" && (
              <>
                <label
                  className={`toggle-item ${
                    draft.settings.includeDisplayNetwork ? "trap" : "safe"
                  }`}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13 }}>
                      Rete Display inclusa nella Search{" "}
                      {draft.settings.includeDisplayNetwork && (
                        <span className="badge badge-crit">TRAPPOLA DEFAULT</span>
                      )}
                    </div>
                    <div className="helper-note">
                      In Google Ads → Reti: togli la spunta da &ldquo;Includi Rete Display di Google&rdquo;.
                    </div>
                  </div>
                  <span className="toggle-switch danger">
                    <input
                      id="toggle-display-network"
                      type="checkbox"
                      checked={draft.settings.includeDisplayNetwork}
                      onChange={(e) =>
                        onUpdateDraft((d) => ({
                          ...d,
                          settings: {
                            ...d.settings,
                            includeDisplayNetwork: e.target.checked,
                          },
                        }))
                      }
                    />
                    <span className="toggle-track">
                      <span className="toggle-thumb" />
                    </span>
                  </span>
                </label>

                <label
                  className={`toggle-item ${
                    draft.settings.includeSearchPartners ? "trap" : "safe"
                  }`}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13 }}>
                      Partner di ricerca Google
                    </div>
                    <div className="helper-note">
                      Consigliato OFF quando lanci una nuova campagna per restare su Google.it puro.
                    </div>
                  </div>
                  <span className="toggle-switch danger">
                    <input
                      id="toggle-search-partners"
                      type="checkbox"
                      checked={draft.settings.includeSearchPartners}
                      onChange={(e) =>
                        onUpdateDraft((d) => ({
                          ...d,
                          settings: {
                            ...d.settings,
                            includeSearchPartners: e.target.checked,
                          },
                        }))
                      }
                    />
                    <span className="toggle-track">
                      <span className="toggle-thumb" />
                    </span>
                  </span>
                </label>
              </>
            )}

            {draft.settings.campaignType === "PMAX" && (
              <label
                className={`toggle-item ${
                  draft.settings.urlExpansion ? "trap" : "safe"
                }`}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>
                    Espansione URL finale (PMax)
                  </div>
                  <div className="helper-note">
                    Disattivala per evitare traffico su privacy policy, blog o pagine che non vendono.
                  </div>
                </div>
                <span className="toggle-switch danger">
                  <input
                    type="checkbox"
                    checked={draft.settings.urlExpansion}
                    onChange={(e) =>
                      onUpdateDraft((d) => ({
                        ...d,
                        settings: { ...d.settings, urlExpansion: e.target.checked },
                      }))
                    }
                  />
                  <span className="toggle-track">
                    <span className="toggle-thumb" />
                  </span>
                </span>
              </label>
            )}

            <div className="field" style={{ marginTop: 10 }}>
              <span className="label" style={{ display: "block", marginBottom: 6 }}>
                Opzioni località (in Google Ads → Località → Opzioni località)
              </span>
              <div className="choice-grid">
                <button
                  id="btn-geo-presence"
                  type="button"
                  className={`choice-card ${
                    draft.settings.geoOption === "PRESENCE" ? "selected" : ""
                  }`}
                  onClick={() =>
                    onUpdateDraft((d) => ({
                      ...d,
                      settings: { ...d.settings, geoOption: "PRESENCE" },
                    }))
                  }
                >
                  <span className="choice-card-title">
                    Presenza (Consigliata ✓)
                  </span>
                  <span className="choice-card-desc">
                    Solo persone che si trovano fisicamente nella tua zona.
                  </span>
                </button>
                <button
                  id="btn-geo-interest"
                  type="button"
                  className={`choice-card ${
                    draft.settings.geoOption === "PRESENCE_OR_INTEREST"
                      ? "selected"
                      : ""
                  }`}
                  onClick={() =>
                    onUpdateDraft((d) => ({
                      ...d,
                      settings: {
                        ...d.settings,
                        geoOption: "PRESENCE_OR_INTEREST",
                      },
                    }))
                  }
                >
                  <span className="choice-card-title">
                    Presenza o interesse ⚠️
                  </span>
                  <span className="choice-card-desc">
                    Default rischioso: attira anche clic da fuori regione o estero.
                  </span>
                </button>
              </div>
            </div>

            <div className="field-row">
              <div className="field" style={{ marginBottom: 0 }}>
                <label className="label" htmlFor="set-schedule">
                  Pianificazione oraria
                </label>
                <select
                  id="set-schedule"
                  className="select"
                  value={draft.settings.schedulePreset}
                  onChange={(e) => {
                    const preset = e.target.value as CampaignDraft["settings"]["schedulePreset"];
                    const map = {
                      all_day: "Tutti i giorni 00:00–24:00 (E-commerce / Form H24)",
                      business_hours: "Lun–Sab 08:00–20:00 (Chiamate / Preventivi)",
                      extended_day: "Tutti i giorni 07:30–22:30",
                      custom: draft.settings.scheduleNote,
                    };
                    onUpdateDraft((d) => ({
                      ...d,
                      settings: {
                        ...d.settings,
                        schedulePreset: preset,
                        scheduleNote: map[preset],
                      },
                    }));
                  }}
                >
                  <option value="business_hours">Orari ufficio (Lun–Sab 08–20)</option>
                  <option value="extended_day">Esteso (07:30–22:30)</option>
                  <option value="all_day">H24 tutti i giorni</option>
                  <option value="custom">Personalizzato</option>
                </select>
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label className="label" htmlFor="set-lang">
                  Lingua target
                </label>
                <input
                  id="set-lang"
                  className="input"
                  value={draft.settings.languages.join(", ")}
                  onChange={(e) =>
                    onUpdateDraft((d) => ({
                      ...d,
                      settings: {
                        ...d.settings,
                        languages: e.target.value
                          .split(",")
                          .map((s) => s.trim())
                          .filter(Boolean),
                      },
                    }))
                  }
                />
              </div>
            </div>

            {(draft.settings.campaignType === "DISPLAY" ||
              draft.settings.campaignType === "VIDEO") && (
              <div className="field" style={{ marginTop: 12, marginBottom: 0 }}>
                <label className="label" htmlFor="set-freq">
                  Limite frequenza giornaliero (impression per utente)
                </label>
                <input
                  id="set-freq"
                  className="input"
                  type="number"
                  min={1}
                  max={20}
                  value={draft.settings.frequencyCapPerDay}
                  onChange={(e) =>
                    onUpdateDraft((d) => ({
                      ...d,
                      settings: {
                        ...d.settings,
                        frequencyCapPerDay: Math.max(1, Number(e.target.value)),
                      },
                    }))
                  }
                />
                <div className="label-hint">
                  Consigliato: 3–4 impression/giorno per non infastidire e non bruciare budget.
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* STEP 4 — STRUCTURE (ADAPTED BY CAMPAIGN TYPE) */}
      {step === "structure" && (
        <>
          <div className="workspace-header">
            <div>
              <h1 className="page-title">
                Step 4 · Struttura {draft.settings.campaignType}
              </h1>
              <p className="page-subtitle">
                Costruisci il cuore della campagna: ogni elemento ha il pulsante Copia per
                incollarlo rapidamente in Google Ads.
              </p>
            </div>
            {draft.settings.campaignType === "SEARCH" && (
              <button
                id="btn-gen-kw-pack"
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() =>
                  onApplyPatch(
                    {
                      structure: {
                        keywords: generateStarterKeywords(draft),
                        negativeKeywords: generateStarterNegatives(
                          draft.grill.sector
                        ),
                      },
                    },
                    "Pacchetto Keyword + Negative generato"
                  )
                }
              >
                <Sparkles size={13} />
                <span>Genera starter pack</span>
              </button>
            )}
          </div>

          {draft.settings.campaignType === "SEARCH" && (
            <>
              <div className="card">
                <div className="card-header">
                  <span style={{ fontWeight: 700, fontSize: 13.5 }}>
                    Parole chiave positive ({draft.structure.keywords.length})
                  </span>
                  <CopyButton
                    value={formattedKeywordsBlock}
                    label="Copia tutte"
                    size="sm"
                  />
                </div>

                <div
                  style={{
                    display: "flex",
                    gap: 8,
                    marginBottom: 12,
                    flexWrap: "wrap",
                  }}
                >
                  <input
                    id="input-new-kw"
                    className="input"
                    style={{ flex: 1, minWidth: 160 }}
                    placeholder="Es. riparazione caldaia milano"
                    value={newKwText}
                    onChange={(e) => setNewKwText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addKeyword();
                      }
                    }}
                  />
                  <select
                    className="select"
                    style={{ width: 130 }}
                    value={newKwMatch}
                    onChange={(e) =>
                      setNewKwMatch(e.target.value as KeywordMatchType)
                    }
                  >
                    <option value="EXACT">[Esatta]</option>
                    <option value="PHRASE">&ldquo;A frase&rdquo;</option>
                    <option value="BROAD">Generica</option>
                  </select>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={addKeyword}
                  >
                    <Plus size={14} />
                    <span>Aggiungi</span>
                  </button>
                </div>

                <div className="chip-list">
                  {draft.structure.keywords.map((kw) => {
                    const formatted =
                      kw.matchType === "EXACT"
                        ? `[${kw.text}]`
                        : kw.matchType === "PHRASE"
                          ? `"${kw.text}"`
                          : kw.text;
                    return (
                      <span
                        key={kw.id}
                        className={`chip mono ${
                          kw.matchType === "BROAD" ? "badge-warn" : ""
                        }`}
                      >
                        <span>{formatted}</span>
                        <button
                          type="button"
                          className="chip-remove"
                          aria-label={`Rimuovi ${kw.text}`}
                          onClick={() =>
                            onUpdateDraft((d) => ({
                              ...d,
                              structure: {
                                ...d.structure,
                                keywords: d.structure.keywords.filter(
                                  (k) => k.id !== kw.id
                                ),
                              },
                            }))
                          }
                        >
                          <Trash2 size={12} />
                        </button>
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="card">
                <div className="card-header">
                  <span style={{ fontWeight: 700, fontSize: 13.5 }}>
                    Keyword Negative Anti-Spreco ({draft.structure.negativeKeywords.length})
                  </span>
                  <CopyButton
                    value={formattedNegativesBlock}
                    label="Copia lista negative"
                    size="sm"
                  />
                </div>
                <p className="helper-note" style={{ margin: "0 0 10px" }}>
                  Incollale in Google Ads → Parole chiave → Parole chiave escluse (livello
                  campagna).
                </p>

                <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
                  <input
                    className="input"
                    placeholder="Es. gratis, lavoro, usato, corso"
                    value={newNegText}
                    onChange={(e) => setNewNegText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addNegative();
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={addNegative}
                  >
                    <Plus size={14} />
                    <span>Escludi</span>
                  </button>
                </div>

                <div className="chip-list">
                  {draft.structure.negativeKeywords.map((neg) => (
                    <span key={neg} className="chip mono">
                      <span>− &ldquo;{neg}&rdquo;</span>
                      <button
                        type="button"
                        className="chip-remove"
                        aria-label={`Rimuovi negativa ${neg}`}
                        onClick={() =>
                          onUpdateDraft((d) => ({
                            ...d,
                            structure: {
                              ...d.structure,
                              negativeKeywords: d.structure.negativeKeywords.filter(
                                (n) => n !== neg
                              ),
                            },
                          }))
                        }
                      >
                        <Trash2 size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </>
          )}

          {draft.settings.campaignType === "PMAX" && (
            <div className="card">
              <h2 className="section-title">Configurazione Asset Group (Performance Max)</h2>
              <div className="field">
                <label className="label" htmlFor="pmax-ag">
                  Nome Asset Group
                </label>
                <input
                  id="pmax-ag"
                  className="input"
                  value={draft.structure.pmaxAssetGroupName}
                  onChange={(e) =>
                    onUpdateDraft((d) => ({
                      ...d,
                      structure: {
                        ...d.structure,
                        pmaxAssetGroupName: e.target.value,
                      },
                    }))
                  }
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="pmax-themes">
                  Temi di ricerca (uno per riga, max 25)
                </label>
                <textarea
                  id="pmax-themes"
                  className="textarea"
                  placeholder="servizio urgente milano&#10;preventivo gratuito online"
                  value={draft.structure.pmaxSearchThemes.join("\n")}
                  onChange={(e) =>
                    onUpdateDraft((d) => ({
                      ...d,
                      structure: {
                        ...d.structure,
                        pmaxSearchThemes: e.target.value
                          .split("\n")
                          .map((s) => s.trim())
                          .filter(Boolean),
                      },
                    }))
                  }
                />
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label className="label" htmlFor="pmax-signals">
                  Segnali sul pubblico
                </label>
                <input
                  id="pmax-signals"
                  className="input"
                  value={draft.structure.pmaxAudienceSignals}
                  onChange={(e) =>
                    onUpdateDraft((d) => ({
                      ...d,
                      structure: {
                        ...d.structure,
                        pmaxAudienceSignals: e.target.value,
                      },
                    }))
                  }
                />
              </div>
            </div>
          )}

          {draft.settings.campaignType === "SHOPPING" && (
            <div className="card">
              <h2 className="section-title">Prerequisiti Google Merchant Center</h2>
              <label
                className={`toggle-item ${
                  draft.structure.merchantCenterConnected ? "safe" : "trap"
                }`}
              >
                <div>
                  <div style={{ fontWeight: 600 }}>Account Merchant Center collegato</div>
                  <div className="helper-note">
                    Collega da Google Ads → Strumenti → Gestione dati.
                  </div>
                </div>
                <span className="toggle-switch">
                  <input
                    type="checkbox"
                    checked={draft.structure.merchantCenterConnected}
                    onChange={(e) =>
                      onUpdateDraft((d) => ({
                        ...d,
                        structure: {
                          ...d.structure,
                          merchantCenterConnected: e.target.checked,
                        },
                      }))
                    }
                  />
                  <span className="toggle-track">
                    <span className="toggle-thumb" />
                  </span>
                </span>
              </label>
              <label
                className={`toggle-item ${
                  draft.structure.productFeedApproved ? "safe" : "trap"
                }`}
              >
                <div>
                  <div style={{ fontWeight: 600 }}>Feed prodotti approvato (zero errori critici)</div>
                  <div className="helper-note">
                    Verifica che prezzi, disponibilità e GTIN siano approvati.
                  </div>
                </div>
                <span className="toggle-switch">
                  <input
                    type="checkbox"
                    checked={draft.structure.productFeedApproved}
                    onChange={(e) =>
                      onUpdateDraft((d) => ({
                        ...d,
                        structure: {
                          ...d.structure,
                          productFeedApproved: e.target.checked,
                        },
                      }))
                    }
                  />
                  <span className="toggle-track">
                    <span className="toggle-thumb" />
                  </span>
                </span>
              </label>
              <div className="field" style={{ marginTop: 10, marginBottom: 0 }}>
                <label className="label" htmlFor="shop-groups">
                  Gruppi di prodotto / margini (uno per riga)
                </label>
                <textarea
                  id="shop-groups"
                  className="textarea"
                  value={draft.structure.shoppingProductGroups.join("\n")}
                  onChange={(e) =>
                    onUpdateDraft((d) => ({
                      ...d,
                      structure: {
                        ...d.structure,
                        shoppingProductGroups: e.target.value
                          .split("\n")
                          .filter(Boolean),
                      },
                    }))
                  }
                />
              </div>
            </div>
          )}

          {(draft.settings.campaignType === "DISPLAY" ||
            draft.settings.campaignType === "VIDEO") && (
            <div className="card">
              <h2 className="section-title">
                Esclusioni Posizionamenti & Targeting ({draft.settings.campaignType})
              </h2>
              <label
                className={`toggle-item ${
                  draft.structure.excludeMobileApps ? "safe" : "trap"
                }`}
              >
                <div>
                  <div style={{ fontWeight: 600 }}>
                    Escludi tutte le categorie di app mobile (Android/iOS)
                  </div>
                  <div className="helper-note">
                    Evita i clic accidentali dentro giochi gratuiti.
                  </div>
                </div>
                <span className="toggle-switch">
                  <input
                    type="checkbox"
                    checked={draft.structure.excludeMobileApps}
                    onChange={(e) =>
                      onUpdateDraft((d) => ({
                        ...d,
                        structure: {
                          ...d.structure,
                          excludeMobileApps: e.target.checked,
                        },
                      }))
                    }
                  />
                  <span className="toggle-track">
                    <span className="toggle-thumb" />
                  </span>
                </span>
              </label>
              <label
                className={`toggle-item ${
                  draft.structure.excludeKidsChannels ? "safe" : ""
                }`}
              >
                <div>
                  <div style={{ fontWeight: 600 }}>
                    Escludi contenuti / canali YouTube per bambini
                  </div>
                  <div className="helper-note">
                    Risparmia budget su visualizzazioni non in target.
                  </div>
                </div>
                <span className="toggle-switch">
                  <input
                    type="checkbox"
                    checked={draft.structure.excludeKidsChannels}
                    onChange={(e) =>
                      onUpdateDraft((d) => ({
                        ...d,
                        structure: {
                          ...d.structure,
                          excludeKidsChannels: e.target.checked,
                        },
                      }))
                    }
                  />
                  <span className="toggle-track">
                    <span className="toggle-thumb" />
                  </span>
                </span>
              </label>

              {draft.settings.campaignType === "VIDEO" && (
                <div className="field-row" style={{ marginTop: 10 }}>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label className="label" htmlFor="yt-url">
                      URL video YouTube caricato
                    </label>
                    <input
                      id="yt-url"
                      className="input"
                      placeholder="https://www.youtube.com/watch?v=..."
                      value={draft.structure.youtubeVideoUrl}
                      onChange={(e) =>
                        onUpdateDraft((d) => ({
                          ...d,
                          structure: {
                            ...d.structure,
                            youtubeVideoUrl: e.target.value,
                          },
                        }))
                      }
                    />
                  </div>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label className="label" htmlFor="yt-fmt">
                      Formato video
                    </label>
                    <select
                      id="yt-fmt"
                      className="select"
                      value={draft.structure.videoFormat}
                      onChange={(e) =>
                        onUpdateDraft((d) => ({
                          ...d,
                          structure: {
                            ...d.structure,
                            videoFormat: e.target
                              .value as CampaignDraft["structure"]["videoFormat"],
                          },
                        }))
                      }
                    >
                      <option value="SKIPPABLE_INSTREAM">In-stream ignorabile</option>
                      <option value="SHORTS">YouTube Shorts</option>
                      <option value="IN_FEED">Video In-feed</option>
                      <option value="BUMPER">Bumper 6 secondi</option>
                    </select>
                  </div>
                </div>
              )}

              <div className="field" style={{ marginTop: 10, marginBottom: 0 }}>
                <label className="label" htmlFor="aud-target">
                  Targeting pubblico / intento
                </label>
                <input
                  id="aud-target"
                  className="input"
                  value={draft.structure.audienceTargeting}
                  onChange={(e) =>
                    onUpdateDraft((d) => ({
                      ...d,
                      structure: {
                        ...d.structure,
                        audienceTargeting: e.target.value,
                      },
                    }))
                  }
                />
              </div>
            </div>
          )}
        </>
      )}

      {/* STEP 5 — ADS & ASSETS */}
      {step === "ads" && (
        <>
          <div className="workspace-header">
            <div>
              <h1 className="page-title">Step 5 · Annunci & Asset (Estensioni)</h1>
              <p className="page-subtitle">
                Contatore caratteri in tempo reale (Titoli ≤30, Descrizioni ≤90) e anteprima
                Google.
              </p>
            </div>
            <button
              id="btn-gen-rsa"
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                const starter = generateStarterRsa(draft);
                onApplyPatch(
                  {
                    ads: {
                      headlines: starter.headlines,
                      descriptions: starter.descriptions,
                      callouts: starter.callouts,
                    },
                  },
                  "15 Titoli + 4 Descrizioni generati"
                );
              }}
            >
              <Wand2 size={13} />
              <span>Genera 15+4 annunci</span>
            </button>
          </div>

          {/* Live Google Preview */}
          <div className="serp-preview" style={{ marginBottom: 14 }}>
            <div className="serp-label">Sponsorizzato</div>
            <div className="serp-url">
              {(draft.ads.finalUrl || draft.grill.landingUrl || "https://tuosito.it")
                .replace(/^https?:\/\//, "")
                .replace(/\/$/, "")}
              {draft.ads.path1 ? ` › ${draft.ads.path1}` : ""}
              {draft.ads.path2 ? ` › ${draft.ads.path2}` : ""}
            </div>
            <div className="serp-title">
              {[draft.ads.headlines[0], draft.ads.headlines[1], draft.ads.headlines[2]]
                .filter(Boolean)
                .join(" | ") || "Il tuo titolo principale"}
            </div>
            <div className="serp-desc">
              {draft.ads.descriptions[0] ||
                "Inserisci una descrizione persuasiva con beneficio chiaro e invito all'azione."}
              {draft.ads.callouts.length > 0
                ? ` · ${draft.ads.callouts.slice(0, 3).join(" · ")}`
                : ""}
            </div>
            {draft.ads.sitelinks.length > 0 && (
              <div className="serp-sitelinks">
                {draft.ads.sitelinks.slice(0, 4).map((sl) => (
                  <span key={sl.id}>{sl.text}</span>
                ))}
              </div>
            )}
          </div>

          {/* Ad Strength meter */}
          <div className="card card-compact">
            <div className="label-row" style={{ marginBottom: 6 }}>
              <span style={{ fontWeight: 700, fontSize: 12.5 }}>
                Efficacia annuncio stimata: {adStrength.label} ({adStrength.percent}%)
              </span>
              <span className="char-counter">
                {draft.ads.headlines.filter((h) => h.trim()).length}/15 titoli ·{" "}
                {draft.ads.descriptions.filter((d) => d.trim()).length}/4 descr.
              </span>
            </div>
            <div className="progress-track">
              <div
                className={`progress-fill ${
                  adStrength.percent >= 80
                    ? "good"
                    : adStrength.percent >= 55
                      ? "warning"
                      : "critical"
                }`}
                style={{ width: `${adStrength.percent}%` }}
              />
            </div>
          </div>

          <div className="card">
            <div className="field-row-3">
              <div className="field">
                <label className="label" htmlFor="ad-final-url">
                  URL Finale
                </label>
                <input
                  id="ad-final-url"
                  className="input"
                  placeholder="https://tuosito.it"
                  value={draft.ads.finalUrl || draft.grill.landingUrl}
                  onChange={(e) =>
                    onUpdateDraft((d) => ({
                      ...d,
                      ads: { ...d.ads, finalUrl: e.target.value },
                    }))
                  }
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="ad-path1">
                  Percorso 1 (max 15)
                </label>
                <input
                  id="ad-path1"
                  className="input"
                  maxLength={15}
                  value={draft.ads.path1}
                  onChange={(e) =>
                    onUpdateDraft((d) => ({
                      ...d,
                      ads: { ...d.ads, path1: e.target.value },
                    }))
                  }
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="ad-path2">
                  Percorso 2 (max 15)
                </label>
                <input
                  id="ad-path2"
                  className="input"
                  maxLength={15}
                  value={draft.ads.path2}
                  onChange={(e) =>
                    onUpdateDraft((d) => ({
                      ...d,
                      ads: { ...d.ads, path2: e.target.value },
                    }))
                  }
                />
              </div>
            </div>

            <div className="card-header" style={{ marginTop: 4, marginBottom: 8 }}>
              <span style={{ fontWeight: 700, fontSize: 13 }}>
                Titoli RSA (max 30 caratteri ciascuno)
              </span>
              <CopyButton
                value={draft.ads.headlines.filter(Boolean).join("\n")}
                label="Copia titoli"
              />
            </div>

            {Array.from({ length: Math.min(15, Math.max(6, draft.ads.headlines.length + 1)) }).map(
              (_, idx) => {
                const val = draft.ads.headlines[idx] ?? "";
                const over = val.length > 30;
                return (
                  <div key={idx} className="rsa-item">
                    <span className="rsa-item-index">T{idx + 1}</span>
                    <input
                      className={`input ${over ? "error" : ""}`}
                      placeholder={`Titolo ${idx + 1} (es. Preventivo Rapido Gratis)`}
                      value={val}
                      onChange={(e) => {
                        const nextList = [...draft.ads.headlines];
                        nextList[idx] = e.target.value;
                        onUpdateDraft((d) => ({
                          ...d,
                          ads: { ...d.ads, headlines: nextList },
                        }));
                      }}
                    />
                    <span className={`char-counter ${over ? "over" : ""}`} style={{ width: 38, textAlign: "right" }}>
                      {val.length}/30
                    </span>
                    <CopyButton value={val} label="Copia" />
                  </div>
                );
              }
            )}

            <div className="divider" />

            <div className="card-header" style={{ marginBottom: 8 }}>
              <span style={{ fontWeight: 700, fontSize: 13 }}>
                Descrizioni RSA (max 90 caratteri ciascuna)
              </span>
              <CopyButton
                value={draft.ads.descriptions.filter(Boolean).join("\n")}
                label="Copia descr."
              />
            </div>

            {[0, 1, 2, 3].map((idx) => {
              const val = draft.ads.descriptions[idx] ?? "";
              const over = val.length > 90;
              return (
                <div key={idx} className="field" style={{ marginBottom: 9 }}>
                  <div className="label-row">
                    <label className="label" style={{ fontSize: 12 }}>
                      Descrizione {idx + 1}
                    </label>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <span className={`char-counter ${over ? "over" : ""}`}>
                        {val.length}/90
                      </span>
                      <CopyButton value={val} />
                    </div>
                  </div>
                  <textarea
                    className={`textarea ${over ? "error" : ""}`}
                    style={{ minHeight: 54 }}
                    placeholder={`Descrizione ${idx + 1}`}
                    value={val}
                    onChange={(e) => {
                      const nextList = [...draft.ads.descriptions];
                      nextList[idx] = e.target.value;
                      onUpdateDraft((d) => ({
                        ...d,
                        ads: { ...d.ads, descriptions: nextList },
                      }));
                    }}
                  />
                </div>
              );
            })}

            {draft.settings.campaignType === "VIDEO" && (
              <>
                <div className="divider" />
                <div className="field-row">
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label className="label">Hook primi 5 secondi (Video)</label>
                    <textarea
                      className="textarea"
                      value={draft.ads.videoHook}
                      onChange={(e) =>
                        onUpdateDraft((d) => ({
                          ...d,
                          ads: { ...d.ads, videoHook: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label className="label">Call To Action (max 10 car.)</label>
                    <input
                      className="input"
                      maxLength={10}
                      value={draft.ads.videoCta}
                      onChange={(e) =>
                        onUpdateDraft((d) => ({
                          ...d,
                          ads: { ...d.ads, videoCta: e.target.value },
                        }))
                      }
                    />
                  </div>
                </div>
              </>
            )}

            <div className="divider" />

            <div className="field-row">
              <div className="field" style={{ marginBottom: 0 }}>
                <div className="label-row">
                  <label className="label">Callout (separati da virgola, max 25 car.)</label>
                  <CopyButton value={draft.ads.callouts.join("\n")} />
                </div>
                <input
                  className="input"
                  value={draft.ads.callouts.join(", ")}
                  onChange={(e) =>
                    onUpdateDraft((d) => ({
                      ...d,
                      ads: {
                        ...d.ads,
                        callouts: e.target.value
                          .split(",")
                          .map((s) => s.trim())
                          .filter(Boolean),
                      },
                    }))
                  }
                />
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <div className="label-row">
                  <label className="label">Estensione chiamata (facoltativa)</label>
                  <CopyButton value={draft.ads.phoneExtension} />
                </div>
                <input
                  className="input"
                  placeholder="+39 02 1234567"
                  value={draft.ads.phoneExtension}
                  onChange={(e) =>
                    onUpdateDraft((d) => ({
                      ...d,
                      ads: { ...d.ads, phoneExtension: e.target.value },
                    }))
                  }
                />
              </div>
            </div>
          </div>
        </>
      )}

      {/* STEP 6 — LAUNCH & EXPORT */}
      {step === "launch" && (
        <>
          <div className="workspace-header">
            <div>
              <h1 className="page-title">Step 6 · Checklist Finale & Pubblicazione Sicura</h1>
              <p className="page-subtitle">
                Crea sempre la campagna in stato <strong>IN PAUSA (PAUSED)</strong> su Google Ads,
                rileggi tutto e attivala solo dopo l&apos;ultimo controllo.
              </p>
            </div>
            <span
              className={`badge ${
                scoreInfo.tone === "good"
                  ? "badge-good"
                  : scoreInfo.tone === "warning"
                    ? "badge-warn"
                    : "badge-crit"
              }`}
            >
              Punteggio: {scoreInfo.score}/100
            </span>
          </div>

          <div className="card">
            <div className="label-row" style={{ marginBottom: 6 }}>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  fontWeight: 700,
                }}
              >
                {scoreInfo.tone === "good" ? (
                  <ShieldCheck size={16} style={{ color: "var(--good)" }} />
                ) : (
                  <ShieldAlert size={16} style={{ color: "var(--warn)" }} />
                )}
                Indice Anti-Spreco: {scoreInfo.label}
              </span>
              <strong>{scoreInfo.score}/100</strong>
            </div>
            <div className="progress-track" style={{ marginBottom: 14 }}>
              <div
                className={`progress-fill ${scoreInfo.tone}`}
                style={{ width: `${scoreInfo.score}%` }}
              />
            </div>

            {traps.length === 0 ? (
              <div className="alert alert-good" style={{ marginBottom: 0 }}>
                <div className="alert-body">
                  <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <div className="alert-title">Nessuna trappola rilevata!</div>
                    <div className="alert-text">
                      Puoi scaricare il CSV per Google Ads Editor oppure aprire Google Ads a fianco e
                      incollare i blocchi lasciando lo stato PAUSED.
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              traps.map((t) => (
                <div
                  key={t.id}
                  className={`alert ${
                    t.severity === "critical"
                      ? "alert-critical"
                      : t.severity === "warning"
                        ? "alert-warning"
                        : "alert-info"
                  }`}
                >
                  <div className="alert-body">
                    <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                    <div>
                      <div className="alert-title">{t.title}</div>
                      <div className="alert-text">{t.why}</div>
                    </div>
                  </div>
                  {t.patch && t.patchLabel ? (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onApplyPatch(t.patch!, t.patchLabel!)}
                    >
                      {t.patchLabel}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onNavigate(t.step)}
                    >
                      Apri
                    </button>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="card">
            <h2 className="section-title">Esporta & Crea in Google Ads (Stato PAUSED)</h2>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
              <button
                id="btn-export-csv"
                type="button"
                className="btn btn-primary"
                onClick={handleDownloadCsv}
              >
                <Download size={15} />
                <span>
                  {exportSuccess
                    ? "CSV scaricato (PAUSED)!"
                    : "Scarica CSV Google Ads Editor"}
                </span>
              </button>
              <CopyButton
                value={fullSummaryBlueprint}
                label="Copia tutto il riepilogo"
                size="sm"
              />
              <a
                href="https://ads.google.com"
                target="_blank"
                rel="noreferrer"
                className="btn"
              >
                <ExternalLink size={14} />
                <span>Apri Google Ads reale</span>
              </a>
            </div>
            <pre className="code-block" style={{ maxHeight: 220, overflowY: "auto" }}>
              {fullSummaryBlueprint}
            </pre>
            <p className="helper-note" style={{ margin: "10px 0 0" }}>
              Suggerimento pratico: importa il CSV dentro <strong>Google Ads Editor</strong>{" "}
              (gratuito di Google) oppure tieni questa finestra affiancata a{" "}
              <code>ads.google.com</code>. La riga campagna parte sempre con stato{" "}
              <code>Paused</code>.
            </p>
          </div>
        </>
      )}

      {/* Navigation Footer */}
      <div className="wizard-footer">
        <button
          type="button"
          className="btn btn-sm"
          disabled={!prev}
          onClick={() => prev && onNavigate(prev)}
        >
          <ArrowLeft size={14} />
          <span>Step precedente</span>
        </button>
        {next && (
          <button
            id="btn-wizard-next"
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onNavigate(next)}
          >
            <span>Step successivo</span>
            <ArrowRight size={14} />
          </button>
        )}
      </div>
    </div>
  );
}
