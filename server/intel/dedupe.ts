/**
 * D-165 (G2 P2-9): deterministic near-duplicate detection for capture.
 * Word-level (character-bigram Jaccard) — no embeddings, no vector DB (MVP
 * boundary). Used to emit `dedupe` proposals; never merges on its own (D-042).
 */

/** Normalize for comparison: lowercase, drop whitespace/punctuation. */
function norm(s: string): string {
  return String(s ?? '').toLowerCase().replace(/[\s，。、；：！？,.;:!?（）()【】\[\]"'“”‘’_\-|]+/g, '');
}

function bigrams(s: string): Set<string> {
  const t = norm(s);
  const out = new Set<string>();
  for (let i = 0; i < t.length - 1; i += 1) out.add(t.slice(i, i + 2));
  if (t.length === 1) out.add(t);
  return out;
}

/** Jaccard similarity over character bigrams (0..1). */
export function textSimilarity(a: string, b: string): number {
  const A = bigrams(a); const B = bigrams(b);
  if (A.size === 0 || B.size === 0) return 0;
  let inter = 0;
  for (const g of A) if (B.has(g)) inter += 1;
  return inter / (A.size + B.size - inter);
}

export type DupCandidate = { id: string; title: string; content: string };

/**
 * Find the closest near-duplicate in `pool` above `threshold`.
 * Compares a title+content composite so two docs that merely share a title are
 * not flagged, and two docs with the same body under different titles are.
 */
export function findNearDuplicate(
  candidate: { title: string; content: string },
  pool: DupCandidate[],
  threshold = 0.9,
): { id: string; similarity: number } | null {
  const cand = `${candidate.title}\u0000${candidate.content}`;
  let best: { id: string; similarity: number } | null = null;
  for (const p of pool) {
    const s = textSimilarity(cand, `${p.title}\u0000${p.content}`);
    if (s >= threshold && (!best || s > best.similarity)) best = { id: p.id, similarity: s };
  }
  return best;
}
