/**
 * PLAN-11 M3 · 通用连接器同步。M2 里叫 sync-drive，只认 Drive；抽了接口之后
 * 这里不再出现任何 provider 名字——加 Dropbox 没有复制一份同步逻辑。
 *
 * 两个 provider 的差异全部收敛到 `FileConnector` 的三个方法里；
 * 这里只剩下一个真实差异：Drive 的增量结果不带"属于哪个文件夹"的保证，
 * 需要按 parents 过滤；Dropbox 的 list_folder 本身就在文件夹内，不用过滤。
 */
import type { Config } from '../config.ts';
import type { Database } from '../persistence/client.ts';
import { ingestFileBatch } from '../assets/ingest.ts';
import { getOauthToken, saveOauthToken } from '../repo/oauth.ts';
import { getCursor, setCursor } from '../repo/sources.ts';
import { hasSnapshot, upsertSnapshot } from '../repo/snapshots.ts';
import type { SourceDTO } from '../../src/lib/sources.ts';
import { connectorFor } from './index.ts';
import type { ConnectorId, ConnectorFile } from './types.ts';

export type ConnectorSyncResult = {
  provider: ConnectorId;
  mode: 'full' | 'delta';
  scanned: number;
  imported: number;
  skipped: number;
  removed: number;
  failed: number;
  cursor: string;
};

const MAX_PAGES = 20; // 一页 100 条，20 页 = 2000 个变化，防跑飞

/** source.kind → 连接器 id。Drive 的 source.kind 是 'drive'，连接器叫 'google'。 */
export function providerForKind(kind: string): ConnectorId | null {
  if (kind === 'drive') return 'google';
  if (kind === 'dropbox') return 'dropbox';
  return null;
}

async function accessTokenFor(
  db: Database,
  config: Config,
  provider: ConnectorId,
  ownerId: string,
  fetchImpl?: typeof fetch,
): Promise<string> {
  const row = await getOauthToken(db, ownerId, provider);
  if (!row) throw new Error(`还没连接 ${provider}`);
  if (!row.refresh_token) return row.access_token;
  const connector = connectorFor(provider);
  if (!connector) throw new Error(`不支持的连接器：${provider}`);
  const t = await connector.refreshToken(config, row.refresh_token, fetchImpl);
  await saveOauthToken(db, ownerId, provider, t.access_token, row.refresh_token, t.scope ?? row.scope ?? undefined);
  return t.access_token;
}

export async function runConnectorSync(
  db: Database,
  config: Config,
  source: SourceDTO,
  opts: { ownerId: string; fetchImpl?: typeof fetch },
): Promise<ConnectorSyncResult> {
  const provider = providerForKind(source.kind);
  if (!provider) throw new Error(`source.kind=${source.kind} 不是连接器来源`);
  const connector = connectorFor(provider);
  if (!connector) throw new Error(`不支持的连接器：${provider}`);

  const token = await accessTokenFor(db, config, provider, opts.ownerId, opts.fetchImpl);
  const folder = source.scope.trim();
  const result: ConnectorSyncResult = {
    provider, mode: 'delta', scanned: 0, imported: 0, skipped: 0, removed: 0, failed: 0, cursor: '',
  };

  const importOne = async (file: ConnectorFile): Promise<void> => {
    const externalId = `${provider}:${file.id}`;
    if (file.version && (await hasSnapshot(db, externalId, file.version))) {
      result.skipped += 1;
      return;
    }
    try {
      const got = await connector.download(config, token, file, opts.fetchImpl);
      const ingested = await ingestFileBatch(
        db,
        config,
        [{ field: 'files', filename: got.name, mime: got.mime || file.mime, bytes: got.bytes }],
        { ownerId: opts.ownerId },
      );
      if (ingested.items.length === 0) {
        result.failed += 1;
        return;
      }
      await upsertSnapshot(db, source.id, {
        externalId,
        url: '',
        title: got.name,
        contentText: String(ingested.items[0].id),
        description: `${provider} sync · ${got.mime || file.mime || 'unknown'}`,
        rawHash: file.version || externalId,
        metadata: { remoteId: file.id, parent: folder },
      });
      result.imported += 1;
    } catch {
      result.failed += 1;
    }
  };

  const cursor = await getCursor(db, source.id);
  if (!cursor) {
    /* 首次全量：游标只记"从此刻起"，旧文件必须先扫一遍，否则永远进不来。 */
    result.mode = 'full';
    let pageToken: string | undefined;
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const pageResult = await connector.list(config, token, {
        ...(folder ? { folder } : {}),
        ...(pageToken ? { pageToken } : {}),
      }, opts.fetchImpl);
      result.scanned += pageResult.files.length;
      for (const file of pageResult.files) await importOne(file);
      pageToken = pageResult.nextPageToken;
      if (!pageToken) break;
    }
    result.cursor = await connector.startCursor(config, token, folder, opts.fetchImpl);
  } else {
    const pageToken = cursor;
    /* Drive 的增量结果要靠 parents 判断是否在目标文件夹；Dropbox 的 continue 已经在文件夹内。 */
    const needParentFilter = provider === 'google' && folder !== '';
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const pageResult = await connector.listChanges(config, token, pageToken, opts.fetchImpl);
      result.scanned += pageResult.changes.length;
      for (const change of pageResult.changes) {
        if (change.removed) {
          result.removed += 1;
          continue;
        }
        if (!change.file) continue;
        if (needParentFilter && !(change.file.parents ?? []).includes(folder)) continue;
        await importOne(change.file);
      }
      if (pageResult.nextCursor) {
        result.cursor = pageResult.nextCursor;
        break;
      }
      if (pageResult.changes.length === 0) break;
      /* 没有 nextCursor 说明这一批是最后一页，游标保持不变（下次重放是幂等的）。 */
      break;
    }
  }

  if (result.cursor) await setCursor(db, source.id, result.cursor);
  return result;
}
