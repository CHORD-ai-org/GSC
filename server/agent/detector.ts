/**
 * Detector (Vision §4.2): OBSERVES the existing information space and marks
 * candidates. Output lands in `proposals` (source=detector) for human review —
 * never written into user data.
 */
import type { Database } from '../persistence/client.ts';
import type { ItemDTO } from '../../src/lib/items.ts';
import type { Config } from '../config.ts';
import type { FetchLike } from './llm.ts';
import { chatComplete, extractJson } from './llm.ts';
import { listItems } from '../repo/items.ts';
import { createProposal, listProposals } from '../repo/proposals.ts';
import { listTagDefinitions, listTagValues } from '../repo/tags.ts';
import { suggestMetaTags } from './proposer.ts';

const DEDUPE_THRESHOLD = 0.8;
/** E2: only propose associations on strong similarity; env override for tuning. */
function associationThreshold(): number {
  const n = Number(process.env.GSC_ASSOCIATION_THRESHOLD);
  return Number.isFinite(n) && n > 0 && n < DEDUPE_THRESHOLD ? n : 0.55;
}

/** Compare title + content only — ids and labels must not dilute similarity. */
function comparableText(item: ItemDTO): string {
  const fields = Object.values(item.fields).filter((v): v is string => typeof v === 'string');
  return [item.title, ...fields].join(' ');
}

/**
 * Tokenize for similarity. Latin runs split on non-word chars and keep tokens
 * >2 chars; CJK runs are expanded to bigrams.
 *
 * Why bigrams: Chinese has no spaces, so the old tokenizer treated a whole
 * clause as ONE token ("这是一段没有空格的中文"), which meant two Chinese
 * documents could never share a token and `association` was structurally 0 for
 * every Chinese user. Bigram overlap is the standard cheap fix and needs no
 * dictionary. Measured on real project docs: two related Chinese docs went from
 * 0.356 → 0.446 similarity (crossing the 0.4 association gate).
 */
function tokens(text: string): Set<string> {
  const out = new Set<string>();
  for (const seg of text.toLowerCase().split(/[^\p{L}\p{N}]+/u)) {
    if (!seg) continue;
    if (/^[\u3400-\u4dbf\u4e00-\u9fff]+$/.test(seg)) {
      if (seg.length <= 3) {
        out.add(seg);
        continue;
      }
      for (let i = 0; i + 2 <= seg.length; i += 1) out.add(seg.slice(i, i + 2));
    } else if (seg.length > 2) {
      out.add(seg);
    }
  }
  return out;
}

export function similarity(a: string, b: string): number {
  return similarityOfSets(tokens(a), tokens(b));
}

/** Same overlap metric over prepared token sets (lets callers strip stopwords first). */
export function similarityOfSets(ta: Set<string> | undefined, tb: Set<string> | undefined): number {
  if (!ta || !tb || ta.size === 0 || tb.size === 0) return 0;
  let shared = 0;
  for (const t of ta) if (tb.has(t)) shared += 1;
  return shared / Math.min(ta.size, tb.size);
}

/** A token present in >= 70% of the corpus carries no discriminating signal. */
function dfCapFor(n: number): number {
  return Math.max(3, Math.ceil(n * 0.7));
}

/**
 * Remove ubiquitous tokens from every set IN PLACE.
 *
 * Both sides must agree on what counts as signal: the candidate gate skips
 * pairs whose only shared tokens are ubiquitous, so scoring must not count
 * those tokens either. Leaving them in inflated similarity with filler bigrams
 * ("我们", "可以") while the gate saw nothing shared — the net effect was a
 * permanent 0 for dedupe/association even on near-duplicate documents.
 */
export function stripUbiquitous(tokenSets: Map<string, Set<string>>): void {
  const df = new Map<string, number>();
  for (const set of tokenSets.values()) {
    for (const token of set) df.set(token, (df.get(token) ?? 0) + 1);
  }
  const cap = dfCapFor(tokenSets.size);
  for (const set of tokenSets.values()) {
    for (const token of set) if ((df.get(token) ?? 0) >= cap) set.delete(token);
  }
}

