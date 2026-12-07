/**
 * C7 静态门禁（结构版）——比源码扫描更硬。
 *
 * 上一版 `authz_static_gate.test.ts` 扫 handler 源码里有没有出现授权调用，
 * 对「没有 :id」「id 在 body 里」的路由完全失效。这一版检查的是**结构**：
 * 每条路由的每个 method 都必须在路由表上声明 access，否则 build 期即红，
 * 运行时则由 `assertRouteAccessDeclared` 在 listen 之前拒绝启动。
 */
import { describe, expect, it } from 'vitest';
import { ROUTES } from './router.ts';
import { assertRouteAccessDeclared } from './pipeline.ts';
import type { RouteSpec } from './pipeline.ts';

describe('C7 结构门禁', () => {
  it('真实路由表通过断言', () => {
    expect(() => assertRouteAccessDeclared(ROUTES)).not.toThrow();
  });

  it('每条路由的每个 method 都有 access（137/137）', () => {
    let ops = 0;
    for (const r of ROUTES) {
      for (const op of r.ops) {
        ops += 1;
        expect(op.access, `${op.method} ${r.pattern.source} 缺 access`).toBeTruthy();
        expect(typeof op.access.kind).toBe('string');
      }
    }
    expect(ops).toBeGreaterThan(130);
  });

  it('缺 access 的路由会被拒（模拟新增路由时的漏写）', () => {
    const bad = [{
      pattern: /^\/api\/new$/,
      ops: [{ method: 'GET', handler: async () => ({ status: 200, json: {} }) }],
    }] as unknown as RouteSpec[];
    expect(() => assertRouteAccessDeclared(bad)).toThrow(/missing access/);
  });

  it('from 下标越界会被拒（复制粘贴最常犯的错）', () => {
    const bad = [{
      pattern: /^\/api\/x$/,
      ops: [{
        method: 'GET',
        handler: async () => ({ status: 200, json: {} }),
        access: { kind: 'owner', from: 'param3', action: 'read' },
      }],
    }] as unknown as RouteSpec[];
    expect(() => assertRouteAccessDeclared(bad)).toThrow(/exceeds/);
  });

  it('owner / scopeRole 类的 from 必须是 paramN', () => {
    const bad = [{
      pattern: /^\/api\/y\/([^/]+)$/,
      ops: [{
        method: 'GET',
        handler: async () => ({ status: 200, json: {} }),
        access: { kind: 'scopeRole', from: 'itemId', minRole: 'view' },
      }],
    }] as unknown as RouteSpec[];
    expect(() => assertRouteAccessDeclared(bad)).toThrow(/must be 'paramN'/);
  });
});