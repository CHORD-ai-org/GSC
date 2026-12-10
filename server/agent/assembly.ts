/**
 * RD-05-001 — Context Assembly, first vertical slice (rule-based, read-only).
 *
 * Source design: `CONTEXT_ASSEMBLY_DESIGN.md` (approved 2026-12-10, D-147).
 *
 * A pure function `assembleContext(db, request)` that turns a task into an explainable
 * `ContextPack`: every member has a `reason`, high-relevance rejects have a `why_not`,
 * and the pack always carries an explicit `boundary`. It is read-only (writes nothing),
 * makes no network calls and uses no LLM. Deterministic for a fixed database snapshot,
 * request and `now`.
 *
 * Deliberately out of scope (design §1.4): permissions/ACL, retrieval algorithms,
 * Context membership governance, the evaluation harness (domain 11), persistence.
 */
import { createHash } from 'node:crypto';
import type { Database } from '../persistence/client.ts';
import { searchAll } from '../repo/search.ts';
import { listItemsPaged } from '../repo/items.ts';
import { listRelationsForItems } from '../repo/relations.ts';
import { getContext } from '../repo/contexts.ts';
import { getCluster } from '../repo/clusters.ts';
import type { ItemDTO } from '../../src/lib/items.ts';
import type { RelationDTO } from '../../src/lib/relations.ts';

export type IntentKind = 'lookup' | 'summarize' | 'decide' | 'compare' | 'plan';

export type ReasonCode =
  | 'explicit_member'
  | 'keyword_hit'
  | 'relation_support'
  | 'tag_match'
  | 'fresh'
  | 'provenance'
  | 'fallback_recent';

export type WhyNotCode =
  | 'access'
  | 'constraint_mismatch'
  | 'superseded'
  | 'duplicate'
  | 'low_relevance'
  | 'over_budget'
  | 'out_of_scope';

export type AssemblyRequest = {
  task: string;
  cluster_id?: string;
  context_id?: string;
  budget?: { unit: 'chars'; max: number };
  visible_ids?: string[];
  intent_hint?: IntentKind;
  now?: string;
};

export type ContextPackMember = {
  id: string;
  title: string;
  type: string;
  layer: 'summary' | 'evidence' | 'source';
  score: number;
  reason: string;
  reason_codes: ReasonCode[];
  ref: string;
  excerpt: string;
  citation?: string;
};

export type ContextPack = {
  format: 'gsc-context-pack';
  version: 1;
  ref: string;
  as_of: string;
  request: { task: string; cluster_id?: string; context_id?: string };
  intent: {
    kind: IntentKind;
    keywords: string[];
    constraints: { types: string[]; domains: string[]; statuses: string[]; since?: string };
    confidence: 'rule';
  };
  members: ContextPackMember[];
  excluded: Array<{ id: string; title: string; why_not: string; why_not_code: WhyNotCode }>;
  conflicts: Array<{ a: string; b: string; kind: 'challenges'; note?: string }>;
  boundary: { missing: string[]; stale: string[]; not_covered: string[] };
  budget: { unit: 'chars'; max: number; used: number; truncated: boolean };
  stats: { candidates: number; filtered: number; ranked: number; delivered: number };
};

export class AssemblyError extends Error {
  constructor(
    public code: 'invalid_request' | 'not_found' | 'internal',
    message: string,
  ) {
    super(message);
    this.name = 'AssemblyError';
  }
}

/** Route-level body guard for POST /api/context/assemble. */
export function validateAssemblyRequest(value: unknown): value is AssemblyRequest {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const b = value as Record<string, unknown>;
  if (typeof b.task !== 'string' || b.task.trim().length === 0) return false;
  if (b.cluster_id !== undefined && typeof b.cluster_id !== 'string') return false;
  if (b.context_id !== undefined && typeof b.context_id !== 'string') return false;
  if (b.now !== undefined && typeof b.now !== 'string') return false;
  if (b.intent_hint !== undefined && !['lookup', 'summarize', 'decide', 'compare', 'plan'].includes(b.intent_hint as string)) return false;
  if (b.visible_ids !== undefined && !(Array.isArray(b.visible_ids) && b.visible_ids.every((x) => typeof x === 'string'))) return false;
  if (b.budget !== undefined) {
    if (typeof b.budget !== 'object' || b.budget === null) return false;
    const budget = b.budget as Record<string, unknown>;
    if (budget.unit !== 'chars') return false;
    if (typeof budget.max !== 'number' || !(budget.max > 0)) return false;
  }
  return true;
}