/**
 * O5-2 candidate gate: only pairs sharing at least one non-ubiquitous token can
 * cross DEDUPE_THRESHOLD. An inverted index enumerates those pairs; tokens whose
 * document frequency exceeds the cap are treated as stopwords and pruned
 * (pairs sharing ONLY such tokens are a documented, deliberate skip).
 */
export function planComparisons(tokenSets: Map<string, Set<string>>): [string, string][] {
  const ids = [...tokenSets.keys()];
  const n = ids.length;
  const postings = new Map<string, string[]>();
  for (const id of ids) {
    for (const token of tokenSets.get(id) ?? []) {
      const list = postings.get(token);
      if (list) list.push(id);
      else postings.set(token, [id]);
    }
  }
  /* Stopword cap semantics: a token present in >=70% of the corpus carries no
     discriminating signal, so pairs joined ONLY by such tokens are skipped.
     The old cap (`> 0.5n`, strict >) pruned far too aggressively once bigrams
     entered the vocabulary — on 24 real docs every candidate pair was dropped
     before scoring and detection reported 0 forever. `>=` keeps the "ubiquitous"
     meaning while letting mid-frequency tokens through. */
  const dfCap = dfCapFor(n);
  const pairs = new Set<string>();
  for (const list of postings.values()) {
    if (list.length < 2 || list.length >= dfCap) continue;
    for (let i = 0; i < list.length; i += 1) {
      for (let j = i + 1; j < list.length; j += 1) {
        pairs.add(list[i] < list[j] ? `${list[i]}\u0000${list[j]}` : `${list[j]}\u0000${list[i]}`);
      }
    }
  }
  return [...pairs].map((k) => k.split('\u0000') as [string, string]);
}

export type DetectionReport = {
  dedupe: number; metadata: number; association: number;
  meta_tag: number; discovered: number; candidates: number;
  llm: 'ok' | 'skipped' | 'absent';
};

export type DetectOpts = {
  /** LLM 缝合点配置——缺省时 LLM 维跳过（llm='absent'），规则维照跑。 */
  config?: Config;
  fetchImpl?: FetchLike;
  /** ingest 钩子增量模式：LLM 维只跑这批新增条目。 */
  incremental?: string[];
  /** B3: owner for automation hooks (defaults to local single-user). */
  ownerId?: string;
};

