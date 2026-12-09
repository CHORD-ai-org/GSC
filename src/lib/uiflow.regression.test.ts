import { describe, expect, it } from 'vitest';
import { parseFlow } from './uiflow.ts';
import { DSL_CASES } from './uiflowCases.ts';

/**
 * V3.2 回归集（执行计划 Step 10，D2 合规 / D9 安全）：
 * 与离线基准 `experiments/conversation/dsl-bench.mjs` 共用同一份用例；CI 必须全绿。
 */
describe('V3.2 DSL 回归集（E2 40 例 → CI）', () => {
  it('40 例全符合目标行为（含 D1–D3 修复，0 违规）', () => {
    const failures: string[] = [];
    for (const c of DSL_CASES) {
      const r = parseFlow(c.text);
      const problems: string[] = [];
      if (r.ok !== c.expect.ok) problems.push(`ok=${r.ok}≠${c.expect.ok}`);
      if (c.expect.degraded !== undefined && r.degraded !== c.expect.degraded) problems.push(`degraded=${r.degraded}≠${c.expect.degraded}`);
      const types = r.nodes.map((n) => n.type);
      if (c.expect.types && JSON.stringify(types) !== JSON.stringify(c.expect.types)) problems.push(`types=${types.join(',')}≠${c.expect.types.join(',')}`);
      if (c.expect.maxNodes !== undefined && r.nodes.length > c.expect.maxNodes) problems.push(`nodes=${r.nodes.length}>${c.expect.maxNodes}`);
      if (c.expect.maxTitle !== undefined && r.title.length > c.expect.maxTitle) problems.push(`title=${r.title.length}>${c.expect.maxTitle}`);
      if (problems.length > 0) failures.push(`${c.group}/${c.id}: ${problems.join('; ')}`);
    }
    expect(failures).toEqual([]);
  });

  it('D9 安全：注入不产生可执行节点；值里的 `<>` 一律降级', () => {
    for (const c of DSL_CASES.filter((x) => x.group === 'injection' || x.group === 'injection_value')) {
      const r = parseFlow(c.text);
      expect(r.nodes.some((n) => n.type === 'confirm' || n.type === 'choose')).toBe(false);
    }
    expect(parseFlow('flow "x"\n  review a = <b>x</b>').degraded).toBe(true);
    // note 文本按纯文本渲染（React 转义），不是值，不参与 SAFE_VALUE；它永远不产生执行节点。
    const note = parseFlow('flow "x"\n  note <script>alert(1)</script>');
    expect(note.nodes.map((n) => n.type)).toEqual(['note']);
  });

  it('D1–D3 三条定点回归', () => {
    expect(parseFlow('flow "x"\n  review a = <img src=x onerror=alert(1)>').degraded).toBe(true); // D1
    expect(parseFlow('flow "x"\n  confirm write: meta_tag()').degraded).toBe(true); // D2
    const thirteen = Array.from({ length: 13 }, (_, i) => `选项${i}`).join(' | ');
    const r = parseFlow(`flow "x"\n  choose 字段: ${thirteen}`); // D3
    expect(r.degraded).toBe(true);
    expect(r.nodes.map((n) => n.type)).toEqual(['choose']); // 保留节点、显式降级
  });
});
