/**
 * PLAN-11 M3 · Dropbox 连接器。
 *
 * 与 Drive 的三处差异（这也是为什么接口值得抽）：
 *  1. 没有 mime：文件名才是类型线索 → `mime` 传空串，交给 registry 的扩展名兜底；
 *  2. 下载要**路径**（`Dropbox-API-Arg` 头），不是 id —— 所以 ConnectorFile 带 `path`；
 *  3. 增量不是 page token，而是 `list_folder` 返回的 cursor，之后一直 `continue`。
 */
import { createHash, randomBytes } from 'node:crypto';
import type { Config } from '../config.ts';
import type { ConnectorFile, FileConnector } from './types.ts';

const AUTHORIZE = 'https://www.dropbox.com/oauth2/authorize';
const TOKEN = 'https://api.dropboxapi.com/oauth2/token';
const API = 'https://api.dropboxapi.com/2';
const CONTENT = 'https://content.dropboxapi.com/2';

/** 只要读：files.metadata.read + files.content.read。不含写入/删除。 */
export const DROPBOX_SCOPES = 'files.metadata.read files.content.read';

export function dropboxConfigured(config: Config): boolean {
  return Boolean(config.dropboxAppKey && config.dropboxAppSecret);
}

export function newVerifier(): string {
  return randomBytes(48).toString('base64url');
}

type DropboxEntry = {
  '.tag'?: string;
  id?: string;
  name?: string;
  path_lower?: string;
  path_display?: string;
  rev?: string;
  size?: number;
  content_hash?: string;
};

function toConnectorFile(entry: DropboxEntry): ConnectorFile | null {
  if (entry['.tag'] !== 'file' || typeof entry.id !== 'string' || typeof entry.name !== 'string') return null;
  return {
    id: entry.id,
    name: entry.name,
    /* Dropbox 不给 mime：留空让 registry 按扩展名判断 */
    mime: '',
    /* rev 是版本；content_hash 更准但原生文档可能没有 */
    version: entry.rev || entry.content_hash || '',
    ...(typeof entry.size === 'number' ? { size: entry.size } : {}),
    ...(entry.path_display ?? entry.path_lower ? { path: String(entry.path_display ?? entry.path_lower) } : {}),
  };
}

