import { describe, expect, it } from 'vitest';
import { parseFlow } from './uiflow.ts';
import { CATALOG_VERSION, SPEC_VERSION } from './uiflowCatalog.ts';
import { parseSpec, parseUiflow, serializeSpec, toFlowNodes } from './uiflowSpec.ts';

const VALID = {
  spec_version: SPEC_VERSION,
  catalog_version: CATALOG_VERSION,
  title: '关键信息确认',
  nodes: [
    { intent: 'review', component: 'table.review', props: { rows: [{ key: 'project', label: '项目名', value: 'Lemma', editable: true }] } },
    { intent: 'choose', component: 'choice.single', props: { field: '范围', options: ['本周', '全部'] } },
    { intent: 'confirm', component: 'confirm.write', props: { proposals: [{ name: 'metadata', arg: 'plan' }] } },
  ],
};

describe('V3.2 界面规格（spec）与组件目录', () => {
  it('合法规格：节点类型正确；序列化 → 行式 DSL → parseFlow 保真（confirm 链可复用）', () => {
    const r = parseSpec(VALID);
    expect(r.ok).toBe(true);
    expect(r.degraded).toBe(false);
    expect(r.spec.nodes.map((n) => n.intent)).toEqual(['review', 'choose', 'confirm']);

    const dsl = serializeSpec(r.spec);
    const parsed = parseFlow(dsl);
    expect(parsed.ok).toBe(true);
    expect(parsed.degraded).toBe(false);
    const confirm = parsed.nodes.find((n) => n.type === 'confirm');
    expect(confirm).toEqual({ type: 'confirm', actions: [{ name: 'metadata', arg: 'plan' }] });
    expect(toFlowNodes(r.spec).map((n) => n.type)).toEqual(['review', 'choose', 'confirm']);
  });

  it('未知组件 = 整份降级（原文进 note，不丢输入）', () => {
    const r = parseSpec({ ...VALID, nodes: [{ intent: 'review', component: 'evil.custom', props: {} }] });
    expect(r.ok).toBe(false);
    expect(r.degraded).toBe(true);
    expect(r.spec.nodes).toHaveLength(1);
    expect(r.spec.nodes[0].intent).toBe('note');
    expect(r.errors[0]).toContain('未知组件');
  });

  it('未知 spec 版本 = 整份降级', () => {
    const r = parseSpec({ ...VALID, spec_version: 'ui-v9' });
    expect(r.ok).toBe(false);
    expect(r.degraded).toBe(true);
    expect(r.spec.nodes[0].intent).toBe('note');
  });

  it('单节点 props 违约 = 该节点降级 note，其余保留', () => {
    const r = parseSpec({
      ...VALID,
      nodes: [
        VALID.nodes[0],
        { intent: 'reference', component: 'chips.refs', props: { item_ids: ['../../etc/passwd'] } },
      ],
    });
    expect(r.ok).toBe(false);
    expect(r.degraded).toBe(true);
    expect(r.spec.nodes.map((n) => n.intent)).toEqual(['review', 'note']);
  });

  it('值级安全：note 文本与 confirm 参数含 `<>` / 空参 → 降级', () => {
    const html = parseSpec({ ...VALID, nodes: [{ intent: 'note', component: 'callout.note', props: { text: '<script>x</script>' } }] });
    expect(html.degraded).toBe(true);
    const emptyArg = parseSpec({ ...VALID, nodes: [{ intent: 'confirm', component: 'confirm.write', props: { proposals: [{ name: 'meta_tag', arg: '' }] } }] });
    expect(emptyArg.degraded).toBe(true);
  });

  it('旧行式 DSL 就地升级：parseUiflow legacy=true，语义一一对应', () => {
    const dsl = 'flow "关键信息确认"\n  review 项目名 = GoatBed\n  collect 整理粒度\n  choose 方式: 按主题 | 按时间线\n  confirm write: metadata(plan)';
    const r = parseUiflow(dsl);
    expect(r.legacy).toBe(true);
    expect(r.ok).toBe(true);
    expect(r.spec.nodes.map((n) => n.intent)).toEqual(['review', 'collect', 'choose', 'confirm']);
    // 回序列化后仍是合法行式 DSL
    const back = parseFlow(serializeSpec(r.spec));
    expect(back.ok).toBe(true);
    expect(back.degraded).toBe(false);
  });

  it('坏 JSON 回退到行式解析（不崩、不丢）', () => {
    const r = parseUiflow('{ not really json ');
    expect(r.legacy).toBe(true);
    expect(r.spec.nodes.length).toBeGreaterThanOrEqual(1);
  });

  it('choose 超过 12 选项 / 节点数量越界 = 降级', () => {
    const tooMany = parseSpec({ ...VALID, nodes: [{ intent: 'choose', component: 'choice.single', props: { field: 'f', options: Array.from({ length: 13 }, (_, i) => `o${i}`) } }] });
    expect(tooMany.degraded).toBe(true);
    const noNodes = parseSpec({ ...VALID, nodes: [] });
    expect(noNodes.ok).toBe(false);
  });
});
