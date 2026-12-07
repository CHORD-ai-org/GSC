/**
 * Route pipeline (B1) — the single place that owns the five idioms every
 * route used to hand-copy: body reading + validation (400 contract),
 * idempotent-write wrapping, result sending, typed error mapping, and the
 * method gate (405 + Allow). Route declarations live in router.ts's ROUTES
 * table; KNOWN_ROUTES (and the allowed-methods list) derive from that table,
 * so the route manifest cannot drift from implemented handlers (F9).
 *
 * Handler contract (small interface):
 *   - return `{ status, json }` to send a JSON response;
 *   - return `fail(kind, message)` for errors (status derived from kind);
 *   - return `void` only when the handler already wrote the response raw.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { ApiErrorKind } from '../src/lib/api.ts';
import { apiError, statusForApiError } from '../src/lib/api.ts';
import type { Config } from './config.ts';
import { ApiFailure, readJson, sendApiError, sendJson } from './http.ts';
import { log } from './log.ts';
import { idempotentWrite } from './idempotency.ts';
import type { Database } from './persistence/client.ts';
import type { Authz } from './authz.ts';

export type RouteResult = { status: number; json: unknown } | void;

export type RouteCtx = {
  req: IncomingMessage;
  res: ServerResponse;
  url: URL;
  path: string;
  /** regex capture groups of the matched pattern, in order */
  params: string[];
  /** parsed JSON body — present when the op declares `body` or `validate` */
  body: unknown;
  config: Config;
  db: Database;
  secretsDir: string;
  viewerId: string;
  authz: Authz;
};

export type RouteHandler = (ctx: RouteCtx) => Promise<RouteResult> | RouteResult;

/** One method of one route: handler + per-method body/idempotency/access policy. */
export type RouteOp = {
  method: string;
  handler: RouteHandler;
  /** C7：这条 method 的访问要求（必填）。同一路径的不同方法可以不同。 */
  access: RouteAccess;
  /** C7：body 里引用到的其他资源，dispatch 前先判。 */
  bodyRefs?: BodyRef[];
  /** read the request body (required) before the handler runs */
  body?: boolean;
  /** read + validate the body; invalid → 400 contract with validateMessage */
  validate?: (body: unknown) => boolean;
  validateMessage?: string;
  /** wrap the handler in idempotent-write keyed `METHOD path` */
  idem?: boolean;
};

/* ── C7：授权声明进路由表 ──────────────────────────────────────────────
 * 以前「这条路由要什么权限」只存在于 handler 函数体里，要判断一条路由是否安全
 * 只能读实现。现在它是路由表上的一个必填字段，由 dispatch() 统一执行，
 * 缺声明则进程拒绝启动（见 assertRouteAccessDeclared）。
 * 只有五种，封闭枚举——多一类就是多一条没人读的规则。
 */
export type RouteAccess =
  /** 无需身份：健康检查、静态文档 */
  | { kind: 'public' }
  /** 有合法 viewer 即可；数据由 handler/repo 按 viewerId 过滤 */
  | { kind: 'session' }
  /** 运维面：用户 / token 管理，仅管理员 */
  | { kind: 'ops' }
  /** 资源归属者（读可用共享角色，写/销毁按 action）。
      resource 缺省 'item'：条目走角色分档；其它资源（schedule/capture/conversation/context）
      一律 owner-only——它们没有共享通道。 */
  | { kind: 'owner'; from: string; action: 'read' | 'write' | 'destroy'; resource?: 'item' | 'schedule' | 'capture' | 'conversation' | 'context' }
  /** 共享单元角色；minRole 缺省 view */
  | { kind: 'scopeRole'; from: string; minRole?: 'view' | 'edit' | 'manage' };

/** body 里引用到的另一个资源：handler 之外、dispatch 之前先判一次。 */
export type BodyRef = {
  field: string;
  /** item_ids 这类数组字段 */
  many?: boolean;
  as: { type: 'item'; action: 'read' | 'write' };
};

export type RouteSpec = {
  pattern: RegExp;
  ops: RouteOp[];
};

/** Success result helper. */
export function ok(json: unknown, status = 200): RouteResult {
  return { status, json };
}

/** Error result helper: status is derived from the error kind (O1-1). */
export function fail(kind: ApiErrorKind, message: string): RouteResult {
  return { status: statusForApiError(kind), json: apiError(kind, message) };
}

