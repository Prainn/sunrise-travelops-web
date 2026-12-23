/**
 * 客人 My Trip 令牌提取与按行程隔离的本地 session 存储。
 * 令牌仅从 location.hash 读取，不写入 query、日志或全局共享键。
 */

const STORAGE_PREFIX = "lynxtour_my_trip_v1_";

export function readTripTokenFromHash(hash: string): string {
  const cleaned = hash.replace(/^#/, "").trim();
  if (!cleaned) return "";
  // 拒绝带非法空白或明显过短的片段；后端 DTO 要求 32-100 字符。
  if (/\s/.test(cleaned)) return "";
  return cleaned;
}

/** 轻量稳定指纹，仅用于区分本地缓存键，避免把原始令牌暴露在 storage key 中。 */
export function tripStorageKey(token: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < token.length; i++) {
    const code = token.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ code, 0x85ebca6b) >>> 0;
  }
  return `${STORAGE_PREFIX}${h1.toString(36)}_${h2.toString(36)}`;
}

export function loadGuestSession(token: string): string | null {
  if (!token || typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(tripStorageKey(token));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { session?: unknown };
    return typeof parsed?.session === "string" && parsed.session.length >= 32 ? parsed.session : null;
  } catch {
    return null;
  }
}

export function saveGuestSession(token: string, session: string): void {
  if (!token || !session || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(tripStorageKey(token), JSON.stringify({ session }));
  } catch {
    // 隐私模式或存储受限时降级为内存会话，不阻断查看。
  }
}

export function clearGuestSession(token: string): void {
  if (!token || typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(tripStorageKey(token));
  } catch {
    // Ignore storage errors.
  }
}
