import { API_BASE_URL, refreshAccessToken } from "@/api/request";
import { AuthStorage } from "@/utils/auth-storage";
import { sessionGate } from "@/utils/session-gate";
import type { WebsiteAiReviewStatus, WebsiteAiReviewStep } from "@/types/website-ai-review";

export type ReviewConnectionState = "idle" | "connecting" | "reconnecting" | "offline" | "denied" | "invalid" | "auth";
interface ProgressFrame {
  type: "progress";
  reviewId: string;
  status: WebsiteAiReviewStatus;
  steps: WebsiteAiReviewStep[];
}

/** One subscription per displayed review. Only the socket is retried. */
export function subscribeReviewProgress(
  reviewId: string,
  view: "itinerary" | "management" | "standalone",
  progress: (frame: ProgressFrame) => void,
  status: (state: ReviewConnectionState) => void,
) {
  let socket: WebSocket | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let disposed = false;
  let attempts = 0;
  let refreshed = false;

  function disconnect() {
    clearTimeout(timer);
    const previous = socket;
    socket = null;
    if (previous) {
      previous.onopen = previous.onmessage = previous.onclose = null;
      previous.close();
    }
  }

  function stop() {
    disposed = true;
    disconnect();
  }

  function retry() {
    if (disposed) return;
    if (attempts >= 5) {
      status("offline");
      return;
    }
    status("reconnecting");
    timer = setTimeout(connect, 1000 * 2 ** attempts++);
  }

  function connect() {
    if (disposed || sessionGate.isRetired() || sessionGate.isStale()) return;
    if (sessionGate.isFrozen()) { retry(); return; }
    const token = AuthStorage.getAccessToken();
    if (!token) { status("auth"); return; }
    let ws: WebSocket;
    try {
      const url = new URL(API_BASE_URL + "/website/ai-review-progress", globalThis.location.href);
      url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
      ws = new WebSocket(url);
    } catch {
      retry();
      return;
    }
    socket = ws;
    ws.onopen = () => {
      if (socket !== ws || sessionGate.isRetired() || sessionGate.isStale()) return;
      ws.send(JSON.stringify({ type: "subscribe", reviewId, view, accessToken: token }));
    };
    ws.onmessage = event => {
      if (socket !== ws || sessionGate.isRetired() || sessionGate.isStale()) return;
      let frame: ProgressFrame;
      try {
        frame = JSON.parse(event.data);
        if (frame?.type !== "progress" || frame.reviewId !== reviewId
          || !["running", "completed", "failed"].includes(frame.status) || !Array.isArray(frame.steps)) throw new Error();
      } catch {
        stop();
        status("invalid");
        return;
      }
      attempts = 0;
      refreshed = false;
      if (frame.status !== "running") stop();
      status("idle");
      progress(frame);
    };
    ws.onclose = async ({ code }) => {
      if (socket !== ws) return;
      socket = null;
      if (code === 4400 || code === 4403) { status(code === 4403 ? "denied" : "invalid"); return; }
      if (code === 4401) {
        if (sessionGate.isFrozen()) { retry(); return; }
        if (refreshed) { status("auth"); return; }
        refreshed = true;
        status("reconnecting");
        try { await refreshAccessToken(token); }
        catch {
          if (sessionGate.isFrozen()) {
            refreshed = false;
            retry();
            return;
          }
          if (!disposed) status(AuthStorage.getAccessToken() ? "offline" : "auth");
          return;
        }
        connect();
        return;
      }
      retry();
    };
  }

  status("connecting");
  connect();
  return stop;
}
