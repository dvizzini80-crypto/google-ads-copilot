import { NextResponse } from "next/server";
import {
  getGoogleAdsSetupChecklist,
  isGoogleAdsApiConfigured,
} from "@/lib/googleAdsApiAdapter";

export const dynamic = "force-dynamic";

export async function POST() {
  if (!isGoogleAdsApiConfigured()) {
    return NextResponse.json(
      {
        status: "not_configured",
        message:
          "Stai usando la modalità Opzione A (schede guidate + copia rapida + CSV Editor). Per attivare la scrittura diretta in stato PAUSED tramite Google Ads API gratuita, configura il Developer Token MCC.",
        checklist: getGoogleAdsSetupChecklist(),
      },
      { status: 501 }
    );
  }

  // Punto di innesto pronto per OAuth 2.0 + GAQL + mutate PAUSED (Opzione B)
  return NextResponse.json(
    {
      status: "ready_for_oauth",
      message:
        "Credenziali MCC rilevate. Completa l'autorizzazione OAuth Google Ads prima di eseguire operazioni di sincronizzazione in stato PAUSED.",
    },
    { status: 200 }
  );
}
