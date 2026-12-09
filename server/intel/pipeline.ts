/**
 * Information Processing pipeline (Web Intelligence §4): extracted content →
 * Light Up. Machine output becomes PROPOSALS (source=agent), never silently
 * confirmed. Raw content is preserved with provenance (origin=machine,
 * source_label=sync:<kind>:<id>). Reuses proposer + detector + proposals —
 * no parallel confirmation architecture.
 */
import type { Database } from '../persistence/client.ts';
import type { Config } from '../config.ts';
import { segmentText } from '../../src/lib/lightup.ts';
import { suggestForChunks, suggestMetaTags } from '../agent/proposer.ts';
import { listTagDefinitions } from '../repo/tags.ts';
import { maybeDetectOnIngest } from '../agent/detector.ts';
import { createProposal, listProposals } from '../repo/proposals.ts';
import { createItem, getItemBySourceLabel, listItemsByOwner } from '../repo/items.ts';
import { findNearDuplicate } from './dedupe.ts';
import { upsertSnapshot } from '../repo/snapshots.ts';
import { claimNextTask, reclaimStale, updateTask } from '../repo/tasks.ts';
import { getAdapter } from './adapters/index.ts';
import type { FetchedDoc } from './adapters/types.ts';

const MAX_SEGMENTS = 20;

/** P1 hygiene: roll per-chunk suggestions into one naming + one classification
    per item (rationale capped at 3 fragments). Pure — unit-tested. */
export function aggregateSuggestions(
  suggestions: { semantic_name: string; classification: string; rationale: string }[],
): { name: string; classification: string; rationale: string } {
  const name = suggestions.map((s) => s.semantic_name).filter(Boolean)[0] ?? '';
  const classification = suggestions.map((s) => s.classification).filter(Boolean)[0] ?? '';
  const rationale = suggestions.map((s) => s.rationale).filter(Boolean).slice(0, 3).join(' / ');
  return { name, classification, rationale };
}

export type ProcessResult = { itemId: string; proposals: number; updated: boolean };