/** Route manifest derived from the handler table (single source, F9). */
export function knownRoutes(routes: RouteSpec[]): { pattern: RegExp; methods: string[] }[] {
  return routes.map(({ pattern, ops }) => ({ pattern, methods: ops.map((op) => op.method) }));
}

/**
 * C7：启动断言——每条路由必须声明 access；from 下标必须落在捕获组范围内。
 * 少了任何一条，进程拒绝启动（fail-closed）。这是「不写就红」的第一道。
 */
export function assertRouteAccessDeclared(routes: RouteSpec[]): void {
  const problems: string[] = [];
  for (const r of routes) {
    const src = r.pattern.source;
    const captureCount = countCaptureGroups(src);
    for (const op of r.ops) {
      const at = `${op.method} ${src}`;
      const access = op.access;
      if (!access || typeof (access as { kind?: unknown }).kind !== 'string') {
        problems.push(`${at}: missing access declaration`);
        continue;
      }
      const needIdx = (from?: string) => {
        if (!from) { problems.push(`${at}: access.from required`); return; }
        const m = /^param(\d+)$/.exec(from);
        if (!m) { problems.push(`${at}: access.from '${from}' must be 'paramN'`); return; }
        if (Number(m[1]) >= captureCount) {
          problems.push(`${at}: access.from '${from}' exceeds ${captureCount} capture group(s)`);
        }
      };
      if (access.kind === 'owner' || access.kind === 'scopeRole') needIdx(access.from);
      for (const ref of op.bodyRefs ?? []) {
        if (!ref.field) problems.push(`${at}: bodyRef without field`);
      }
    }
  }
  if (problems.length > 0) {
    throw new Error(`Route access declaration errors (fail-closed):\n  ${problems.join('\n  ')}`);
  }
}

function countCaptureGroups(source: string): number {
  let count = 0;
  let inClass = false;
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    if (ch === '\\') { i += 1; continue; }
    if (ch === '[') inClass = true;
    else if (ch === ']') inClass = false;
    else if (ch === '(' && !inClass) {
      // 非捕获组 (?:...) 与前瞻 (?!...) (?=...) 不计
      const next = source[i + 1];
      if (next !== '?') count += 1;
    }
  }
  return count;
}

/**
 * C7：执行一条路由的 access 判定。返回 RouteResult 表示拒绝，null 表示放行。
 * handler 因此不再自己判；声明与实际行为只有一处。
 */
export async function enforceAccess(
  access: RouteAccess,
  params: string[],
  db: Database,
  authz: Authz,
  viewerId: string,
): Promise<RouteResult | null> {
  const notFound = { status: 404, json: apiError('not_found', 'Not found') } as RouteResult;
  switch (access.kind) {
    case 'public':
    case 'session':
      return null;
    case 'ops': {
      if (authz.unrestricted) return null;
      /* 动态导入避免 pipeline→repo→pipeline 的循环 */
      const { isAdmin } = await import('./repo/users.ts');
      if (await isAdmin(db, viewerId)) return null;
      return notFound;
    }
    case 'owner': {
      const id = params[Number((/^param(\d+)$/.exec(access.from) ?? [])[1] ?? 0)];
      if (!id) return notFound;
      const resource = access.resource ?? 'item';
      if (resource !== 'item') {
        /* 非条目资源没有共享通道：owner 就是唯一判据。 */
        if (authz.unrestricted) return null;
        const { resolveOwner } = await import('./authz_resources.ts');
        const owner = await resolveOwner(db, resource, id);
        if (owner === undefined || owner !== viewerId) return notFound;
        return null;
      }
      if (access.action === 'destroy') {
        const denied = await authz.itemDestroyDenied(id);
        if (denied === 'hidden') return notFound;
        if (denied === 'forbidden') return { status: 403, json: apiError('forbidden', 'Forbidden') } as RouteResult;
        return null;
      }
      if (access.action === 'write') {
        const denied = await authz.itemWriteDenied(id);
        if (denied === 'hidden') return notFound;
        if (denied === 'forbidden') return { status: 403, json: apiError('forbidden', 'Forbidden') } as RouteResult;
        return null;
      }
      if (!(await authz.canViewItem(id))) return notFound;
      return null;
    }
    case 'scopeRole': {
      const id = params[Number((/^param(\d+)$/.exec(access.from) ?? [])[1] ?? 0)];
      if (!id) return notFound;
      const role = await authz.clusterRole(id);
      if (!role) return notFound;
      const rank = { view: 1, edit: 2, manage: 3, owner: 4 } as const;
      const need = access.minRole ?? 'view';
      if (rank[role] < rank[need]) {
        return { status: 403, json: apiError('forbidden', 'Insufficient role on this scope') } as RouteResult;
      }
      return null;
    }
  }
}

