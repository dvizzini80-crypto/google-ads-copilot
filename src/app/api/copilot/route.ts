import { analyzeBudgetAdequacy, detectTraps, formatEur } from "@/lib/benchmarks";
import { buildLocalChatReply } from "@/lib/specialistEngine";
import type { CampaignDraft, ChatMessage, WizardStepId } from "@/types/campaign";

export const dynamic = "force-dynamic";

interface CopilotRequestBody {
  messages: Pick<ChatMessage, "role" | "content">[];
  draft: CampaignDraft;
  step: WizardStepId | "audit";
}

function encodeSseEvent(payload: Record<string, unknown>): string {
  return `data: ${JSON.stringify(payload)}\n\n`;
}

export async function POST(req: Request) {
  let body: CopilotRequestBody;
  try {
    body = (await req.json()) as CopilotRequestBody;
  } catch {
    return new Response(JSON.stringify({ error: "Body JSON non valido" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { messages, draft, step } = body;
  const lastUserMsg =
    [...(messages || [])].reverse().find((m) => m.role === "user")?.content || "";

  const headerKey = req.headers.get("x-gemini-api-key")?.trim();
  const apiKey = headerKey || process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_PRO_MODEL?.trim() || "gemini-2.5-flash";

  const encoder = new TextEncoder();

  // Fallback stream immediato se GEMINI_API_KEY non è ancora configurata
  if (!apiKey) {
    const localReply = buildLocalChatReply(lastUserMsg, draft, step);
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode(encodeSseEvent({ type: "meta", source: "local" })));
        controller.enqueue(
          encoder.encode(encodeSseEvent({ type: "chunk", text: localReply.text }))
        );
        if (localReply.suggestedPatch) {
          controller.enqueue(
            encoder.encode(
              encodeSseEvent({
                type: "patch",
                label: localReply.suggestedPatch.label,
                patch: localReply.suggestedPatch.patch,
              })
            )
          );
        }
        controller.enqueue(encoder.encode(encodeSseEvent({ type: "done" })));
        controller.close();
      },
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
      },
    });
  }

  const diag = analyzeBudgetAdequacy(draft.grill);
  const traps = detectTraps(draft);

  const systemInstruction = `Sei "Google Ads Copilot", un super esperto senior di campagne Google Ads.
Stile OBBLIGATORIO:
- Pochissima teoria (solo 1-2 righe per spiegare il PERCHÉ), MOLTA pratica operativa.
- Rispondi sempre in italiano, diretto, chiaro e strutturato con elenchi puntati brevi.
- Adatta il linguaggio al livello dell'utente: ${draft.level === "expert" ? "ESPERTO (conciso, metriche, match types, bidding mechanics)" : "PRINCIPIANTE (semplice, zero gergo non spiegato, rassicurante e anti-errore)"}.
- Conosci ESATTAMENTE cosa l'utente ha aperto sulla schermata sinistra (step: ${step}):
  - Business: ${draft.grill.businessName || "non indicato"} | Settore: ${draft.grill.sector} | Prodotto/Servizio: ${draft.grill.productService || "non indicato"}
  - URL landing: ${draft.grill.landingUrl || "non indicato"} | Obiettivo: ${draft.grill.goal}
  - Zona: ${draft.grill.geoScope} (${draft.grill.geoLocationsText})
  - Budget giornaliero: ${formatEur(draft.grill.dailyBudget)} (CPC stimato medio: ${formatEur(diag.cpcMid)}, clic/g stimati: ${diag.estimatedDailyClicks}, diagnosi: ${diag.status}, min consigliato: ${formatEur(diag.recommendedMinDailyBudget)})
  - Storico conversioni: ${draft.grill.hasPastConversions ? `${draft.grill.monthlyConversionsCount}/mese` : "nessuno (account nuovo)"}
  - Tipo campagna: ${draft.settings.campaignType} | Strategia offerta: ${draft.settings.biddingStrategy} | Max CPC: ${draft.settings.maxCpcCap}€
  - Rete Display su Search: ${draft.settings.includeDisplayNetwork} | Partner: ${draft.settings.includeSearchPartners} | Geo option: ${draft.settings.geoOption}
  - Tracking primario attivo: ${draft.tracking.hasPrimaryConversion}
  - Trappole attive: ${traps.length ? traps.map((t) => t.title).join("; ") : "Nessuna"}
  - Keyword caricate: ${draft.structure.keywords.length} | Negative: ${draft.structure.negativeKeywords.length}
  - Titoli RSA: ${draft.ads.headlines.length} | Descrizioni: ${draft.ads.descriptions.length}

Se proponi una modifica concreta che può essere applicata con 1 clic sulla schermata sinistra (es. cambiare budget, disattivare Rete Display, cambiare geoOption a "PRESENCE", cambiare strategia di offerta o campaignType), chiudi la risposta con UN SOLO blocco opzionale in questo formato esatto (solo se i campi esistono):
[ACTION_PATCH]{"label":"Testo breve pulsante","patch":{"settings":{"includeDisplayNetwork":false,"geoOption":"PRESENCE"}}}[/ACTION_PATCH]
Chiavi valide dentro "patch":
- grill: dailyBudget, geoScope, goal
- tracking: hasPrimaryConversion, hasGa4OrGtag, enhancedConversions, consentModeV2
- settings: campaignType, biddingStrategy, maxCpcCap, includeDisplayNetwork, includeSearchPartners, geoOption ("PRESENCE"|"PRESENCE_OR_INTEREST"), urlExpansion
- structure: excludeMobileApps, excludeSensitiveCategories, excludeKidsChannels, negativeKeywords (array stringhe)
- ads: headlines (array <=30 car.), descriptions (array <=90 car.), callouts (array <=25 car.)
Non inventare dati reali di aste Google Ads: specifica chiaramente che i CPC mostrati sono stime di mercato Italia finché non si collega Google Ads API.`;

  const geminiContents = (messages || []).slice(-10).map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  try {
    const upstream = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: geminiContents,
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 900,
          },
        }),
      }
    );

    if (!upstream.ok || !upstream.body) {
      const localReply = buildLocalChatReply(lastUserMsg, draft, step);
      const fallbackStream = new ReadableStream({
        start(controller) {
          controller.enqueue(encoder.encode(encodeSseEvent({ type: "meta", source: "local" })));
          controller.enqueue(
            encoder.encode(
              encodeSseEvent({
                type: "chunk",
                text:
                  localReply.text +
                  "\n\n*(Nota: quota gratuita Gemini temporaneamente raggiunta o chiave non valida; risposta generata dalla Guida Esperta Locale.)*",
              })
            )
          );
          if (localReply.suggestedPatch) {
            controller.enqueue(
              encoder.encode(
                encodeSseEvent({
                  type: "patch",
                  label: localReply.suggestedPatch.label,
                  patch: localReply.suggestedPatch.patch,
                })
              )
            );
          }
          controller.enqueue(encoder.encode(encodeSseEvent({ type: "done" })));
          controller.close();
        },
      });
      return new Response(fallbackStream, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
        },
      });
    }

    const reader = upstream.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    const stream = new ReadableStream({
      async start(controller) {
        controller.enqueue(encoder.encode(encodeSseEvent({ type: "meta", source: "gemini" })));
        try {
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() ?? "";
            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed.startsWith("data:")) continue;
              const jsonStr = trimmed.slice(5).trim();
              if (!jsonStr || jsonStr === "[DONE]") continue;
              try {
                const parsed = JSON.parse(jsonStr) as {
                  candidates?: Array<{
                    content?: { parts?: Array<{ text?: string }> };
                  }>;
                };
                const text =
                  parsed.candidates?.[0]?.content?.parts
                    ?.map((p) => p.text || "")
                    .join("") || "";
                if (text) {
                  controller.enqueue(
                    encoder.encode(encodeSseEvent({ type: "chunk", text }))
                  );
                }
              } catch {
                // Ignora frammenti SSE parziali non JSON
              }
            }
          }
        } catch {
          controller.enqueue(
            encoder.encode(
              encodeSseEvent({
                type: "chunk",
                text: "\n\n*(Connessione interrotta; puoi riprovare la domanda.)*",
              })
            )
          );
        } finally {
          controller.enqueue(encoder.encode(encodeSseEvent({ type: "done" })));
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
      },
    });
  } catch {
    const localReply = buildLocalChatReply(lastUserMsg, draft, step);
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode(encodeSseEvent({ type: "meta", source: "local" })));
        controller.enqueue(
          encoder.encode(encodeSseEvent({ type: "chunk", text: localReply.text }))
        );
        controller.enqueue(encoder.encode(encodeSseEvent({ type: "done" })));
        controller.close();
      },
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
      },
    });
  }
}
