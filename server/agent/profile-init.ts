/**
 * G8 初始用户画像管线（USER_PROFILE_INIT_PLAN U1 + 优化重构 D-156）。
 *
 * 流程：源材料（屏 1）→ 本管线（锚点 + 伴灵名 + **特征级候选**提案）→ 校准裁决（提案制，D-042）→ 引导（屏 3）。
 *
 * D-156 优化点：
 *  - 取材按 owner 作用域（`listItemsByOwner`），不再全库；
 *  - 输入**窗口化**（每条材料多窗 ≤1200 字，替代旧的 `slice(0, 200)`）；
 *  - 候选 = 特征级 `{维度, 陈述, 置信度, 证据(item+原文引文)}`，维度固定 5 类；
 *  - 去重纳入 **pending + accepted 事实 + 拒绝记忆**；重跑不重复提、拒绝不复发；
 *  - 与新证据冲突的已接受值 → **更新提案**（supersedes，不自动改）。
 */
import type { Config } from '../config.ts';
import type { Database } from '../persistence/client.ts';
import type { FetchLike } from './llm.ts';
import { createItem, listItemsByOwner } from '../repo/items.ts';
import { createProposal, listProposals } from '../repo/proposals.ts';
import { PROFILE_DEFINITION_ID } from '../../src/lib/tags.ts';
import { setCompanionName } from '../repo/users.ts';
import { PROFILE_DIMENSIONS, listProfileFacts, listProfileRejections, type ProfileDimension } from '../repo/profile.ts';

const PROFILE_MARKER = 'user_profile';
export const DEFAULT_COMPANION = 'Tau';

export const WINDOW_CHARS = 1200;
export const WINDOWS_PER_ITEM = 4;
export const MAX_ITEMS = 8;

/** 查找或创建 Meta User Profile 锚点条目（幂等；owner = 画像用户）。 */
export async function ensureProfileAnchor(db: Database, userName: string, ownerId = 'usr_local'): Promise<string> {
  const all = await listItemsByOwner(db, ownerId);
  const existing = all.find((i) => i.source_label === PROFILE_MARKER);
  if (existing) return existing.id;
  const anchor = await createItem(db, {
    type: 'raw.document',
    title: `${userName} 的用户画像`,
    domain: 'user',
    origin: 'user',
    source_label: PROFILE_MARKER,
    fields: { content_text: 'Meta User Profile — 由初始画像管线构建，条目经用户裁决后聚合于此' },
  }, undefined, ownerId);
  return anchor.id;
}

export type ProfileWindow = { item_id: string; title: string; text: string };

/**
 * 材料 → 输入窗口（P0）：按段落边界切片，每条最多 `windowsPerItem` 窗、每窗 ≤`windowChars`；
 * 至少包含开头，避免“只看开头 200 字”。
 */
export function collectProfileWindows(
  items: { id: string; title: string; text: string }[],
  opts: { windowsPerItem?: number; windowChars?: number; maxItems?: number } = {},
): ProfileWindow[] {
  const per = opts.windowsPerItem ?? WINDOWS_PER_ITEM;
  const size = opts.windowChars ?? WINDOW_CHARS;
  const maxItems = opts.maxItems ?? MAX_ITEMS;
  const windows: ProfileWindow[] = [];
  for (const it of items.slice(0, maxItems)) {
    const rawParas = String(it.text ?? '').split(/\n{2,}|\r\n\r\n/).map((p) => p.trim()).filter(Boolean);
    // 超长段落先按窗口大小切开（单段也可能 > 窗口）
    const paras: string[] = [];
    for (const p of rawParas) {
      if (p.length <= size) { paras.push(p); continue; }
      for (let i = 0; i < p.length; i += size) paras.push(p.slice(i, i + size));
    }
    const picked: string[] = [];
    let buf = '';
    for (const p of paras) {
      if (buf.length + p.length + 1 > size && buf) { picked.push(buf); buf = ''; if (picked.length >= per) break; }
      buf = buf ? `${buf}\n${p}` : p;
      if (buf.length >= size) { picked.push(buf.slice(0, size)); buf = ''; if (picked.length >= per) break; }
    }
    if (buf && picked.length < per) picked.push(buf.length > size ? buf.slice(0, size) : buf);
    if (picked.length === 0 && it.text) picked.push(String(it.text).slice(0, size));
    for (const text of picked) windows.push({ item_id: it.id, title: it.title, text });
  }
  return windows;
}

