import { NextResponse } from "next/server";
import { isGoogleAdsApiConfigured } from "@/lib/googleAdsApiAdapter";
import type { ServerCapabilities } from "@/types/campaign";

export const dynamic = "force-dynamic";

export async function GET() {
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
  const googleAdsApiConfigured = isGoogleAdsApiConfigured();

  const capabilities: ServerCapabilities = {
    geminiConfigured,
    geminiFastModel: process.env.GEMINI_FAST_MODEL?.trim() || "gemini-2.5-flash",
    geminiProModel: process.env.GEMINI_PRO_MODEL?.trim() || "gemini-2.5-flash",
    googleAdsApiConfigured,
    mode: googleAdsApiConfigured ? "option_b_api_ready" : "option_a_guided",
  };

  return NextResponse.json(capabilities);
}
