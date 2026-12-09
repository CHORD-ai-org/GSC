/**
 * V3.2 界面规格（spec）+ 组件目录桥（CONVERSATION_SYSTEM_EXEC_PLAN.md Step 7）。
 *
 * 规格是内部权威表示；行式 DSL（`src/lib/uiflow.ts`）保留为**序列化 / 降级格式**。
 * 规则：
 *  - 未知组件 / 未知 spec 版本 → **整份降级**（note 携带原文，不丢输入）；
 *  - 单个组件 props 违约 → 该节点降级为 note，整体 `degraded=true`；
 *  - 所有字符串走 `isSafeText`（全串匹配、排除 `<` `>`）——与行式解析器同口径。
 */
import { FLOW_ACTIONS, isSafeText, parseFlow, renderFlow, type FlowNode } from './uiflow.ts';
import { CATALOG_VERSION, SPEC_VERSION, componentFor, isIntent, type ComponentId, type FlowIntent } from './uiflowCatalog.ts';

const MAX_NODES = 30;
const MAX_TITLE = 80;
const MAX_FIELD = 40;
const MAX_VALUE = 2000;
const MAX_CHOICES = 12;
const REF_RE = /^[\w:.-]{1,120}$/;

export type ReviewRow = { key: string; label: string; value: string; editable?: boolean };
export type CollectField = { name: string; type?: string; required?: boolean };
export type ProposalProp = { name: string; arg: string };

export type SpecNode =
  | { intent: 'collect'; component: 'form.fields'; props: { fields: CollectField[] } }
  | { intent: 'review'; component: 'table.review'; props: { rows: ReviewRow[] } }
  | { intent: 'choose'; component: 'choice.single' | 'choice.multi'; props: { field: string; options: string[]; min?: number; max?: number } }
  | { intent: 'confirm'; component: 'confirm.write'; props: { proposals: ProposalProp[] } }
  | { intent: 'note'; component: 'callout.note'; props: { text: string; tone?: string } }
  | { intent: 'reference'; component: 'chips.refs'; props: { item_ids: string[] } };

export type UiSpec = { spec_version: string; catalog_version: string; title: string; nodes: SpecNode[] };

export type SpecResult = {
  ok: boolean;
  degraded: boolean;
  errors: string[];
  spec: UiSpec;
  /** true = 输入是行式 DSL（旧数据），已就地升级为规格。 */
  legacy: boolean;
};

const asStr = (v: unknown): string => (typeof v === 'string' ? v : '');
const asArr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

function noteNode(text: string): SpecNode {
  return { intent: 'note', component: 'callout.note', props: { text: text.slice(0, MAX_VALUE) || '（空内容）' } };
}

function titleOf(v: unknown): string {
  const t = asStr(v).trim();
  return isSafeText(t, MAX_TITLE) ? t : (t ? t.slice(0, MAX_TITLE) : '确认');
}

/** 整份降级：版本/目录不认，或未知组件——原文进一条 note，绝不丢输入。 */
function wholeDegrade(raw: unknown, title: string, reason: string): SpecResult {
  const text = typeof raw === 'string' ? raw : JSON.stringify(raw ?? '');
  return {
    ok: false, degraded: true, errors: [reason], legacy: false,
    spec: { spec_version: SPEC_VERSION, catalog_version: CATALOG_VERSION, title, nodes: [noteNode(text)] },
  };
}

