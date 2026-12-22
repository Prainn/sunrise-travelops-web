import type { LoginResult } from "@/types/auth";
import { AuthStorage } from "@/utils/auth-storage";
import { reloadPageWithoutConfirmation } from "@/utils/page-lifecycle";
import { sessionGate } from "@/utils/session-gate";
import { translate, translateIfExists } from "@/lang/utils";
import { formatFileSize } from "@/utils/format";
import { ApiErrorCode } from "./error-code";

export interface ApiResponse<T> {
  code: "SUCCESS";
  message: string;
  data: T;
}

export interface ApiErrorResponse {
  code: string;
  message: string;
  data: null;
  details?: Record<string, unknown>;
  timestamp: string;
  path: string;
  requestId?: string;
}

type QueryValue = string | number | boolean | null | undefined;
type RequestParams = Record<string, QueryValue | readonly QueryValue[]> | URLSearchParams;

interface RequestOptions extends Omit<RequestInit, "body" | "method"> {
  /** 由操作者明确提交的业务命令。读取、轮询与自动维护使用默认值。 */
  userAction?: boolean;
  params?: RequestParams;
  requiresAuth?: boolean;
  retryAfterRefresh?: boolean;
  /** 仅账号切换流程使用：切换冻结、身份替换后仍放行，且不计入在途写请求。 */
  bypassSessionGate?: boolean;
  /** 为 false 时 401 不刷新、不清除登录，由调用方处理。 */
  handleUnauthorized?: boolean;
  /** 等待响应头的超时毫秒数，默认 DEFAULT_TIMEOUT_MS；0 表示不限时。 */
  timeoutMs?: number;
  /** FormData 上传比例，范围为 0 到 1。 */
  onUploadProgress?: (fraction: number) => void;
}

interface ApiErrorOptions {
  code: string;
  serverMessage?: string;
  status?: number;
  details?: Record<string, unknown>;
  path?: string;
  requestId?: string;
  cause?: unknown;
}

export const API_BASE_URL = (import.meta.env.VITE_APP_BASE_API || "/api").replace(/\/$/, "");
export const DEFAULT_TIMEOUT_MS = 30_000;
/** 文件上传解析、导出等长请求。 */
export const LONG_REQUEST_TIMEOUT_MS = 120_000;

/**
 * 含义固定的通用错误码只用本地化文案，后端固定中文 message 不进入界面；
 * 其余错误码（含可能带具体原因的 AUTH_FORBIDDEN / CONFLICT / NOT_FOUND）仍优先后端原因。
 */
const LOCALIZED_ERROR_CODES = new Set<string>([
  ApiErrorCode.INTERNAL_SERVER_ERROR,
  ApiErrorCode.TOO_MANY_REQUESTS,
  ApiErrorCode.AUTH_INVALID_CREDENTIALS,
  ApiErrorCode.AUTH_PASSWORD_INCORRECT,
  ApiErrorCode.AUTH_TOKEN_INVALID,
  ApiErrorCode.AUTH_TOKEN_EXPIRED,
  ApiErrorCode.AUTH_REFRESH_TOKEN_INVALID,
]);

function getErrorMessage(code: string, status?: number, details?: Record<string, unknown>): string {
  // details 只用于选择更具体的本地化兜底，不解析后端 message。
  const maxBytes = details?.maxBytes;
  if ((code === ApiErrorCode.PAYLOAD_TOO_LARGE || status === 413) && typeof maxBytes === "number")
    return translate("apiErrors.PAYLOAD_TOO_LARGE_LIMIT", { size: formatFileSize(maxBytes) });
  if (code === ApiErrorCode.BAD_REQUEST && details?.reason === "INVALID_RECORD_ID")
    return translate("apiErrors.INVALID_RECORD_ID");
  if (code === ApiErrorCode.CONFLICT && details?.reason === "OUTBOUND_PAUSED")
    return translate("integration.sendPaused");
  return (
    translateIfExists(`apiErrors.${code}`) ??
    (status ? translateIfExists(`apiErrors.HTTP_${status}`) : undefined) ??
    translate("apiErrors.REQUEST_FAILED")
  );
}

