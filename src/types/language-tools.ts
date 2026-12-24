import type { MailSignatureCard } from "./mail";
import type { BaseQueryParams } from "./common";
import type { WebsiteAiReviewSettings, WebsiteAiReviewUsage } from "./website-ai-review";

export type LanguageTools = Pick<WebsiteAiReviewSettings, "translationEnabled" | "polishEnabled"> & {
  signature: MailSignatureCard | null;
};
export type LanguageMode = "translate" | "polish" | "email";
export type LanguageDirection = "auto" | "zh-en" | "en-zh";

export interface LanguageTask {
  requestId: string;
  mode: LanguageMode;
  direction: LanguageDirection;
  input: string;
}

export interface LanguageResult {
  id: string;
  status: "running" | "completed" | "failed";
  sourceLanguage: "zh" | "en" | null;
  result: string | null;
  failure: string | null;
}

export interface LanguageTaskResult extends LanguageResult {
  numberReview: { preview: string; missing: string; extra: string } | null;
}

export interface LanguageRecord extends LanguageResult, Omit<LanguageTask, "requestId"> {
  failureDetail: {
    stage: "generation" | "review";
    content: string | null;
    review: string | null;
  } | null;
  actorName: string;
  username: string;
  createdAt: string;
  usage: WebsiteAiReviewUsage | null;
  model: string;
}

export interface LanguageQuery extends BaseQueryParams {
  mode?: LanguageMode;
  actor?: string;
  keyword?: string;
  from?: string;
  to?: string;
}
