/**
 * V3.2 组件目录（CONVERSATION_SYSTEM_EXEC_PLAN.md Step 7）。
 * 六词「意图」→ 白名单组件：渲染器只认目录内组件，LLM/人类都不能自造前端。
 * 目录版本化（catalog_version）：新增组件走评审，旧规格仍可渲染。
 */
export const SPEC_VERSION = 'ui-v1';
export const CATALOG_VERSION = 'cat-2026-12';

export type FlowIntent = 'collect' | 'review' | 'choose' | 'confirm' | 'note' | 'reference';

export type ComponentId =
  | 'form.fields'
  | 'table.review'
  | 'choice.single'
  | 'choice.multi'
  | 'confirm.write'
  | 'callout.note'
  | 'chips.refs';

export type CatalogEntry = { id: ComponentId; intent: FlowIntent; label: string; hint: string };

export const INTENTS: FlowIntent[] = ['collect', 'review', 'choose', 'confirm', 'note', 'reference'];

export const CATALOG: CatalogEntry[] = [
  { id: 'form.fields', intent: 'collect', label: '表单', hint: '收集新输入' },
  { id: 'table.review', intent: 'review', label: '审阅表', hint: '审阅并改写预填值' },
  { id: 'choice.single', intent: 'choose', label: '单选', hint: '从候选中选一个' },
  { id: 'choice.multi', intent: 'choose', label: '多选', hint: '从候选中选多个' },
  { id: 'confirm.write', intent: 'confirm', label: '写前确认', hint: '确认将写入的提案' },
  { id: 'callout.note', intent: 'note', label: '说明', hint: '播报 / 说明文字' },
  { id: 'chips.refs', intent: 'reference', label: '引用', hint: '引用已授权条目' },
];

export function componentFor(id: string): CatalogEntry | undefined {
  return CATALOG.find((c) => c.id === id);
}

export function isIntent(v: unknown): v is FlowIntent {
  return typeof v === 'string' && (INTENTS as string[]).includes(v);
}
