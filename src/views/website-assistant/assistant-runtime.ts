import { reactive, ref, shallowReactive } from "vue";
import type { AssistantFormFields, AssistantFormOrigin, AssistantFormTask } from "@/types/website-assistant";
import { sessionGate } from "@/utils/session-gate";

export interface FloatingPosition {
  x: number;
  y: number;
}

const FLOATING_POSITION_STORAGE_KEY = "website-assistant:floating-position";

/**
 * 计调助手的运行时状态（纯内存）。
 * 聊天记录、摘要、回答、检索结果、选中会话与未发草稿严格不写入
 * localStorage、sessionStorage、IndexedDB 或持久化 Store；
 * 仅小机器人悬浮按钮的坐标 (x, y) 作为纯界面布局偏好持久化，刷新后恢复。
 */
const state = reactive({
  dialogOpen: false,
  newInquiryRequested: false,
  selectedSessionId: "" as string,
  position: null as FloatingPosition | null,
  drafts: {} as Record<string, string>,
  tempRefsBySession: {} as Record<string, string[]>,
  explicitSource: null as AssistantFormOrigin | null,
  handoffTask: null as { id: string; version: number; fromSessionId: string; intake?: boolean } | null,
});

// Signal a committed change without retaining customer data or clearing active filters.
export const assistantInquiryRevision = ref(0);
interface FormEdit {
  taskId: string;
  version: number;
  note: string;
  patch?: AssistantFormFields;
  day: number | null;
  request?: { input: string; id: string };
}

// Only unsubmitted edits. Never restore across accounts, sessions or server revisions.
const pausedEdits = shallowReactive(new Map<string, FormEdit>());
const identityGeneration = ref(0);
const windowGeneration = ref(0);

let gateSubscribed = false;
let lastSessionKey: string | null = null;

function ensureGateSubscribed() {
  if (gateSubscribed) return;
  gateSubscribed = true;
  sessionGate.onRetire(() => {
    resetAssistantRuntime();
  });
  sessionGate.onKnownChange((known) => {
    const nextKey = known ? `${known.sessionId}:${known.version}` : null;
    if (lastSessionKey && nextKey !== lastSessionKey) {
      resetAssistantRuntime();
    }
    lastSessionKey = nextKey;
  });
}

export function resetAssistantRuntime(): void {
  identityGeneration.value += 1;
  windowGeneration.value += 1;
  state.dialogOpen = false;
  state.newInquiryRequested = false;
  state.selectedSessionId = "";
  state.position = null;
  state.drafts = {};
  pausedEdits.clear();
  state.tempRefsBySession = {};
  state.explicitSource = null;
  state.handoffTask = null;
}

export function bumpAssistantWindowGeneration(): number {
  windowGeneration.value += 1;
  return windowGeneration.value;
}

export function startAssistantInquiry() {
  ensureGateSubscribed();
  state.explicitSource = null;
  state.newInquiryRequested = true;
  state.dialogOpen = true;
}

export function setAssistantExplicitSource(source: AssistantFormOrigin | null): void {
  ensureGateSubscribed();
  state.explicitSource = source ? { ...source } : null;
}

export function setAssistantHandoffTask(
  task: { id: string; version: number; fromSessionId: string; intake?: boolean } | null,
): void {
  ensureGateSubscribed();
  state.handoffTask = task ? { ...task } : null;
}