/** Turn one extracted document into a raw item + semantic/classification proposals. */
export async function processSnapshot(
  db: Database,
  config: Config,
  doc: FetchedDoc,
  opts: { kind: string; ownerId?: string },
): Promise<ProcessResult> {
  const sourceLabel = `sync:${opts.kind}:${doc.externalId}`;

  /* D-162 P0: change sync. A snapshot with a new content hash but the SAME
     external id is a *revision* of an existing item — emit a `source_update`
     proposal (D-042) instead of creating a duplicate item. Nothing is
     overwritten until the user accepts. */
  const prior = await getItemBySourceLabel(db, sourceLabel);
  if (prior) {
    const prevText = String((prior.fields as Record<string, unknown>).content_text ?? '');
    if (prevText !== doc.contentText) {
      await createProposal(db, {
        kind: 'source_update',
        target_id: prior.id,
        proposed_value: (doc.title || prior.title || doc.externalId).slice(0, 80),
        rationale: JSON.stringify({
          content_text: doc.contentText,
          content_hash: doc.rawHash,
          external_id: doc.externalId,
          title: doc.title,
          url: doc.url,
          author: doc.author ?? '',
          captured_at: doc.publishedAt ?? '',
        }),
        source: 'agent',
      });
      return { itemId: prior.id, proposals: 1, updated: true };
    }
    return { itemId: prior.id, proposals: 0, updated: true };
  }

  const item = await createItem(
    db,
    {
      type: 'raw.document',
      title: doc.title || doc.url,
      domain: 'knowledge',
      origin: 'import',
      source_label: sourceLabel,
      fields: {
        content_text: doc.contentText,
        author: doc.author ?? '',
        /* D-163 P1: normalized provenance — url + captured_at persist as fields. */
        locator: doc.url,
        captured_at: doc.publishedAt ?? '',
      },
    },
    undefined,
    opts.ownerId,
  );

  let proposals = 0;
  const segments = segmentText(doc.contentText).slice(0, MAX_SEGMENTS);
  if (segments.length) {
    // Proposals are best-effort: raw import already succeeded above, so an LLM
    // failure (not configured / unreachable) must not fail the whole capture.
    try {
      const suggestions = await suggestForChunks(
        config,
        segments.map((s) => ({ title: s.title, content: s.content })),
      );
      /* P1 hygiene: aggregate per-item (was one proposal per chunk → up to 12
         naming proposals on a single capture). Now at most 1 semantic_name +
         1 classification per item, rationale rolled up. */
      const agg = aggregateSuggestions(suggestions);
      if (agg.name) {
        await createProposal(db, {
          kind: 'semantic_name',
          target_id: item.id,
          proposed_value: agg.name,
          rationale: agg.rationale,
          source: 'agent',
        });
        proposals += 1;
      }
      if (agg.classification) {
        await createProposal(db, {
          kind: 'classification',
          target_id: item.id,
          proposed_value: agg.classification,
          rationale: agg.rationale,
          source: 'agent',
        });
        proposals += 1;
      }
    } catch (e) {
      console.error('[intel] proposal generation skipped:', e instanceof Error ? e.message : e);
    }
  }

  /* META_TAG_V1 suggest face: meta_tag proposals from existing definitions
     (related_definition_id = definition id) plus the pending_definition flow for
     invented tags (related_definition_id = `new:<name>`; the definition is only
     created when the user accepts the pending_definition proposal). */
  try {
    const definitions = await listTagDefinitions(db);
    const meta = await suggestMetaTags(config, [{
      id: item.id, title: item.title ?? '', content: doc.contentText.slice(0, 2000),
    }], definitions.map((d) => ({ id: d.id, name: d.name })));
    for (const m of meta) {
      if (m.new_name) {
        // one pending_definition per name (skip when one is already pending)
        const pending = (await listProposals(db, 'pending')).filter((p) => p.kind === 'pending_definition');
        if (!pending.some((p) => p.proposed_value === m.new_name)) {
          await createProposal(db, {
            kind: 'pending_definition',
            target_id: m.item_id,
            proposed_value: m.new_name,
            rationale: m.why || `new tag suggested (${opts.kind})`,
            source: 'agent',
          });
          proposals += 1;
        }
      }
      await createProposal(db, {
        kind: 'meta_tag',
        target_id: m.item_id,
        related_definition_id: m.definition_id,
        proposed_value: m.value,
        rationale: m.why || `meta tag suggestion (${opts.kind})`,
        source: 'agent',
      });
      proposals += 1;
    }
  } catch (e) {
    console.error('[intel] meta tag suggestion skipped:', e instanceof Error ? e.message : e);
  }

  /* D-165 (P2-9): near-duplicate detection within the same source. Emits a
     `dedupe` proposal (D-042) — the item is still created so the user decides. */
  try {
    const owner = opts.ownerId ?? 'usr_local';
    const pool = (await listItemsByOwner(db, owner))
      .filter((i) => i.id !== item.id && i.source_label.startsWith(`sync:${opts.kind}:`))
      .slice(0, 500)
      .map((i) => ({ id: i.id, title: i.title, content: String((i.fields as Record<string, unknown>).content_text ?? '') }));
    const dup = findNearDuplicate({ title: doc.title ?? '', content: doc.contentText }, pool, 0.9);
    if (dup) {
      const canonical = pool.find((p) => p.id === dup.id);
      await createProposal(db, {
        kind: 'dedupe',
        target_id: item.id,
        related_id: dup.id,
        proposed_value: (canonical?.title || 'duplicate').slice(0, 80),
        rationale: JSON.stringify({ similarity: +dup.similarity.toFixed(3), related_id: dup.id }),
        source: 'agent',
      });
      proposals += 1;
    }
  } catch (e) {
    console.error('[intel] dedupe check skipped:', e instanceof Error ? e.message : e);
  }

  try {
    /* COST: per-document full-corpus detection was O(N²) LLM discovery work.
       Incremental hook touches only this item and honours GSC_DETECT_ON_INGEST=0. */
    await maybeDetectOnIngest(db, config, [item.id]);
  } catch (e) {
    console.error('[intel] detection skipped:', e instanceof Error ? e.message : e);
  }
  return { itemId: item.id, proposals, updated: false };
}

export type CaptureOutcome = { fetched: number; imported: number; proposals: number; item_ids: string[] };