const DEFAULT_BUDGET = 8000;
const MAX_MEMBERS = 20;
const MAX_EXCLUDED = 10;
const MAX_CANDIDATES = 200;
const LOW_RELEVANCE = 0.25;
const STALE_DAYS = 180;

const STOPWORDS = new Set([
  '的', '了', '和', '与', '及', '或', '是', '在', '有', '对', '这', '那', '个', '请', '帮', '我',
  '我们', '一下', '什么', '哪些', '怎么', '如何', '为', '把', '从', '到', '关于', '以及', '还有',
  'the', 'a', 'an', 'of', 'to', 'and', 'or', 'is', 'are', 'for', 'on', 'in', 'with', 'what',
  'which', 'how', 'please', 'me', 'my', 'our', 'do', 'does', 'can', 'should',
]);

const KIND_SIGNALS: Array<{ kind: IntentKind; words: string[] }> = [
  { kind: 'summarize', words: ['总结', '概括', '梳理', '综述', 'summarize', 'summary', 'summarise'] },
  { kind: 'decide', words: ['该不该', '选哪个', '决定', '取舍', '决策', 'decide', 'choose', 'tradeoff'] },
  { kind: 'compare', words: ['比较', '区别', '对照', '差异', 'compare', 'difference', 'vs', 'versus'] },
  { kind: 'plan', words: ['计划', '步骤', '怎么做', '路线', 'plan', 'steps', 'roadmap'] },
  { kind: 'lookup', words: ['是什么', '谁是', '哪年', '出处', '定义', '是什么', 'lookup', 'define', 'definition', 'who', 'when'] },
];

const TYPE_WORDS: Array<{ type: string; words: string[] }> = [
  { type: 'object.decision', words: ['决策', '决定', 'decision'] },
  { type: 'object.concept', words: ['概念', 'concept'] },
  { type: 'object.hypothesis', words: ['假设', 'hypothesis'] },
  { type: 'object.methodology', words: ['方法', 'methodology', 'method'] },
  { type: 'object.evidencereference', words: ['证据引用', 'evidencereference'] },
  { type: 'raw.evidence', words: ['证据', 'evidence'] },
  { type: 'raw.document', words: ['文档', 'document'] },
];

const DOMAIN_WORDS: Array<{ domain: string; words: string[] }> = [
  { domain: 'knowledge', words: ['知识', 'knowledge'] },
  { domain: 'work', words: ['工作', 'work'] },
  { domain: 'user', words: ['用户', 'user'] },
  { domain: 'coworker', words: ['同事', 'coworker'] },
  { domain: 'artifact', words: ['产物', 'artifact'] },
];

const STATUS_WORDS: Array<{ status: string; words: string[] }> = [
  { status: 'outdated', words: ['过时', 'outdated'] },
  { status: 'superseded', words: ['已取代', 'superseded'] },
  { status: 'active', words: ['已确认', 'active'] },
];

function firstCjkRun(token: string): boolean {
  return /[\u4e00-\u9fff]/.test(token);
}

/** Rule tokenizer: English words + CJK bigrams; stopwords dropped; cap 12. */
export function extractKeywords(task: string): string[] {
  const out: string[] = [];
  const push = (k: string) => {
    const v = k.toLowerCase();
    if (v.length < 2 || STOPWORDS.has(v) || out.includes(v)) return;
    out.push(v);
  };
  const latin = task.toLowerCase().match(/[a-z][a-z0-9_]{1,}/g) ?? [];
  for (const w of latin) push(w);
  const cjkRuns = task.match(/[\u4e00-\u9fff]{2,}/g) ?? [];
  for (const run of cjkRuns) {
    if (STOPWORDS.has(run)) continue;
    for (let i = 0; i + 2 <= run.length; i += 1) push(run.slice(i, i + 2));
    push(run);
  }
  return out.slice(0, 12);
}

function classifyKind(task: string, hint?: IntentKind): IntentKind {
  if (hint) return hint;
  const lower = task.toLowerCase();
  for (const signal of KIND_SIGNALS) {
    if (signal.words.some((w) => lower.includes(w.toLowerCase()))) return signal.kind;
  }
  return 'lookup';
}