export class ApiError extends Error {
  readonly code: string;
  readonly serverMessage?: string;
  readonly status?: number;
  readonly details?: Record<string, unknown>;
  readonly path?: string;
  readonly requestId?: string;

  constructor(message: string, options: ApiErrorOptions) {
    const detail = options.serverMessage?.trim();
    const serverMessage = detail && detail !== options.code
      && !/^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+$/.test(detail)
      && !LOCALIZED_ERROR_CODES.has(options.code)
      && !(options.code === ApiErrorCode.CONFLICT && options.details?.reason === "OUTBOUND_PAUSED") ? detail : undefined;
    super(serverMessage ?? message, { cause: options.cause });
    this.name = "ApiError";
    this.code = options.code;
    this.serverMessage = serverMessage;
    this.status = options.status;
    this.details = options.details;
    this.path = options.path;
    this.requestId = options.requestId;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

let refreshPromise: Promise<void> | null = null;
const GET_REUSE_MS = 1_000;
const recentGets = new Map<string, { promise: Promise<unknown>; expiresAt: number }>();

export function clearRecentGets(): void {
  recentGets.clear();
}

function appendParams(url: string, params?: RequestParams): string {
  if (!params) return url;

  const searchParams =
    params instanceof URLSearchParams ? new URLSearchParams(params) : new URLSearchParams();

  if (!(params instanceof URLSearchParams)) {
    Object.entries(params).forEach(([key, value]) => {
      const values = Array.isArray(value) ? value : [value];
      values.forEach((item) => {
        if (item !== undefined && item !== null && item !== "") {
          searchParams.append(key, String(item));
        }
      });
    });
  }

  const query = searchParams.toString();
  if (!query) return url;
  return `${url}${url.includes("?") ? "&" : "?"}${query}`;
}

function createHeaders(options: RequestOptions, body?: unknown): Headers {
  const headers = new Headers(options.headers);
  if (options.userAction) headers.set("X-Operation-Origin", "user");
  if (body !== undefined && !(body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (options.requiresAuth !== false) {
    const accessToken = AuthStorage.getAccessToken();
    if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  }

  return headers;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function parseError(response: Response): Promise<ApiError> {
  const body = (await response.json().catch(() => null)) as Partial<ApiErrorResponse> | null;
  const code = typeof body?.code === "string" ? body.code : `HTTP_${response.status}`;
  const details = isRecord(body?.details) ? body.details : undefined;

  return new ApiError(getErrorMessage(code, response.status, details), {
    code,
    serverMessage: typeof body?.message === "string" ? body.message : undefined,
    status: response.status,
    details,
    path: typeof body?.path === "string" ? body.path : undefined,
    requestId: typeof body?.requestId === "string" ? body.requestId : undefined,
  });
}

async function parseJsonData<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T;

  const body = (await response.json().catch((error: unknown) => {
    throw new ApiError(getErrorMessage(ApiErrorCode.INVALID_API_RESPONSE, response.status), {
      code: ApiErrorCode.INVALID_API_RESPONSE,
      status: response.status,
      cause: error,
    });
  })) as unknown;

  if (!isRecord(body) || body.code !== "SUCCESS" || !("data" in body)) {
    throw new ApiError(getErrorMessage(ApiErrorCode.INVALID_API_RESPONSE, response.status), {
      code: ApiErrorCode.INVALID_API_RESPONSE,
      status: response.status,
    });
  }

  return (body as unknown as ApiResponse<T>).data;
}

async function redirectAfterSessionExpiry(): Promise<void> {
  if (typeof window === "undefined" || window.location.pathname === "/login") return;

  try {
    const { redirectToLogin } = await import("@/utils/auth");
    await redirectToLogin(undefined, false);
  } catch (error) {
    if (import.meta.env.DEV) console.error("Redirect to login failed:", error);
    window.location.assign("/login");
  }
}

async function expireSession(): Promise<void> {
  AuthStorage.clearAuth();
  await redirectAfterSessionExpiry();
}

function sessionGateError(code: string): ApiError {
  return new ApiError(getErrorMessage(code), { code });
}

/** 切换冻结时拒绝新请求与刷新；本页身份已替换或错过切换时不再用任何令牌发请求。 */
function assertSessionGate(options: RequestOptions): void {
  if (options.bypassSessionGate) return;
  if (sessionGate.isRetired()) throw sessionGateError(ApiErrorCode.ACCOUNT_SESSION_CHANGED);
  if (sessionGate.isStale()) {
    sessionGate.retire();
    reloadPageWithoutConfirmation();
    throw sessionGateError(ApiErrorCode.ACCOUNT_SESSION_CHANGED);
  }
  if (sessionGate.isFrozen()) throw sessionGateError(ApiErrorCode.ACCOUNT_SWITCH_IN_PROGRESS);
}

/** 请求期间身份已替换：丢弃旧身份回包，也不刷新或重试。 */
function assertSameEpoch(startEpoch: number): void {
  if (sessionGate.epoch() !== startEpoch)
    throw sessionGateError(ApiErrorCode.ACCOUNT_SESSION_CHANGED);
}

const REFRESH_LOCK_NAME = "sunrise-auth-token-refresh";

/** 刷新令牌一次性有效，跨标签页串行刷新；不支持 Web Locks 的环境只做单标签页合并。 */
export function runWithRefreshLock<T>(task: () => Promise<T>): Promise<T> {
  if (typeof navigator === "undefined" || !navigator.locks) return task();
  return navigator.locks.request(REFRESH_LOCK_NAME, task);
}

/**
 * @param staleAccessToken 触发 401 的请求所使用的访问令牌。
 * 拿到锁后若存储里的令牌已不同，说明其他请求或标签页已完成刷新，直接重试即可。
 */
async function rotateTokens(staleAccessToken: string): Promise<void> {
  await runWithRefreshLock(async () => {
    if (AuthStorage.getAccessToken() !== staleAccessToken) return;

    const refreshToken = AuthStorage.getRefreshToken();
    if (!refreshToken) {
      throw new ApiError(getErrorMessage(ApiErrorCode.MISSING_REFRESH_TOKEN, 401), {
        code: ApiErrorCode.MISSING_REFRESH_TOKEN,
        status: 401,
      });
    }

    try {
      const tokens = await sendJsonRequest<LoginResult>(
        "POST",
        "/auth/refresh",
        { refreshToken },
        { requiresAuth: false, retryAfterRefresh: false },
      );
      // 刷新期间已退出或切换账号时，不把旧会话的新令牌写回存储。
      if (AuthStorage.getAccessToken() !== staleAccessToken) return;
      AuthStorage.setTokens(tokens.accessToken, tokens.refreshToken, AuthStorage.getRememberMe());
    } catch (error) {
      // 刷新接口的任何 401 都表示刷新令牌不可用；5xx、网络错误或超时保留会话以便恢复后重试。
      if (isApiError(error) && error.status === 401) {
        // 存储中的刷新令牌已被其他标签页更换时，不清除新会话，交给重试处理。
        if (AuthStorage.getRefreshToken() !== refreshToken) return;
        await expireSession();
      }
      throw error;
    }
  });
}

async function refreshTokensOnce(staleAccessToken: string): Promise<void> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = rotateTokens(staleAccessToken).finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
}

interface SentRequest {
  response: Response;
  signal: AbortSignal;
  timedOut: () => boolean;
  /** 响应体读取结束后释放超时计时器与调用方取消监听。 */
  release: () => void;
}

function abortError(timedOut: boolean, cause: unknown): ApiError {
  const code = timedOut ? ApiErrorCode.REQUEST_TIMEOUT : ApiErrorCode.NETWORK_ERROR;
  return new ApiError(getErrorMessage(code), { code, cause });
}

// Fetch 不提供上传进度事件。仅需要进度的表单切换传输方式，仍走统一鉴权和响应处理。
function uploadForm(
  url: string,
  method: string,
  headers: Headers,
  body: FormData,
  signal: AbortSignal,
  onProgress: (fraction: number) => void,
): Promise<Response> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    headers.forEach((value, key) => xhr.setRequestHeader(key, value));
    xhr.upload.onprogress = ({ loaded, total }) => {
      if (total > 0) onProgress(loaded / total);
    };
    xhr.upload.onload = () => onProgress(1);
    xhr.onload = () => resolve(new Response(xhr.responseText || null, { status: xhr.status }));
    xhr.onerror = xhr.onabort = () => reject(new Error("Upload failed"));
    const abort = () => xhr.abort();
    signal.addEventListener("abort", abort, { once: true });
    xhr.onloadend = () => signal.removeEventListener("abort", abort);
    onProgress(0);
    xhr.send(body);
  });
}