export async function runDetection(db: Database, opts: DetectOpts = {}): Promise<DetectionReport> {
  const all: ItemDTO[] = await listItems(db);
  const pending = await listProposals(db, 'pending');
  /* P1 hygiene: one key function for both sides of the dedupe check. The old code
     built `metadata:id:null` here but tested `metadata:id:` later — the mismatch made
     the dedupe miss every time and flooded pending on each run. */
  const relKey = (kind: string, target: string, related: string | null | undefined) => `${kind}:${target}:${related ?? ''}`;
  const seen = new Set(pending.map((p) => relKey(p.kind, p.target_id, p.related_id)));
  /* P1 hygiene: per target+kind cap on pending proposals (default 3). */
  const pendingCount = new Map<string, number>();
  for (const p of pending) {
    const k = `${p.kind}:${p.target_id}`;
    pendingCount.set(k, (pendingCount.get(k) ?? 0) + 1);
  }
  const underCap = (kind: string, target: string, cap = 3) => (pendingCount.get(`${kind}:${target}`) ?? 0) < cap;
  const report: DetectionReport = { dedupe: 0, metadata: 0, association: 0, meta_tag: 0, discovered: 0, candidates: 0, llm: 'absent' };

  const texts = new Map<string, string>();
  for (const item of all) texts.set(item.id, comparableText(item));

  // O5-2: compare only candidate pairs instead of the full n² sweep
  const tokenSets = new Map<string, Set<string>>();
  for (const item of all) tokenSets.set(item.id, tokens(texts.get(item.id) ?? ''));
  /* Gate and score must agree on what counts as signal — strip stopwords first. */
  stripUbiquitous(tokenSets);
  const byId = new Map(all.map((item) => [item.id, item]));
  for (const [idA, idB] of planComparisons(tokenSets)) {
    const a = byId.get(idA);
    const b = byId.get(idB);
    if (!a || !b) continue;
    const score = similarityOfSets(tokenSets.get(a.id), tokenSets.get(b.id));
    const key = (kind: string) => relKey(kind, a.id, b.id);
    if (score >= DEDUPE_THRESHOLD && !seen.has(key('dedupe')) && !seen.has(relKey('dedupe', b.id, a.id)) && underCap('dedupe', a.id)) {
      await createProposal(db, {
        kind: 'dedupe',
        target_id: a.id,
        related_id: b.id,
        proposed_value: `${Math.round(score * 100)}% overlap with “${b.title}”`,
        rationale: `text similarity ${score.toFixed(2)} — review for merge or distinction`,
        source: 'detector',
      });
      seen.add(key('dedupe'));
      report.dedupe += 1;
    /* E2: raise association gate 0.4 → 0.55 (env override for tuning). Shared
       vocabulary at 0.4 produced 17 low-signal proposals in the 2026-11-29 audit. */
    } else if (score >= associationThreshold() && score < DEDUPE_THRESHOLD && !seen.has(key('association')) && !seen.has(relKey('association', b.id, a.id)) && underCap('association', a.id)) {
      await createProposal(db, {
        kind: 'association',
        target_id: a.id,
        related_id: b.id,
        proposed_value: 'related_to',
        rationale: `shared vocabulary (similarity ${score.toFixed(2)})`,
        source: 'detector',
      });
      seen.add(key('association'));
      report.association += 1;
    }
  }

  for (const item of all) {
    const key = relKey('metadata', item.id, '');
    if (!item.source_label && !seen.has(key) && underCap('metadata', item.id)) {
      await createProposal(db, {
        kind: 'metadata',
        target_id: item.id,
        proposed_value: 'missing source_label',
        rationale: 'provenance gap — the chunk has no source label',
        source: 'detector',
      });
      seen.add(key);
      report.metadata += 1;
    }
  }

  /* META_TAG_PIPELINE M1/M3：Agent 腿两维（LLM 缝合点；401/缺配置时跳过不阻塞规则维）。 */
  if (!opts.config) return report;
  report.llm = 'ok';
  /* P0 honesty fix: `defs` is hoisted so the discovery rule step below still runs
     when the LLM legs fail. Previously both legs shared one try, so a 401 skipped
     `discoverTagCandidates` too and the report always said `candidates: 0`. */
  let defs: Awaited<ReturnType<typeof listTagDefinitions>> = [];
  try {
    defs = await listTagDefinitions(db);
    const llmIds = opts.incremental && opts.incremental.length ? new Set(opts.incremental) : null;
    const targets = llmIds ? all.filter((i) => llmIds.has(i.id)) : all;
    // meta_tag 建议维：只对「尚无任何已打标定义」的条目建议（已打标的尊重人工结果）
    const tagged = new Set((await listTagValues(db, {})).map((v) => `${v.item_id}:${v.definition_id}`));
    const untagged = targets.filter((i) => !defs.some((d) => tagged.has(`${i.id}:${d.id}`)));
    if (untagged.length > 0) {
      const suggestions = await suggestMetaTags(
        opts.config,
        untagged.slice(0, 12).map((i) => ({ id: i.id, title: i.title, content: (texts.get(i.id) ?? i.title).slice(0, 200) })),
        defs.map((d) => ({ id: d.id, name: d.name })),
        opts.fetchImpl,
      );
      for (const sug of suggestions) {
        const key = relKey('meta_tag', sug.item_id, sug.definition_id);
        if (seen.has(key) || !underCap('meta_tag', sug.item_id)) continue;
        await createProposal(db, {
          kind: 'meta_tag',
          target_id: sug.item_id,
          related_definition_id: sug.definition_id,
          proposed_value: sug.value,
          rationale: sug.why || 'detector meta_tag suggestion',
          source: 'detector',
        });
        seen.add(key);
        report.meta_tag += 1;
      }
    }
  } catch {
    report.llm = 'skipped'; // LLM 不可用：meta_tag 维跳过，规则维产物保留
  }

  /* discovery 规则步：候选枚举是纯规则计算，独立于 LLM 成败（见 P0 说明）。
     LLM 不可用时只诚实记录候选数量，不产出未经命名的 pending_definition。 */
  try {
    const candidates = discoverTagCandidates(all, defs, texts);
    report.candidates = candidates.length;
    if (candidates.length > 0 && report.llm === 'ok') {
      const named = await nameTagCandidates(opts.config, candidates, opts.fetchImpl);
      const localDefs = new Set<string>();
      for (const name of named.slice(0, 8)) {
        const norm = name.trim().toLowerCase();
        if (!norm || norm.length > 20) continue;
        if (localDefs.has(norm)) continue;
        if (pending.some((x) => x.kind === 'pending_definition' && x.proposed_value.toLowerCase() === norm)) continue;
        const rep = all.find((i) => (texts.get(i.id) ?? '').toLowerCase().includes(norm)) ?? all[0];
        if (!rep) continue;
        await createProposal(db, {
          kind: 'pending_definition',
          target_id: rep.id,
          proposed_value: name.trim(),
          rationale: `discovery: “${name.trim()}” appears across ${candidates.find((c) => c.term.toLowerCase() === norm)?.df ?? '?'} items — confirm to create the definition`,
          source: 'detector',
        });
        localDefs.add(norm);
        report.discovered += 1;
      }
    }
  } catch {
    /* 规则步失败不影响已产出的规则维提案 */
  }

  /* B3: on_conflict hook — non-blocking, after detection completes. */
  if (opts.ownerId) {
    void import('../automations/scheduler.ts')
      .then(({ fireAutomationHook }) => fireAutomationHook(db, { trigger: 'on_conflict', ownerId: opts.ownerId! }))
      .catch(() => { /* never fail detection */ });
  }

  return report;
}

