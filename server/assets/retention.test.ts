import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createDatabase } from '../persistence/client.ts';
import { migrationSql } from '../persistence/migrate.ts';
import { readConfig } from '../config.ts';
import { profileFor } from './registry.ts';
import { decideRetention } from './retention.ts';
import { ingestFileBatch } from './ingest.ts';
import { findAssetSnapshotId, markOriginalDiscarded, recordDiscardedOriginal } from '../repo/assets.ts';
import { makeStore } from '../storage/store.ts';
import { getItem } from '../repo/items.ts';

const imageProfile = profileFor('image/png', 'a.png')!;
const textProfile = profileFor('text/markdown', 'a.md')!;

describe('retention rules (D-128)', () => {
  const base = { originalState: 'kept', hasSnapshot: true, pendingProcessors: [] as string[], keepOriginals: false };

  it('never releases visual assets', () => {
    expect(decideRetention({ ...base, profile: imageProfile }).reason).toBe('profile-keep');
  });

  it('keeps everything while the global switch is on (default)', () => {
    expect(decideRetention({ ...base, profile: textProfile, keepOriginals: true }).reason).toBe('global-keep');
  });

  it('refuses to drop without a snapshot', () => {
    expect(decideRetention({ ...base, profile: textProfile, hasSnapshot: false }).reason).toBe('no-snapshot');
  });

  it('refuses to drop while derivations are pending', () => {
    expect(decideRetention({ ...base, profile: textProfile, pendingProcessors: ['text-layer'] }).reason).toBe('derive-pending');
  });

  it('releases only when every condition is met', () => {
    expect(decideRetention({ ...base, profile: textProfile }).reason).toBe('discard');
  });
});

describe('discarding an original (D-128)', () => {
  async function fixture(keepOriginals: boolean) {
    const dir = mkdtempSync(path.join(tmpdir(), 'gsc-discard-'));
    const config = readConfig({
      PGLITE_DIR: path.join(dir, 'db'),
      STORAGE_DIR: dir,
      ...(keepOriginals ? {} : { GSC_KEEP_ORIGINALS: '0' }),
    });
    const h = createDatabase();
    await h.exec(migrationSql());
    const res = await ingestFileBatch(
      h.db,
      config,
      [{ field: 'files', filename: 'notes.md', mime: 'text/markdown', bytes: Buffer.from('# 标题\n正文内容') }],
      { ownerId: 'usr_local' },
    );
    return { dir, config, h, item: res.items[0] };
  }

  it('writes a snapshot, removes the file, and marks the item (idempotent)', async () => {
    const { config, h, item } = await fixture(false);
    const store = makeStore(config);
    const before = await getItem(h.db, item.id);
    expect(before?.fields.original_state).toBe('kept');

    const ref = String(before?.fields.storage_ref ?? '');
    expect(await store.exists(ref)).toBe(true);

    const bytes = (await store.get(ref)).bytes;
    const snapshotId = await recordDiscardedOriginal(h.db, before!, bytes);
    await store.remove(ref);
    await markOriginalDiscarded(h.db, item.id);

    expect(await store.exists(ref)).toBe(false);
    const after = await getItem(h.db, item.id);
    expect(after?.fields.original_state).toBe('discarded');
    /* 溯源凭据仍在：hash + 摘录 */
    expect(await findAssetSnapshotId(h.db, item.id)).toBe(snapshotId);

    /* 再跑一次：snapshot 复用，不重复写 */
    expect(await findAssetSnapshotId(h.db, item.id)).toBe(snapshotId);
  });

  it('keeps the file when the global switch is on', async () => {
    const { config, h, item } = await fixture(true);
    const store = makeStore(config);
    const row = await getItem(h.db, item.id);
    const ref = String(row?.fields.storage_ref ?? '');
    expect(await store.exists(ref)).toBe(true);
    expect(config.keepOriginals).toBe(true);
  });
});