async function sendRequest(
  method: string,
  path: string,
  body: unknown,
  options: RequestOptions,
): Promise<SentRequest> {
  const {
    params,
    requiresAuth: _requiresAuth,
    retryAfterRefresh: _retryAfterRefresh,
    bypassSessionGate: _bypassSessionGate,
    handleUnauthorized: _handleUnauthorized,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    signal: callerSignal,
    onUploadProgress,
    ...fetchOptions
  } = options;
  const url = appendParams(`${API_BASE_URL}${path}`, params);

  // 超时与调用方取消合并为同一个信号；调用方主动取消仍按网络错误处理。
  const controller = new AbortController();
  let timedOut = false;
  const abortFromCaller = () => controller.abort(callerSignal?.reason);
  if (callerSignal?.aborted) abortFromCaller();
  else callerSignal?.addEventListener("abort", abortFromCaller, { once: true });
  const timer =
    timeoutMs > 0
      ? setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, timeoutMs)
      : undefined;

  const release = () => {
    clearTimeout(timer);
    callerSignal?.removeEventListener("abort", abortFromCaller);
  };

  try {
    const headers = createHeaders(options, body);
    const response = onUploadProgress && body instanceof FormData
      ? await uploadForm(url, method, headers, body, controller.signal, onUploadProgress)
      : await fetch(url, {
        ...fetchOptions,
        method,
        headers,
        body: body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      });
    return { response, signal: controller.signal, timedOut: () => timedOut, release };
  } catch (error) {
    release();
    throw abortError(timedOut, error);
  }
}

