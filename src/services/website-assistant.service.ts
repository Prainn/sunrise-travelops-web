import { LONG_REQUEST_TIMEOUT_MS, request } from "@/api/request";
import type { BaseQueryParams, PageResult } from "@/types/common";
import type {
  AssistantCheckResult,
  AssistantFeedback,
  AssistantFormChangePayload,
  AssistantFormStartPayload,
  AssistantIntakePayload,
  AssistantFormTask,
  AssistantRecordDetail,
  AssistantServiceKey,
  AssistantSession,
  AssistantSessionDetail,
  AssistantSessionsResponse,
  AssistantSettings,
  AssistantSettingsPayload,
  AssistantUsageQuery,
  AssistantUsageResponse,
  ImportCandidateKind,
  ImportDecisionPayload,
  ImportExtractResponse,
  ImportFileRecord,
  ImportLimits,
  ImportPartsResponse,
  ImportResourcesPayload,
  KnowledgeArticle,
  KnowledgeEntriesQuery,
  KnowledgeEntry,
  KnowledgeHistoryRecord,
} from "@/types/website-assistant";

const BASE = "/website/assistant";
const CHECK_TIMEOUT_MS = 45_000;

export const websiteAssistantService = {
  // 配置与用量
  settings() {
    return request.get<AssistantSettings>(`${BASE}/settings`, { cache: "no-store" });
  },
  saveSettings(payload: AssistantSettingsPayload) {
    return request.put<AssistantSettings>(`${BASE}/settings`, payload, {
      userAction: true,
      timeoutMs: LONG_REQUEST_TIMEOUT_MS,
    });
  },
  checkService(service: AssistantServiceKey) {
    return request.post<AssistantCheckResult>(
      `${BASE}/settings/check`,
      { service },
      { userAction: true, timeoutMs: CHECK_TIMEOUT_MS },
    );
  },
  usage(query: AssistantUsageQuery) {
    return request.get<AssistantUsageResponse>(`${BASE}/usage`, {
      cache: "no-store",
      params: { ...query },
    });
  },

  // 知识库
  limits() {
    return request.get<ImportLimits>(`${BASE}/limits`, { cache: "no-store" });
  },
  entries(query: KnowledgeEntriesQuery) {
    return request.get<PageResult<KnowledgeEntry>>(`${BASE}/entries`, {
      cache: "no-store",
      params: { ...query },
    });
  },
  entryHistory(id: string) {
    return request.get<KnowledgeHistoryRecord[]>(
      `${BASE}/entries/${encodeURIComponent(id)}/history`,
      { cache: "no-store" },
    );
  },
  createEntry(article: KnowledgeArticle) {
    return request.post<KnowledgeEntry>(`${BASE}/entries`, article, { userAction: true });
  },
  updateEntry(id: string, version: number, content: KnowledgeArticle) {
    return request.put<KnowledgeEntry>(
      `${BASE}/entries/${encodeURIComponent(id)}`,
      { version, content },
      { userAction: true },
    );
  },
  batchEntries(action: "submit" | "approve" | "publish", items: { id: string; version: number }[]) {
    return request.post<{ completed: number; pending: number; failed: { id: string; message: string }[] }>(
      `${BASE}/entries/batch-${action}`,
      { items },
      { userAction: true, timeoutMs: LONG_REQUEST_TIMEOUT_MS },
    );
  },
  submitEntry(id: string, version: number) {
    return request.post<KnowledgeEntry>(
      `${BASE}/entries/${encodeURIComponent(id)}/submit`,
      { version },
      { userAction: true },
    );
  },
  approveEntry(id: string, version: number) {
    return request.post<KnowledgeEntry>(
      `${BASE}/entries/${encodeURIComponent(id)}/approve`,
      { version },
      { userAction: true },
    );
  },
  returnEntry(id: string, version: number, reason: string) {
    return request.post<KnowledgeEntry>(
      `${BASE}/entries/${encodeURIComponent(id)}/return`,
      { version, reason },
      { userAction: true },
    );
  },
  publishEntry(id: string, version: number) {
    return request.post<KnowledgeEntry>(
      `${BASE}/entries/${encodeURIComponent(id)}/publish`,
      { version },
      { userAction: true, timeoutMs: CHECK_TIMEOUT_MS },
    );
  },
  disableEntry(id: string, version: number, reason?: string) {
    return request.post<KnowledgeEntry>(
      `${BASE}/entries/${encodeURIComponent(id)}/disable`,
      reason ? { version, reason } : { version },
      { userAction: true },
    );
  },
  recheckEntry(id: string, version: number, reason?: string) {
    return request.post<KnowledgeEntry>(
      `${BASE}/entries/${encodeURIComponent(id)}/recheck`,
      reason ? { version, reason } : { version },
      { userAction: true },
    );
  },

  // 资料导入与候选审核
  uploadFile(file: File) {
    const form = new FormData();
    form.append("file", file);
    return request.post<{ id: string; duplicate: boolean }>(`${BASE}/files`, form, {
      userAction: true,
      timeoutMs: LONG_REQUEST_TIMEOUT_MS,
    });
  },
  files(query: BaseQueryParams) {
    return request.get<PageResult<ImportFileRecord>>(`${BASE}/files`, {
      cache: "no-store",
      params: { ...query },
    });
  },
  fileParts(
    fileId: string,
    query: BaseQueryParams & { kind?: ImportCandidateKind | ""; state?: string },
  ) {
    return request.get<ImportPartsResponse>(`${BASE}/files/${encodeURIComponent(fileId)}/parts`, {
      cache: "no-store",
      params: { ...query },
    });
  },
  downloadFile(fileId: string) {
    return request.getBlob(`${BASE}/files/${encodeURIComponent(fileId)}/download`, {
      userAction: true,
      cache: "no-store",
    });
  },
  removeFile(fileId: string) {
    return request.delete<{ id: string; removed: boolean }>(
      `${BASE}/files/${encodeURIComponent(fileId)}`,
      { body: { confirm: true }, userAction: true },
    );
  },
  extractParts(fileId: string, parts: string[]) {
    return request.post<ImportExtractResponse>(
      `${BASE}/files/${encodeURIComponent(fileId)}/extract`,
      { parts },
      { userAction: true, timeoutMs: LONG_REQUEST_TIMEOUT_MS },
    );
  },
  decideCandidates(fileId: string, payload: ImportDecisionPayload) {
    return request.post<{ id: string; resultId?: string }>(
      `${BASE}/files/${encodeURIComponent(fileId)}/decisions`,
      payload,
      { userAction: true },
    );
  },
  commitResources(fileId: string, payload: ImportResourcesPayload) {
    return request.post<{ id: string; version: number }>(
      `${BASE}/files/${encodeURIComponent(fileId)}/resources`,
      payload,
      { userAction: true },
    );
  },

  // 会话与消息
  sessions(query: BaseQueryParams & { keyword?: string; archived?: "true" | "false" }) {
    return request.get<AssistantSessionsResponse>(`${BASE}/sessions`, {
      cache: "no-store",
      params: { ...query },
    });
  },
  createSession(payload: { title?: string; continued?: string; intake?: boolean } = {}) {
    return request.post<AssistantSession>(`${BASE}/sessions`, payload, { userAction: true });
  },
  sessionDetail(sessionId: string) {
    return request.get<AssistantSessionDetail>(
      `${BASE}/sessions/${encodeURIComponent(sessionId)}`,
      { cache: "no-store" },
    );
  },
  intakeRecord(sessionId: string, turnId: string, attempt: number) {
    return request.get<AssistantRecordDetail>(
      `${BASE}/sessions/${encodeURIComponent(sessionId)}/turns/${encodeURIComponent(turnId)}/record`,
      { cache: "no-store", params: { attempt } },
    );
  },
  updateSession(sessionId: string, payload: { version: number; title?: string; archived?: boolean }) {
    return request.put<AssistantSession>(
      `${BASE}/sessions/${encodeURIComponent(sessionId)}`,
      payload,
      { userAction: true },
    );
  },
  deleteSession(sessionId: string, payload: { version: number; confirm: true; references: string[] }) {
    return request.delete<{ id: string; removed: boolean }>(
      `${BASE}/sessions/${encodeURIComponent(sessionId)}`,
      { body: payload, userAction: true },
    );
  },
  sendTurn(
    sessionId: string,
    payload: { requestId: string; question: string; refs?: string[]; retry?: boolean },
  ) {
    return request.post<AssistantSessionDetail>(
      `${BASE}/sessions/${encodeURIComponent(sessionId)}/turns`,
      payload,
      { userAction: true, timeoutMs: LONG_REQUEST_TIMEOUT_MS },
    );
  },
  stopTurn(sessionId: string, turnId: string) {
    return request.post<{ id: string }>(
      `${BASE}/sessions/${encodeURIComponent(sessionId)}/turns/${encodeURIComponent(turnId)}/stop`,
      undefined,
      { userAction: true },
    );
  },
  feedbackTurn(sessionId: string, turnId: string, feedback: AssistantFeedback) {
    return request.put<{ id: string; feedback: AssistantFeedback }>(
      `${BASE}/sessions/${encodeURIComponent(sessionId)}/turns/${encodeURIComponent(turnId)}/feedback`,
      { feedback },
      { userAction: true },
    );
  },

  // 从定稿建单
  startForm(payload: AssistantFormStartPayload | AssistantIntakePayload) {
    return request.post<AssistantFormTask>(`${BASE}/forms`, payload, {
      userAction: true,
      timeoutMs: LONG_REQUEST_TIMEOUT_MS,
    });
  },
  getForm(taskId: string) {
    return request.get<AssistantFormTask>(`${BASE}/forms/${encodeURIComponent(taskId)}`, {
      cache: "no-store",
    });
  },
  changeForm(taskId: string, payload: AssistantFormChangePayload) {
    return request.put<AssistantFormTask>(
      `${BASE}/forms/${encodeURIComponent(taskId)}`,
      payload,
      { userAction: true, timeoutMs: LONG_REQUEST_TIMEOUT_MS },
    );
  },
  confirmForm(taskId: string, version: number) {
    return request.post<AssistantFormTask>(
      `${BASE}/forms/${encodeURIComponent(taskId)}/confirm`,
      { version, confirm: true },
      { userAction: true, timeoutMs: LONG_REQUEST_TIMEOUT_MS },
    );
  },
};