export type ProfileCandidate = {
  dimension: ProfileDimension;
  statement: string;
  confidence: 'high' | 'medium' | 'low';
  evidence_item_id: string;
  quote: string;
  why: string;
  /** D-159：该候选的全部证据（第 1 条 == evidence_item_id/quote）；归并时累积。 */
  evidences: { item_id: string; quote: string }[];
  /** 模型显式声明与哪条既有事实冲突/要被替换（原文陈述）；由调用方解析成 fact id。 */
  supersedes_statement?: string;
};

const SYS = [
  'You build a durable USER PROFILE from the user\'s own materials. A profile fact is a lasting trait, preference, boundary, motivation or domain — never a document label.',
  'Dimensions: work(工作方式) | preference(偏好) | boundary(边界/不做什么) | motivation(动机) | domain(领域).',
  'Reply ONLY with JSON: {"facts":[{"dimension":"work|preference|boundary|motivation|domain","statement":"<=24字特征句(如:先写决策文档再动手)","confidence":"high|medium|low","item":"<材料id>","quote":"<=60字原文片段(必须逐字摘自材料)","why":"<=30字","supersedes":"<可选: 该新事实替换/推翻的既有事实原文>"}]}',
  'Rules: at most 12 facts; statement must be a trait/preference/boundary/motivation/domain, NOT a file/文档/日记/随笔 label; quote must be copied verbatim from that material; skip anything not grounded in the text.',
  'If EXISTING FACTS are listed: do NOT repeat them (same meaning counts as repeat); only output genuinely new facts, OR a fact that clearly replaces one existing fact (then set "supersedes" to that exact existing statement).',
].join('\n');

async function suggestProfileFacts(
  config: Config,
  windows: ProfileWindow[],
  existing: { dimension: string; statement: string }[] = [],
  fetchImpl?: FetchLike,
): Promise<ProfileCandidate[]> {
  const { chatComplete } = await import('./llm.ts');
  const text = windows
    .map((w) => `[${w.item_id}] ${w.title}\n${w.text}`)
    .join('\n\n')
    .slice(0, 20000);
  const existingBlock = existing.length
    ? `\n\nEXISTING FACTS (do not repeat; supersede by exact statement if replacing):\n${existing.map((f) => `- [${f.dimension}] ${f.statement}`).join('\n')}`
    : '';
  const { content } = await chatComplete(config, [
    { role: 'system', content: SYS },
    { role: 'user', content: `Materials:\n\n${text}${existingBlock}` },
  ], fetchImpl);
  const raw = content.replace(/^```[a-z]*\n?|```$/g, '').trim();
  const json = JSON.parse((raw.match(/\{[\s\S]*\}/) ?? ['{}'])[0]) as { facts?: unknown };
  const facts = Array.isArray(json.facts) ? json.facts : [];
  const norm = (s: string) => s.replace(/\s+/g, '');
  const out: ProfileCandidate[] = [];
  for (const f of facts) {
    const o = f as { dimension?: unknown; statement?: unknown; confidence?: unknown; item?: unknown; quote?: unknown; why?: unknown; supersedes?: unknown };
    const dimension = String(o.dimension ?? '') as ProfileDimension;
    if (!(PROFILE_DIMENSIONS as readonly string[]).includes(dimension)) continue;
    const statement = String(o.statement ?? '').trim();
    if (statement.length < 4 || statement.length > 60) continue;
    const item = String(o.item ?? '');
    const quote = String(o.quote ?? '').trim();
    const w = windows.find((x) => x.item_id === item);
    if (!w || !quote || !norm(w.text).includes(norm(quote))) continue; // 证据必须逐字可回指
    const conf = String(o.confidence ?? 'medium');
    const supersedes = String(o.supersedes ?? '').trim();
    const q = quote.slice(0, 120);
    out.push({
      dimension, statement, confidence: (['high', 'medium', 'low'].includes(conf) ? conf : 'medium') as ProfileCandidate['confidence'],
      evidence_item_id: item, quote: q, why: String(o.why ?? '').slice(0, 60),
      evidences: [{ item_id: item, quote: q }],
      ...(supersedes ? { supersedes_statement: supersedes } : {}),
    });
  }
  return out;
}

/** 每维最多候选数（P1.5：预置 5 维、每维 ≤3 值）。 */
export const MAX_PER_DIMENSION = 3;
/** 同义判定阈值（bigram Jaccard；≥ 视为同一事实，用于去重与 supersede 目标匹配）。 */
export const SIMILARITY_DUP = 0.6;