export const dropboxConnector: FileConnector = {
  id: 'dropbox',
  configured: dropboxConfigured,

  authorizeUrl(config, redirectUri, verifier, state) {
    const challenge = createHash('sha256').update(verifier).digest('base64url');
    const q = new URLSearchParams({
      client_id: config.dropboxAppKey,
      response_type: 'code',
      redirect_uri: redirectUri,
      /* 没有它会拿不到 refresh_token，一小时后就废 */
      token_access_type: 'offline',
      scope: DROPBOX_SCOPES,
      code_challenge: challenge,
      code_challenge_method: 'S256',
      state,
    });
    return `${AUTHORIZE}?${q.toString()}`;
  },

  async exchangeCode(config, code, verifier, redirectUri, fetchImpl = fetch) {
    const res = await fetchImpl(TOKEN, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
        client_id: config.dropboxAppKey,
        client_secret: config.dropboxAppSecret,
        code_verifier: verifier,
      }),
    });
    if (!res.ok) {
      const msg = await res.text().catch(() => '');
      throw new Error(`Dropbox token HTTP ${res.status}: ${msg.slice(0, 160)}`);
    }
    const d = (await res.json()) as { access_token?: string; refresh_token?: string; scope?: string };
    if (!d.access_token) throw new Error('Dropbox token 响应缺少 access_token');
    return { access_token: d.access_token, refresh_token: d.refresh_token, scope: d.scope };
  },

  async refreshToken(config, refreshToken, fetchImpl = fetch) {
    const res = await fetchImpl(TOKEN, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
        client_id: config.dropboxAppKey,
        client_secret: config.dropboxAppSecret,
      }),
    });
    if (!res.ok) {
      const msg = await res.text().catch(() => '');
      throw new Error(`Dropbox refresh HTTP ${res.status}: ${msg.slice(0, 160)}`);
    }
    const d = (await res.json()) as { access_token?: string };
    if (!d.access_token) throw new Error('Dropbox refresh 响应缺少 access_token');
    return { access_token: d.access_token };
  },

  async list(config, accessToken, opts, fetchImpl = fetch) {
    const path = opts.folder?.trim() ? (opts.folder.startsWith('/') ? opts.folder : `/${opts.folder}`) : '';
    /* 有 pageToken 就是续页，参数形状完全不同（continue 只吃 cursor） */
    const endpoint = opts.pageToken ? `${API}/files/list_folder/continue` : `${API}/files/list_folder`;
    const body = opts.pageToken
      ? { cursor: opts.pageToken }
      : { path, recursive: true, limit: 100, include_deleted: false };
    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const msg = await res.text().catch(() => '');
      throw new Error(`Dropbox list HTTP ${res.status}: ${msg.slice(0, 160)}`);
    }
    const d = (await res.json()) as { entries?: DropboxEntry[]; cursor?: string; has_more?: boolean };
    const files = (d.entries ?? []).map(toConnectorFile).filter((f): f is ConnectorFile => f !== null);
    return { files, ...(d.has_more && d.cursor ? { nextPageToken: d.cursor } : {}) };
  },

  async download(_config, accessToken, file, fetchImpl = fetch) {
    const path = file.path ?? `/${file.name}`;
    const res = await fetchImpl(`${CONTENT}/files/download`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${accessToken}`,
        'Dropbox-API-Arg': JSON.stringify({ path }),
      },
    });
    if (!res.ok) {
      const msg = await res.text().catch(() => '');
      throw new Error(`Dropbox 下载 HTTP ${res.status}: ${msg.slice(0, 160)}`);
    }
    const bytes = Buffer.from(await res.arrayBuffer());
    return { name: file.name, mime: '', bytes };
  },

  async startCursor(_config, accessToken, folder, fetchImpl = fetch) {
    const path = folder.trim() ? (folder.startsWith('/') ? folder : `/${folder}`) : '';
    const res = await fetchImpl(`${API}/files/list_folder/get_latest_cursor`, {
      method: 'POST',
      headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
      body: JSON.stringify({ path, recursive: true, include_deleted: false }),
    });
    if (!res.ok) {
      const msg = await res.text().catch(() => '');
      throw new Error(`Dropbox cursor HTTP ${res.status}: ${msg.slice(0, 160)}`);
    }
    const d = (await res.json()) as { cursor?: string };
    if (!d.cursor) throw new Error('Dropbox cursor 响应缺少 cursor');
    return d.cursor;
  },

  async listChanges(_config, accessToken, cursor, fetchImpl = fetch) {
    const res = await fetchImpl(`${API}/files/list_folder/continue`, {
      method: 'POST',
      headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
      body: JSON.stringify({ cursor }),
    });
    if (!res.ok) {
      const msg = await res.text().catch(() => '');
      throw new Error(`Dropbox changes HTTP ${res.status}: ${msg.slice(0, 160)}`);
    }
    const d = (await res.json()) as { entries?: DropboxEntry[]; cursor?: string; has_more?: boolean };
    const changes = (d.entries ?? []).map((entry) => {
      const file = toConnectorFile(entry);
      const removed = entry['.tag'] === 'deleted';
      return { fileId: String(entry.id ?? entry.path_lower ?? ''), removed, ...(file ? { file } : {}) };
    }).filter((c) => c.fileId !== '');
    /* has_more 时把中途 cursor 当作 nextCursor 继续翻，追平后 Dropbox 仍会给一个新 cursor */
    return { changes, ...(d.cursor ? { nextCursor: d.cursor } : {}) };
  },
};