function parseNode(raw: unknown): { node: SpecNode } | { degrade: string } {
  const r = raw as { intent?: unknown; component?: unknown; props?: unknown } | null;
  if (!r || typeof r !== 'object') return { degrade: '节点不是对象' };
  if (!isIntent(r.intent)) return { degrade: '未知意图' };
  const entry = componentFor(asStr(r.component));
  if (!entry || entry.intent !== r.intent) return { degrade: '未知组件' };
  const props = (r.props ?? {}) as Record<string, unknown>;
  const bad = (why: string) => ({ degrade: why });

  if (r.intent === 'collect' && r.component === 'form.fields') {
    const fields = asArr(props.fields);
    if (fields.length < 1 || fields.length > 12) return bad('fields 数量非法');
    const out: CollectField[] = [];
    for (const f of fields) {
      const o = f as { name?: unknown; type?: unknown; required?: unknown };
      if (!isSafeText(asStr(o.name), MAX_FIELD)) return bad('字段名非法');
      out.push({
        name: asStr(o.name),
        ...(isSafeText(asStr(o.type), 20) ? { type: asStr(o.type) } : {}),
        ...(typeof o.required === 'boolean' ? { required: o.required } : {}),
      });
    }
    return { node: { intent: 'collect', component: 'form.fields', props: { fields: out } } };
  }
  if (r.intent === 'review' && r.component === 'table.review') {
    const rows = asArr(props.rows);
    if (rows.length < 1 || rows.length > 20) return bad('rows 数量非法');
    const out: ReviewRow[] = [];
    for (const row of rows) {
      const o = row as { key?: unknown; label?: unknown; value?: unknown; editable?: unknown };
      if (!isSafeText(asStr(o.key), MAX_FIELD)) return bad('行 key 非法');
      if (o.label !== undefined && !isSafeText(asStr(o.label), MAX_FIELD)) return bad('行 label 非法');
      if (!isSafeText(asStr(o.value), MAX_VALUE)) return bad('行 value 非法');
      out.push({
        key: asStr(o.key), label: asStr(o.label) || asStr(o.key), value: asStr(o.value),
        ...(typeof o.editable === 'boolean' ? { editable: o.editable } : {}),
      });
    }
    return { node: { intent: 'review', component: 'table.review', props: { rows: out } } };
  }
  if (r.intent === 'choose' && (r.component === 'choice.single' || r.component === 'choice.multi')) {
    if (!isSafeText(asStr(props.field), MAX_FIELD)) return bad('字段名非法');
    const options = asArr(props.options).map(asStr);
    if (options.length < 2 || options.length > MAX_CHOICES || options.some((o) => !isSafeText(o, MAX_FIELD))) return bad('选项非法');
    const num = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= MAX_CHOICES ? v : undefined);
    const min = num(props.min);
    const max = num(props.max);
    return {
      node: {
        intent: 'choose', component: r.component,
        props: { field: asStr(props.field), options, ...(min !== undefined ? { min } : {}), ...(max !== undefined ? { max } : {}) },
      },
    };
  }
  if (r.intent === 'confirm' && r.component === 'confirm.write') {
    const proposals = asArr(props.proposals);
    if (proposals.length < 1 || proposals.length > 8) return bad('proposals 数量非法');
    const out: ProposalProp[] = [];
    for (const p of proposals) {
      const o = p as { name?: unknown; arg?: unknown };
      if (!(FLOW_ACTIONS as readonly string[]).includes(asStr(o.name))) return bad('confirm 动作必须是提案类型');
      if (!isSafeText(asStr(o.arg), MAX_FIELD)) return bad('confirm 参数非法');
      out.push({ name: asStr(o.name), arg: asStr(o.arg) });
    }
    return { node: { intent: 'confirm', component: 'confirm.write', props: { proposals: out } } };
  }
  if (r.intent === 'note' && r.component === 'callout.note') {
    if (!isSafeText(asStr(props.text), MAX_VALUE)) return bad('说明文本非法');
    return { node: { intent: 'note', component: 'callout.note', props: { text: asStr(props.text) } } };
  }
  if (r.intent === 'reference' && r.component === 'chips.refs') {
    const ids = asArr(props.item_ids).map(asStr);
    if (ids.length < 1 || ids.length > 20 || ids.some((id) => !REF_RE.test(id))) return bad('引用 id 非法');
    return { node: { intent: 'reference', component: 'chips.refs', props: { item_ids: ids } } };
  }
  return bad('组件与意图不匹配');
}

function parseSpecObject(obj: unknown): SpecResult {
  const o = (obj ?? {}) as { spec_version?: unknown; catalog_version?: unknown; title?: unknown; nodes?: unknown };
  const title = titleOf(o.title);
  if (asStr(o.spec_version) !== SPEC_VERSION) return wholeDegrade(obj, title, `未知 spec 版本 ${asStr(o.spec_version) || '(空)'}`);
  const rawNodes = asArr(o.nodes);
  if (rawNodes.length < 1 || rawNodes.length > MAX_NODES) return wholeDegrade(obj, title, '节点数量非法');

  const nodes: SpecNode[] = [];
  const errors: string[] = [];
  let degraded = false;
  for (const raw of rawNodes) {
    const out = parseNode(raw);
    if ('node' in out) {
      nodes.push(out.node);
    } else {
      if (out.degrade === '未知组件') return wholeDegrade(obj, title, '未知组件，整份降级');
      errors.push(out.degrade);
      nodes.push(noteNode(JSON.stringify(raw).slice(0, MAX_VALUE)));
      degraded = true;
    }
  }
  const catalogVersion = isSafeText(asStr(o.catalog_version), 40) ? asStr(o.catalog_version) : CATALOG_VERSION;
  return {
    ok: !degraded, degraded, errors, legacy: false,
    spec: { spec_version: SPEC_VERSION, catalog_version: catalogVersion, title, nodes },
  };
}