function detectConstraints(task: string): { types: string[]; domains: string[]; statuses: string[]; since?: string } {
  const lower = task.toLowerCase();
  const pick = <T extends { words: string[] }>(table: T[], field: (t: T) => string): string[] =>
    table.filter((row) => row.words.some((w) => lower.includes(w.toLowerCase()))).map(field);
  const types = pick(TYPE_WORDS, (r) => r.type);
  const domains = pick(DOMAIN_WORDS, (r) => r.domain);
  const statuses = pick(STATUS_WORDS, (r) => r.status);
  const since = firstCjkRun(task) ? undefined : undefined;
  return { types, domains, statuses, since };
}

function bodyOf(item: ItemDTO): string {
  return [
    item.title,
    ...Object.values(item.fields).filter((v): v is string => typeof v === 'string'),
  ].filter(Boolean).join(' — ');
}

function citationOf(item: ItemDTO): string | undefined {
  const parts = [item.source_label, item.fields.locator].filter((v): v is string => !!v);
  return parts.length > 0 ? parts.join(' · ') : undefined;
}

function layerFor(type: string): 'summary' | 'evidence' | 'source' {
  if (type === 'object.decision' || type === 'object.concept' || type === 'object.hypothesis') return 'summary';
  if (type === 'raw.evidence' || type === 'raw.message' || type === 'object.evidencereference') return 'evidence';
  return 'source';
}

const LAYER_CAP = { summary: 600, evidence: 400, source: 200 } as const;

function excerptOf(item: ItemDTO, keywords: string[], cap: number): string {
  const body = bodyOf(item);
  const lower = body.toLowerCase();
  let start = 0;
  for (const key of keywords) {
    const idx = lower.indexOf(key);
    if (idx >= 0) { start = Math.max(0, idx - 40); break; }
  }
  const slice = body.slice(start, start + cap);
  return (start > 0 ? '…' : '') + slice + (start + cap < body.length ? '…' : '');
}

function freshnessScore(updatedAt: string, nowMs: number): number {
  const ageDays = (nowMs - Date.parse(updatedAt)) / 86_400_000;
  if (ageDays <= 7) return 1;
  if (ageDays <= 30) return 0.7;
  if (ageDays <= STALE_DAYS) return 0.4;
  return 0.1;
}

function keywordCoverage(item: ItemDTO, keywords: string[]): number {
  if (keywords.length === 0) return 0;
  const hay = bodyOf(item).toLowerCase();
  const hits = keywords.filter((k) => hay.includes(k)).length;
  return hits / keywords.length;
}

function stableRef(input: unknown): string {
  return 'sha256:' + createHash('sha256').update(JSON.stringify(input)).digest('hex').slice(0, 12);
}

type Scored = {
  item: ItemDTO;
  source: 'member' | 'search' | 'relation';
  reasons: ReasonCode[];
  relationSupport: number;
  score: number;
};

