/**
 * C1 防回潮闸门（静态）——2026-12-06 评估里 6 处越权的共同成因：
 * 路由带 `:id`，handler 里却没人问过「这个 id 你有权碰吗」，而且没有任何
 * 编译期或测试期机制能拦住下一次漏写。
 *
 * 这条测试就是那个机制：扫描 router.ts 的 ROUTES 表与 handler 源码，
 * 凡是「路径含捕获组」且 handler 函数体里没有出现授权相关调用、
 * 也没有走统一的 `clusterOwnerOnly` / `contextHidden` / `sourceHidden` 守卫、
 * 又不在下面这份显式白名单里 —— 直接红。
 *
 * 白名单必须写理由。加入白名单等于宣布「这个 id 不是租户资源」，
 * 是要被 review 的声明，不是绕过的办法。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROUTER = readFileSync(path.join(here, 'router.ts'), 'utf8');

/** 授权相关标识：handler 里出现任意一个，视为已做归属判定。 */
const AUTH_MARKERS = [
  'authz.',
  'ownerOnly(',
  'clusterOwnerOnly(',
  'contextHidden(',
  'sourceHidden(',
  'ctx.authz',
];

/**
 * 白名单：路径含捕获组，但该 id 不是租户资源（或由下游 repo 自行按 viewer 过滤）。
 * 每条都必须写清「为什么安全」。
 */
const ALLOWED = new Map<string, string>([
  ['hConnectorStatus', 'id 是连接器名（forward 白名单枚举），不指向任何数据行'],
  ['hConnectorStart', '同上：连接器名'],
  ['hConnectorCallback', '同上：连接器名'],
  ['hConnectorFiles', '同上：连接器名；返回内容受 OAuth token 归属约束'],
  ['hIntegrationsFiles', 'id 是品牌静态资源名，不是数据库行'],
  ['hWatchDelete', 'watchStore 以 viewerId 为键，函数内部已按 viewer 隔离'],
  ['hUserDelete', '用户管理属运维面（token 已由 authRequired 拦在外层）；多租户自助删除另案'],
  ['hNewsPatch', 'news 是 .data/news.json 这份单机运营内容，不属于任何租户数据'],
  ['hNewsDelete', '同上：单机运营内容，非租户资源'],
]);

type RouteEntry = { pattern: string; handlers: { method: string; handler: string }[] };

function parseRoutes(src: string): RouteEntry[] {
  const routes: RouteEntry[] = [];
  const routeRe = /\{\s*pattern:\s*\/\^(.+?)\$\/,\s*ops:\s*\[([\s\S]*?)\]/g;
  let m: RegExpExecArray | null;
  while ((m = routeRe.exec(src)) !== null) {
    const [, pattern, ops] = m;
    const handlers = [...ops.matchAll(/method:\s*'([A-Z]+)',\s*handler:\s*(h[A-Za-z0-9_]+)/g)]
      .map((h) => ({ method: h[1], handler: h[2] }));
    routes.push({ pattern, handlers });
  }
  return routes;
}

function handlerBody(src: string, name: string): string {
  const start = src.indexOf(`function ${name}(ctx: RouteCtx)`);
  if (start < 0) return '';
  const brace = src.indexOf('{', start);
  if (brace < 0) return '';
  let depth = 0;
  for (let i = brace; i < src.length; i += 1) {
    if (src[i] === '{') depth += 1;
    else if (src[i] === '}') {
      depth -= 1;
      if (depth === 0) return src.slice(brace, i + 1);
    }
  }
  return '';
}

describe('C1 静态闸门：带捕获组的 handler 必须显式判定授权', () => {
  const routes = parseRoutes(ROUTER);

  it('能解析到路由表（解析器自身失效会让本测试假绿）', () => {
    expect(routes.length).toBeGreaterThan(50);
    const withIds = routes.filter((r) => r.pattern.includes('('));
    expect(withIds.length).toBeGreaterThan(15);
  });

  it('没有「带 :id 却没问过权限」的 handler', () => {
    const offenders: string[] = [];
    for (const route of routes) {
      if (!route.pattern.includes('(')) continue;
      for (const { method, handler } of route.handlers) {
        if (ALLOWED.has(handler)) continue;
        const body = handlerBody(ROUTER, handler);
        expect(body, `handler ${handler} 没找到函数体（解析器需要更新）`).not.toBe('');
        if (!AUTH_MARKERS.some((marker) => body.includes(marker))) {
          offenders.push(`${method} /${route.pattern} → ${handler}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('白名单里没有僵尸条目（handler 已不存在或已自行加了授权）', () => {
    const stale: string[] = [];
    for (const [handler] of ALLOWED) {
      const body = handlerBody(ROUTER, handler);
      if (!body) stale.push(`${handler}: 函数已不存在`);
      else if (AUTH_MARKERS.some((marker) => body.includes(marker))) stale.push(`${handler}: 已自行授权，可移出白名单`);
    }
    expect(stale).toEqual([]);
  });
});