/** 超时与取消同样覆盖响应体读取，避免大文件传输停滞时一直等待。 */
async function readBody<T>(
  sent: SentRequest,
  reader: (response: Response) => Promise<T>,
): Promise<T> {
  try {
    return await reader(sent.response);
  } catch (error) {
    if (sent.signal.aborted) throw abortError(sent.timedOut(), error);
    throw error;
  }
}

function canRefreshAfter(options: RequestOptions): boolean {
  return (
    options.requiresAuth !== false &&
    options.retryAfterRefresh !== false &&
    options.handleUnauthorized !== false
  );
}

function shouldExpireAfter(options: RequestOptions): boolean {
  return options.requiresAuth !== false && options.handleUnauthorized !== false;
}

/**
 * @param startEpoch 首次发出时的身份代次；刷新后的重试沿用，身份已替换则不重发。
 */
async function sendJsonRequest<T>(
  method: string,
  path: string,
  body: unknown,
  options: RequestOptions,
  startEpoch = sessionGate.epoch(),
): Promise<T> {
  if (!options.bypassSessionGate && options.requiresAuth !== false) await sessionGate.waitVerified();
  assertSessionGate(options);
  assertSameEpoch(startEpoch);
  // 取消信号、强制刷新、用户操作和特殊传输选项均保留各自的请求生命周期。
  if (method === "GET" && Object.keys(options).every(key => key === "params" || key === "headers")) {
    const headers = createHeaders(options);
    if (!headers.has("cache-control") && !headers.has("pragma") && !Array.from(headers.keys()).some(key => key.startsWith("if-"))) {
      return reuseJsonGet<T>(path, options, startEpoch, headers);
    }
  }
  return executeJsonRequest<T>(method, path, body, options, startEpoch);
}

