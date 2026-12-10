/**
 * http.ts — GSC API 的 fetch 包装（FI-2a）。
 *
 * 与旧前端 `src/services/api.ts` 的 `request()` 行为对齐：
 *   - 默认同源 `/api` 前缀（开发态由 Vite 代理转发到后端）；
 *   - 统一 `Authorization: Bearer <token>`（未设置时省略）；
 *   - 失败一律抛 `ApiRequestError`，携带契约里的 `kind` / `retryable` / HTTP `status`。
 *
 * 刻意不做旧版里的 window 事件副作用（gsc-llm-health / gsc-quota-exhausted）——
 * 那些属于旧壳层集成，待 FI-5/FI-6 需要时再加，不在数据桥里扩散。
 */
import type { ApiError, ApiErrorKind } from './contracts.ts';

/** 同源 `/api`（开发态经 Vite 代理；生产态由后端同域托管）。 */
let apiBase = '';

export function setApiBase(base: string): void {
  apiBase = base.replace(/\/$/, '');
}

let accessToken: string | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

export class ApiRequestError extends Error {
  readonly kind: ApiErrorKind;
  readonly retryable: boolean;
  readonly status: number;

  constructor(
    kind: ApiErrorKind,
    message: string,
    opts: { retryable?: boolean; status?: number } = {},
  ) {
    super(message);
    this.name = 'ApiRequestError';
    this.kind = kind;
    this.retryable = opts.retryable ?? isRetryableKind(kind);
    this.status = opts.status ?? 0;
  }
}

const STATUS_TO_KIND: Record<number, ApiErrorKind> = {
  400: 'contract',
  401: 'unauthorized',
  403: 'forbidden',
  404: 'not_found',
  405: 'method_not_allowed',
  409: 'conflict',
  413: 'payload_too_large',
  429: 'rate_limited',
  502: 'internal',
  503: 'db_unavailable',
};

/** 响应体不可解析时，用 HTTP 状态回退到契约 kind（镜像 API_CONTRACT.md 错误表）。 */
export function kindForStatus(status: number): ApiErrorKind {
  const known = STATUS_TO_KIND[status];
  if (known) return known;
  if (status >= 500) return 'internal';
  return 'contract';
}

const RETRYABLE_KINDS: ReadonlySet<ApiErrorKind> = new Set([
  'rate_limited',
  'db_unavailable',
  'internal',
]);

export function isRetryableKind(kind: ApiErrorKind): boolean {
  return RETRYABLE_KINDS.has(kind);
}

export type RequestOptions = {
  method?: string;
  /** 已序列化的请求体（调用方负责 JSON.stringify）。 */
  body?: string;
  headers?: Record<string, string>;
  signal?: AbortSignal;
};

/**
 * 发一个 JSON 请求。约定后端所有响应（成功与失败）都是 JSON；
 * 失败时优先用响应体里的契约错误，否则按状态码回退。
 */
export async function request<T>(path: string, init: RequestOptions = {}): Promise<T> {
  const res = await fetch(`${apiBase}${path}`, {
    method: init.method ?? 'GET',
    body: init.body,
    signal: init.signal,
    headers: {
      'content-type': 'application/json',
      ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
      ...(init.headers ?? {}),
    },
  });

  const text = await res.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }

  const errorBody =
    parsed && typeof parsed === 'object' && (parsed as { ok?: unknown }).ok === false
      ? (parsed as ApiError)
      : null;

  if (!res.ok || errorBody) {
    const kind = errorBody?.kind ?? kindForStatus(res.status);
    const message = errorBody?.message ?? `HTTP ${res.status}`;
    throw new ApiRequestError(kind, message, {
      retryable: errorBody?.retryable ?? isRetryableKind(kind),
      status: res.status,
    });
  }

  return parsed as T;
}
