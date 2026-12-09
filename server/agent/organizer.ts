import type { Config } from '../config.ts';
import { chatComplete, extractJson } from './llm.ts';
import type { ChatMessage } from './llm.ts';

export type BlockAssignment = {
  item_id: string;
  cluster_name: string;
  rationale: string;
};

/**
 * D-163 P2: deterministic, keyword-overlap fallback used when the LLM pass is
 * unavailable (no key / provider down). Only assigns to an existing cluster when
 * the cluster name (or its character bigrams) clearly appears in the item text;
 * otherwise it stays silent rather than inventing spam.
 */
export function assignByRules(
  items: { id: string; title: string; content: string }[],
  knownClusters: string[],
): BlockAssignment[] {
  const norm = (s: string) => s.toLowerCase().replace(/[\s，。、；：！？,.;:!?（）()【】\[\]"'“”‘’_\-]/g, '');
  const grams = (s: string) => {
    const t = norm(s); const set = new Set<string>();
    for (let i = 0; i < t.length - 1; i += 1) set.add(t.slice(i, i + 2));
    return set;
  };
  const clusters = knownClusters
    .map((name) => ({ name, key: norm(name), grams: grams(name) }))
    .filter((c) => c.key.length >= 2);
  const out: BlockAssignment[] = [];
  for (const item of items) {
    const text = norm(`${item.title} ${item.content}`);
    const itemGrams = grams(`${item.title} ${item.content}`);
    let best: { name: string; score: number } | null = null;
    for (const c of clusters) {
      let score = 0;
      if (text.includes(c.key)) score += 2;
      let inter = 0;
      for (const g of c.grams) if (itemGrams.has(g)) inter += 1;
      score += inter;
      if (score > 0 && (!best || score > best.score)) best = { name: c.name, score };
    }
    if (best) out.push({ item_id: item.id, cluster_name: best.name, rationale: 'keyword overlap (rules)' });
  }
  return out;
}

export async function proposeBlockAssignment(
  config: Config,
  items: { id: string; title: string; content: string }[],
  knownClusters: string[],
  fetchImpl?: typeof fetch,
): Promise<BlockAssignment[]> {
  const lines = items.map((i, n) => `${n + 1}. [${i.id}] ${i.title} :: ${i.content.slice(0, 200)}`).join('\n');
  const known = knownClusters.length ? knownClusters.join('、') : '（暂无，可建议新名）';
  const messages: ChatMessage[] = [
    {
      role: 'system',
      content:
        'You organize information into blocks (clusters). Reply ONLY with JSON: '
        + '{"assignments":[{"item":"<id>","cluster":"<block name>","why":"<short reason>"}]}. '
        + 'The "item" value MUST be the complete id copied verbatim from inside the [] brackets — never shorten or invent ids. '
        + 'Group items by topic; reuse an existing cluster name when it fits, otherwise propose a concise new name (≤12 chars preferred). '
        + 'Every item must get exactly one assignment.',
    },
    { role: 'user', content: `已有区块：${known}\n\n待归块条目：\n${lines}` },
  ];
  type AssignmentReply = { assignments?: { item?: string; cluster?: string; why?: string }[] };
  let parsed: AssignmentReply | null = null;
  try {
    const result = await chatComplete(config, messages, fetchImpl);
    parsed = extractJson(result.content) as AssignmentReply | null;
  } catch {
    /* D-163 P2: no key / provider down → deterministic fallback, never spam. */
    return assignByRules(items, knownClusters);
  }
  const knownIds = new Set(items.map((i) => i.id));
  const out: BlockAssignment[] = [];
  for (const a of parsed?.assignments ?? []) {
    /* Guard against hallucinated ids — an unknown target violates the FK on
       proposals.target_id and would fail the insert downstream. */
    if (a.item && a.cluster && knownIds.has(a.item)) {
      out.push({ item_id: a.item, cluster_name: String(a.cluster).slice(0, 60), rationale: String(a.why ?? '') });
    }
  }
  return out;
}