/** 字符 bigram 集合（中文按字切、英文按词亦可；此处统一取字符二元组）。 */
function bigrams(s: string): Set<string> {
  const t = s.replace(/[\s，。、；：！？,.;:!?（）()【】\[\]"'“”‘’]/g, '');
  const out = new Set<string>();
  for (let i = 0; i < t.length - 1; i += 1) out.add(t.slice(i, i + 2));
  if (t.length === 1) out.add(t);
  return out;
}

/** 词面相似（Jaccard on bigrams）。 */
export function statementSimilarity(a: string, b: string): number {
  const A = bigrams(a); const B = bigrams(b);
  if (A.size === 0 || B.size === 0) return 0;
  let inter = 0;
  for (const g of A) if (B.has(g)) inter += 1;
  return inter / (A.size + B.size - inter);
}

/** 否定/极性标记（保守：只用于「疑似冲突」判定，不单独下结论）。 */
const NEGATION = /(不|没|无|别|拒|讨厌|避免|从不|很少)/;
function negated(s: string): boolean { return NEGATION.test(s); }

/** 漂移/冲突判定阈值（同维「疑似同一特征」的词面下限；比去重更强调极性这一强信号）。 */
export const DRIFT_SIMILARITY = 0.5;

/**
 * D-161 自动漂移检测（同维语义冲突判定，纯函数、保守）：
 * 同维度内**高相似但陈述不同**且**否定极性相反**的两条事实 → 视为疑似冲突对。
 * 只报告，不改库；是否据此出「更新提案」由调用方（`buildInitialProfile({drift:true})`）决定。
 */
export function profileDrift(
  facts: { dimension: string; statement: string }[],
): { dimension: string; a: string; b: string }[] {
  const out: { dimension: string; a: string; b: string }[] = [];
  for (let i = 0; i < facts.length; i += 1) {
    for (let j = i + 1; j < facts.length; j += 1) {
      const a = facts[i]; const b = facts[j];
      if (a.dimension !== b.dimension) continue;
      if (a.statement.trim() === b.statement.trim()) continue;
      if (statementSimilarity(a.statement, b.statement) >= DRIFT_SIMILARITY && negated(a.statement) !== negated(b.statement)) {
        out.push({ dimension: a.dimension, a: a.statement, b: b.statement });
      }
    }
  }
  return out;
}

/**
 * P1.7 跨材料归并：同维内相似陈述合并为一条（累积多证据），
 * 并把每维裁到 `MAX_PER_DIMENSION`。返回 { merged, capped } 计数。
 */
export function mergeProfileCandidates(
  candidates: ProfileCandidate[],
  threshold = 0.6,
  perDim = MAX_PER_DIMENSION,
): { kept: ProfileCandidate[]; merged: number; capped: number } {
  const kept: ProfileCandidate[] = [];
  let merged = 0; let capped = 0;
  const seen = (e: { item_id: string; quote: string }) => `${e.item_id}\u0000${e.quote}`;
  for (const c of candidates) {
    const dup = kept.find((k) => k.dimension === c.dimension && statementSimilarity(k.statement, c.statement) >= threshold);
    if (dup) {
      // D-159：同义合并时保留全部证据（去重按 item+quote）
      const have = new Set(dup.evidences.map(seen));
      for (const e of c.evidences) if (!have.has(seen(e))) { dup.evidences.push(e); have.add(seen(e)); }
      merged += 1;
      continue;
    }
    if (kept.filter((k) => k.dimension === c.dimension).length >= perDim) { capped += 1; continue; }
    kept.push(c);
  }
  return { kept, merged, capped };
}

export type ProfileInitReport = {
  anchor_id: string;
  proposals: number;
  companion: string;
  llm: 'ok' | 'skipped' | 'absent';
  /** D-156 度量：取材/窗口/字符/耗时/supersede/归并/去重 数。 */
  scanned_items: number;
  windows: number;
  chars: number;
  ms: number;
  supersedes: number;
  merged: number;
  duplicates: number;
  /** D-161：由「同维疑似冲突」自动生成的更新提案数（drift 开启时）。 */
  drift: number;
};

export async function buildInitialProfile(
  db: Database,
  config: Config | undefined,
  opts: { userId: string; userName: string; ownerId?: string; sourceItemIds?: string[]; fetchImpl?: FetchLike; drift?: boolean },
): Promise<ProfileInitReport> {
  const t0 = Date.now();
  const ownerId = opts.ownerId ?? opts.userId;
  const anchorId = await ensureProfileAnchor(db, opts.userName, ownerId);
  await setCompanionName(db, opts.userId, DEFAULT_COMPANION);

  const report: ProfileInitReport = {
    anchor_id: anchorId, proposals: 0, companion: DEFAULT_COMPANION, llm: 'absent',
    scanned_items: 0, windows: 0, chars: 0, ms: 0, supersedes: 0, merged: 0, duplicates: 0, drift: 0,
  };
  const sources = (await listItemsByOwner(db, ownerId)).filter((i) => i.id !== anchorId && i.source_label !== PROFILE_MARKER);
  const scoped = opts.sourceItemIds?.length ? sources.filter((i) => opts.sourceItemIds!.includes(i.id)) : sources;
  report.scanned_items = scoped.length;
  const windows = collectProfileWindows(scoped.map((i) => ({
    id: i.id, title: i.title, text: String((i.fields as Record<string, unknown>).content_text ?? i.title),
  })));
  report.windows = windows.length;
  report.chars = windows.reduce((a, w) => a + w.text.length, 0);
  if (!config || windows.length === 0) { report.ms = Date.now() - t0; return report; }

  report.llm = 'ok';
  try {
    const facts = await listProfileFacts(db, ownerId);
    const candidates = await suggestProfileFacts(
      config, windows, facts.map((f) => ({ dimension: f.dimension, statement: f.statement })), opts.fetchImpl,
    );
    const mergedCandidates = mergeProfileCandidates(candidates);
    report.merged = mergedCandidates.merged;

    // 既有事实（已接受）与待裁决提案，一并参与「同义去重」
    const pendingProfile = (await listProposals(db, 'pending'))
      .filter((p) => p.kind === 'meta_tag' && p.related_definition_id === PROFILE_DEFINITION_ID);
    const dimOf = (rationale: string | null): string => {
      try { return (JSON.parse(rationale ?? '{}') as { profile?: { dimension?: string } }).profile?.dimension ?? ''; } catch { return ''; }
    };
    const existing: { dimension: string; statement: string }[] = [
      ...facts.map((f) => ({ dimension: f.dimension, statement: f.statement.trim() })),
      ...pendingProfile.map((p) => ({ dimension: dimOf(p.rationale), statement: p.proposed_value.trim() })),
    ];
    const rejected = new Set((await listProfileRejections(db, ownerId)).map((r) => `${r.dimension}:${r.statement.trim()}`));
    const pendingSupersedes = new Set(pendingProfile.map((p) => p.rationale ?? ''));

    for (const c of mergedCandidates.kept) {
      const stmt = c.statement.trim();
      if (rejected.has(`${c.dimension}:${stmt}`)) { report.duplicates += 1; continue; } // 拒绝记忆：不再提
      // 显式 supersede：模型指出这条新事实要替换某条既有事实 → 出「更新提案」（不自动改）
      const target = c.supersedes_statement
        ? facts.find((f) => f.dimension === c.dimension && statementSimilarity(f.statement, c.supersedes_statement!) >= SIMILARITY_DUP)
        : undefined;
      let supersedes: string | undefined;
      if (target) {
        const reason = `{"profile":{"supersedes":"${target.id}"}}`;
        if (pendingSupersedes.has(reason)) { report.duplicates += 1; continue; } // 同一冲突已有一条待裁决
        supersedes = target.id;
        report.supersedes += 1;
      } else if (opts.drift) {
        // D-161 可选：模型未显式声明，但同维高相似且极性相反 → 视为漂移，出更新提案（仍不自动改）
        const dt = facts.find((f) => f.dimension === c.dimension
          && statementSimilarity(f.statement, stmt) >= DRIFT_SIMILARITY && negated(f.statement) !== negated(stmt));
        if (dt) {
          const reason = `{"profile":{"supersedes":"${dt.id}"}}`;
          if (pendingSupersedes.has(reason)) { report.duplicates += 1; continue; }
          supersedes = dt.id;
          report.drift += 1;
          report.supersedes += 1;
        } else if (existing.some((e) => e.dimension === c.dimension && statementSimilarity(e.statement, stmt) >= SIMILARITY_DUP)) {
          report.duplicates += 1;
          continue;
        }
      } else if (existing.some((e) => e.dimension === c.dimension && statementSimilarity(e.statement, stmt) >= SIMILARITY_DUP)) {
        report.duplicates += 1; // 同义（含重跑改写）：不再重复提
        continue;
      }
      const profile = {
        dimension: c.dimension, confidence: c.confidence,
        evidence: { item_id: c.evidence_item_id, quote: c.quote },
        evidences: c.evidences,
        ...(supersedes ? { supersedes } : {}),
        why: c.why,
      };
      await createProposal(db, {
        kind: 'meta_tag',
        target_id: c.evidence_item_id,
        related_definition_id: PROFILE_DEFINITION_ID,
        proposed_value: stmt,
        rationale: JSON.stringify({ profile, why: c.why || '初始画像构建' }),
        source: 'agent',
      });
      report.proposals += 1;
    }
  } catch {
    report.llm = 'skipped'; // 401/契约失败：锚点/伴灵名已落，候选降级
  }
  report.ms = Date.now() - t0;
  return report;
}
