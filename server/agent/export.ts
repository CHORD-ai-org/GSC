/**
 * G10 M5 — project export with self-check. Read-only, no new storage.
 * Three checks before export: every claim has a source, CQ coverage threshold,
 * no unresolved conflict (association proposals awaiting review = conflicts).
 */
import type { Database } from '../persistence/client.ts';
import { getCluster } from '../repo/clusters.ts';
import { listItems } from '../repo/items.ts';
import { listProposals } from '../repo/proposals.ts';

export type ExportCheck = { name: string; ok: boolean; detail: string };
export type ProjectExport = {
  project: { id: string; title: string; description: string };
  materials: { id: string; title: string; source: string; excerpt: string }[];
  competency_questions: { id: string; question: string; answered: boolean }[];
  self_check: ExportCheck[];
  ready: boolean;
};

export async function buildProjectExport(db: Database, clusterId: string): Promise<ProjectExport | undefined> {
  const cluster = await getCluster(db, clusterId);
  if (!cluster) return undefined;
  const memberIds = (cluster as { member_ids?: string[] }).member_ids ?? [];
  const all = await listItems(db);
  const byId = new Map(all.map((i) => [i.id, i]));
  const members = memberIds.map((id) => byId.get(id)).filter((i) => Boolean(i));
  const materials = members
    .filter((i) => i!.type !== 'object.competency_question')
    .map((i) => ({
      id: i!.id,
      title: i!.title,
      source: String(i!.source_label || i!.fields?.locator || 'origin:user'),
      excerpt: String(i!.fields?.content_text ?? i!.fields?.question ?? '').slice(0, 400),
    }));
  const cqs = members
    .filter((i) => i!.type === 'object.competency_question')
    .map((i) => ({
      id: i!.id,
      question: String(i!.fields?.question ?? i!.title),
      answered: Boolean(i!.fields?.done_looks_like),
    }));

  const pending = await listProposals(db, 'pending');
  const conflicts = pending.filter((p) => p.kind === 'association' || p.kind === 'dedupe')
    .filter((p) => memberIds.includes(p.target_id) || (p.related_id ? memberIds.includes(p.related_id) : false));

  const self_check: ExportCheck[] = [
    {
      name: 'source_attribution',
      ok: materials.every((m) => m.source.length > 0),
      detail: materials.length ? `${materials.filter((m) => m.source.length > 0).length}/${materials.length} materials have a source` : 'no materials',
    },
    {
      name: 'cq_coverage',
      ok: cqs.length === 0 || cqs.filter((c) => c.answered).length / cqs.length >= 0.6,
      detail: cqs.length ? `${cqs.filter((c) => c.answered).length}/${cqs.length} CQs answered (>=60% required)` : 'no CQs defined — coverage not asserted',
    },
    {
      name: 'no_unresolved_conflicts',
      ok: conflicts.length === 0,
      detail: conflicts.length ? `${conflicts.length} association/dedupe proposals still pending` : 'no pending conflicts',
    },
  ];
  return {
    project: { id: cluster.id, title: cluster.title, description: cluster.description },
    materials,
    competency_questions: cqs,
    self_check,
    ready: self_check.every((c) => c.ok),
  };
}