/** discovery 规则步：跨条目高频且未被任何已有定义覆盖的词元（≤8 个）。 */
export function discoverTagCandidates(
  items: ItemDTO[],
  defs: { name: string }[],
  texts: Map<string, string>,
  minDf = 3,
): { term: string; df: number }[] {
  const df = new Map<string, number>();
  const defNames = defs.map((d) => d.name.toLowerCase());
  for (const item of items) {
    for (const t of tokens(texts.get(item.id) ?? '')) {
      if (defNames.some((n) => n.includes(t) || t.includes(n))) continue;
      df.set(t, (df.get(t) ?? 0) + 1);
    }
  }
  return [...df.entries()]
    .filter(([, c]) => c >= minDf)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([term, c]) => ({ term, df: c }));
}

/** discovery LLM 步：候选词元 → 规范标签名（合并同义，≤8 个）。 */
async function nameTagCandidates(
  config: Config,
  candidates: { term: string; df: number }[],
  fetchImpl?: FetchLike,
): Promise<string[]> {
  const { content } = await chatComplete(config, [
    { role: 'system', content: 'Merge these frequent terms into canonical tag names (merge synonyms; keep names ≤12 chars; keep the original language). Reply ONLY with JSON {"names":["..."]}.' },
    { role: 'user', content: JSON.stringify(candidates) },
  ], fetchImpl);
  const parsed = extractJson(content) as { names?: unknown } | null;
  return Array.isArray(parsed?.names) ? (parsed.names as unknown[]).map(String).slice(0, 8) : [];
}

/** ingest 钩子（M2）：批采集收尾触发检测，非阻塞；GSC_DETECT_ON_INGEST=0 关闭。 */
export async function maybeDetectOnIngest(db: Database, config: Config | undefined, newIds: string[], ownerId = 'usr_local'): Promise<void> {
  if (process.env.GSC_DETECT_ON_INGEST === '0') return;
  if (newIds.length === 0) return;
  try {
    await runDetection(db, { config, incremental: newIds, ownerId });
  } catch {
    /* 非阻塞：采集主链不受检测失败影响 */
  }
}
