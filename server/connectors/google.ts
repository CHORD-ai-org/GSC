/**
 * PLAN-11 M3 · Google Drive 适配到 `FileConnector`。只是把已有的函数包一层，
 * 不引入新逻辑——Drive 的行为在 M1/M2 已经验过。
 */
import type { FileConnector } from './types.ts';
import {
  authorizeUrl as googleAuthorizeUrl,
  exchangeCode as googleExchange,
  googleConfigured,
  newVerifier as googleNewVerifier,
  refreshAccessToken as googleRefresh,
} from '../integrations/google-oauth.ts';
import { downloadFile, getStartPageToken, listChanges, listFiles } from './google-drive.ts';

export const googleConnector: FileConnector = {
  id: 'google',
  configured: googleConfigured,
  authorizeUrl: googleAuthorizeUrl,

  exchangeCode: (config, code, verifier, redirectUri, fetchImpl) =>
    googleExchange(config, code, verifier, redirectUri, fetchImpl),

  refreshToken: (config, refreshToken, fetchImpl) => googleRefresh(config, refreshToken, fetchImpl),

  async list(config, accessToken, opts, fetchImpl) {
    const result = await listFiles(config, accessToken, {
      ...(opts.q ? { q: opts.q } : {}),
      ...(opts.folder ? { folderId: opts.folder } : {}),
      ...(opts.pageToken ? { pageToken: opts.pageToken } : {}),
    }, fetchImpl);
    return {
      files: result.files.map((f) => ({
        id: f.id,
        name: f.name,
        mime: f.mimeType,
        /* Drive 原生文档没有 md5，用 modifiedTime 当版本信号 */
        version: f.md5Checksum || (f.modifiedTime ? `mt:${f.modifiedTime}` : ''),
        ...(f.size !== undefined ? { size: f.size } : {}),
        ...(f.parents ? { parents: f.parents } : {}),
      })),
      ...(result.nextPageToken ? { nextPageToken: result.nextPageToken } : {}),
    };
  },

  download: (config, accessToken, file, fetchImpl) =>
    downloadFile(config, accessToken, { id: file.id, name: file.name, mimeType: file.mime }, fetchImpl),

  startCursor: (_config, accessToken, _folder, fetchImpl) => getStartPageToken(accessToken, fetchImpl),

  async listChanges(_config, accessToken, cursor, fetchImpl) {
    const result = await listChanges(accessToken, cursor, fetchImpl);
    return {
      changes: result.changes.map((c) => ({
        fileId: c.fileId,
        removed: c.removed,
        ...(c.file ? {
          file: {
            id: c.file.id,
            name: c.file.name,
            mime: c.file.mimeType,
            version: c.file.md5Checksum || (c.file.modifiedTime ? `mt:${c.file.modifiedTime}` : ''),
            ...(c.file.size !== undefined ? { size: c.file.size } : {}),
            ...(c.file.parents ? { parents: c.file.parents } : {}),
          },
        } : {}),
      })),
      ...(result.newStartPageToken ? { nextCursor: result.newStartPageToken } : {}),
    };
  },
};

/** 只给 M1 的路由用：PKCE verifier 生成。 */
export { googleNewVerifier };
