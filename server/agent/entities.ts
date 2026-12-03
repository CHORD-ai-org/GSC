/**
 * G10 M4 — 实体地图。**只出提案，接受后才落 `object.concept` / `object.decision`**。
 *
 * 与旧实现的差别（2026-12-02 重做）：
 *  - 旧：抽出的短语走 `meta_tag` 打标 → 实体不进关系网，也无法被 CQ 引用；评估精确率 0%。
 *  - 新：有 key 用小模型抽「实体 + 关系」，无 key 退回规则（宁少勿错），统一走 `entity_map` 提案；
 *         接受后建条目 + `derived_from` 来源边 + 实体间关系。
 *  - 冲突检测**不再是「同名出现在多份材料」**（那是共现，不是矛盾）：见 detectCqConflicts，
 *    只在同一个能力问题的答案材料之间两两判断。
 */
import type { Config } from '../config.ts';
import type { Database } from '../persistence/client.ts';
import { getCluster } from '../repo/clusters.ts';
import { listItems } from '../repo/items.ts';
import { listProposals, createProposal } from '../repo/proposals.ts';
import { listRelationsForItems } from '../repo/relations.ts';
import { chatComplete, extractJson } from './llm.ts';
import { ensureProjectAnchor } from './project-brief.ts';

export type EntityKind = 'person' | 'system' | 'concept' | 'decision';
export type EntityMention = { kind: EntityKind; name: string; itemId: string; itemTitle: string };

export type EntityDraft = { kind: EntityKind; name: string; definition: string; source_ids: string[] };
export type RelationDraft = { kind: 'supports' | 'challenges' | 'derived_from' | 'related_to'; from: string; to: string };
export type EntityMapPayload = {
  cluster_id: string;
  entities: EntityDraft[];
  relations: RelationDraft[];
  generated_by: 'llm' | 'rule';
};

const KINDS: EntityKind[] = ['person', 'system', 'concept', 'decision'];
const REL_KINDS: RelationDraft['kind'][] = ['supports', 'challenges', 'derived_from', 'related_to'];
const MAX_ENTITIES = 12;

/* ---------------- 规则兜底（保留旧行为，供无 key 与测试） ---------------- */

const PATTERNS: Record<EntityKind, RegExp> = {
  person: /(?:@|由|负责人[:：]?|owner[:：]?)\s*([\p{Script=Han}\w]{2,20})/gu,
  system: /(?:使用|接入|部署)[：:]?\s*([A-Z][\w.-]{2,24})/g,
  concept: /(?:关于|主题[:：]?)\s*([\p{Script=Han}\w]{2,20})/gu,
  decision: /(?:决定|方案定为|采用)[：：]?\s*([^。\n]{2,60})/gu,
};

