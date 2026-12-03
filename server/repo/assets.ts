/**
 * D-128 · 资产原件的释放记录。
 *
 * 复用 `source_snapshots` 存"原件凭据"（external_id 用 `asset:<item_id>` 前缀与真实抓取来源区分）：
 * 丢弃磁盘文件后，hash / 文件名 / 大小 / 摘录仍在，溯源不断。
 */
import { createHash } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { Database } from '../persistence/client.ts';
import { itemContent, sourceSnapshots } from '../persistence/schema.ts';
import { upsertSnapshot } from './snapshots.ts';

export function sha256(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/** 该条目是否已有原件凭据（决定 retention 能不能放行）。 */
export async function findAssetSnapshotId(db: Database, itemId: string): Promise<string | undefined> {
  const [row] = await db
    .select({ id: sourceSnapshots.id })
    .from(sourceSnapshots)
    .where(eq(sourceSnapshots.external_id, `asset:${itemId}`))
    .limit(1);
  return row?.id;
}

export async function recordDiscardedOriginal(
  db: Database,
  item: { id: string; title: string; fields?: Record<string, unknown> },
  bytes: Buffer | null,
): Promise<string> {
  const fields = item.fields ?? {};
  const mime = String(fields.mime_type ?? '');
  const size = String(fields.file_size ?? (bytes ? bytes.length : 0));
  const { id } = await upsertSnapshot(db, null, {
    externalId: `asset:${item.id}`,
    url: String(fields.storage_ref ?? ''),
    title: String(fields.filename ?? item.title),
    /* 只留摘录：原件已释放，凭据的作用是"能回答原文长什么样、从哪来"。 */
    contentText: String(fields.content_text ?? '').slice(0, 800),
    description: `${mime} · ${size} bytes · original discarded ${new Date().toISOString().slice(0, 10)}`,
    rawHash: bytes ? sha256(bytes) : `meta:${item.id}`,
    metadata: { mime, size },
  });
  return id;
}

export async function markOriginalDiscarded(db: Database, itemId: string): Promise<void> {
  await db.update(itemContent).set({ original_state: 'discarded' }).where(eq(itemContent.item_id, itemId));
}
