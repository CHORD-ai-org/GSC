/**
 * PLAN-11 M1 · Google Drive 只读客户端。**替换掉 `intel/adapters` 里那个假实现**：
 * 那个版本把 `/files` 返回的元数据当正文，文件从未下载。
 *
 * 这里只做两件事：列文件、下载字节。下载到的字节交给 `assets/ingest.ts`（PLAN-10），
 * 与本地上传同一条入库路径——云盘的 png 和拖拽的 png 在库里长得一样。
 */
import type { Config } from '../config.ts';

const API = 'https://www.googleapis.com/drive/v3';
const FOLDER_MIME = 'application/vnd.google-apps.folder';
const GOOGLE_NATIVE = 'application/vnd.google-apps.';

/** Google 原生文档不能 alt=media，只能 export 成文本类格式。 */
const EXPORT_AS: Record<string, string> = {
  'application/vnd.google-apps.document': 'text/plain',
  'application/vnd.google-apps.spreadsheet': 'text/csv',
  'application/vnd.google-apps.presentation': 'text/plain',
};

export type DriveFile = {
  id: string;
  name: string;
  mimeType: string;
  size?: number;
  modifiedTime?: string;
  /** 二进制文件才有；Google 原生文档为空（用 modifiedTime 代替）。 */
  md5Checksum?: string;
  parents?: string[];
};

export type DriveListResult = { files: DriveFile[]; nextPageToken?: string };

export class DriveError extends Error {
  readonly code: 'http' | 'unsupported_type' | 'bad_response';

  constructor(code: 'http' | 'unsupported_type' | 'bad_response', message: string) {
    super(message);
    this.code = code;
  }
}

/**
 * 列文件。默认排除文件夹与回收站；`q` 可再叠加（Drive 查询语法）。
 * 只取需要的 fields——Drive 返回的元数据很大，不加限制一次能到几 MB。
 */
export async function listFiles(
  _config: Config,
  accessToken: string,
  opts: { q?: string; pageToken?: string; pageSize?: number; folderId?: string } = {},
  fetchImpl: typeof fetch = fetch,
): Promise<DriveListResult> {
  const clauses = [`trashed = false`, `mimeType != '${FOLDER_MIME}'`];
  if (opts.folderId) clauses.push(`'${opts.folderId}' in parents`);
  if (opts.q?.trim()) clauses.push(`(${opts.q.trim()})`);

  const params = new URLSearchParams({
    q: clauses.join(' and '),
    /* md5Checksum：增量同步靠它判断"变没变"，不用下载整份文件（PLAN-11 M2）。 */
    fields: 'nextPageToken,files(id,name,mimeType,size,modifiedTime,md5Checksum,parents)',
    pageSize: String(Math.min(Math.max(opts.pageSize ?? 50, 1), 100)),
    orderBy: 'modifiedTime desc',
  });
  if (opts.pageToken) params.set('pageToken', opts.pageToken);

  const res = await fetchImpl(`${API}/files?${params.toString()}`, {
    headers: { authorization: `Bearer ${accessToken}`, accept: 'application/json' },
  });
  if (!res.ok) {
    const msg = await res.text().catch(() => '');
    throw new DriveError('http', `Drive files.list HTTP ${res.status}: ${msg.slice(0, 160)}`);
  }
  const body = (await res.json()) as { files?: unknown[]; nextPageToken?: string };
  const files = (body.files ?? [])
    .map((row) => {
      const r = row as Record<string, unknown>;
      if (typeof r.id !== 'string' || typeof r.name !== 'string') return null;
      return {
        id: r.id,
        name: r.name,
        mimeType: String(r.mimeType ?? 'application/octet-stream'),
        ...(r.size !== undefined ? { size: Number(r.size) } : {}),
        ...(typeof r.modifiedTime === 'string' ? { modifiedTime: r.modifiedTime } : {}),
        ...(typeof r.md5Checksum === 'string' ? { md5Checksum: r.md5Checksum } : {}),
        ...(Array.isArray(r.parents) ? { parents: r.parents.filter((p): p is string => typeof p === 'string') } : {}),
      } satisfies DriveFile;
    })
    .filter((f): f is DriveFile => f !== null);
  return { files, ...(body.nextPageToken ? { nextPageToken: body.nextPageToken } : {}) };
}

export type DriveDownload = { name: string; mime: string; bytes: Buffer };

/**
 * 下载文件字节。Google 原生文档（Docs/Sheets/Slides）走 export；
 * 其余走 `alt=media`。两者都返回原始字节，不做任何解码——解码是 PLAN-10 的 registry 的事。
 */