async function reuseJsonGet<T>(path: string, options: RequestOptions, epoch: number, headers: Headers): Promise<T> {
  const url = appendParams(path, options.params);
  const queryStart = url.indexOf("?");
  const pathname = queryStart < 0 ? url : url.slice(0, queryStart);
  const query = new URLSearchParams(queryStart < 0 ? "" : url.slice(queryStart + 1));
  // 同名参数间的顺序有业务含义；sort 只排列参数名。
  query.sort();
  const key = JSON.stringify([epoch, pathname, query.toString(), Array.from(headers.entries())]);
  let entry = recentGets.get(key);
  if (!entry || entry.expiresAt <= Date.now()) {
    let keepResult = true;
    const promise = executeJsonRequest<T>("GET", path, undefined, options, epoch, response => {
      keepResult = response.ok && !/(?:^|,)\s*(?:no-store|no-cache|max-age\s*=\s*0)\b/i.test(response.headers.get("Cache-Control") ?? "");
    });
    const current = { promise, expiresAt: Number.POSITIVE_INFINITY };
    entry = current;
    recentGets.set(key, current);
    const forget = () => { if (recentGets.get(key) === current) recentGets.delete(key); };
    void promise.then(() => {
      if (!keepResult) return forget();
      current.expiresAt = Date.now() + GET_REUSE_MS;
      setTimeout(forget, GET_REUSE_MS);
    }, forget);
  }
  const data = await entry.promise;
  assertSameEpoch(epoch);
  // 禁止缓存的响应仍可能有多个正在等待同一请求的表单。
  return structuredClone(data) as T;
}

async function executeJsonRequest<T>(
  method: string,
  path: string,
  body: unknown,
  options: RequestOptions,
  startEpoch: number,
  onResponse?: (response: Response) => void,
): Promise<T> {
  const isTrackedWrite =
    method !== "GET" && options.requiresAuth !== false && !options.bypassSessionGate;
  const endWrite = isTrackedWrite ? sessionGate.beginWrite() : undefined;

  try {
    const sentAccessToken = AuthStorage.getAccessToken();
    const sent = await sendRequest(method, path, body, options);
    const { response } = sent;
    try {
      assertSameEpoch(startEpoch);
      onResponse?.(response);

      if (response.status === 401 && canRefreshAfter(options) && AuthStorage.getRefreshToken()) {
        sent.release();
        await refreshTokensOnce(sentAccessToken);
        assertSameEpoch(startEpoch);
        return await sendJsonRequest<T>(
          method,
          path,
          body,
          { ...options, retryAfterRefresh: false },
          startEpoch,
        );
      }

      if (response.status === 401 && shouldExpireAfter(options)) {
        await expireSession();
      }
      if (!response.ok) throw await readBody(sent, parseError);

      return await readBody(sent, parseJsonData<T>);
    } finally {
      sent.release();
    }
  } finally {
    // 也清除写入期间已经开始的 GET，保存后的刷新必须读取新的版本。
    if (method !== "GET") clearRecentGets();
    endWrite?.();
  }
}

async function sendBlobRequest(
  method: "GET" | "POST",
  path: string,
  body: unknown,
  options: RequestOptions,
  startEpoch = sessionGate.epoch(),
): Promise<Blob> {
  if (!options.bypassSessionGate && options.requiresAuth !== false) await sessionGate.waitVerified();
  assertSessionGate(options);
  const sentAccessToken = AuthStorage.getAccessToken();
  const sent = await sendRequest(method, path, body, options);
  const { response } = sent;
  try {
    assertSameEpoch(startEpoch);

    if (response.status === 401 && canRefreshAfter(options) && AuthStorage.getRefreshToken()) {
      sent.release();
      await refreshTokensOnce(sentAccessToken);
      assertSameEpoch(startEpoch);
      return await sendBlobRequest(method, path, body, { ...options, retryAfterRefresh: false }, startEpoch);
    }

    if (response.status === 401 && shouldExpireAfter(options)) {
      await expireSession();
    }
    if (!response.ok) throw await readBody(sent, parseError);

    return await readBody(sent, (body) => body.blob());
  } finally {
    sent.release();
  }
}

