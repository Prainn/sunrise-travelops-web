import type { BaseQueryParams } from "./common";
import type { WebsiteOutput, WebsiteValidation } from "./website";

export type WebsiteAiReviewModel = "deepseek-flash" | "deepseek-v4-pro";
export type WebsiteAiReviewStatus = "running" | "completed" | "failed";
export type WebsiteAiReviewMaterialStatus = "changed" | "unchanged" | "unknown";
export type WebsiteAiReviewStepState = "pending" | "running" | "done" | "failed";
export type WebsiteAiReviewImageState = "queued" | "recognizing" | "processed" | "done";
export type WebsiteAiReviewSeverity = "severe" | "medium" | "minor";
export type WebsiteAiReviewReasonCode =
  | "no_permission"
  | "locked"
  | "disabled"
  | "missing_api_key"
  | "validation_errors";

export interface WebsiteAiReviewImageProgress {
  total: number;
  processed: number;
  failed: number;
  state: WebsiteAiReviewImageState;
}

export interface WebsiteAiReviewStep {
  title: string;
  state: WebsiteAiReviewStepState;
  note: string | null;
  images?: WebsiteAiReviewImageProgress;
}

export interface WebsiteAiReviewMaterial {
  source: string;
  channel: "email" | "whatsapp";
  threadId: string;
  messageId: string;
  at: string;
  speaker: string;
  text: string;
  fileName?: string;
  gap?: string;
}

export interface WebsiteAiReviewFinding {
  title: string;
  evidence: string;
  impact: string;
  action: string;
  sources: string[];
}

export interface WebsiteAiReviewReport {
  summary: string;
  coverage: string;
  warningNotes: string[];
  severe: WebsiteAiReviewFinding[];
  medium: WebsiteAiReviewFinding[];
  minor: WebsiteAiReviewFinding[];
}

export interface WebsiteAiReviewUsage {
  input: number;
  output: number;
  total: number;
  cacheHit: number | null;
  cacheMiss: number | null;
  currency: string;
  estimatedCost: number | null;
  rateBasis: string;
  unitRatesPerMillion: number[];
}

export type WebsiteAiCostFeature = "review" | "language" | "suggestion" | "translation" | "tripCard" | "total";

export interface WebsiteAiCostOverviewRow {
  feature: WebsiteAiCostFeature;
  inputTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
  estimatedCost: string | null;
}

export interface WebsiteAiCostOverview {
  currency: "CNY";
  list: WebsiteAiCostOverviewRow[];
  total: WebsiteAiCostOverviewRow;
}

export interface WebsiteAiCostOverviewQuery {
  from?: string;
  to?: string;
}

export interface WebsiteAiReviewCounts {
  severe: number | null;
  medium: number | null;
  minor: number | null;
}

export interface WebsiteAiReviewPlan {
  document?: { name: string; text: string };
  inquiry?: {
    requirements?: string;
    dates?: string[] | null;
    startDate?: string | null;
    days?: number;
    pax?: number | null;
    destinations?: string[];
  };
  itinerary?: {
    title?: string;
    days?: unknown[];
    pax?: number | null;
    serviceDates?: string[] | null;
    pricingMode?: string;
    prices?: unknown[];
  };
  english?: WebsiteOutput;
  chinese?: WebsiteOutput;
  warnings?: WebsiteValidation[];
  resources?: {
    cities?: unknown[];
    hotels?: unknown[];
    attractions?: unknown[];
    routes?: unknown[];
    patterns?: unknown[];
  };
}

export interface WebsiteAiReviewItem {
  id: string;
  itineraryId: string | null;
  inquiryId: string | null;
  inquiryCode: string | null;
  version: number | null;
  inquiryVersion: number | null;
  title: string;
  ownerId: string;
  ownerName: string;
  actorId: string;
  actorName: string;
  status: WebsiteAiReviewStatus;
  model: WebsiteAiReviewModel;
  promptVersion: number;
  counts: WebsiteAiReviewCounts;
  usage: WebsiteAiReviewUsage | null;
  failure: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WebsiteAiReviewDetail extends WebsiteAiReviewItem {
  steps: WebsiteAiReviewStep[];
  warnings: WebsiteValidation[];
  materials: WebsiteAiReviewMaterial[];
  plan: WebsiteAiReviewPlan | null;
  report: WebsiteAiReviewReport | null;
  /** 仅管理端详情接口返回当次审查使用的完整 Prompt。 */
  prompt?: string;
}

export interface WebsiteAiReviewAvailability {
  version: number;
  inquiryVersion: number;
  eligible: boolean;
  reasons: string[];
  reasonCodes: WebsiteAiReviewReasonCode[];
  warnings: WebsiteValidation[];
  channels: {
    mail: number;
    whatsapp: number;
  };
  latest: {
    id: string;
    status: WebsiteAiReviewStatus;
  } | null;
  materialStatus: WebsiteAiReviewMaterialStatus;
}

export interface WebsiteAiReviewStartPayload {
  includeNoShopping: boolean;
  version: number;
  inquiryVersion: number;
  acknowledgedWarnings: string[];
  requestId: string;
}

export interface WebsiteAiReviewQueryParams extends BaseQueryParams {
  keyword?: string;
  itineraryId?: string;
  ownerId?: string;
  status?: WebsiteAiReviewStatus;
  from?: string;
  to?: string;
}

export interface WebsiteAiReviewCheckResult {
  at: string;
  model: WebsiteAiReviewModel;
  ok: boolean;
  message: string;
  matchesSaved: boolean;
}

export interface WebsiteAiReviewSettings {
  version: number;
  enabled: boolean;
  translationEnabled: boolean;
  polishEnabled: boolean;
  suggestionEnabled: boolean;
  messageTranslationEnabled: boolean;
  model: WebsiteAiReviewModel;
  models: WebsiteAiReviewModel[];
  hasKey: boolean;
  maskedKey: string | null;
  prompt: string;
  promptVersion: number;
  promptAuthor: string;
  promptPublishedAt: string;
  canManage: boolean;
  lastCheck: WebsiteAiReviewCheckResult | null;
}

export interface WebsiteAiReviewSettingsPayload {
  version: number;
  enabled: boolean;
  translationEnabled: boolean;
  polishEnabled: boolean;
  suggestionEnabled: boolean;
  messageTranslationEnabled: boolean;
  model: WebsiteAiReviewModel;
  prompt: string;
  apiKey?: string;
}

export interface WebsiteAiReviewCheckKeyPayload {
  model: WebsiteAiReviewModel;
  apiKey?: string;
}
