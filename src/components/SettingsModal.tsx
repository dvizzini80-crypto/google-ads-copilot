"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  History,
  KeyRound,
  RotateCcw,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import type { AuditLogEntry, ServerCapabilities } from "@/types/campaign";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  capabilities: ServerCapabilities | null;
  userGeminiKey: string;
  onSaveUserGeminiKey: (key: string) => void;
  changeLog: AuditLogEntry[];
  onResetDraft: () => void;
}

function maskKeyTail(key: string): string {
  if (!key) return "";
  if (key.length <= 6) return "••••";
  return `••••${key.slice(-4)}`;
}

export function SettingsModal({
  open,
  onClose,
  capabilities,
  userGeminiKey,
  onSaveUserGeminiKey,
  changeLog,
  onResetDraft,
}: SettingsModalProps) {
  const [keyInput, setKeyInput] = useState(userGeminiKey);
  const [showKey, setShowKey] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    tone: "good" | "critical" | "info";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (open) {
      setKeyInput(userGeminiKey);
      setShowKey(false);
      setStatusMsg(null);
    }
  }, [open, userGeminiKey]);

  if (!open) return null;

  const hasSavedPersonalKey = Boolean(userGeminiKey.trim());
  const hasServerKey = Boolean(capabilities?.geminiConfigured);

  async function handleSaveAndVerify(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = keyInput.trim();
    if (!trimmed) {
      setStatusMsg({
        tone: "critical",
        text: "Incolla prima la tua chiave API Gemini (inizia con AIza...).",
      });
      return;
    }

    onSaveUserGeminiKey(trimmed);
    setVerifying(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/gemini/verify", {
        method: "POST",
        headers: { "X-Gemini-Api-Key": trimmed },
      });
      if (!res.ok) {
        setStatusMsg({
          tone: "info",
          text: `Chiave salvata su questo dispositivo (${maskKeyTail(trimmed)}). Verifica online non disponibile al momento.`,
        });
        return;
      }
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (data.ok) {
        setStatusMsg({
          tone: "good",
          text: `Chiave salvata e verificata su questo dispositivo (${maskKeyTail(trimmed)}). Non dovrai più reinserirla qui.`,
        });
      } else {
        setStatusMsg({
          tone: "critical",
          text:
            data.error ||
            "Chiave salvata, ma non sembra valida. Controlla di aver copiato tutta la stringa da Google AI Studio.",
        });
      }
    } catch {
      setStatusMsg({
        tone: "info",
        text: `Chiave salvata su questo dispositivo (${maskKeyTail(trimmed)}).`,
      });
    } finally {
      setVerifying(false);
    }
  }

  function handleRemoveKey() {
    setKeyInput("");
    onSaveUserGeminiKey("");
    setStatusMsg({
      tone: "info",
      text: "Chiave personale rimossa da questo browser.",
    });
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={onClose}
    >
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 14,
          }}
        >
          <h2 id="settings-modal-title" className="section-title" style={{ margin: 0, fontSize: 17 }}>
            Impostazioni, Chiave Gemini Personale & Registro
          </h2>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Chiudi impostazioni"
          >
            <X size={18} />
          </button>
        </div>

        {/* Chiave Gemini API Personale (per browser / privata) */}
        <div className="card card-compact">
          <div className="card-header" style={{ marginBottom: 8 }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 700 }}>
              <KeyRound size={15} />
              La tua chiave Gemini API personale (gratuita)
            </span>
            <span
              className={`badge ${
                hasSavedPersonalKey || hasServerKey ? "badge-good" : "badge-blue"
              }`}
            >
              {hasSavedPersonalKey
                ? `Salvata (${maskKeyTail(userGeminiKey)})`
                : hasServerKey
                  ? "Server attivo"
                  : "Guida Locale attiva"}
            </span>
          </div>

          <form onSubmit={handleSaveAndVerify} style={{ marginBottom: 10 }}>
            <label
              htmlFor="input-user-gemini-key"
              className="label"
              style={{ display: "block", marginBottom: 5 }}
            >
              Chiave API personale (salvata solo in questo browser)
            </label>
            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <input
                id="input-user-gemini-key"
                type={showKey ? "text" : "password"}
                className="input mono"
                autoComplete="off"
                spellCheck={false}
                placeholder="AIzaSy..."
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-icon"
                onClick={() => setShowKey((v) => !v)}
                aria-label={showKey ? "Nascondi chiave" : "Mostra chiave"}
                title={showKey ? "Nascondi chiave" : "Mostra chiave"}
              >
                {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>

            <div
              style={{
                display: "flex",
                gap: 8,
                marginTop: 8,
                flexWrap: "wrap",
                alignItems: "center",
              }}
            >
              <button
                id="btn-save-gemini-key"
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={verifying}
              >
                {verifying ? "Verifica in corso…" : "Salva e verifica"}
              </button>
              {hasSavedPersonalKey && (
                <button
                  id="btn-remove-gemini-key"
                  type="button"
                  className="btn btn-danger-outline btn-sm"
                  onClick={handleRemoveKey}
                >
                  <Trash2 size={13} />
                  <span>Rimuovi chiave</span>
                </button>
              )}
            </div>
          </form>

          {statusMsg && (
            <div
              className={`alert alert-${statusMsg.tone}`}
              style={{ padding: "8px 10px", marginBottom: 10 }}
            >
              <div className="alert-body">
                {statusMsg.tone === "good" ? (
                  <CheckCircle2 size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                ) : (
                  <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                )}
                <div className="alert-text">{statusMsg.text}</div>
              </div>
            </div>
          )}

          <div className="helper-note">
            <p style={{ margin: "0 0 6px" }}>
              <strong>Privacy totale:</strong> la chiave resta memorizzata <strong>solo su questo dispositivo/browser</strong>.
              Su PC e smartphone la inserisci una sola volta e poi rimane salvata, mentre chiunque altro apra il
              link vedrà la casella vuota e userà la propria chiave.
            </p>
            <p style={{ margin: "0 0 4px" }}>
              <strong>Come ottenere la tua chiave gratis (senza carta di credito):</strong>
            </p>
            <ol style={{ margin: "0 0 2px 18px", padding: 0 }}>
              <li>
                Apri{" "}
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noreferrer"
                >
                  Google AI Studio <ExternalLink size={11} style={{ verticalAlign: "middle" }} />
                </a>{" "}
                e accedi con il tuo account Google.
              </li>
              <li>
                Clicca <strong>Create API key</strong> e crea o seleziona un progetto.
              </li>
              <li>
                Copia la chiave che inizia con <code>AIza...</code>, incollala qui sopra e premi{" "}
                <strong>Salva e verifica</strong>.
              </li>
            </ol>
            <p style={{ margin: "6px 0 0" }}>
              Il piano gratuito si ricarica ogni giorno: se raggiungi il limite giornaliero o lasci il campo
              vuoto, l&apos;app continua a funzionare usando la <strong>Guida Esperta Locale</strong>.
            </p>
          </div>
        </div>

        {/* Stato Opzione A / Opzione B Google Ads API */}
        <div className="card card-compact">
          <div className="card-header" style={{ marginBottom: 8 }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 700 }}>
              <ShieldCheck size={15} />
              Collegamento Google Ads
            </span>
            <span
              className={`badge ${
                capabilities?.googleAdsApiConfigured ? "badge-good" : "badge-warn"
              }`}
            >
              {capabilities?.googleAdsApiConfigured
                ? "Opzione B · API pronta"
                : "Opzione A · Guidata + Copia rapida"}
            </span>
          </div>
          <p className="helper-note" style={{ margin: 0 }}>
            Attualmente lavori con schede guidate anti-spreco, pulsanti <strong>Copia</strong>,
            export <strong>CSV Google Ads Editor</strong> (sempre in stato <code>PAUSED</code>) e link
            diretto a Google Ads. L&apos;adapter per le <strong>Google Ads API ufficiali gratuite</strong> (MCC +
            Developer Token) è già pronto in <code>/api/google-ads/sync</code>.
          </p>
        </div>

        {/* Registro Modifiche */}
        <div className="card card-compact">
          <div className="card-header" style={{ marginBottom: 8 }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 700 }}>
              <History size={15} />
              Registro modifiche applicate ({changeLog.length})
            </span>
          </div>
          {changeLog.length === 0 ? (
            <p className="helper-note" style={{ margin: 0 }}>
              Nessuna modifica automatica registrata finora. Ogni volta che applichi un suggerimento
              dell&apos;AI con 1 clic verrà tracciato qui.
            </p>
          ) : (
            <div style={{ maxHeight: 160, overflowY: "auto" }}>
              {changeLog.slice(0, 20).map((entry) => (
                <div
                  key={entry.id}
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 8,
                    padding: "6px 0",
                    borderBottom: "1px solid var(--border-subtle)",
                    fontSize: 12,
                  }}
                >
                  <CheckCircle2 size={13} style={{ color: "var(--good)", marginTop: 2, flexShrink: 0 }} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>{entry.action}</div>
                    <div className="helper-note">
                      {new Date(entry.timestamp).toLocaleTimeString("it-IT", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}{" "}
                      · {entry.after}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginTop: 14,
            gap: 10,
            flexWrap: "wrap",
          }}
        >
          <button
            type="button"
            className="btn btn-danger-outline btn-sm"
            onClick={() => {
              onResetDraft();
              onClose();
            }}
          >
            <RotateCcw size={13} />
            <span>Ricomincia nuova bozza</span>
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
            Chiudi
          </button>
        </div>
      </div>
    </div>
  );
}