export function extractEntities(items: { id: string; title: string; text: string }[]): EntityMention[] {
  const out: EntityMention[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    const text = `${item.title}\n${item.text}`;
    for (const [kind, re] of Object.entries(PATTERNS) as [EntityKind, RegExp][]) {
      for (const m of text.matchAll(re)) {
        const name = (m[1] ?? '').trim();
        if (!name) continue;
        const key = `${kind}:${name.toLowerCase()}:${item.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ kind, name, itemId: item.id, itemTitle: item.title });
      }
    }
  }
  return out;
}

function ruleDrafts(items: { id: string; title: string; text: string }[]): EntityDraft[] {
  const byName = new Map<string, EntityDraft>();
  for (const m of extractEntities(items)) {
    const key = m.name.toLowerCase();
    const cur = byName.get(key);
    if (cur) {
      if (!cur.source_ids.includes(m.itemId)) cur.source_ids.push(m.itemId);
    } else {
      byName.set(key, { kind: m.kind, name: m.name, definition: '', source_ids: [m.itemId] });
    }
  }
  return [...byName.values()].slice(0, MAX_ENTITIES);
}

/* ---------------- LLM 抽取 ---------------- */

function prompt(clusterTitle: string, materials: { id: string; title: string; excerpt: string }[]): string {
  const list = materials.map((m) => `- id=${m.id}｜${m.title}\n  ${m.excerpt.slice(0, 220)}`).join('\n');
  return [
    `项目：${clusterTitle}`,
    '材料：',
    list,
    '',
    '从材料里抽实体与关系。**只抽材料里明确出现的，不要推测、不要造**。',
    'kind 只能是 person / system / concept / decision。',
    'name 用材料里的原词（专有名词保持原样，不要翻译、不要改写），≤ 20 字，不带括号编号。',
    '',
    '**绝对不要抽**（抽了就是错的）：文档标题/文件名（README、DESIGN_BOUNDARIES、PROVENANCE_MODEL）、',
    '版本号与阶段号（Phase 01、v2）、文档状态词（DECIDED、COMPLETE）、数据库字段名',
    '（item_content.content_text）、章节号。',
    '',
    '**只抽这三类**：①产品/系统/项目名（GSC、Thylas、Lemma AI）②材料里反复出现的术语（五类信息状态、溯源）'
      + '③具体的决定（名字写决定本身，如「物理表示留到 Phase 03」）。',
    '名额有限时按上述顺序优先，宁可少抽也不要拿文档标题凑数。',
    '**优先这些**：产品/系统/项目名（GSC、Thylas、Lemma AI）、明确的概念术语（五类信息状态）、',
    '具体的决定（把「物理表示留到 Phase 03」抽成 decision，名字写决定本身而不是「DECIDED」）。',
    'definition 一句话（≤40 字），依据必须能在材料里找到。',
    'source_ids 填依据材料的 id（必须来自上面出现的 id）。',
    '关系只抽 supports / challenges / derived_from / related_to，from 与 to 都用实体 name。',
    `最多 ${MAX_ENTITIES} 个实体、10 条关系。抽不出来就返回空数组，不要凑数。`,
    '',
    '只输出 JSON：',
    '{"entities":[{"kind":"concept","name":"…","definition":"…","source_ids":["…"]}],',
    ' "relations":[{"kind":"supports","from":"…","to":"…"}]}',
  ].join('\n');
}

/** 只保留能验证的部分：id 必须真实、name 非空、关系两端必须是自己抽出来的实体。 */
export function sanitizeEntityMap(raw: unknown, clusterId: string, allowedIds: Set<string>, generatedBy: 'llm' | 'rule'): EntityMapPayload | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const body = raw as Record<string, unknown>;
  const rows = Array.isArray(body.entities) ? body.entities : [];
  const entities: EntityDraft[] = [];
  const names = new Set<string>();
  for (const row of rows) {
    if (typeof row !== 'object' || row === null) continue;
    const e = row as Record<string, unknown>;
    const name = typeof e.name === 'string' ? e.name.trim() : '';
    if (!name || names.has(name.toLowerCase())) continue;
    const kind = KINDS.includes(e.kind as EntityKind) ? (e.kind as EntityKind) : 'concept';
    const ids = Array.isArray(e.source_ids) ? e.source_ids.filter((x): x is string => typeof x === 'string' && allowedIds.has(x)) : [];
    entities.push({
      kind,
      name,
      definition: typeof e.definition === 'string' ? e.definition.trim().slice(0, 60) : '',
      source_ids: ids,
    });
    names.add(name.toLowerCase());
    if (entities.length >= MAX_ENTITIES) break;
  }
  if (entities.length === 0) return null;

  const relRows = Array.isArray(body.relations) ? body.relations : [];
  const relations: RelationDraft[] = [];
  for (const row of relRows) {
    if (typeof row !== 'object' || row === null) continue;
    const r = row as Record<string, unknown>;
    const from = typeof r.from === 'string' ? r.from.trim() : '';
    const to = typeof r.to === 'string' ? r.to.trim() : '';
    if (!from || !to || from.toLowerCase() === to.toLowerCase()) continue;
    if (!names.has(from.toLowerCase()) || !names.has(to.toLowerCase())) continue;
    const kind = REL_KINDS.includes(r.kind as RelationDraft['kind']) ? (r.kind as RelationDraft['kind']) : 'related_to';
    relations.push({ kind, from, to });
    if (relations.length >= 10) break;
  }
  return { cluster_id: clusterId, entities, relations, generated_by: generatedBy };
}

/* ---------------- 对外：起草并建提案 ---------------- */

export async function buildEntityMap(
  config: Config,
  db: Database,
  clusterId: string,
  clusterTitle: string,
): Promise<EntityMapPayload | null> {
  const cluster = await getCluster(db, clusterId);
  if (!cluster) return null;
  const memberIds = (cluster as { member_ids?: string[] }).member_ids ?? [];
  const all = await listItems(db);
  const byId = new Map(all.map((i) => [i.id, i]));
  const materials = memberIds
    .map((id) => byId.get(id))
    .filter((i): i is NonNullable<typeof i> => Boolean(i) && !i!.type.startsWith('object.'))
    .map((i) => ({ id: i.id, title: i.title, text: String(i.fields?.content_text ?? '') }));
  if (materials.length === 0) return null;

  const allowed = new Set(materials.map((m) => m.id));
  if (config.llmApiKey) {
    try {
      const result = await chatComplete(config, [
        { role: 'system', content: '你是严谨的信息抽取器，只输出 JSON，不解释。' },
        { role: 'user', content: prompt(clusterTitle, materials.map((m) => ({ id: m.id, title: m.title, excerpt: m.text }))) },
      ]);
      const parsed = sanitizeEntityMap(extractJson(result.content), clusterId, allowed, 'llm');
      if (parsed) return parsed;
    } catch {
      /* 落到规则 */
    }
  }
  const drafts = ruleDrafts(materials);
  if (drafts.length === 0) return null;
  return { cluster_id: clusterId, entities: drafts, relations: [], generated_by: 'rule' };
}

export async function proposeEntityMap(
  config: Config,
  db: Database,
  clusterId: string,
  clusterTitle: string,
): Promise<{ ok: boolean; proposal_id?: string; entities: number; relations: number; generated_by?: string; reason?: string }> {
  const payload = await buildEntityMap(config, db, clusterId, clusterTitle);
  if (!payload) return { ok: false, entities: 0, relations: 0, reason: 'no_materials' };

  /* 同一项目只留一条待裁决的实体地图提案，避免重复点按钮堆一堆。 */
  const pending = await listProposals(db, 'pending');
  const existing = pending.find((p) => p.kind === 'entity_map' && p.proposed_value.includes(clusterId));
  if (existing) {
    return { ok: true, proposal_id: existing.id, entities: 0, relations: 0, reason: 'already_pending' };
  }

  const anchor = await ensureProjectAnchor(db, clusterId, clusterTitle);
  const proposal = await createProposal(db, {
    kind: 'entity_map',
    target_id: anchor,
    proposed_value: JSON.stringify(payload),
    rationale: payload.generated_by === 'llm'
      ? `从 ${payload.entities.length} 个实体、${payload.relations.length} 条关系里抽取（模型）`
      : '规则草稿（模型不可用）',
    source: 'agent',
  });
  return {
    ok: true,
    proposal_id: proposal.id,
    entities: payload.entities.length,
    relations: payload.relations.length,
    generated_by: payload.generated_by,
  };
}

/* ---------------- 冲突检测（CQ 级） ---------------- */

export type ConflictDraft = { cq_id: string; a: string; b: string; why: string };

/**
 * 只在一个能力问题的「答案材料」之间两两判断，不是全库同名共现。
 * 无 key 时**不产任何冲突提案**——猜出来的冲突比没有更坏。
 */
export async function detectCqConflicts(
  config: Config,
  db: Database,
  clusterId: string,
): Promise<{ checked: number; conflicts: ConflictDraft[]; created: number; reason?: string }> {
  const cluster = await getCluster(db, clusterId);
  if (!cluster) return { checked: 0, conflicts: [], created: 0, reason: 'not_found' };
  const memberIds = (cluster as { member_ids?: string[] }).member_ids ?? [];
  const all = await listItems(db);
  const byId = new Map(all.map((i) => [i.id, i]));
  const cqs = memberIds.map((id) => byId.get(id)).filter((i): i is NonNullable<typeof i> => Boolean(i) && i!.type === 'object.competency_question');
  if (cqs.length === 0) return { checked: 0, conflicts: [], created: 0, reason: 'no_cq' };
  if (!config.llmApiKey) return { checked: 0, conflicts: [], created: 0, reason: 'no_llm_key' };

  const rels = await listRelationsForItems(db, cqs.map((c) => c.id));
  const answers = new Map<string, string[]>();
  for (const r of rels) {
    if (r.kind !== 'answers') continue;
    const list = answers.get(r.from_id) ?? [];
    list.push(r.to_id);
    answers.set(r.from_id, list);
  }

  const conflicts: ConflictDraft[] = [];
  let checked = 0;
  for (const cq of cqs) {
    const ids = answers.get(cq.id) ?? [];
    if (ids.length < 2) continue;
    for (let i = 0; i < ids.length; i += 1) {
      for (let j = i + 1; j < ids.length; j += 1) {
        const a = byId.get(ids[i]);
        const b = byId.get(ids[j]);
        if (!a || !b) continue;
        checked += 1;
        const verdict = await judgeConflict(config, String(cq.fields?.question ?? cq.title), a, b);
        if (verdict) conflicts.push({ cq_id: cq.id, a: a.id, b: b.id, why: verdict });
      }
    }
  }

  let created = 0;
  const pending = await listProposals(db, 'pending');
  const keys = new Set(pending.filter((p) => p.kind === 'association').map((p) => `${p.target_id}:${p.related_id}`));
  for (const c of conflicts) {
    const key = `${c.a}:${c.b}`;
    const rev = `${c.b}:${c.a}`;
    if (keys.has(key) || keys.has(rev)) continue;
    await createProposal(db, {
      kind: 'association',
      target_id: c.a,
      related_id: c.b,
      proposed_value: 'challenges',
      rationale: `能力问题冲突：${c.why}（CQ ${c.cq_id}）`,
      source: 'agent',
    });
    keys.add(key);
    created += 1;
  }
  return { checked, conflicts, created };
}

async function judgeConflict(
  config: Config,
  question: string,
  a: { id: string; title: string; fields: Record<string, unknown> },
  b: { id: string; title: string; fields: Record<string, unknown> },
): Promise<string | null> {
  const textA = String(a.fields?.content_text ?? '').slice(0, 900);
  const textB = String(b.fields?.content_text ?? '').slice(0, 900);
  if (!textA || !textB) return null;
  try {
    const res = await chatComplete(config, [
      {
        role: 'system',
        content: '你判断两份材料对同一问题的回答是否**在结论上矛盾**。只是信息不同、角度不同不算矛盾。'
          + '只输出 JSON：{"conflict":true|false,"why":"一句话"}。',
      },
      { role: 'user', content: `问题：${question}\n\n材料 A（${a.title}）：\n${textA}\n\n材料 B（${b.title}）：\n${textB}` },
    ]);
    const parsed = extractJson(res.content) as { conflict?: unknown; why?: unknown };
    if (parsed?.conflict !== true) return null;
    return typeof parsed.why === 'string' && parsed.why.trim() ? parsed.why.trim().slice(0, 80) : '结论相反';
  } catch {
    return null;
  }
}
