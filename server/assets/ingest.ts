/**
 * D-128 · 上传落地：字节 → BlobStore → 资产条目。
 *
 * 这一层只做三件事：判类型、存字节、建条目。派生（抽文本/缩略图/转录）由 derivations 负责，
 * 不在这里做——否则加一种处理方式就要改这个函数。
 */
import { randomUUID } from 'node:crypto';
import type { Config } from '../config.ts';
import type { Database } from '../persistence/client.ts';
import { createItem } from '../repo/items.ts';
import { addClusterMember } from '../repo/clusters.ts';
import { makeStore } from '../storage/store.ts';
import { extFor, maxBytesFor, profileFor, resolveMime, type AssetProfile } from './registry.ts';
import type { MultipartFile } from '../http-multipart.ts';

export type AssetDescriptor = {
  id: string;
  title: string;
  mime: string;
  size: number;
  class: AssetProfile['class'];
  preview: AssetProfile['preview'];
  retention: AssetProfile['retention'];
  /** 已经跑完的处理器 */
  done_processors: string[];
  /** 还没跑的（P4 之前 pdf 的 text-layer 都在这里） */
  pending_processors: string[];
  file_url: string;
  original_state: 'kept' | 'discarded';
};

export type RejectedFile = { filename: string; reason: 'unsupported_mime' | 'too_large' | 'empty' | 'store_failed'; detail?: string };

export type IngestResult = { items: AssetDescriptor[]; rejected: RejectedFile[] };

/** 文本类处理器现在就能跑：正文就是文件本身。pdf 的 text-layer 留到 P4。 */
function immediateText(profile: AssetProfile, mime: string, bytes: Buffer): string | undefined {
  if (profile.class === 'text' || profile.class === 'table') {
    if (mime.startsWith('text/') || mime === 'application/json') return bytes.toString('utf8');
  }
  return undefined;
}

export async function ingestFileBatch(
  db: Database,
  config: Config,
  files: MultipartFile[],
  opts: { clusterId?: string; ownerId: string },
): Promise<IngestResult> {
  const store = makeStore(config);
  const items: AssetDescriptor[] = [];
  const rejected: RejectedFile[] = [];

  for (const file of files) {
    const mime = resolveMime(file.mime, file.filename);
    const profile = profileFor(mime, file.filename);
    if (!profile) {
      /* 未知类型一律拒绝，不猜、不落盘。 */
      rejected.push({ filename: file.filename, reason: 'unsupported_mime', detail: mime || 'unknown' });
      continue;
    }
    if (file.bytes.length === 0) {
      rejected.push({ filename: file.filename, reason: 'empty' });
      continue;
    }
    const limit = maxBytesFor(profile, config);
    if (file.bytes.length > limit) {
      rejected.push({ filename: file.filename, reason: 'too_large', detail: `${(file.bytes.length / 1024 / 1024).toFixed(1)}MB > ${(limit / 1024 / 1024).toFixed(0)}MB` });
      continue;
    }

    const id = `raw_${randomUUID()}`;
    const ext = extFor(profile, mime);
    try {
      const blob = await store.put(`${id}.${ext}`, file.bytes, mime);
      const text = immediateText(profile, mime, file.bytes);
      const done = text === undefined ? [] : ['text-layer'];
      const pending = profile.processors.filter((p) => !done.includes(p));

      const item = await createItem(db, {
        type: 'raw.filecontent',
        title: file.filename.slice(0, 120) || `${profile.class}.${ext}`,
        domain: 'knowledge',
        origin: 'import',
        source_label: file.filename,
        fields: {
          filename: file.filename.slice(0, 200),
          storage_ref: blob.ref,
          mime_type: mime,
          file_size: String(blob.size),
          original_state: 'kept',
          ...(text === undefined ? {} : { content_text: text }),
        },
      });

      if (opts.clusterId) {
        try {
          await addClusterMember(db, opts.clusterId, item.id);
        } catch {
          /* 项目不存在/无权：文件已落盘，条目仍在，不因挂载失败而回滚上传 */
        }
      }

      items.push({
        id: item.id,
        title: item.title,
        mime,
        size: blob.size,
        class: profile.class,
        preview: profile.preview,
        retention: profile.retention,
        done_processors: done,
        pending_processors: pending,
        file_url: `/api/items/${item.id}/file`,
        original_state: 'kept',
      });
    } catch (e) {
      rejected.push({ filename: file.filename, reason: 'store_failed', detail: e instanceof Error ? e.message.slice(0, 80) : 'unknown' });
    }
  }

  return { items, rejected };
}
