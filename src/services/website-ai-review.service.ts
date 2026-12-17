import { LONG_REQUEST_TIMEOUT_MS, request } from "@/api/request";
import type { BaseQueryParams, PageResult } from "@/types/common";
import type {
  WebsiteAiCostOverview,
  WebsiteAiCostOverviewQuery,
  WebsiteAiReviewAvailability,
  WebsiteAiReviewCheckKeyPayload,
  WebsiteAiReviewCheckResult,
  WebsiteAiReviewDetail,
  WebsiteAiReviewItem,
  WebsiteAiReviewQueryParams,
  WebsiteAiReviewSettings,
  WebsiteAiReviewSettingsPayload,
  WebsiteAiReviewStartPayload,
} from "@/types/website-ai-review";

/** 连通性测试由后端限时 30s 请求供应商，前端留出缓冲避免提前中断。 */
const CHECK_KEY_TIMEOUT_MS = 45_000;

export const websiteAiReviewService = {
  submitDocument(requestId: string, requirements: string, file?: File) {
    const form = new FormData();
    form.append("requestId", requestId);
    if (requirements) form.append("requirements", requirements);
    if (file) form.append("file", file);
    return request.post<{ id: string }>("/website/document-reviews", form, { userAction: true, timeoutMs: LONG_REQUEST_TIMEOUT_MS });
  },
  myDocuments(query: BaseQueryParams) {
    return request.get<PageResult<WebsiteAiReviewItem>>("/website/document-reviews", {
      params: { ...query }, cache: "no-store",
    });
  },
  documentDetail(id: string) {
    return request.get<WebsiteAiReviewDetail>(`/website/document-reviews/${encodeURIComponent(id)}`, { cache: "no-store" });
  },
  availability(itineraryId: string, includeNoShopping: boolean) {
    return request.get<WebsiteAiReviewAvailability>(
      `/website/itineraries/${encodeURIComponent(itineraryId)}/ai-review`,
      { params: { includeNoShopping }, cache: "no-store" },
    );
  },
  history(itineraryId: string, query: BaseQueryParams) {
    return request.get<PageResult<WebsiteAiReviewItem>>(
      `/website/itineraries/${encodeURIComponent(itineraryId)}/ai-review/history`,
      { cache: "no-store", params: { ...query } },
    );
  },
  start(itineraryId: string, payload: WebsiteAiReviewStartPayload) {
    return request.post<{ id: string }>(
      `/website/itineraries/${encodeURIComponent(itineraryId)}/ai-review`,
      payload,
      { userAction: true },
    );
  },
  itineraryDetail(reviewId: string) {
    return request.get<WebsiteAiReviewDetail>(
      `/website/itinerary-ai-reviews/${encodeURIComponent(reviewId)}`,
      { cache: "no-store" },
    );
  },
  list(query: WebsiteAiReviewQueryParams) {
    return request.get<PageResult<WebsiteAiReviewItem>>("/website/ai-reviews", {
      cache: "no-store", params: { ...query },
    });
  },
  costOverview(query?: WebsiteAiCostOverviewQuery) {
    return request.get<WebsiteAiCostOverview>("/website/ai-reviews/cost-overview", {
      cache: "no-store",
      params: query ? { ...query } : undefined,
    });
  },
  managementDetail(reviewId: string) {
    return request.get<WebsiteAiReviewDetail>(
      `/website/ai-reviews/${encodeURIComponent(reviewId)}`,
      { cache: "no-store" },
    );
  },
  settings() {
    return request.get<WebsiteAiReviewSettings>("/website/ai-reviews/settings");
  },
  saveSettings(payload: WebsiteAiReviewSettingsPayload) {
    return request.put<WebsiteAiReviewSettings>("/website/ai-reviews/settings", payload, {
      userAction: true,
    });
  },
  checkKey(payload: WebsiteAiReviewCheckKeyPayload) {
    return request.post<WebsiteAiReviewCheckResult | null>(
      "/website/ai-reviews/check-key",
      payload,
      { userAction: true, timeoutMs: CHECK_KEY_TIMEOUT_MS },
    );
  },
};