/** 规格 → 行式 FlowNode[]（供序列化与 confirm 提案链复用）。 */
export function toFlowNodes(spec: UiSpec): FlowNode[] {
  const out: FlowNode[] = [];
  for (const n of spec.nodes) {
    if (n.intent === 'review') for (const r of n.props.rows) out.push({ type: 'review', field: r.label || r.key, value: r.value });
    else if (n.intent === 'collect') for (const f of n.props.fields) out.push({ type: 'collect', field: f.name });
    else if (n.intent === 'choose') out.push({ type: 'choose', field: n.props.field, options: n.props.options });
    else if (n.intent === 'confirm') out.push({ type: 'confirm', actions: n.props.proposals.map((p) => ({ name: p.name, arg: p.arg })) });
    else if (n.intent === 'note') out.push({ type: 'note', text: n.props.text });
    else if (n.intent === 'reference') for (const id of n.props.item_ids) out.push({ type: 'reference', ref: id });
  }
  return out.slice(0, MAX_NODES);
}

/** 行式 FlowNode[] → 规格（旧数据就地升级；语义一一对应）。 */
export function fromFlowNodes(nodes: FlowNode[]): SpecNode[] {
  const out: SpecNode[] = [];
  for (const n of nodes) {
    if (n.type === 'review') out.push({ intent: 'review', component: 'table.review', props: { rows: [{ key: n.field, label: n.field, value: n.value, editable: true }] } });
    else if (n.type === 'collect') out.push({ intent: 'collect', component: 'form.fields', props: { fields: [{ name: n.field }] } });
    else if (n.type === 'choose') out.push({ intent: 'choose', component: 'choice.single', props: { field: n.field, options: n.options } });
    else if (n.type === 'confirm') out.push({ intent: 'confirm', component: 'confirm.write', props: { proposals: n.actions.map((a) => ({ name: a.name, arg: a.arg })) } });
    else if (n.type === 'note') out.push({ intent: 'note', component: 'callout.note', props: { text: n.text } });
    else if (n.type === 'reference') out.push({ intent: 'reference', component: 'chips.refs', props: { item_ids: [n.ref] } });
  }
  return out.slice(0, MAX_NODES);
}

/** 规格 → 行式 DSL 文本（存 `uiflows.dsl_text`，供检索与 confirm 链复用）。 */
export function serializeSpec(spec: UiSpec): string {
  return renderFlow(spec.title, toFlowNodes(spec));
}

/** 统一入口：JSON 规格或旧行式 DSL 都能读；输出总是 UiSpec。 */
export function parseUiflow(raw: string): SpecResult {
  const text = (raw ?? '').trim();
  if (text.startsWith('{')) {
    try {
      return parseSpecObject(JSON.parse(text));
    } catch {
      /* JSON 坏 → 按行式降级 */
    }
  }
  const parsed = parseFlow(raw);
  const nodes = fromFlowNodes(parsed.nodes);
  const spec: UiSpec = {
    spec_version: SPEC_VERSION, catalog_version: CATALOG_VERSION,
    title: parsed.title || '确认', nodes: nodes.length > 0 ? nodes : [noteNode(parsed.errors.join('; ') || '（空表单）')],
  };
  return { ok: parsed.ok && nodes.length > 0, degraded: parsed.degraded || nodes.length === 0, errors: parsed.errors, spec, legacy: true };
}

/** 直接校验一个规格对象（生成端用；未知组件=整份降级）。 */
export function parseSpec(obj: unknown): SpecResult {
  return parseSpecObject(obj);
}

export const SPEC_LIMITS = { MAX_NODES, MAX_TITLE, MAX_FIELD, MAX_VALUE, MAX_CHOICES };
export type { ComponentId, FlowIntent };