export async function downloadFile(
  _config: Config,
  accessToken: string,
  file: { id: string; name: string; mimeType: string },
  fetchImpl: typeof fetch = fetch,
): Promise<DriveDownload> {
  const isNative = file.mimeType.startsWith(GOOGLE_NATIVE);
  if (isNative && !EXPORT_AS[file.mimeType]) {
    throw new DriveError('unsupported_type', `不支持导出该 Google 类型：${file.mimeType}`);
  }
  const url = isNative
    ? `${API}/files/${encodeURIComponent(file.id)}/export?mimeType=${encodeURIComponent(EXPORT_AS[file.mimeType])}`
    : `${API}/files/${encodeURIComponent(file.id)}?alt=media`;

  const res = await fetchImpl(url, { headers: { authorization: `Bearer ${accessToken}` } });
  if (!res.ok) {
    const msg = await res.text().catch(() => '');
    throw new DriveError('http', `Drive 下载 HTTP ${res.status}: ${msg.slice(0, 160)}`);
  }
  const bytes = Buffer.from(await res.arrayBuffer());
  const mime = isNative ? EXPORT_AS[file.mimeType] : file.mimeType || 'application/octet-stream';
  /* 原生文档导出后扩展名要跟着变，否则 registry 会按 .gdoc 判类型失败 */
  const name = isNative ? `${file.name}.${mime === 'text/csv' ? 'csv' : 'txt'}` : file.name;
  return { name, mime, bytes };
}

/* ---------------- 增量：changes API（PLAN-11 M2） ---------------- */

export type DriveChange = { fileId: string; removed: boolean; file?: DriveFile };

/** 增量游标的起点：拿到它之后的所有变化都能按顺序取到。 */
export async function getStartPageToken(accessToken: string, fetchImpl: typeof fetch = fetch): Promise<string> {
  const res = await fetchImpl(`${API}/changes/startPageToken`, {
    headers: { authorization: `Bearer ${accessToken}`, accept: 'application/json' },
  });
  if (!res.ok) {
    const msg = await res.text().catch(() => '');
    throw new DriveError('http', `Drive startPageToken HTTP ${res.status}: ${msg.slice(0, 120)}`);
  }
  const body = (await res.json()) as { startPageToken?: string };
  if (!body.startPageToken) throw new DriveError('bad_response', 'startPageToken 缺失');
  return body.startPageToken;
}

/**
 * 拉一批变化。Drive 一页可能只有几百条，调用方要跟着 `nextPageToken` 翻到
 * `newStartPageToken` 出现为止——拿到它才算追平。
 */
export async function listChanges(
  accessToken: string,
  pageToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ changes: DriveChange[]; nextPageToken?: string; newStartPageToken?: string }> {
  const params = new URLSearchParams({
    pageToken,
    pageSize: '100',
    includeRemoved: 'true',
    fields: 'nextPageToken,newStartPageToken,changes(fileId,removed,file(id,name,mimeType,size,modifiedTime,md5Checksum,parents))',
  });
  const res = await fetchImpl(`${API}/changes?${params.toString()}`, {
    headers: { authorization: `Bearer ${accessToken}`, accept: 'application/json' },
  });
  if (!res.ok) {
    const msg = await res.text().catch(() => '');
    throw new DriveError('http', `Drive changes HTTP ${res.status}: ${msg.slice(0, 120)}`);
  }
  const body = (await res.json()) as {
    changes?: { fileId?: string; removed?: boolean; file?: Record<string, unknown> }[];
    nextPageToken?: string;
    newStartPageToken?: string;
  };
  const changes: DriveChange[] = [];
  for (const row of body.changes ?? []) {
    if (typeof row.fileId !== 'string') continue;
    const f = row.file;
    const file: DriveFile | undefined = f && typeof f.id === 'string' && typeof f.name === 'string'
      ? {
          id: f.id,
          name: f.name,
          mimeType: String(f.mimeType ?? 'application/octet-stream'),
          ...(f.size !== undefined ? { size: Number(f.size) } : {}),
          ...(typeof f.modifiedTime === 'string' ? { modifiedTime: f.modifiedTime } : {}),
          ...(typeof f.md5Checksum === 'string' ? { md5Checksum: f.md5Checksum } : {}),
          ...(Array.isArray(f.parents) ? { parents: f.parents.filter((p): p is string => typeof p === 'string') } : {}),
        }
      : undefined;
    changes.push({ fileId: row.fileId, removed: row.removed === true, ...(file ? { file } : {}) });
  }
  return {
    changes,
    ...(body.nextPageToken ? { nextPageToken: body.nextPageToken } : {}),
    ...(body.newStartPageToken ? { newStartPageToken: body.newStartPageToken } : {}),
  };
}
