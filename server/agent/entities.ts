/**
 * G10 M4 — entity map from project materials. Proposals only, never auto-write.
 * Rule-based extraction (no LLM dependency): named persons/systems/concepts/
 * decisions in material titles + content. Conflicts are signalled, not resolved.
 */
import type { Database } from '../persistence/client.ts';
import { getCluster } from '../repo/clusters.ts';
import { listItems } from '../repo/items.ts';
import { createProposal, listProposals } from '../repo/proposals.ts';

export type EntityKind = 'person' | 'system' | 'concept' | 'decision';
export type EntityMention = { kind: EntityKind; name: string; itemId: string; itemTitle: string };

const PATTERNS: Record<EntityKind, RegExp> = {
  person: /(?:@|由|负责人[:：]?|owner[:：]?)\s*([\p{Script=Han}\w]{2,20})/gu,
  system: /(?:使用|接入|部署)[：:]?\s*([A-Z][\w.-]{2,24})/g,
  concept: /(?:关于|主题[:：]?)\s*([\p{Script=Han}\w]{2,20})/gu,
  decision: /(?:决定|方案定为|采用)[：:]?\s*([^。\n]{2,60})/gu,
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

/** Build entity proposals for a cluster. Idempotent on (kind, target, value). */
export async function proposeEntityMap(
  db: Database,
  clusterId: string,
): Promise<{ entities: EntityMention[]; proposals: number; conflicts: number }> {
  const cluster = await getCluster(db, clusterId);
  if (!cluster) return { entities: [], proposals: 0, conflicts: 0 };
  const memberIds = (cluster as { member_ids?: string[] }).member_ids ?? [];
  const all = await listItems(db);
  const byId = new Map(all.map((i) => [i.id, i]));
  const materials = memberIds
    .map((id) => byId.get(id))
    .filter((i) => Boolean(i))
    .map((i) => ({ id: i!.id, title: i!.title, text: String(i!.fields?.content_text ?? '') }));
  const entities = extractEntities(materials);
  const pending = await listProposals(db, 'pending');
  const pendingKeys = new Set(pending.map((p) => `${p.kind}:${p.target_id}:${p.proposed_value}`));

  let proposals = 0;
  for (const e of entities) {
    const key = `meta_tag:${e.itemId}:${e.name}`;
    if (pendingKeys.has(key)) continue;
    await createProposal(db, {
      kind: 'meta_tag',
      target_id: e.itemId,
      proposed_value: `${e.kind}: ${e.name}`,
      rationale: `entity map · ${e.kind} mentioned in「${e.itemTitle}」`,
      source: 'agent',
    });
    proposals += 1;
  }

  // Conflict signal: same concept name associated with >1 material →
  // association proposal for human review (never auto-rewrite confirmed data).
  const byName = new Map<string, EntityMention[]>();
  for (const e of entities.filter((x) => x.kind === 'concept' || x.kind === 'decision')) {
    (byName.get(e.name.toLowerCase()) ?? byName.set(e.name.toLowerCase(), []).get(e.name.toLowerCase())!).push(e);
  }
  let conflicts = 0;
  for (const [name, mentions] of byName) {
    if (mentions.length < 2) continue;
    const [a, b] = mentions;
    const key = `association:${a.itemId}:${b.itemId}`;
    if (pendingKeys.has(key)) continue;
    await createProposal(db, {
      kind: 'association',
      target_id: a.itemId,
      related_id: b.itemId,
      proposed_value: 'related_to',
      rationale: `entity conflict signal: "${name}" appears in ${mentions.length} materials — review relevance`,
      source: 'agent',
    });
    conflicts += 1;
  }
  return { entities, proposals, conflicts };
}