export async function assembleContext(db: Database, request: AssemblyRequest): Promise<ContextPack> {
  const task = (request.task ?? '').trim();
  const keywords = extractKeywords(task);
  const nonStop = keywords.length > 0;
  if (!task || !nonStop) {
    throw new AssemblyError('invalid_request', 'task is empty or only stopwords');
  }
  const nowIso = request.now ?? new Date().toISOString();
  const nowMs = Date.parse(nowIso);
  const budgetMax = request.budget?.max ?? DEFAULT_BUDGET;

  const context = request.context_id ? await getContext(db, request.context_id) : undefined;
  if (request.context_id && !context) throw new AssemblyError('not_found', `Context not found: ${request.context_id}`);
  const cluster = request.cluster_id ? await getCluster(db, request.cluster_id) : undefined;
  if (request.cluster_id && !cluster) throw new AssemblyError('not_found', `Cluster not found: ${request.cluster_id}`);

  const kind = classifyKind(task, request.intent_hint);
  const constraints = detectConstraints(task);

  // ---- candidates: search + explicit members + one-hop relations (deduped) ----
  const explicitIds: string[] = [];
  if (context) explicitIds.push(...context.member_ids);
  if (cluster) for (const id of cluster.member_ids) if (!explicitIds.includes(id)) explicitIds.push(id);

  const searchHits = await searchAll(db, task, 50);
  const searchIds = searchHits
    .filter((h) => h.group === 'items' || h.group === 'objects')
    .map((h) => h.id);

  const explicitRelations = explicitIds.length > 0 ? await listRelationsForItems(db, explicitIds) : [];
  const oneHopNeighbors = new Set<string>();
  const SUPPORT_KINDS = new Set(['supports', 'challenges', 'derived_from', 'mentions', 'answers']);
  for (const rel of explicitRelations) {
    if (!SUPPORT_KINDS.has(rel.kind)) continue;
    if (explicitIds.includes(rel.from_id) && !explicitIds.includes(rel.to_id)) oneHopNeighbors.add(rel.to_id);
    if (explicitIds.includes(rel.to_id) && !explicitIds.includes(rel.from_id)) oneHopNeighbors.add(rel.from_id);
  }

  const candidateIds: string[] = [];
  const sourceOf = new Map<string, 'member' | 'search' | 'relation'>();
  const addCandidate = (id: string, source: 'member' | 'search' | 'relation') => {
    if (!sourceOf.has(id)) { sourceOf.set(id, source); candidateIds.push(id); }
    else if (source === 'member') sourceOf.set(id, 'member');
  };
  for (const id of explicitIds) addCandidate(id, 'member');
  for (const id of searchIds) addCandidate(id, 'search');
  for (const id of oneHopNeighbors) addCandidate(id, 'relation');
  const cappedIds = candidateIds.slice(0, MAX_CANDIDATES);

  const page = cappedIds.length > 0
    ? await listItemsPaged(db, { ids: cappedIds, limit: MAX_CANDIDATES })
    : { items: [] as ItemDTO[] };
  const itemById = new Map(page.items.map((i) => [i.id, i]));

  // ---- relations among candidates (for support / conflicts / superseded) ----
  const candidateRelations = cappedIds.length > 0 ? await listRelationsForItems(db, cappedIds) : [];
  const supportsCount = new Map<string, number>();
  const supersededIds = new Set<string>();
  const challenges: Array<{ a: string; b: string }> = [];
  for (const rel of candidateRelations) {
    if (rel.kind === 'supports' && itemById.has(rel.from_id) && itemById.has(rel.to_id)) {
      supportsCount.set(rel.to_id, (supportsCount.get(rel.to_id) ?? 0) + 1);
    }
    if (rel.kind === 'superseded_by' && itemById.has(rel.from_id)) supersededIds.add(rel.from_id);
    if (rel.kind === 'challenges' && itemById.has(rel.from_id) && itemById.has(rel.to_id)) {
      challenges.push({ a: rel.from_id, b: rel.to_id });
    }
  }

  // ---- filter ----
  const visible = request.visible_ids ? new Set(request.visible_ids) : null;
  const excludedRaw: Array<{ id: string; why_not_code: WhyNotCode }> = [];
  const survivors: Scored[] = [];
  const seenHash = new Map<string, Scored>();
  const staleBoundary: string[] = [];
  let filteredCount = 0;

  for (const id of cappedIds) {
    const item = itemById.get(id);
    if (!item) { filteredCount += 1; continue; }
    const source = sourceOf.get(id) ?? 'search';
    if (visible && !visible.has(id)) { filteredCount += 1; excludedRaw.push({ id, why_not_code: 'access' }); continue; }
    if (constraints.types.length > 0 && !constraints.types.includes(item.type)) {
      filteredCount += 1; excludedRaw.push({ id, why_not_code: 'constraint_mismatch' }); continue;
    }
    if (constraints.domains.length > 0 && !constraints.domains.includes(item.domain)) {
      filteredCount += 1; excludedRaw.push({ id, why_not_code: 'constraint_mismatch' }); continue;
    }
    if (supersededIds.has(id)) { filteredCount += 1; excludedRaw.push({ id, why_not_code: 'superseded' }); continue; }

    const ageDays = (nowMs - Date.parse(item.updated_at)) / 86_400_000;
    if (item.status === 'outdated' || ageDays > STALE_DAYS) staleBoundary.push(item.title);

    // dedupe on normalized title + first 80 chars of body
    const norm = `${item.title}::${bodyOf(item).slice(0, 80)}`.toLowerCase().replace(/\s+/g, ' ').trim();
    const prior = seenHash.get(norm);
    const provisional: Scored = { item, source, reasons: [], relationSupport: supportsCount.get(id) ?? 0, score: 0 };
    if (prior) {
      filteredCount += 1; excludedRaw.push({ id, why_not_code: 'duplicate' }); continue;
    }
    seenHash.set(norm, provisional);
    survivors.push(provisional);
  }

  // ---- rank ----
  const scored: Scored[] = survivors.map((c) => {
    const coverage = keywordCoverage(c.item, keywords);
    const memberAffinity = c.source === 'member' ? 1 : c.source === 'relation' ? 0.5 : 0;
    const fresh = freshnessScore(c.item.updated_at, nowMs);
    const relSupport = c.relationSupport >= 2 ? 1 : c.relationSupport === 1 ? 0.5 : 0;
    const provenance = citationOf(c.item) && c.item.fields.locator && c.item.source_label
      ? 1 : citationOf(c.item) ? 0.5 : 0;
    const score =
      0.40 * coverage + 0.25 * memberAffinity + 0.15 * fresh + 0.10 * relSupport + 0.10 * provenance;
    const reasons: ReasonCode[] = [];
    if (c.source === 'member') reasons.push('explicit_member');
    if (coverage > 0) reasons.push('keyword_hit');
    if (relSupport > 0) reasons.push('relation_support');
    if (fresh >= 0.7) reasons.push('fresh');
    if (citationOf(c.item)) reasons.push('provenance');
    return { ...c, reasons, score: Math.max(0, Math.min(1, score)) };
  });

  scored.sort((a, b) =>
    (b.score - a.score)
    || (Date.parse(b.item.updated_at) - Date.parse(a.item.updated_at))
    || a.item.id.localeCompare(b.item.id));

  let selected = scored.filter((c) => c.score >= LOW_RELEVANCE);
  const anyKeywordHit = scored.some((c) => c.reasons.includes('keyword_hit'));
  if (!anyKeywordHit) {
    const fallback = scored.slice(0, 5).map((c) => {
      if (!c.reasons.includes('fallback_recent')) c.reasons.push('fallback_recent');
      return c;
    });
    if (fallback.length > 0) selected = fallback;
  }
  const lowRelevance = scored.filter((c) => !selected.includes(c));
  for (const c of lowRelevance) excludedRaw.push({ id: c.item.id, why_not_code: 'low_relevance' });

  const ranked = scored.length;

  // ---- compress + package ----
  const members: ContextPackMember[] = [];
  const usedByLayer = { summary: 0, evidence: 0, source: 0 };
  const layerBudget = {
    summary: budgetMax * 0.3, evidence: budgetMax * 0.4, source: budgetMax * 0.3,
  } as const;
  let used = 0;
  let truncated = false;
  // deterministic member order: layer, then score desc, then id asc
  const layerOrder: Array<ContextPackMember['layer']> = ['summary', 'evidence', 'source'];
  const ordered = [...selected].sort((a, b) => {
    const la = layerOrder.indexOf(layerFor(a.item.type));
    const lb = layerOrder.indexOf(layerFor(b.item.type));
    if (la !== lb) return la - lb;
    if (b.score !== a.score) return b.score - a.score;
    return a.item.id.localeCompare(b.item.id);
  });
  for (const c of ordered) {
    if (members.length >= MAX_MEMBERS) { excludedRaw.push({ id: c.item.id, why_not_code: 'over_budget' }); truncated = true; continue; }
    const layer = layerFor(c.item.type);
    const cap = LAYER_CAP[layer];
    const excerpt = excerptOf(c.item, keywords, cap);
    const cost = excerpt.length;
    if (used + cost > budgetMax || usedByLayer[layer] + cost > layerBudget[layer]) {
      // try to make room only if the layer still has budget
      excludedRaw.push({ id: c.item.id, why_not_code: 'over_budget' });
      truncated = true;
      continue;
    }
    usedByLayer[layer] += cost;
    used += cost;
    const citation = citationOf(c.item);
    members.push({
      id: c.item.id,
      title: c.item.title,
      type: c.item.type,
      layer,
      score: Number(c.score.toFixed(4)),
      reason: reasonText(c.item, c.reasons, keywords),
      reason_codes: c.reasons.length > 0 ? c.reasons : ['keyword_hit'],
      ref: `${c.item.id}@${c.item.updated_at}`,
      excerpt,
      ...(citation ? { citation } : {}),
    });
  }
  if (ordered.length > members.length && !truncated) truncated = true;

  // excluded: dedupe, cap 10, fill why_not
  const excluded: ContextPack['excluded'] = [];
  const excludedSeen = new Set<string>();
  for (const e of excludedRaw) {
    if (excludedSeen.has(e.id)) continue;
    const item = itemById.get(e.id);
    if (!item) continue;
    excludedSeen.add(e.id);
    excluded.push({ id: e.id, title: item.title, why_not: whyNotText(e.why_not_code), why_not_code: e.why_not_code });
    if (excluded.length >= MAX_EXCLUDED) break;
  }

  // boundary.missing
  const missing: string[] = [];
  if (members.length === 0) missing.push(visible ? '可见范围内没有材料' : '没有候选材料');
  if (members.some((m) => !m.citation)) missing.push('有成员缺少来源标注（source_label / locator）');
  const deliveredText = members.map((m) => `${m.title} ${m.excerpt}`).join(' ').toLowerCase();
  const zeroHit = keywords.filter((k) => !deliveredText.includes(k));
  if (zeroHit.length > 0) missing.push(`任务关键词在结果中零命中：${zeroHit.join('、')}`);
  if (cluster) {
    const cqIds = new Set(
      cappedIds.map((id) => itemById.get(id)).filter((i): i is ItemDTO => !!i && i.type === 'object.competency_question').map((i) => i.id),
    );
    const answered = candidateRelations.some((r) => r.kind === 'answers' && cqIds.has(r.from_id));
    if (cqIds.size === 0 || !answered) missing.push('关联 Cluster 没有 CQ 答案');
  }
  const notCovered = keywords.filter((k) => !deliveredText.includes(k));

  const ref = stableRef({
    task: request.task,
    cluster_id: request.cluster_id ?? null,
    context_id: request.context_id ?? null,
    intent: { kind, keywords, constraints },
    members: members.map((m) => m.ref),
    boundary: { missing, stale: staleBoundary, not_covered: notCovered },
  });

  return {
    format: 'gsc-context-pack',
    version: 1,
    ref,
    as_of: nowIso,
    request: { task: request.task, ...(request.cluster_id ? { cluster_id: request.cluster_id } : {}), ...(request.context_id ? { context_id: request.context_id } : {}) },
    intent: { kind, keywords, constraints, confidence: 'rule' },
    members,
    excluded,
    conflicts: challenges.slice(0, 10).map((c) => ({ a: c.a, b: c.b, kind: 'challenges' as const })),
    boundary: { missing, stale: staleBoundary, not_covered: notCovered },
    budget: { unit: 'chars', max: budgetMax, used, truncated },
    stats: { candidates: cappedIds.length, filtered: filteredCount, ranked, delivered: members.length },
  };
}

