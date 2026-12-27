"use client";

import React from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  SlidersHorizontal,
  TrendingUp,
} from "lucide-react";
import type {
  BusinessGoal,
  CampaignDraft,
  CampaignPatch,
  GeoScope,
  SectorId,
} from "@/types/campaign";
import {
  analyzeBudgetAdequacy,
  formatEur,
  GEO_LABELS,
  SECTOR_BENCHMARKS,
} from "@/lib/benchmarks";

interface PreFlightGrillMeProps {
  draft: CampaignDraft;
  onUpdateGrill: (partial: Partial<CampaignDraft["grill"]>) => void;
  onApplyPatch: (patch: CampaignPatch, label: string) => void;
  onFinishGrill: () => void;
}

const TOTAL_QUESTIONS = 6;

const GOALS: { id: BusinessGoal; title: string; desc: string }[] = [
  {
    id: "leads",
    title: "Contatti / Preventivi",
    desc: "Chiamate, moduli, richieste WhatsApp o appuntamenti.",
  },
  {
    id: "ecommerce",
    title: "Vendite E-commerce",
    desc: "Acquisti diretti online con carrello e checkout.",
  },
  {
    id: "local_visits",
    title: "Clienti in negozio",
    desc: "Visite fisiche, telefonate locali, studio o ristorante.",
  },
  {
    id: "awareness",
    title: "Notorietà / Lancio",
    desc: "Far conoscere un brand, evento o prodotto nuovo.",
  },
];