/**
 * Worker step for one capture task: adapter fetch → extraction → snapshot →
 * Light Up. Idempotent — re-capturing unchanged content is a no-op at the
 * snapshot layer, so no duplicate items or proposals.
 */
export async function processCaptureTask(
  db: Database,
  config: Config,
  task: { id: string; kind: string; url: string; source_id: string | null },
  fetchImpl?: (url: string, init?: RequestInit) => Promise<Response>,
  ownerId?: string,
): Promise<CaptureOutcome> {
  const adapter = getAdapter(task.kind);
  const cfg = { label: task.url, scope: task.url };
  const docs = await adapter.fetch(cfg, undefined, fetchImpl);
  let imported = 0;
  let proposals = 0;
  const itemIds: string[] = [];
  for (const doc of docs) {
    const { created, id: snapshotId } = await upsertSnapshot(db, task.source_id, doc);
    void snapshotId;
    if (!created) continue; // unchanged content already captured
    const result = await processSnapshot(db, config, doc, { kind: task.kind, ownerId });
    itemIds.push(result.itemId);
    imported += 1;
    proposals += result.proposals;
  }
  return { fetched: docs.length, imported, proposals, item_ids: itemIds };
}

export type SourceLike = { id: string; kind: string; label: string; scope: string };

/**
 * Sync entry point for a configured source: adapter fetch → idempotent snapshot
 * → Light Up. Used by `POST /api/sources/:id/sync` for every adapter-backed kind
 * (web / rss / file / notion / drive / x). Deterministic + idempotent — unchanged
 * content is skipped, changed content is captured as a new snapshot version.
 * One bad document never aborts the rest of the sync.
 */
export async function runSourceSync(
  db: Database,
  config: Config,
  source: SourceLike,
  token: string,
  fetchImpl?: (url: string, init?: RequestInit) => Promise<Response>,
): Promise<{ imported: number; skipped: number }> {
  const adapter = getAdapter(source.kind);
  const cfg = { label: source.label, scope: source.scope, token };
  const docs = await adapter.fetch(cfg, undefined, fetchImpl);
  let imported = 0;
  let skipped = 0;
  for (const doc of docs) {
    try {
      const { created } = await upsertSnapshot(db, source.id, doc);
      if (!created) {
        skipped += 1;
        continue;
      }
      await processSnapshot(db, config, doc, { kind: source.kind });
      imported += 1;
    } catch (e) {
      console.error('[intel] sync doc failed:', doc.externalId, e instanceof Error ? e.message : e);
      skipped += 1;
    }
  }
  return { imported, skipped };
}

/**
 * Capture worker (Web Intelligence §6.3): background drain + interruption recovery.
 * Reclaims stale in-flight tasks (worker crash → re-queued), then claims and
 * processes pending tasks through the idempotent capture pipeline. Each task is
 * marked completed/failed so retries never leave work half-done. Run periodically.
 */
export async function runCaptureWorker(
  db: Database,
  config: Config,
  opts: { staleMs?: number; max?: number; fetchImpl?: typeof fetch } = {},
): Promise<{ reclaimed: number; processed: number; failed: number }> {
  const reclaimed = await reclaimStale(db, opts.staleMs ?? 60_000);
  const max = opts.max ?? 5;
  let processed = 0;
  let failed = 0;
  for (let i = 0; i < max; i += 1) {
    const task = await claimNextTask(db);
    if (!task) break;
    try {
      await processCaptureTask(db, config, task, opts.fetchImpl);
      await updateTask(db, task.id, { status: 'completed', stage: 'done', completed: true });
      processed += 1;
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'capture failed';
      /* P1 hygiene: retryable transport failures go back to the queue with
         exponential backoff (gate lives in claimNextTask), up to 3 retries. */
      const retryable = /abort|fetch failed|ECONNRESET|ETIMEDOUT|timeout|socket|network/i.test(msg);
      if (retryable && (task.retry_count ?? 0) < 3) {
        await updateTask(db, task.id, {
          status: 'pending',
          stage: 'queued',
          error: msg,
          retry_count: (task.retry_count ?? 0) + 1,
        });
      } else {
        await updateTask(db, task.id, {
          status: 'failed',
          stage: 'error',
          error: msg,
        });
      }
      failed += 1;
    }
  }
  return { reclaimed, processed, failed };
}
