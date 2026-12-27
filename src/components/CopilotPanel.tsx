"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Send,
  Sparkles,
  Wand2,
} from "lucide-react";
import type {
  AutoSuggestion,
  CampaignDraft,
  CampaignPatch,
  ChatMessage,
  ServerCapabilities,
  WizardStepId,
} from "@/types/campaign";
import {
  buildLocalAutoSuggestion,
  buildLocalChatReply,
} from "@/lib/specialistEngine";

interface CopilotPanelProps {
  draft: CampaignDraft;
  activeContext: WizardStepId | "audit";
  capabilities: ServerCapabilities | null;
  userGeminiKey: string;
  onApplyPatch: (patch: CampaignPatch, label: string) => void;
  onOpenSettings: () => void;
}

const STEP_LABELS: Record<WizardStepId | "audit", string> = {
  grill: "Grill-Me Iniziale",
  tracking: "Step 1 · Tracking",
  bidding: "Step 2 · Tipo & Offerta",
  settings: "Step 3 · Anti-Spreco",
  structure: "Step 4 · Struttura",
  ads: "Step 5 · Annunci & Asset",
  launch: "Step 6 · Riepilogo",
  audit: "Audit & Ottimizzazione",
};

const QUICK_PROMPTS: Record<WizardStepId | "audit", string[]> = {
  grill: [
    "Il mio budget è sufficiente?",
    "Che tipo di campagna scelgo?",
    "Come calcolo il margine?",
  ],
  tracking: [
    "Cosa devo tracciare per forza?",
    "Serve davvero Consent Mode v2?",
    "Dove trovo il tag in Google Ads?",
  ],
  bidding: [
    "Meglio Massimizza clic o conversioni?",
    "Quale CPC massimo imposto?",
    "Quando usare PMax o Shopping?",
  ],
  settings: [
    "Quali trappole devo spegnere?",
    "Che orari conviene usare?",
    "Perché spegnere la Rete Display?",
  ],
  structure: [
    "Genera keyword e negative",
    "Esatta o A frase?",
    "Come divido i gruppi annunci?",
  ],
  ads: [
    "Genera titoli e descrizioni",
    "Quanti sitelink servono?",
    "Come alzare l'efficacia annuncio?",
  ],
  launch: [
    "Controllo finale prima di creare",
    "Perché pubblicarla in PAUSA?",
    "Cosa controllo dopo 72 ore?",
  ],
  audit: [
    "Cosa blocco per primo?",
    "Come riduco il CPC medio?",
    "Quando mettere una keyword negativa?",
  ],
};

function renderInlineFormatted(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let k = 0;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(<strong key={k++}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("`") && token.endsWith("`")) {
      parts.push(<code key={k++}>{token.slice(1, -1)}</code>);
    } else if (token.startsWith("*") && token.endsWith("*")) {
      parts.push(<em key={k++}>{token.slice(1, -1)}</em>);
    }
    lastIndex = match.index + token.length;
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function SafeMarkdown({ content }: { content: string }) {
  const lines = content.split("\n");
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyIdx: number) => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={`ul-${keyIdx}`}>
        {listItems.map((item, i) => (
          <li key={i}>{renderInlineFormatted(item)}</li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(idx);
      return;
    }
    if (line.startsWith("- ") || line.startsWith("* ")) {
      listItems.push(line.slice(2));
    } else if (/^\d+\.\s+/.test(line)) {
      listItems.push(line.replace(/^\d+\.\s+/, ""));
    } else {
      flushList(idx);
      blocks.push(<p key={`p-${idx}`}>{renderInlineFormatted(line)}</p>);
    }
  });
  flushList(lines.length);

  return <>{blocks}</>;
}

