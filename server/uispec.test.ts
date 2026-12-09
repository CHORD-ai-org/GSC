import { describe, expect, it } from 'vitest';
import { readConfig } from './config.ts';
import { parseFlow } from '../src/lib/uiflow.ts';
import { parseUiflow } from '../src/lib/uiflowSpec.ts';
import { generateOnboardingFlow } from './agent/uispec.ts';

const config = readConfig({ PGLITE_DIR: './.data/_unused', GSC_LLM_API_KEY: 'k' });
const ctx = { title: '智能床垫整理', goal: '整理项目数据', reviewFields: [{ name: '项目名', value: 'GoatBed' }], collectFields: ['排除项'] };

function reply(content: string): typeof fetch {
  return (async () => new Response(JSON.stringify({ choices: [{ message: { content } }] }), {
    status: 200, headers: { 'content-type': 'application/json' },
  })) as unknown as typeof fetch;
}

const SPEC_JSON = JSON.stringify({
  spec_version: 'ui-v1',
  catalog_version: 'cat-2026-12',
  title: '关键信息确认',
  nodes: [
    { intent: 'review', component: 'table.review', props: { rows: [{ key: 'project', label: '项目名', value: 'GoatBed', editable: true }] } },
    { intent: 'choose', component: 'choice.single', props: { field: '整理范围', options: ['本周', '全部'] } },
    { intent: 'confirm', component: 'confirm.write', props: { proposals: [{ name: 'metadata', arg: 'plan' }] } },
  ],
});

const LEGACY_DSL = 'flow "关键信息确认"\n  review 项目名 = GoatBed\n  collect 整理粒度\n  confirm write: metadata(plan)';

describe('V3.2 UI 生成端（Step 8）：规格 JSON + 回退', () => {
  it('模型返回合法规格 JSON → 非回退；序列化后仍可被行式解析（confirm 链复用）', async () => {
    const draft = await generateOnboardingFlow(config, ctx, reply(SPEC_JSON));
    expect(draft.fallback).toBe(false);
    expect(draft.spec.nodes.map((n) => n.intent)).toEqual(['review', 'choose', 'confirm']);
    const parsed = parseFlow(draft.dsl_text);
    expect(parsed.ok).toBe(true);
    expect(parsed.degraded).toBe(false);
    expect(parsed.nodes.some((n) => n.type === 'confirm')).toBe(true);
  });

  it('模型仍返回旧行式 DSL → 兼容升级为非回退', async () => {
    const draft = await generateOnboardingFlow(config, ctx, reply(LEGACY_DSL));
    expect(draft.fallback).toBe(false);
    expect(draft.spec.nodes.length).toBeGreaterThanOrEqual(2);
    expect(parseUiflow(draft.dsl_text).ok).toBe(true);
  });

  it('未知组件 / 乱文本 → 确定性回退规格（计划图非空、可解析）', async () => {
    const bad = await generateOnboardingFlow(config, ctx, reply('{"title":"x","nodes":[{"intent":"review","component":"evil.custom","props":{}}]}'));
    expect(bad.fallback).toBe(true);
    const junk = await generateOnboardingFlow(config, ctx, reply('not json at all'));
    expect(junk.fallback).toBe(true);
    for (const d of [bad, junk]) {
      expect(d.spec.nodes.length).toBeGreaterThanOrEqual(1);
      expect(parseFlow(d.dsl_text).ok).toBe(true);
    }
  });

  it('回退规格仍守安全与提案动作白名单', async () => {
    const d = await generateOnboardingFlow(config, ctx, reply('{}'));
    expect(d.fallback).toBe(true);
    const parsed = parseFlow(d.dsl_text);
    expect(parsed.ok).toBe(true);
    const confirm = parsed.nodes.find((n) => n.type === 'confirm');
    expect(confirm).toBeTruthy();
  });
});