export function useAssistantRuntime() {
  ensureGateSubscribed();

  function getDraft(sessionId: string): string {
    return state.drafts[sessionId] ?? "";
  }

  function setDraft(sessionId: string, text: string): void {
    if (!sessionId) return;
    if (text) state.drafts[sessionId] = text;
    else delete state.drafts[sessionId];
  }

  function pauseFormEdit(sessionId: string, edit: FormEdit, identity: number) {
    if (identity === identityGeneration.value) pausedEdits.set(sessionId, edit);
  }

  function hasFormEdit(task: AssistantFormTask) {
    const edit = pausedEdits.get(task.session_id);
    return !!edit && edit.taskId === task.id && edit.version === task.version && !!task.payload;
  }

  function takeFormEdit(task: AssistantFormTask) {
    const edit = pausedEdits.get(task.session_id);
    pausedEdits.delete(task.session_id);
    return edit && edit.taskId === task.id && edit.version === task.version && task.payload ? edit : undefined;
  }

  function getTempRefs(sessionId: string): string[] {
    return state.tempRefsBySession[sessionId] ?? [];
  }

  function setTempRefs(sessionId: string, refs: string[]): void {
    if (!sessionId) return;
    if (refs.length) state.tempRefsBySession[sessionId] = [...refs];
    else delete state.tempRefsBySession[sessionId];
  }

  function captureGuard(): { identity: number; window: number } {
    return {
      identity: identityGeneration.value,
      window: windowGeneration.value,
    };
  }

  function isGuardValid(guard: { identity: number; window: number }): boolean {
    return (
      guard.identity === identityGeneration.value &&
      guard.window === windowGeneration.value &&
      state.dialogOpen
    );
  }

  function isIdentityValid(identity: number): boolean {
    return identity === identityGeneration.value;
  }

  return {
    state,
    identityGeneration,
    windowGeneration,
    getDraft,
    pauseFormEdit,
    takeFormEdit,
    hasFormEdit,
    setDraft,
    getTempRefs,
    setTempRefs,
    captureGuard,
    isGuardValid,
    isIdentityValid,
    reset: resetAssistantRuntime,
  };
}

/** 夹紧悬浮按钮位置，避免超出视口或遮挡底部保存/发送常用操作区。 */
export function clampFloatingPosition(
  pos: FloatingPosition,
  viewportWidth: number,
  viewportHeight: number,
  buttonSize = 60,
  margin = 16,
  content?: Pick<DOMRect, "top" | "left"> & { bottom?: number },
  avoidDirectory = false,
): FloatingPosition {
  const maxX = Math.max(margin, viewportWidth - buttonSize - margin);
  const maxY = Math.max(margin, Math.min(viewportHeight, content?.bottom ?? viewportHeight) - buttonSize - margin);
  const minX = Math.max(0, content?.left ?? 0) + margin;
  // The previously saved position can land on the day directory in a new window.
  // Use its reserved space on layout changes only. Explicit drags and arrow keys still move freely.
  if (avoidDirectory && content && pos.x < minX + 216) {
    return { x: Math.round(Math.min(minX, maxX)), y: Math.round(maxY) };
  }
  return {
    x: Math.round(Math.min(Math.max(pos.x, minX), maxX)),
    y: Math.round(Math.min(Math.max(pos.y, Math.max(0, content?.top ?? 0) + margin), maxY)),
  };
}

/** 读取本地保存的小机器人坐标，非法或不可用时返回 null。 */
export function loadSavedFloatingPosition(): FloatingPosition | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(FLOATING_POSITION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FloatingPosition> | null;
    if (
      parsed &&
      typeof parsed.x === "number" &&
      typeof parsed.y === "number" &&
      Number.isFinite(parsed.x) &&
      Number.isFinite(parsed.y)
    ) {
      return { x: parsed.x, y: parsed.y };
    }
    return null;
  } catch {
    return null;
  }
}

/** 仅持久化悬浮按钮坐标 (x, y)，不保存任何业务或会话数据。 */
export function saveFloatingPosition(pos: FloatingPosition): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      FLOATING_POSITION_STORAGE_KEY,
      JSON.stringify({ x: Math.round(pos.x), y: Math.round(pos.y) }),
    );
  } catch {
    // 忽略隐私模式或配额异常
  }
}

/** 计算默认停靠位置：整个页面左下角，留出视口边距。 */
export function defaultFloatingPosition(
  viewportWidth: number,
  viewportHeight: number,
  buttonSize = 60,
  margin = 16,
): FloatingPosition {
  return clampFloatingPosition(
    {
      x: margin,
      y: viewportHeight - buttonSize - margin,
    },
    viewportWidth,
    viewportHeight,
    buttonSize,
    margin,
  );
}
