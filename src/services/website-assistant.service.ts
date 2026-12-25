import { LONG_REQUEST_TIMEOUT_MS, request } from "@/api/request";
import type { BaseQueryParams } from "@/types/common";
import type {
  AssistantFeedback,
  AssistantFormChangePayload,
  AssistantFormStartPayload,
  AssistantFormTask,
  AssistantSession,
  AssistantSessionDetail,
  AssistantSessionsResponse,
} from "@/types/website-assistant";

const BASE = "/website/assistant";

export const websiteAssistantService = {
  // 会话与消息
  sessions(query: BaseQueryParams & { keyword?: string; archived?: "true" | "false" }) {
    return request.get<AssistantSessionsResponse>(`${BASE}/sessions`, {
      cache: "no-store",
      params: { ...query },
    });
  },
  createSession(payload: { title?: string; continued?: string } = {}) {
    return request.post<AssistantSession>(`${BASE}/sessions`, payload, { userAction: true });
  },
  sessionDetail(sessionId: string) {
    return request.get<AssistantSessionDetail>(
      `${BASE}/sessions/${encodeURIComponent(sessionId)}`,
      { cache: "no-store" },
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
  startForm(payload: AssistantFormStartPayload) {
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