export function PreFlightGrillMe({
  draft,
  onUpdateGrill,
  onApplyPatch,
  onFinishGrill,
}: PreFlightGrillMeProps) {
  const { grill } = draft;
  const qIndex = Math.max(0, Math.min(TOTAL_QUESTIONS - 1, grill.currentQuestionIndex));
  const diag = analyzeBudgetAdequacy(grill);

  const progressPct = ((qIndex + 1) / TOTAL_QUESTIONS) * 100;

  function goStep(next: number) {
    onUpdateGrill({
      currentQuestionIndex: Math.max(0, Math.min(TOTAL_QUESTIONS - 1, next)),
    });
  }

  return (
    <div>
      <div className="workspace-header">
        <div>
          <h1 className="page-title">Setup Iniziale & Verifica Budget</h1>
          <p className="page-subtitle">
            Rispondi a 6 domande rapide una alla volta: controlliamo subito se obiettivo e budget
            reggono prima di aprire la campagna.
          </p>
        </div>
        <span className="badge badge-blue">
          Domanda {qIndex + 1} di {TOTAL_QUESTIONS}
        </span>
      </div>

      {/* Barra progresso Grill-Me */}
      <div style={{ marginBottom: 14 }}>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${progressPct}%` }} />
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            marginTop: 6,
            gap: 4,
            overflowX: "auto",
          }}
        >
          {["Attività", "Obiettivo", "Zona", "Margine", "Budget", "Storico"].map(
            (lbl, idx) => (
              <button
                key={lbl}
                type="button"
                onClick={() => goStep(idx)}
                className="btn btn-ghost btn-xs"
                style={{
                  color: idx === qIndex ? "var(--accent)" : "var(--text-muted)",
                  fontWeight: idx === qIndex ? 700 : 500,
                }}
              >
                {idx + 1}. {lbl}
              </button>
            )
          )}
        </div>
      </div>

      {/* Domanda attiva (una alla volta) */}
      <div className="card">
        {qIndex === 0 && (
          <div>
            <h2 className="section-title">1. Cosa vendi e a chi vuoi arrivare?</h2>
            <p className="helper-note" style={{ margin: "0 0 12px" }}>
              Serve per calcolare il CPC stimato reale del tuo settore e scrivere keyword e annunci
              mirati.
            </p>
            <div className="field-row">
              <div className="field">
                <label className="label" htmlFor="grill-business-name">
                  Nome attività o brand
                </label>
                <input
                  id="grill-business-name"
                  className="input"
                  placeholder="Es. Studio Dentistico Rossi"
                  value={grill.businessName}
                  onChange={(e) => onUpdateGrill({ businessName: e.target.value })}
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="grill-sector">
                  Settore di mercato
                </label>
                <select
                  id="grill-sector"
                  className="select"
                  value={grill.sector}
                  onChange={(e) =>
                    onUpdateGrill({ sector: e.target.value as SectorId })
                  }
                >
                  {Object.entries(SECTOR_BENCHMARKS).map(([id, b]) => (
                    <option key={id} value={id}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="field">
              <label className="label" htmlFor="grill-product-service">
                Servizio o prodotto principale da pubblicizzare
              </label>
              <input
                id="grill-product-service"
                className="input"
                placeholder={`Es. ${SECTOR_BENCHMARKS[grill.sector].exampleService}`}
                value={grill.productService}
                onChange={(e) =>
                  onUpdateGrill({ productService: e.target.value })
                }
              />
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <label className="label" htmlFor="grill-url">
                Sito / Landing page di destinazione (facoltativo ora)
              </label>
              <input
                id="grill-url"
                className="input"
                type="url"
                placeholder="https://tuosito.it/servizio"
                value={grill.landingUrl}
                onChange={(e) => onUpdateGrill({ landingUrl: e.target.value })}
              />
            </div>
          </div>
        )}

        {qIndex === 1 && (
          <div>
            <h2 className="section-title">2. Qual è l&apos;obiettivo economico reale?</h2>
            <p className="helper-note" style={{ margin: "0 0 12px" }}>
              Scegli cosa conta davvero sul conto corrente, non i semplici clic o visualizzazioni.
            </p>
            <div className="choice-grid">
              {GOALS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className={`choice-card ${grill.goal === g.id ? "selected" : ""}`}
                  onClick={() => onUpdateGrill({ goal: g.id })}
                >
                  <span className="choice-card-title">{g.title}</span>
                  <span className="choice-card-desc">{g.desc}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {qIndex === 2 && (
          <div>
            <h2 className="section-title">3. Dove si trovano i tuoi clienti reali?</h2>
            <p className="helper-note" style={{ margin: "0 0 12px" }}>
              Più la zona è mirata, più il budget rende. Restringere la zona batte quasi sempre
              l&apos;aumento di budget.
            </p>
            <div className="field">
              <label className="label" htmlFor="grill-geo-scope">
                Ampiezza area target
              </label>
              <select
                id="grill-geo-scope"
                className="select"
                value={grill.geoScope}
                onChange={(e) =>
                  onUpdateGrill({ geoScope: e.target.value as GeoScope })
                }
              >
                {Object.entries(GEO_LABELS).map(([id, lbl]) => (
                  <option key={id} value={id}>
                    {lbl}
                  </option>
                ))}
              </select>
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <label className="label" htmlFor="grill-geo-text">
                Città, provincia o regioni specifiche
              </label>
              <input
                id="grill-geo-text"
                className="input"
                placeholder="Es. Milano, Monza, Bergamo oppure Italia"
                value={grill.geoLocationsText}
                onChange={(e) =>
                  onUpdateGrill({ geoLocationsText: e.target.value })
                }
              />
            </div>
          </div>
        )}

        {qIndex === 3 && (
          <div>
            <h2 className="section-title">4. Quanto vale in media un cliente o ordine?</h2>
            <p className="helper-note" style={{ margin: "0 0 12px" }}>
              Serve per calcolare il costo massimo sostenibile per ogni contatto o vendita (CPA di
              pareggio).
            </p>
            <div className="field-row">
              <div className="field" style={{ marginBottom: 0 }}>
                <label className="label" htmlFor="grill-val">
                  Valore medio cliente / scontrino (€)
                </label>
                <input
                  id="grill-val"
                  className="input"
                  type="number"
                  min={5}
                  step={10}
                  value={grill.avgCustomerValue}
                  onChange={(e) =>
                    onUpdateGrill({
                      avgCustomerValue: Math.max(0, Number(e.target.value)),
                    })
                  }
                />
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label className="label" htmlFor="grill-margin">
                  Margine netto stimato (%)
                </label>
                <input
                  id="grill-margin"
                  className="input"
                  type="number"
                  min={5}
                  max={100}
                  step={5}
                  value={grill.marginPercent}
                  onChange={(e) =>
                    onUpdateGrill({
                      marginPercent: Math.max(5, Math.min(100, Number(e.target.value))),
                    })
                  }
                />
              </div>
            </div>
          </div>
        )}

        {qIndex === 4 && (
          <div>
            <h2 className="section-title">5. Quanto puoi investire al giorno?</h2>
            <p className="helper-note" style={{ margin: "0 0 12px" }}>
              Inserisci la cifra giornaliera che puoi sostenere per almeno 30 giorni di test senza
              interrompere la campagna.
            </p>
            <div className="field-row">
              <div className="field" style={{ marginBottom: 0 }}>
                <label className="label" htmlFor="grill-budget">
                  Budget giornaliero (€/giorno)
                </label>
                <input
                  id="grill-budget"
                  className="input"
                  type="number"
                  min={1}
                  step={5}
                  value={grill.dailyBudget}
                  onChange={(e) =>
                    onUpdateGrill({
                      dailyBudget: Math.max(1, Number(e.target.value)),
                    })
                  }
                />
                <div className="label-hint">
                  Equivalente mensile stimato: <strong>{formatEur(diag.estimatedMonthlyBudget)}</strong>
                </div>
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <span className="label" style={{ display: "block", marginBottom: 6 }}>
                  Scelte rapide
                </span>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {[10, 20, 35, 50, 100].map((v) => (
                    <button
                      key={v}
                      type="button"
                      className={`btn btn-sm ${
                        grill.dailyBudget === v ? "btn-primary" : ""
                      }`}
                      onClick={() => onUpdateGrill({ dailyBudget: v })}
                    >
                      {v} €/g
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {qIndex === 5 && (
          <div>
            <h2 className="section-title">
              6. Hai già storico conversioni negli ultimi 30 giorni?
            </h2>
            <p className="helper-note" style={{ margin: "0 0 12px" }}>
              Questo decide la strategia di offerta iniziale: un account nuovo non deve usare
              target automatici aggressivi.
            </p>
            <div className="choice-grid" style={{ marginBottom: 12 }}>
              <button
                type="button"
                className={`choice-card ${!grill.hasPastConversions ? "selected" : ""}`}
                onClick={() =>
                  onUpdateGrill({
                    hasPastConversions: false,
                    monthlyConversionsCount: 0,
                  })
                }
              >
                <span className="choice-card-title">No, account nuovo o fermo</span>
                <span className="choice-card-desc">
                  Partiamo in sicurezza con Massimizza clic + tetto CPC max.
                </span>
              </button>
              <button
                type="button"
                className={`choice-card ${grill.hasPastConversions ? "selected" : ""}`}
                onClick={() =>
                  onUpdateGrill({
                    hasPastConversions: true,
                    monthlyConversionsCount: Math.max(15, grill.monthlyConversionsCount),
                  })
                }
              >
                <span className="choice-card-title">Sì, ho già conversioni recenti</span>
                <span className="choice-card-desc">
                  Possiamo valutare Smart Bidding (Conversioni / tCPA / tROAS).
                </span>
              </button>
            </div>
            {grill.hasPastConversions && (
              <div className="field" style={{ marginBottom: 0 }}>
                <label className="label" htmlFor="grill-conv-count">
                  Quante conversioni reali al mese negli ultimi 30 giorni?
                </label>
                <input
                  id="grill-conv-count"
                  className="input"
                  type="number"
                  min={1}
                  value={grill.monthlyConversionsCount}
                  onChange={(e) =>
                    onUpdateGrill({
                      monthlyConversionsCount: Math.max(0, Number(e.target.value)),
                    })
                  }
                />
              </div>
            )}
          </div>
        )}

        <div className="wizard-footer">
          <button
            type="button"
            className="btn btn-sm"
            disabled={qIndex === 0}
            onClick={() => goStep(qIndex - 1)}
          >
            <ArrowLeft size={14} />
            <span>Indietro</span>
          </button>

          {qIndex < TOTAL_QUESTIONS - 1 ? (
            <button
              id="btn-grill-next"
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => goStep(qIndex + 1)}
            >
              <span>Domanda successiva</span>
              <ArrowRight size={14} />
            </button>
          ) : (
            <button
              id="btn-grill-finish"
              type="button"
              className="btn btn-good btn-sm"
              onClick={onFinishGrill}
            >
              <span>Conferma e apri Step 1</span>
              <ArrowRight size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Diagnosi Matematica Live */}
      <div className="card">
        <div className="card-header">
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              fontFamily: "var(--font-display)",
              fontWeight: 700,
              fontSize: 14,
            }}
          >
            <TrendingUp size={15} />
            Diagnosi Matematica Budget & Campagna
          </span>
          <span
            className={`badge ${
              diag.status === "good"
                ? "badge-good"
                : diag.status === "warning"
                  ? "badge-warn"
                  : "badge-crit"
            }`}
          >
            {diag.status === "good"
              ? "Budget Adeguato"
              : diag.status === "warning"
                ? "Budget Stretto"
                : "Budget Insufficiente"}
          </span>
        </div>

        <div className="metric-grid">
          <div className="metric-box">
            <div className="metric-label">CPC stimato</div>
            <div className="metric-value">{formatEur(diag.cpcMid)}</div>
            <div className="metric-sub">
              {formatEur(diag.cpcLow)}–{formatEur(diag.cpcHigh)}
            </div>
          </div>
          <div className="metric-box">
            <div className="metric-label">Clic / giorno</div>
            <div className="metric-value">{diag.estimatedDailyClicks}</div>
            <div className="metric-sub">Target ideale: ≥ 8–10</div>
          </div>
          <div className="metric-box">
            <div className="metric-label">Conv. / mese</div>
            <div className="metric-value">
              {diag.estimatedMonthlyConversionsLow}–{diag.estimatedMonthlyConversionsHigh}
            </div>
            <div className="metric-sub">Su {formatEur(diag.estimatedMonthlyBudget)}/mese</div>
          </div>
          <div className="metric-box">
            <div className="metric-label">Campagna ideale</div>
            <div className="metric-value" style={{ fontSize: 16 }}>
              {diag.recommendedCampaignType}
            </div>
            <div className="metric-sub">Min. {formatEur(diag.recommendedMinDailyBudget)}/g</div>
          </div>
        </div>

        <div
          className={`alert ${
            diag.status === "good"
              ? "alert-good"
              : diag.status === "warning"
                ? "alert-warning"
                : "alert-critical"
          }`}
          style={{ marginBottom: 10 }}
        >
          <div className="alert-body">
            {diag.status === "good" ? (
              <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            ) : (
              <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            )}
            <div>
              <div className="alert-title">{diag.summary}</div>
              <div className="alert-text">{diag.why}</div>
            </div>
          </div>
        </div>

        {diag.status !== "good" && (
          <div className="field-row" style={{ marginBottom: 8 }}>
            <div
              style={{
                border: "1px solid var(--border-subtle)",
                borderRadius: "var(--radius-sm)",
                padding: 10,
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: 12.5 }}>
                  Opzione 1 · Aumenta budget
                </div>
                <div className="helper-note">{diag.optionIncreaseBudget.explanation}</div>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() =>
                  onApplyPatch(
                    { grill: { dailyBudget: diag.optionIncreaseBudget.newDailyBudget } },
                    diag.optionIncreaseBudget.label
                  )
                }
              >
                <SlidersHorizontal size={13} />
                <span>{diag.optionIncreaseBudget.label}</span>
              </button>
            </div>

            <div
              style={{
                border: "1px solid var(--border-subtle)",
                borderRadius: "var(--radius-sm)",
                padding: 10,
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: 12.5 }}>
                  Opzione 2 · Restringi per risparmiare
                </div>
                <div className="helper-note">{diag.optionTightenStrategy.explanation}</div>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() =>
                  onApplyPatch(
                    {
                      grill: { geoScope: diag.optionTightenStrategy.newGeoScope },
                      settings: {
                        campaignType: diag.optionTightenStrategy.newCampaignType,
                      },
                    },
                    diag.optionTightenStrategy.label
                  )
                }
              >
                <span>{diag.optionTightenStrategy.label}</span>
              </button>
            </div>
          </div>
        )}

        <p className="helper-note" style={{ margin: 0 }}>
          {diag.dataSourceNote}
        </p>
      </div>
    </div>
  );
}