/** C7：bodyRefs——body 里点名的资源也要过授权（A-4..A-8 的公共成因）。 */
export async function enforceBodyRefs(
  refs: BodyRef[],
  body: unknown,
  authz: Authz,
): Promise<RouteResult | null> {
  if (!refs.length || body === null || typeof body !== 'object') return null;
  const rec = body as Record<string, unknown>;
  for (const ref of refs) {
    const raw = rec[ref.field];
    const ids = ref.many
      ? (Array.isArray(raw) ? raw.filter((v): v is string => typeof v === 'string') : [])
      : (typeof raw === 'string' ? [raw] : []);
    for (const id of ids) {
      const denied = ref.as.action === 'write'
        ? await authz.itemWriteDenied(id)
        : ((await authz.canViewItem(id)) ? null : 'hidden');
      if (denied === 'hidden') return { status: 404, json: apiError('not_found', 'Referenced item not found') } as RouteResult;
      if (denied === 'forbidden') return { status: 403, json: apiError('forbidden', 'Referenced item is not editable') } as RouteResult;
    }
  }
  return null;
}

type DispatchBase = {
  req: IncomingMessage;
  res: ServerResponse;
  url: URL;
  path: string;
  config: Config;
  db: Database;
  secretsDir: string;
  viewerId: string;
  authz: Authz;
};

/**
 * Match and run one route. Returns false when no pattern matches the path
 * (caller answers 404). A matching pattern with the wrong method answers
 * 405 + Allow.
 */
export async function dispatch(routes: RouteSpec[], base: DispatchBase): Promise<boolean> {
  for (const route of routes) {
    const match = route.pattern.exec(base.path);
    if (!match) continue;
    const method = base.req.method ?? 'GET';
    const op = route.ops.find((o) => o.method === method);
    if (!op) {
      base.res.setHeader('allow', route.ops.map((o) => o.method).join(', '));
      sendApiError(base.res, apiError('method_not_allowed', `Method ${method} not allowed`));
      return true;
    }
    try {
      let body: unknown;
      if (op.body || op.validate) {
        body = await readJson(base.req);
      }
      if (op.validate && !op.validate(body)) {
        sendApiError(base.res, apiError('contract', op.validateMessage ?? 'Invalid request body'));
        return true;
      }
      /* C7：access 与 bodyRefs 在 handler 之前统一判定。
         声明在路由表上，handler 不再自己判——漏写就是启动失败，而不是线上越权。 */
      const params = match.slice(1);
      const accessDenied = await enforceAccess(op.access, params, base.db, base.authz, base.viewerId);
      if (accessDenied) { sendJson(base.res, accessDenied.status, accessDenied.json); return true; }
      const refDenied = await enforceBodyRefs(op.bodyRefs ?? [], body, base.authz);
      if (refDenied) { sendJson(base.res, refDenied.status, refDenied.json); return true; }
      const ctx: RouteCtx = { ...base, params, body };
      if (op.idem) {
        const headers = base.req.headers ?? {};
        const idemKey = typeof headers['idempotency-key'] === 'string' ? headers['idempotency-key'] : undefined;
        /* C5: 幂等键按 viewer 隔离（同 Key 跨租户不互撞），并原子占位。 */
        const result = await idempotentWrite(base.db, base.viewerId, idemKey, `${method} ${base.path}`, body ?? null, async () => {
          const out = await op.handler(ctx);
          /* c8 ignore next */
          if (!out) throw new Error('idempotent route handler must return a result');
          return out;
        });
        sendJson(base.res, result.status, result.json);
      } else {
        const out = await op.handler(ctx);
        if (out) sendJson(base.res, out.status, out.json);
      }
    } catch (error) {
      if (error instanceof ApiFailure) {
        sendApiError(base.res, error.api);
        return true;
      }
      /* C1：内部错误原文不回客户端（SQL 报错、文件路径、DSN 片段会随之出网）。
         详情只进日志，用同一个 request id 关联。 */
      const reqId = String(base.res.getHeader('x-request-id') ?? '');
      log('error', 'unhandled_route_error', {
        reqId,
        method: base.req.method ?? '?',
        path: base.path,
        error: error instanceof Error ? error.message : String(error),
      });
      sendApiError(base.res, apiError('internal', `Internal server error${reqId ? ` (request ${reqId})` : ''}`));
    }
    return true;
  }
  return false;
}
