import { NextResponse } from "next/server";
import { analyzeBudgetAdequacy, detectTraps } from "@/lib/benchmarks";
import { buildLocalAutoSuggestion } from "@/lib/specialistEngine";
import type { AutoSuggestion, CampaignDraft, WizardStepId } from "@/types/campaign";

export const dynamic = "force-dynamic";

interface SuggestBody {
  draft: CampaignDraft;
  step: WizardStepId | "audit";
}

export async function POST(req: Request) {
  let body: SuggestBody;
  try {
    body = (await req.json()) as SuggestBody;
  } catch {
    return NextResponse.json({ error: "Body JSON non valido" }, { status: 400 });
  }

  const { draft, step } = body;
  if (!draft || !step) {
    return NextResponse.json({ error: "Parametri mancanti" }, { status: 400 });
  }

  const localFallback = buildLocalAutoSuggestion(draft, step);
  const headerKey = req.headers.get("x-gemini-api-key")?.trim();
  const apiKey = headerKey || process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(localFallback);
  }

  const model = process.env.GEMINI_FAST_MODEL?.trim() || "gemini-2.5-flash";
  const diag = analyzeBudgetAdequacy(draft.grill);
  const traps = detectTraps(draft).map((t) => `${t.severity}: ${t.title}`);

  const prompt = `Sei un Senior Google Ads Specialist pratico (pochissima teoria, zero fuffa, solo scelte concrete e perché in massimo 2 righe).
Lingua: Italiano.
Livello utente: ${draft.level === "expert" ? "Esperto (usa termini tecnici precisi)" : "Principiante (usa parole semplici e rassicuranti)"}.
Step corrente sulla schermata sinistra: ${step}.
Dati campagna:
- Settore: ${draft.grill.sector}, Business: ${draft.grill.businessName || "n.d."}, Servizio: ${draft.grill.productService || "n.d."}
- Obiettivo: ${draft.grill.goal}, Zona: ${draft.grill.geoScope} (${draft.grill.geoLocationsText})
- Budget: ${draft.grill.dailyBudget}€/g (CPC stimato medio ${diag.cpcMid}€, clic/g stimati ${diag.estimatedDailyClicks}, stato budget: ${diag.status})
- Tipo campagna scelto: ${draft.settings.campaignType}, Offerta: ${draft.settings.biddingStrategy}
- Display su Search: ${draft.settings.includeDisplayNetwork}, Partner: ${draft.settings.includeSearchPartners}, Geo: ${draft.settings.geoOption}
- Trappole rilevate: ${traps.length ? traps.join(" | ") : "nessuna"}
- Tracking primaria: ${draft.tracking.hasPrimaryConversion}

Rispondi SOLO con JSON valido avente queste chiavi esatte:
{"headline":"max 55 caratteri","recommendation":"cosa fare ora in 1 frase concreta","why":"perché conviene in massimo 2 righe","nextStepHint":"prossima mossa breve"}`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.25,
            maxOutputTokens: 280,
            responseMimeType: "application/json",
          },
        }),
        signal: AbortSignal.timeout(7000),
      }
    );

    if (!res.ok) {
      return NextResponse.json(localFallback);
    }

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return NextResponse.json(localFallback);
    }

    const parsed = JSON.parse(rawText) as Partial<AutoSuggestion>;
    const merged: AutoSuggestion = {
      ...localFallback,
      headline: parsed.headline?.trim() || localFallback.headline,
      recommendation: parsed.recommendation?.trim() || localFallback.recommendation,
      why: parsed.why?.trim() || localFallback.why,
      nextStepHint: parsed.nextStepHint?.trim() || localFallback.nextStepHint,
      source: "gemini",
    };

    return NextResponse.json(merged);
  } catch {
    return NextResponse.json(localFallback);
  }
}
