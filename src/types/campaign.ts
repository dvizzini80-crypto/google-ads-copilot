export type CampaignType = "SEARCH" | "PMAX" | "DISPLAY" | "SHOPPING" | "VIDEO";

export type UserLevel = "beginner" | "expert";

export type WorkspaceMode = "wizard" | "audit";

export type WizardStepId =
  | "grill"
  | "tracking"
  | "bidding"
  | "settings"
  | "structure"
  | "ads"
  | "launch";

export type BusinessGoal =
  | "leads"
  | "ecommerce"
  | "local_visits"
  | "awareness";

export type GeoScope = "local" | "province" | "region" | "national" | "international";

export type SectorId =
  | "local_services"
  | "professional"
  | "medical_dental"
  | "ecommerce_general"
  | "ecommerce_fashion"
  | "b2b_saas"
  | "real_estate"
  | "hospitality"
  | "education"
  | "other";

export type BiddingStrategy =
  | "MAXIMIZE_CLICKS"
  | "MAXIMIZE_CONVERSIONS"
  | "TARGET_CPA"
  | "MAXIMIZE_CONVERSION_VALUE"
  | "TARGET_ROAS"
  | "MANUAL_CPC"
  | "TARGET_CPM";

export type KeywordMatchType = "EXACT" | "PHRASE" | "BROAD";

export interface KeywordItem {
  id: string;
  text: string;
  matchType: KeywordMatchType;
  adGroup: string;
}

export interface SitelinkItem {
  id: string;
  text: string; // max 25
  desc1: string; // max 35
  desc2: string; // max 35
  url: string;
}

export interface ConversionChecks {
  hasGa4OrGtag: boolean;
  hasPrimaryConversion: boolean;
  enhancedConversions: boolean;
  consentModeV2: boolean;
  primaryActionName: string;
  conversionValueType: "fixed" | "dynamic" | "none";
}

export interface GrillMeState {
  completed: boolean;
  currentQuestionIndex: number;
  businessName: string;
  sector: SectorId;
  productService: string;
  landingUrl: string;
  goal: BusinessGoal;
  geoScope: GeoScope;
  geoLocationsText: string;
  avgCustomerValue: number;
  marginPercent: number;
  dailyBudget: number;
  hasPastConversions: boolean;
  monthlyConversionsCount: number;
}

export interface CampaignSettings {
  campaignName: string;
  campaignType: CampaignType;
  biddingStrategy: BiddingStrategy;
  maxCpcCap: number;
  targetCpa: number;
  targetRoas: number;
  includeSearchPartners: boolean;
  includeDisplayNetwork: boolean; // Classic default trap on Search!
  geoOption: "PRESENCE" | "PRESENCE_OR_INTEREST"; // Classic default trap!
  languages: string[];
  schedulePreset: "all_day" | "business_hours" | "extended_day" | "custom";
  scheduleNote: string;
  mobileBidAdjust: number; // -100 to +100
  desktopBidAdjust: number;
  tabletBidAdjust: number;
  urlExpansion: boolean; // PMax trap if uncontrolled
  autoCreatedAssets: boolean;
  brandExclusionApplied: boolean;
  frequencyCapPerDay: number; // Display / Video
}

export interface CampaignStructure {
  // Search
  adGroups: string[];
  keywords: KeywordItem[];
  negativeKeywords: string[];
  // PMax
  pmaxAssetGroupName: string;
  pmaxSearchThemes: string[];
  pmaxAudienceSignals: string;
  // Shopping
  merchantCenterConnected: boolean;
  productFeedApproved: boolean;
  shoppingPriority: "LOW" | "MEDIUM" | "HIGH";
  shoppingProductGroups: string[];
  // Display / Video
  excludeMobileApps: boolean;
  excludeSensitiveCategories: boolean;
  excludeKidsChannels: boolean;
  audienceTargeting: string;
  youtubeVideoUrl: string;
  videoFormat: "SKIPPABLE_INSTREAM" | "IN_FEED" | "SHORTS" | "BUMPER";
}