/**
 * 打开 text/event-stream：沿用会话闸门、401 单次刷新重试与会话过期处理，但不限时、不解包 JSON。
 * 状态非 2xx 按普通错误抛出；200 但类型不是事件流（如后端未部署时的网页）抛 INVALID_API_RESPONSE。
 */
async function sendStreamRequest(
  path: string,
  options: RequestOptions,
  startEpoch = sessionGate.epoch(),
): Promise<Response> {
  if (!options.bypassSessionGate && options.requiresAuth !== false) await sessionGate.waitVerified();
  assertSessionGate(options);
  const sentAccessToken = AuthStorage.getAccessToken();
  const headers = new Headers(options.headers);
  headers.set("Accept", "text/event-stream");
  const sent = await sendRequest("GET", path, undefined, { ...options, headers, timeoutMs: 0 });
  const { response } = sent;
  assertSameEpoch(startEpoch);

  if (response.status === 401 && canRefreshAfter(options) && AuthStorage.getRefreshToken()) {
    sent.release();
    await refreshTokensOnce(sentAccessToken);
    assertSameEpoch(startEpoch);
    return sendStreamRequest(path, { ...options, retryAfterRefresh: false }, startEpoch);
  }

  if (response.status === 401 && shouldExpireAfter(options)) {
    await expireSession();
  }
  if (!response.ok) {
    try {
      throw await readBody(sent, parseError);
    } finally {
      sent.release();
    }
  }
  const contentType = response.headers.get("Content-Type") ?? "";
  if (!contentType.toLowerCase().startsWith("text/event-stream") || !response.body) {
    sent.release();
    void response.body?.cancel().catch(() => undefined);
    throw new ApiError(getErrorMessage(ApiErrorCode.INVALID_API_RESPONSE, response.status), {
      code: ApiErrorCode.INVALID_API_RESPONSE,
      status: response.status,
    });
  }
  // 保留调用方取消监听：流的生命周期由调用方的 signal 结束。
  return response;
}

/**
 * 访问令牌即将到期的服务端提示（如实时流 auth.expired）复用与普通请求相同的单次刷新；
 * 其他请求或标签页已刷新时直接返回。刷新令牌失效时按现有规则进入登录处理并抛出错误。
 *
 * @param staleAccessToken - 收到提示的连接所使用的访问令牌。
 */
export function refreshAccessToken(staleAccessToken: string): Promise<void> {
  assertSessionGate({});
  return refreshTokensOnce(staleAccessToken);
}

export const request = {
  /** 打开事件流，返回未读取的 Response；调用方通过 signal 关闭。 */
  stream(path: string, options: RequestOptions = {}): Promise<Response> {
    return sendStreamRequest(path, options);
  },

  get<T>(path: string, options: RequestOptions = {}): Promise<T> {
    return sendJsonRequest<T>("GET", path, undefined, options);
  },

  post<T>(path: string, body?: unknown, options: RequestOptions = {}): Promise<T> {
    return sendJsonRequest<T>("POST", path, body, options);
  },

  put<T>(path: string, body?: unknown, options: RequestOptions = {}): Promise<T> {
    return sendJsonRequest<T>("PUT", path, body, options);
  },

  patch<T>(path: string, body?: unknown, options: RequestOptions = {}): Promise<T> {
    return sendJsonRequest<T>("PATCH", path, body, options);
  },

  /** body 可选；需要 JSON 请求体的删除接口（如解除账号关联）通过 options.body 传入。 */
  delete<T>(path: string, { body, ...options }: RequestOptions & { body?: unknown } = {}): Promise<T> {
    return sendJsonRequest<T>("DELETE", path, body, options);
  },

  getBlob(path: string, options: RequestOptions = {}): Promise<Blob> {
    return sendBlobRequest("GET", path, undefined, options);
  },
  postBlob(path: string, body: unknown, options: RequestOptions = {}): Promise<Blob> {
    return sendBlobRequest("POST", path, body, options);
  },
};