function extractPatchBlock(raw: string): {
  cleanText: string;
  patchObj?: { label: string; patch: CampaignPatch };
} {
  const startTag = "[ACTION_PATCH]";
  const endTag = "[/ACTION_PATCH]";
  const sIdx = raw.indexOf(startTag);
  if (sIdx === -1) return { cleanText: raw };
  const eIdx = raw.indexOf(endTag, sIdx);
  if (eIdx === -1) return { cleanText: raw.slice(0, sIdx).trim() };

  const jsonPart = raw.slice(sIdx + startTag.length, eIdx).trim();
  const cleanText = (raw.slice(0, sIdx) + raw.slice(eIdx + endTag.length)).trim();
  try {
    const parsed = JSON.parse(jsonPart) as {
      label?: string;
      patch?: CampaignPatch;
    };
    if (parsed && parsed.patch && parsed.label) {
      return {
        cleanText,
        patchObj: { label: parsed.label, patch: parsed.patch },
      };
    }
  } catch {
    return { cleanText };
  }
  return { cleanText };
}

export function CopilotPanel({
  draft,
  activeContext,
  capabilities,
  userGeminiKey,
  onApplyPatch,
  onOpenSettings,
}: CopilotPanelProps) {
  const hasPersonalKey = Boolean(userGeminiKey.trim());
  const geminiActive = Boolean(hasPersonalKey || capabilities?.geminiConfigured);

  const localSuggestion = useMemo(
    () => buildLocalAutoSuggestion(draft, activeContext),
    [draft, activeContext]
  );
  const [aiSuggestion, setAiSuggestion] = useState<AutoSuggestion | null>(null);
  const [suggestLoading, setSuggestLoading] = useState(false);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      timestamp: new Date().toISOString(),
      source: "local",
      content:
        "Ciao! Sono il tuo **assistente Google Ads** pratico.\n- A sinistra compili o analizzi la campagna reale.\n- Qui sopra trovi il **consiglio automatico sintetico** per ogni scheda.\n- Scrivimi qualsiasi dubbio: posso anche **applicare le scelte giuste con 1 clic**.",
    },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  function buildAiHeaders(): Record<string, string> {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (userGeminiKey.trim()) {
      headers["X-Gemini-Api-Key"] = userGeminiKey.trim();
    }
    return headers;
  }

  // Firma leggera per aggiornare il suggerimento Gemini solo quando cambiano campi rilevanti
  const suggestionKey = useMemo(
    () =>
      JSON.stringify({
        activeContext,
        level: draft.level,
        goal: draft.grill.goal,
        sector: draft.grill.sector,
        budget: draft.grill.dailyBudget,
        geo: draft.grill.geoScope,
        type: draft.settings.campaignType,
        bid: draft.settings.biddingStrategy,
        display: draft.settings.includeDisplayNetwork,
        partners: draft.settings.includeSearchPartners,
        geoOpt: draft.settings.geoOption,
        conv: draft.tracking.hasPrimaryConversion,
        urlExp: draft.settings.urlExpansion,
      }),
    [activeContext, draft]
  );

  useEffect(() => {
    setAiSuggestion(null);
    if (!geminiActive) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSuggestLoading(true);
      try {
        const res = await fetch("/api/suggest", {
          method: "POST",
          headers: buildAiHeaders(),
          body: JSON.stringify({ draft, step: activeContext }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as AutoSuggestion;
        if (!cancelled && data?.headline) {
          setAiSuggestion(data);
        }
      } catch {
        // fallback locale già visibile
      } finally {
        if (!cancelled) setSuggestLoading(false);
      }
    }, 600);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suggestionKey, geminiActive, userGeminiKey]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, sending]);

  const displayedSuggestion = aiSuggestion ?? localSuggestion;
  const activePatch = localSuggestion.patch;
  const activePatchLabel = localSuggestion.patchLabel;

  async function refreshSuggestion() {
    if (!geminiActive) {
      setAiSuggestion(null);
      return;
    }
    setSuggestLoading(true);
    try {
      const res = await fetch("/api/suggest", {
        method: "POST",
        headers: buildAiHeaders(),
        body: JSON.stringify({ draft, step: activeContext }),
      });
      if (res.ok) {
        const data = (await res.json()) as AutoSuggestion;
        setAiSuggestion(data);
      }
    } finally {
      setSuggestLoading(false);
    }
  }

  async function sendMessage(textOverride?: string) {
    const content = (textOverride ?? input).trim();
    if (!content || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content,
      timestamp: new Date().toISOString(),
    };
    const assistantId = `a-${Date.now() + 1}`;
    const placeholder: ChatMessage = {
      id: assistantId,
      role: "assistant",
      content: "",
      timestamp: new Date().toISOString(),
      source: geminiActive ? "gemini" : "local",
    };

    const nextHistory = [...messages, userMsg];
    setMessages([...nextHistory, placeholder]);
    setInput("");
    setSending(true);

    // Se nessuna chiave Gemini è configurata (né personale né server), risponde subito in locale
    // (zero latenza e immune da blocchi proxy su SSE in ambienti ristretti).
    if (!geminiActive) {
      const localReply = buildLocalChatReply(content, draft, activeContext);
      window.setTimeout(() => {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content: localReply.text,
                  source: "local",
                  suggestedPatch: localReply.suggestedPatch,
                }
              : m
          )
        );
        setSending(false);
      }, 140);
      return;
    }

    try {
      const res = await fetch("/api/copilot", {
        method: "POST",
        headers: buildAiHeaders(),
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({
            role: m.role,
            content: m.content,
          })),
          draft,
          step: activeContext,
        }),
      });

      if (!res.ok || !res.body) {
        throw new Error(`HTTP ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";
      let streamSource: "gemini" | "local" = geminiActive
        ? "gemini"
        : "local";
      let explicitPatch: { label: string; patch: CampaignPatch } | undefined;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";
        for (const ev of events) {
          const line = ev
            .split("\n")
            .find((l) => l.trim().startsWith("data:"));
          if (!line) continue;
          const payloadStr = line.trim().slice(5).trim();
          if (!payloadStr) continue;
          try {
            const payload = JSON.parse(payloadStr) as {
              type: string;
              text?: string;
              source?: "gemini" | "local";
              label?: string;
              patch?: CampaignPatch;
            };
            if (payload.type === "meta" && payload.source) {
              streamSource = payload.source;
            } else if (payload.type === "chunk" && payload.text) {
              accumulated += payload.text;
              const extracted = extractPatchBlock(accumulated);
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        content: extracted.cleanText,
                        source: streamSource,
                        suggestedPatch:
                          explicitPatch ??
                          extracted.patchObj ??
                          m.suggestedPatch,
                      }
                    : m
                )
              );
            } else if (payload.type === "patch" && payload.label && payload.patch) {
              explicitPatch = { label: payload.label, patch: payload.patch };
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, suggestedPatch: explicitPatch }
                    : m
                )
              );
            }
          } catch {
            // ignore partial JSON
          }
        }
      }
    } catch {
      const localReply = buildLocalChatReply(content, draft, activeContext);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content: localReply.text,
                source: "local",
                suggestedPatch: localReply.suggestedPatch,
              }
            : m
        )
      );
    } finally {
      setSending(false);
    }
  }

  function handleMessagePatch(msgId: string, label: string, patch: CampaignPatch) {
    onApplyPatch(patch, label);
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId && m.suggestedPatch
          ? { ...m, suggestedPatch: { ...m.suggestedPatch, applied: true } }
          : m
      )
    );
  }

  const prompts = QUICK_PROMPTS[activeContext] ?? QUICK_PROMPTS.grill;

  return (
    <aside className="pane-right" aria-label="Assistente AI Google Ads">
      <div className="copilot-header">
        <div className="copilot-title-wrap">
          <div className="copilot-avatar" aria-hidden="true">
            <Sparkles size={14} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="copilot-title">AI Senior Copilot</div>
            <div
              style={{
                fontSize: 11,
                color: "var(--text-muted)",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              Contesto: {STEP_LABELS[activeContext]}
            </div>
          </div>
        </div>
        <button
          id="copilot-engine-badge"
          type="button"
          onClick={onOpenSettings}
          className={`badge ${geminiActive ? "badge-good" : "badge-blue"}`}
          style={{ cursor: "pointer" }}
          title="Inserisci o modifica la tua chiave Gemini gratuita personale"
        >
          {hasPersonalKey
            ? "Gemini Personale"
            : capabilities?.geminiConfigured
              ? "Gemini Gratis Attivo"
              : "Inserisci chiave Gemini"}
        </button>
      </div>

      {/* Corpo centrale scrollabile su mobile, auto-card fissa su desktop */}
      <div className="copilot-body">
        {/* Box Automatico "Scelta Consigliata & Perché" */}
        <div className={`copilot-auto-card sev-${displayedSuggestion.severity}`}>
          <div className="copilot-auto-kicker">
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
              {displayedSuggestion.severity === "good" ? (
                <CheckCircle2 size={13} />
              ) : (
                <AlertTriangle size={13} />
              )}
              <span>
                Scelta consigliata{" "}
                {displayedSuggestion.source === "gemini" ? "· Gemini" : "· Auto"}
              </span>
            </span>
            <button
              type="button"
              onClick={refreshSuggestion}
              className="btn btn-ghost btn-xs"
              style={{ padding: "2px 4px" }}
              title="Aggiorna suggerimento"
              aria-label="Aggiorna suggerimento"
            >
              <RefreshCw size={12} className={suggestLoading ? "spin-icon" : ""} />
            </button>
          </div>

          <div className="copilot-auto-headline">
            {displayedSuggestion.headline}
          </div>
          <div className="copilot-auto-rec">
            {displayedSuggestion.recommendation}
          </div>
          <div className="copilot-auto-why">
            <strong>Perché:</strong> {displayedSuggestion.why}
          </div>

          {(activePatch && activePatchLabel) || displayedSuggestion.nextStepHint ? (
            <div className="copilot-auto-actions">
              {activePatch && activePatchLabel ? (
                <button
                  id="btn-auto-apply-patch"
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => onApplyPatch(activePatch, activePatchLabel)}
                >
                  <Wand2 size={13} />
                  <span>{activePatchLabel}</span>
                </button>
              ) : (
                <span />
              )}
              <span
                style={{
                  fontSize: 11,
                  color: "var(--text-muted)",
                }}
              >
                {displayedSuggestion.nextStepHint}
              </span>
            </div>
          ) : null}
        </div>

        {/* Cronologia Chat */}
        <div className="copilot-messages" id="copilot-chat-log">
          {messages.map((msg) => (
            <div key={msg.id} className={`chat-msg ${msg.role}`}>
              {msg.role === "assistant" ? (
                <>
                  {msg.content ? (
                    <SafeMarkdown content={msg.content} />
                  ) : (
                    <span style={{ color: "var(--text-muted)", fontSize: 12.5 }}>
                      Sto ragionando…
                    </span>
                  )}
                  {msg.suggestedPatch ? (
                    <div style={{ marginTop: 8 }}>
                      <button
                        type="button"
                        disabled={msg.suggestedPatch.applied}
                        onClick={() =>
                          handleMessagePatch(
                            msg.id,
                            msg.suggestedPatch!.label,
                            msg.suggestedPatch!.patch
                          )
                        }
                        className={`btn btn-sm ${
                          msg.suggestedPatch.applied ? "btn-good" : "btn-primary"
                        }`}
                      >
                        {msg.suggestedPatch.applied ? (
                          <>
                            <CheckCircle2 size={13} />
                            <span>Applicato</span>
                          </>
                        ) : (
                          <>
                            <Wand2 size={13} />
                            <span>{msg.suggestedPatch.label}</span>
                          </>
                        )}
                      </button>
                    </div>
                  ) : null}
                </>
              ) : (
                msg.content
              )}
            </div>
          ))}
          <div ref={endRef} />
        </div>
      </div>

      {/* Domande rapide contestuali */}
      <div className="quick-prompts" aria-label="Domande rapide">
        {prompts.map((p) => (
          <button
            key={p}
            type="button"
            className="quick-chip"
            disabled={sending}
            onClick={() => sendMessage(p)}
          >
            {p}
          </button>
        ))}
      </div>

      {/* Composer */}
      <form
        className="copilot-composer"
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
      >
        <input
          id="copilot-chat-input"
          type="text"
          className="copilot-input"
          placeholder="Chiedi cosa scegliere o fatti scrivere gli annunci…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={sending}
        />
        <button
          id="copilot-send-btn"
          type="submit"
          className="btn btn-primary"
          disabled={sending || !input.trim()}
          aria-label="Invia domanda"
        >
          <Send size={14} />
        </button>
      </form>
    </aside>
  );
}
