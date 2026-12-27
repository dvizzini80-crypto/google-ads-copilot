"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardPaste,
  FileSpreadsheet,
  Sparkles,
} from "lucide-react";
import type { AuditCheckInputs, SearchTermRow } from "@/types/campaign";
import { formatEur } from "@/lib/benchmarks";
import {
  buildAuditActionCards,
  DEMO_SEARCH_TERMS_CSV,
  parseSearchTermsCsv,
} from "@/lib/googleAdsCsv";
import { CopyButton } from "@/components/CopyButton";

interface AuditPanelProps {
  onLogApplied: (action: string, after: string) => void;
}

export function AuditPanel({ onLogApplied }: AuditPanelProps) {
  const [csvText, setCsvText] = useState("");
  const [terms, setTerms] = useState<SearchTermRow[]>([]);
  const [appliedIds, setAppliedIds] = useState<Record<string, boolean>>({});
  const [inputs, setInputs] = useState<AuditCheckInputs>({
    displayNetworkOnSearch: true,
    geoPresenceOrInterest: true,
    searchPartnersUnmonitored: false,
    hasNegativeList: false,
    lowAdStrengthCount: 1,
    avgQualityScore: 5,
    dailyBudget: 25,
    avgCpc: 2.3,
    daysAnalyzed: 30,
    totalSpend: 453.2,
    totalConversions: 13,
    isDemoData: false,
  });

  function handleAnalyze(raw: string, isDemo = false) {
    const parsed = parseSearchTermsCsv(raw);
    setTerms(parsed);
    if (parsed.length > 0) {
      const spend = parsed.reduce((acc, r) => acc + r.cost, 0);
      const conv = parsed.reduce((acc, r) => acc + r.conversions, 0);
      const clicks = parsed.reduce((acc, r) => acc + r.clicks, 0);
      setInputs((prev) => ({
        ...prev,
        totalSpend: Math.round(spend * 100) / 100,
        totalConversions: conv,
        avgCpc: clicks > 0 ? Math.round((spend / clicks) * 100) / 100 : prev.avgCpc,
        isDemoData: isDemo,
      }));
    }
  }

  function handleLoadDemo() {
    setCsvText(DEMO_SEARCH_TERMS_CSV);
    handleAnalyze(DEMO_SEARCH_TERMS_CSV, true);
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const txt = String(reader.result || "");
      setCsvText(txt);
      handleAnalyze(txt, false);
    };
    reader.readAsText(file);
  }

  const actionCards = useMemo(
    () => buildAuditActionCards(inputs, terms),
    [inputs, terms]
  );

  const wastedTerms = useMemo(
    () => terms.filter((t) => t.conversions === 0 && t.cost >= 12),
    [terms]
  );

  const wastedTotal = useMemo(
    () => wastedTerms.reduce((acc, t) => acc + t.cost, 0),
    [wastedTerms]
  );

  return (
    <div>
      <div className="workspace-header">
        <div>
          <h1 className="page-title">Audit & Ottimizzazione Campagne Esistenti</h1>
          <p className="page-subtitle">
            Incolla il report CSV &ldquo;Termini di ricerca&rdquo; di Google Ads e spunta le
            impostazioni attuali per trovare subito dove stai sprecando budget.
          </p>
        </div>
        <button
          id="btn-audit-load-demo"
          type="button"
          className="btn btn-sm"
          onClick={handleLoadDemo}
        >
          <Sparkles size={13} />
          <span>Carica esempio demo</span>
        </button>
      </div>

      {inputs.isDemoData && (
        <div className="alert alert-info">
          <div className="alert-body">
            <FileSpreadsheet size={15} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <div className="alert-title">Dati dimostrativi caricati</div>
              <div className="alert-text">
                Questo è un report di esempio per provare la diagnosi. Sostituiscilo con il tuo
                export CSV reale da Google Ads → Approfondimenti → Termini di ricerca.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Import CSV */}
      <div className="card">
        <div className="card-header">
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              fontWeight: 700,
              fontSize: 13.5,
            }}
          >
            <ClipboardPaste size={15} />
            1. Importa termini di ricerca (CSV IT o EN)
          </span>
          <label className="btn btn-xs" style={{ cursor: "pointer" }}>
            <span>Carica file .csv</span>
            <input
              type="file"
              accept=".csv,.tsv,.txt"
              onChange={handleFileUpload}
              style={{ display: "none" }}
            />
          </label>
        </div>

        <textarea
          id="audit-csv-textarea"
          className="textarea mono"
          rows={4}
          placeholder="Termine di ricerca,Campagna,Impressioni,Clic,Costo,Conversioni&#10;riparazione caldaia milano,Search,420,46,98.40,6"
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
        />
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginTop: 8,
            gap: 8,
            flexWrap: "wrap",
          }}
        >
          <span className="helper-note">
            Supporta sia colonne italiane (Costo, Clic, Conversioni) sia inglesi (Cost, Clicks).
          </span>
          <button
            id="btn-audit-analyze"
            type="button"
            className="btn btn-primary btn-sm"
            disabled={!csvText.trim()}
            onClick={() => handleAnalyze(csvText, false)}
          >
            Analizza report
          </button>
        </div>
      </div>

      {/* Checklist Impostazioni Account */}
      <div className="card">
        <h2 className="section-title">2. Controllo rapido impostazioni attuali</h2>
        <div className="field-row">
          <label className={`toggle-item ${inputs.displayNetworkOnSearch ? "trap" : "safe"}`}>
            <div>
              <div style={{ fontWeight: 600, fontSize: 12.5 }}>
                Rete Display attiva su Search
              </div>
              <div className="helper-note">Controlla in Impostazioni campagna → Reti.</div>
            </div>
            <span className="toggle-switch danger">
              <input
                type="checkbox"
                checked={inputs.displayNetworkOnSearch}
                onChange={(e) =>
                  setInputs((p) => ({
                    ...p,
                    displayNetworkOnSearch: e.target.checked,
                  }))
                }
              />
              <span className="toggle-track">
                <span className="toggle-thumb" />
              </span>
            </span>
          </label>

          <label className={`toggle-item ${inputs.geoPresenceOrInterest ? "trap" : "safe"}`}>
            <div>
              <div style={{ fontWeight: 600, fontSize: 12.5 }}>
                Geo: &ldquo;Presenza o interesse&rdquo;
              </div>
              <div className="helper-note">Controlla in Località → Opzioni località.</div>
            </div>
            <span className="toggle-switch danger">
              <input
                type="checkbox"
                checked={inputs.geoPresenceOrInterest}
                onChange={(e) =>
                  setInputs((p) => ({
                    ...p,
                    geoPresenceOrInterest: e.target.checked,
                  }))
                }
              />
              <span className="toggle-track">
                <span className="toggle-thumb" />
              </span>
            </span>
          </label>
        </div>

        <div className="field-row-3">
          <div className="field" style={{ marginBottom: 0 }}>
            <label className="label" htmlFor="audit-budget">
              Budget (€/g)
            </label>
            <input
              id="audit-budget"
              className="input"
              type="number"
              min={1}
              value={inputs.dailyBudget}
              onChange={(e) =>
                setInputs((p) => ({ ...p, dailyBudget: Number(e.target.value) || 0 }))
              }
            />
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label className="label" htmlFor="audit-qs">
              Quality Score medio (1–10)
            </label>
            <input
              id="audit-qs"
              className="input"
              type="number"
              min={1}
              max={10}
              value={inputs.avgQualityScore}
              onChange={(e) =>
                setInputs((p) => ({ ...p, avgQualityScore: Number(e.target.value) || 0 }))
              }
            />
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label className="label" htmlFor="audit-low-ad">
              Annunci Scarsi/Medi
            </label>
            <input
              id="audit-low-ad"
              className="input"
              type="number"
              min={0}
              value={inputs.lowAdStrengthCount}
              onChange={(e) =>
                setInputs((p) => ({
                  ...p,
                  lowAdStrengthCount: Number(e.target.value) || 0,
                }))
              }
            />
          </div>
        </div>
      </div>

      {/* KPI se ci sono termini caricati */}
      {terms.length > 0 && (
        <div className="metric-grid">
          <div className="metric-box">
            <div className="metric-label">Spesa analizzata</div>
            <div className="metric-value">{formatEur(inputs.totalSpend)}</div>
            <div className="metric-sub">{terms.length} query lette</div>
          </div>
          <div className="metric-box">
            <div className="metric-label">Conversioni</div>
            <div className="metric-value">{inputs.totalConversions}</div>
            <div className="metric-sub">CPC medio {formatEur(inputs.avgCpc)}</div>
          </div>
          <div className="metric-box">
            <div className="metric-label">Spreco stimato</div>
            <div className="metric-value" style={{ color: wastedTotal > 0 ? "var(--crit)" : "var(--good)" }}>
              {formatEur(wastedTotal)}
            </div>
            <div className="metric-sub">{wastedTerms.length} query a 0 conv.</div>
          </div>
          <div className="metric-box">
            <div className="metric-label">Interventi</div>
            <div className="metric-value">{actionCards.length}</div>
            <div className="metric-sub">Action Card pronte</div>
          </div>
        </div>
      )}

      {/* Action Cards Prima -> Dopo */}
      <h2 className="section-title">3. Interventi consigliati (Prima → Dopo)</h2>
      {actionCards.map((card) => {
        const done = Boolean(appliedIds[card.id]);
        return (
          <div key={card.id} className="card card-compact">
            <div className="card-header" style={{ marginBottom: 6 }}>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  fontWeight: 700,
                  fontSize: 13.5,
                }}
              >
                {card.severity === "good" ? (
                  <CheckCircle2 size={15} style={{ color: "var(--good)" }} />
                ) : (
                  <AlertTriangle
                    size={15}
                    style={{
                      color:
                        card.severity === "critical" ? "var(--crit)" : "var(--warn)",
                    }}
                  />
                )}
                {card.title}
              </span>
              <span className="badge">{card.category}</span>
            </div>

            <div className="audit-diff">
              <div className="diff-box diff-before">
                <strong>Prima:</strong> {card.before}
              </div>
              <div className="diff-box diff-after">
                <strong>Dopo:</strong> {card.after}
              </div>
            </div>

            <p className="helper-note" style={{ margin: "6px 0 8px" }}>
              <strong>Perché:</strong> {card.why}
            </p>

            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              {card.copyPayload && (
                <CopyButton value={card.copyPayload} label={card.copyLabel || "Copia"} size="sm" />
              )}
              <button
                type="button"
                className={`btn btn-sm ${done ? "btn-good" : ""}`}
                onClick={() => {
                  setAppliedIds((p) => ({ ...p, [card.id]: true }));
                  onLogApplied(card.title, card.after);
                }}
                disabled={done}
              >
                <CheckCircle2 size={13} />
                <span>{done ? "Segnato come applicato" : "Segna applicato in Google Ads"}</span>
              </button>
            </div>
          </div>
        );
      })}

      {/* Tabella termini di ricerca */}
      {terms.length > 0 && (
        <div className="card card-compact">
          <h3 className="section-title">Dettaglio termini di ricerca</h3>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Termine di ricerca</th>
                  <th>Clic</th>
                  <th>Costo</th>
                  <th>Conv.</th>
                  <th>Stato</th>
                </tr>
              </thead>
              <tbody>
                {terms.map((row, idx) => {
                  const waste = row.conversions === 0 && row.cost >= 12;
                  return (
                    <tr key={`${row.term}-${idx}`}>
                      <td style={{ fontWeight: 500 }}>{row.term}</td>
                      <td>{row.clicks}</td>
                      <td className="mono">{formatEur(row.cost)}</td>
                      <td>{row.conversions}</td>
                      <td>
                        {waste ? (
                          <span className="badge badge-crit">Blocca</span>
                        ) : row.conversions > 0 ? (
                          <span className="badge badge-good">Converte</span>
                        ) : (
                          <span className="badge">Monitora</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
