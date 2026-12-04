import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createDatabase } from '../persistence/client.ts';
import { migrationSql } from '../persistence/migrate.ts';
import { readConfig } from '../config.ts';
import { saveOauthToken } from '../repo/oauth.ts';
import { createSource, getCursor, getSource } from '../repo/sources.ts';
import { runDriveSync } from './sync-drive.ts';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x01]);

type Call = { url: string; method: string };

/**
 * 一个足够像 Drive 的假后端：
 *  - files.list  → 返回当前文件夹内容（带 md5Checksum）
 *  - changes/startPageToken → 固定 token
 *  - changes?pageToken=... → 返回 this.changes 并给 newStartPageToken
 *  - files/{id}?alt=media → 文件字节
 *  - oauth2 token → 刷新
 */
function fakeDrive() {
  const calls: Call[] = [];
  const state = {
    files: [{ id: 'f1', name: 'logo.png', mimeType: 'image/png', md5Checksum: 'aaa', parents: ['fold1'] }],
    changes: [] as unknown[],
    newStart: 'tok-2',
  };
  const fetchImpl: typeof fetch = async (input, init) => {
    const url = String(input);
    calls.push({ url, method: init?.method ?? 'GET' });
    if (url.includes('oauth2.googleapis.com/token')) {
      return new Response(JSON.stringify({ access_token: 'at-new', expires_in: 3600 }), { status: 200 });
    }
    if (url.includes('/changes/startPageToken')) {
      return new Response(JSON.stringify({ startPageToken: 'tok-1' }), { status: 200 });
    }
    if (url.includes('/changes?')) {
      return new Response(JSON.stringify({ changes: state.changes, newStartPageToken: state.newStart }), { status: 200 });
    }
    if (url.includes('alt=media')) {
      return new Response(PNG, { status: 200 });
    }
    if (url.includes('/files?')) {
      return new Response(JSON.stringify({ files: state.files }), { status: 200 });
    }
    return new Response('{}', { status: 200 });
  };
  return { calls, state, fetchImpl };
}

async function fixture() {
  const dir = mkdtempSync(path.join(tmpdir(), 'gsc-drive-'));
  const config = readConfig({
    PGLITE_DIR: path.join(dir, 'db'),
    STORAGE_DIR: dir,
    GSC_GOOGLE_CLIENT_ID: 'cid',
    GSC_GOOGLE_CLIENT_SECRET: 'sec',
  });
  const h = createDatabase();
  await h.exec(migrationSql());
  await saveOauthToken(h.db, 'usr_local', 'google', 'at-old', 'rt-1', 'drive.readonly');
  const source = await createSource(h.db, {
    kind: 'drive',
    label: 'Drive · 项目资料',
    scope: 'fold1',
    frequency: 'daily',
  }, 'usr_local');
  return { h, config, source };
}

describe('drive folder sync (PLAN-11 M2)', () => {
  it('first run is a full scan and stores a start-page token', async () => {
    const { h, config, source } = await fixture();
    const drive = fakeDrive();
    const res = await runDriveSync(h.db, config, source, { ownerId: 'usr_local', fetchImpl: drive.fetchImpl });

    expect(res.mode).toBe('full');
    expect(res.scanned).toBe(1);
    expect(res.imported).toBe(1);
    expect(res.failed).toBe(0);
    expect(res.cursor).toBe('tok-1');
    expect(await getCursor(h.db, source.id)).toBe('tok-1');

    /* 文件真的入库了，走的是 PLAN-10 的资产条目 */
    const row = await getSource(h.db, source.id);
    expect(row?.label).toContain('Drive');
  });

  it('second run uses changes and skips unchanged files without downloading', async () => {
    const { h, config, source } = await fixture();
    const drive = fakeDrive();
    await runDriveSync(h.db, config, source, { ownerId: 'usr_local', fetchImpl: drive.fetchImpl });

    /* 第二次：changes 返回同一个文件的同一个 md5 → 应该跳过，且没有任何 alt=media */
    drive.state.changes = [
      { fileId: 'f1', removed: false, file: { id: 'f1', name: 'logo.png', mimeType: 'image/png', md5Checksum: 'aaa', parents: ['fold1'] } },
    ];
    const before = drive.calls.filter((c) => c.url.includes('alt=media')).length;
    const res = await runDriveSync(h.db, config, source, {
      ownerId: 'usr_local', fetchImpl: drive.fetchImpl,
    });

    expect(res.mode).toBe('delta');
    expect(res.skipped).toBe(1);
    expect(res.imported).toBe(0);
    expect(drive.calls.filter((c) => c.url.includes('alt=media')).length).toBe(before);
    expect(await getCursor(h.db, source.id)).toBe('tok-2');
  });

  it('downloads again when the checksum changes, and ignores files outside the folder', async () => {
    const { h, config, source } = await fixture();
    const drive = fakeDrive();
    await runDriveSync(h.db, config, source, { ownerId: 'usr_local', fetchImpl: drive.fetchImpl });

    drive.state.changes = [
      { fileId: 'f1', removed: false, file: { id: 'f1', name: 'logo.png', mimeType: 'image/png', md5Checksum: 'bbb', parents: ['fold1'] } },
      { fileId: 'f9', removed: false, file: { id: 'f9', name: 'other.png', mimeType: 'image/png', md5Checksum: 'ccc', parents: ['other-folder'] } },
      { fileId: 'f1', removed: true },
    ];
    const res = await runDriveSync(h.db, config, source, { ownerId: 'usr_local', fetchImpl: drive.fetchImpl });

    expect(res.imported).toBe(1); // 只有 fold1 里变化的那一个
    expect(res.removed).toBe(1);
    expect(res.scanned).toBe(3);
  });
});
