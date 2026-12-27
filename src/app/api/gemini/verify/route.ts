import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const apiKey = req.headers.get("x-gemini-api-key")?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { ok: false, error: "Inserisci prima una chiave API Gemini." },
      { status: 400 }
    );
  }

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?pageSize=1&key=${encodeURIComponent(apiKey)}`,
      {
        method: "GET",
        signal: AbortSignal.timeout(7000),
      }
    );

    if (!res.ok) {
      return NextResponse.json(
        {
          ok: false,
          error:
            res.status === 400 || res.status === 403
              ? "Chiave non valida o non autorizzata. Controlla di aver copiato tutta la stringa AIza..."
              : `Risposta inattesa da Google AI (${res.status}). Riprova tra poco.`,
        },
        { status: 200 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: "Impossibile contattare Google AI al momento. Riprova tra poco.",
      },
      { status: 200 }
    );
  }
}
