import type { MailSignatureCard } from "./mail";
import type { BaseQueryParams } from "./common";
import type { WebsiteAiReviewSettings, WebsiteAiReviewUsage } from "./website-ai-review";

export type LanguageTools = Pick<WebsiteAiReviewSettings, "translationEnabled" | "polishEnabled"> & {
  signature: MailSignatureCard | null;
};
export type LanguageMode = "translate" | "polish" | "email";
export type LanguageDirection = "auto" | "zh-en" | "en-zh";
export type LanguageStatus = "running" | "completed" | "failed";

export interface LanguageTask {
  requestId: string;
  mode: LanguageMode;
  direction: LanguageDirection;
  input: string;
}

export interface LanguageResult {
  id: string;
  status: LanguageStatus;
  sourceLanguage: "zh" | "en" | null;
  result: string | null;
  failure: string | null;
}

export interface LanguageTaskResult extends LanguageResult {
  numberReview: { kind: "unverified"; preview: string } | {
    preview: string;
    kind: "blocked" | "format";
    missing: string;
    extra: string;
    missingMore: number;
    extraMore: number;
  } | null;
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
  status?: LanguageStatus;
  actor?: string;
  keyword?: string;
  from?: string;
  to?: string;
}