export interface CampaignAds {
  finalUrl: string;
  path1: string; // max 15
  path2: string; // max 15
  headlines: string[]; // max 30 chars each (up to 15)
  descriptions: string[]; // max 90 chars each (up to 4)
  longHeadlines: string[]; // PMax / Display (max 90)
  businessNameAd: string; // max 25
  videoHook: string;
  videoCta: string; // max 10
  sitelinks: SitelinkItem[];
  callouts: string[]; // max 25
  structuredSnippetsHeader: string;
  structuredSnippetsValues: string[];
  phoneExtension: string;
}

export interface CampaignDraft {
  id: string;
  updatedAt: string;
  level: UserLevel;
  grill: GrillMeState;
  tracking: ConversionChecks;
  settings: CampaignSettings;
  structure: CampaignStructure;
  ads: CampaignAds;
  launchConfirmedPaused: boolean;
}

export interface BudgetDiagnosis {
  status: "good" | "warning" | "critical";
  cpcLow: number;
  cpcMid: number;
  cpcHigh: number;
  estimatedDailyClicks: number;
  estimatedMonthlyBudget: number;
  recommendedMinDailyBudget: number;
  estimatedMonthlyConversionsLow: number;
  estimatedMonthlyConversionsHigh: number;
  recommendedCampaignType: CampaignType;
  recommendedBidding: BiddingStrategy;
  summary: string;
  why: string;
  optionIncreaseBudget: {
    label: string;
    newDailyBudget: number;
    explanation: string;
  };
  optionTightenStrategy: {
    label: string;
    newGeoScope: GeoScope;
    newCampaignType: CampaignType;
    explanation: string;
  };
  dataSourceNote: string;
}

export interface TrapAlert {
  id: string;
  step: WizardStepId;
  severity: "critical" | "warning" | "info";
  title: string;
  why: string;
  patchLabel?: string;
  patch?: CampaignPatch;
}

export interface CampaignPatch {
  level?: UserLevel;
  grill?: Partial<GrillMeState>;
  tracking?: Partial<ConversionChecks>;
  settings?: Partial<CampaignSettings>;
  structure?: Partial<CampaignStructure>;
  ads?: Partial<CampaignAds>;
}

export interface AutoSuggestion {
  step: WizardStepId | "audit";
  severity: "good" | "warning" | "critical";
  headline: string;
  recommendation: string;
  why: string;
  nextStepHint: string;
  patchLabel?: string;
  patch?: CampaignPatch;
  source: "gemini" | "local";
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  action: string;
  before: string;
  after: string;
  source: "ai_patch" | "manual" | "audit";
}

export interface SearchTermRow {
  term: string;
  campaign: string;
  clicks: number;
  impressions: number;
  cost: number;
  conversions: number;
  ctr: number;
}

export interface AuditCheckInputs {
  displayNetworkOnSearch: boolean;
  geoPresenceOrInterest: boolean;
  searchPartnersUnmonitored: boolean;
  hasNegativeList: boolean;
  lowAdStrengthCount: number;
  avgQualityScore: number;
  dailyBudget: number;
  avgCpc: number;
  daysAnalyzed: number;
  totalSpend: number;
  totalConversions: number;
  isDemoData: boolean;
}

export interface AuditActionCard {
  id: string;
  severity: "critical" | "warning" | "good";
  category: string;
  title: string;
  before: string;
  after: string;
  why: string;
  copyPayload?: string;
  copyLabel?: string;
  applied?: boolean;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  source?: "gemini" | "local";
  suggestedPatch?: {
    label: string;
    patch: CampaignPatch;
    applied?: boolean;
  };
}

export interface ServerCapabilities {
  geminiConfigured: boolean;
  geminiFastModel: string;
  geminiProModel: string;
  googleAdsApiConfigured: boolean;
  mode: "option_a_guided" | "option_b_api_ready";
}