function reasonText(item: ItemDTO, codes: ReasonCode[], keywords: string[]): string {
  const parts: string[] = [];
  if (codes.includes('explicit_member')) parts.push('属于当前 Context 的显式成员');
  if (codes.includes('fallback_recent')) parts.push('无关键词命中，按最近更新纳入');
  if (codes.includes('keyword_hit')) {
    const hit = keywords.find((k) => bodyOf(item).toLowerCase().includes(k));
    parts.push(hit ? `命中任务关键词「${hit}」` : '命中任务关键词');
  }
  if (codes.includes('relation_support')) parts.push('被其他条目以 supports 关系支持');
  if (codes.includes('fresh')) parts.push('近期更新');
  if (codes.includes('provenance')) parts.push('带来源标注');
  return parts.length > 0 ? parts.join('；') : '纳入本次 Context';
}

function whyNotText(code: WhyNotCode): string {
  switch (code) {
    case 'access': return '不在当前可见范围';
    case 'constraint_mismatch': return '类型或 domain 不符合任务约束';
    case 'superseded': return '已被更新的条目取代';
    case 'duplicate': return '与更高分条目内容重复';
    case 'low_relevance': return '与任务相关性不足';
    case 'over_budget': return '超出本次 Context 预算';
    case 'out_of_scope': return '不在当前任务范围';
    default: return '未纳入';
  }
}
