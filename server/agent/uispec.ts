import type { Config } from '../config.ts';
import type { ChatMessage, FetchLike } from './llm.ts';
import { isSafeText } from '../../src/lib/uiflow.ts';
import { CATALOG, CATALOG_VERSION, SPEC_VERSION } from '../../src/lib/uiflowCatalog.ts';
import { parseUiflow, serializeSpec, type UiSpec } from '../../src/lib/uiflowSpec.ts';

/**
 * G7 UI 生成端（V3.2 Step 8）：LLM 产**组件目录约束的规格 JSON**；失败退化为确定性规格模板
 * （不静默失败）。规格序列化为行式 DSL 存 `uiflows.dsl_text`，confirm 提案链复用既有解析器。
 */
export type FlowDraft = { dsl_text: string; spec: UiSpec; fallback: boolean };

const CATALOG_HINT = CATALOG.map((c) => `${c.id}(${c.intent}: ${c.hint})`).join('; ');

const SYSTEM = [
  'You author a tiny UI DSL: a JSON interface spec for a SMOOTH SELECTION onboarding flow. Reply ONLY with JSON (no markdown fence, no commentary).',
  'Shape: {"title":"<semantic interaction name ≤40 chars>","nodes":[{"intent":"...","component":"...","props":{...}}]}',
  'Allowed components (component must match the intent):',
  CATALOG_HINT,
  'Props: form.fields {fields:[{name,type?,required?}]}; table.review {rows:[{key,label,value,editable?}]};',
  'choice.single|choice.multi {field,options[2..12],min?,max?}; confirm.write {proposals:[{name,arg}]};',
  'callout.note {text}; chips.refs {item_ids}.',
  'Rules: at most 12 nodes; prefer review (prefilled keep/edit) and choose (2-4 explicit options);',
  'confirm proposals may only use: meta_tag, cluster, semantic_name, classification, metadata, association, dedupe, pending_definition;',
  'no scripts, no URLs, no code; all strings plain text.',
].join('\n');

function cannedSpec(ctx: { title: string; reviewFields: { name: string; value: string }[]; collectFields: string[] }): UiSpec {
  /* 回退模板也要守值级安全：目标/标题里可能夹带 `<>`（注入），不能带进规格。 */
  const safe = (v: string, max = 2000) => (isSafeText(v, max) ? v : '待填');
  const rows = (ctx.reviewFields.length > 0 ? ctx.reviewFields : [
    { name: '项目名', value: ctx.title || '未命名' },
    { name: '时间范围', value: '最近 30 天' },
  ]).slice(0, 4).map((f) => ({ key: f.name, label: f.name, value: safe(f.value, 2000), editable: true }));
  const fields = (ctx.collectFields.length > 0 ? ctx.collectFields : ['排除项']).slice(0, 4).map((name) => ({ name }));
  return {
    spec_version: SPEC_VERSION,
    catalog_version: CATALOG_VERSION,
    title: '关键信息确认',
    nodes: [
      { intent: 'review', component: 'table.review', props: { rows } },
      { intent: 'choose', component: 'choice.single', props: { field: '整理范围', options: ['本周新内容', '全部项目材料', '最近30天'] } },
      { intent: 'choose', component: 'choice.single', props: { field: '整理方式', options: ['按主题', '按时间线', '按项目阶段'] } },
      { intent: 'collect', component: 'form.fields', props: { fields } },
      { intent: 'confirm', component: 'confirm.write', props: { proposals: [{ name: 'metadata', arg: 'plan' }] } },
    ],
  };
}

function parseModelOutput(text: string): UiSpec | null {
  const trimmed = text.trim();
  if (trimmed.startsWith('{')) {
    try {
      const r = parseUiflow(trimmed);
      if (r.ok && !r.degraded && !r.legacy) return r.spec;
    } catch {
      /* fall through */
    }
  }
  // 兼容：模型仍返回行式 DSL 文本
  const r = parseUiflow(trimmed);
  if (r.ok && !r.degraded) return r.spec;
  return null;
}

export async function generateOnboardingFlow(
  config: Config,
  ctx: { title: string; goal: string; reviewFields: { name: string; value: string }[]; collectFields: string[] },
  fetchImpl?: FetchLike,
): Promise<FlowDraft> {
  const user: ChatMessage = { role: 'user', content: JSON.stringify(ctx) };
  try {
    const { chatComplete } = await import('./llm.ts');
    const { content } = await chatComplete(config, [{ role: 'system', content: SYSTEM }, user], fetchImpl);
    const text = content.replace(/^```[a-z]*\n?|```$/g, '').trim();
    if (text.length <= 6000) {
      const spec = parseModelOutput(text);
      if (spec) return { spec, dsl_text: serializeSpec(spec), fallback: false };
    }
  } catch {
    /* fall through to template */
  }
  const spec = cannedSpec(ctx);
  return { spec, dsl_text: serializeSpec(spec), fallback: true };
}
