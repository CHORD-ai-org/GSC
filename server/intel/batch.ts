import type { Database } from '../persistence/client.ts';
import type { Config } from '../config.ts';
import type { IngestBatchBody } from '../../src/lib/ingest.ts';
import type { FetchedDoc } from './adapters/types.ts';
import { upsertSnapshot } from '../repo/snapshots.ts';
import { contentHash } from './extract.ts';
import { processSnapshot } from './pipeline.ts';
import { listSources, createSource } from '../repo/sources.ts';
import { createProposal } from '../repo/proposals.ts';
import { listClusters } from '../repo/clusters.ts';
import { proposeBlockAssignment } from '../agent/organizer.ts';
import { recordSourceRun } from '../repo/source-runs.ts';

export type IngestBatchResult = {
  source_id: string;
  imported: number;
  skipped: number;
  /** D-162 P0: docs whose content changed since last capture → update proposals. */
  updated: number;
  block_proposals: number;
  /** Additive v1 (2026-12-05): ids of newly created items, aligned with imported docs. */
  item_ids: string[];
};

/**
 * G2 batch intake core (shared by POST /api/ingest/batch and the integrations
 * test probe): group (client×project) → source anchor, docs through the Light Up
 * pipeline (snapshot-idempotent), then a best-effort block-assignment pass that
 * only ever creates `cluster` proposals (D-042).
 */
export async function ingestBatch(
  db: Database,
  config: Config,
  batch: IngestBatchBody,
  ownerId: string,
): Promise<IngestBatchResult> {
  const label = `agent:${batch.group.client}:${batch.group.project}`;
  const existing = await listSources(db, ownerId);
  let source = existing.find((s) => s.kind === 'agent' && s.label === label);
  if (!source) {
    source = await createSource(db, {
      kind: 'agent',
      label,
      scope: `client=${batch.group.client};project=${batch.group.project}`,
    }, ownerId);
  }
  let imported = 0;
  let skipped = 0;
  let updated = 0;
  const newItems: { id: string; title: string; content: string }[] = [];
  /* D-162 P0: a stable default externalId — keyed on the doc title (plus an
     occurrence ordinal for repeated titles) instead of the array index, so a
     reordered/partial re-send keeps identity and a changed body becomes an
     update (not a duplicate item). */
  const titleCounts = new Map<string, number>();
  for (const doc of batch.docs) {
    const rawHash = contentHash(doc.content_text);
    const titleKey = (doc.title || '').trim();
    const seen = titleCounts.get(titleKey) ?? 0;
    titleCounts.set(titleKey, seen + 1);
    const stableId = titleKey
      ? `${batch.group.client}:${batch.group.project}:${batch.group.session_id}:${contentHash(titleKey).slice(0, 10)}${seen ? `:${seen}` : ''}`
      : `${batch.group.client}:${batch.group.project}:${batch.group.session_id}:doc-${seen}`;
    const fetched: FetchedDoc = {
      externalId: doc.external_id ?? stableId,
      url: doc.url ?? `agent://${batch.group.client}/${batch.group.project}/${batch.group.session_id}`,
      title: doc.title || `session ${batch.group.session_id}`,
      contentText: doc.content_text,
      author: doc.author ?? batch.group.client,
      publishedAt: doc.captured_at,
      rawHash,
      metadata: {
        client: batch.group.client,
        project: batch.group.project,
        session_id: batch.group.session_id,
        captured_at: doc.captured_at ?? new Date().toISOString(),
      },
    };
    const snap = await upsertSnapshot(db, source.id, fetched);
    if (!snap.created) {
      skipped += 1;
      continue;
    }
    const result = await processSnapshot(db, config, fetched, { kind: 'agent', ownerId });
    if (result.updated) {
      updated += 1; // change→update proposal, no new item
      continue;
    }
    newItems.push({ id: result.itemId, title: fetched.title, content: doc.content_text });
    imported += 1;
  }

  let blockProposals = 0;
  if (newItems.length > 0) {
    try {
      const known = (await listClusters(db)).map((c) => c.title);
      const assignments = await proposeBlockAssignment(config, newItems, known);
      for (const a of assignments) {
        await createProposal(db, {
          kind: 'cluster',
          target_id: a.item_id,
          proposed_value: a.cluster_name,
          rationale: a.rationale || `block assignment (${batch.group.client})`,
          source: 'agent',
        });
        blockProposals += 1;
      }
    } catch (e) {
      console.error('[ingest] block assignment skipped:', e instanceof Error ? e.message : e);
    }
  }
  /* B3: on_material hook — non-blocking; automation failures never fail ingest. */
  if (newItems.length > 0) {
    void import('../automations/scheduler.ts')
      .then(({ fireAutomationHook }) => fireAutomationHook(db, { trigger: 'on_material', ownerId }))
      .catch(() => { /* never fail ingest */ });
  }
  /* D-165: record a run so the health surface is real history, not just a guess. */
  await recordSourceRun(db, {
    source_id: source.id, trigger: 'push', ok: true,
    imported, skipped, updated, blocks: blockProposals,
  });
  return {
    source_id: source.id,
    imported,
    skipped,
    updated,
    block_proposals: blockProposals,
    item_ids: newItems.map((item) => item.id),
  };
}
