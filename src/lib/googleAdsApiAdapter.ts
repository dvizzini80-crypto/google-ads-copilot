import type { CampaignDraft } from "@/types/campaign";

/**
 * Adapter predisposto per l'Opzione B (collegamento diretto GRATUITO tramite Google Ads API).
 * Finché le variabili d'ambiente MCC non vengono inserite su Netlify/server,
 * l'app opera in Opzione A (schede guidate + copia rapida + export CSV Editor).
 */
export function isGoogleAdsApiConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_ADS_DEVELOPER_TOKEN &&
      process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_SECRET
  );
}

export interface GoogleAdsSyncPayload {
  mode: "CREATE_PAUSED_DRAFT" | "FETCH_SEARCH_TERMS" | "KEYWORD_IDEAS";
  customerId?: string;
  draft?: CampaignDraft;
}

export function getGoogleAdsSetupChecklist(): string[] {
  return [
    "Crea o apri un account Google Ads Manager (MCC).",
    "Vai in Strumenti → Centro API e richiedi un Developer Token (gratuito).",
    "In Google Cloud Console crea un OAuth 2.0 Client ID (Web Application) con scope https://www.googleapis.com/auth/adwords.",
    "Imposta su Netlify le variabili: GOOGLE_ADS_DEVELOPER_TOKEN, GOOGLE_ADS_LOGIN_CUSTOMER_ID, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET.",
    "Da quel momento questa stessa interfaccia attiverà la creazione diretta in stato PAUSED e i volumi Keyword Planner reali.",
  ];
}
