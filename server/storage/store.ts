/**
 * D-128 · BlobStore 门面。**换存储后端只加一个实现类**，调用方不动。
 *
 * 现在只有 LocalDisk（D-013：原文件在 data/files/<id>.<ext>，DB 存相对 ref）。
 * 将来上 S3/R2：加 `S3Store implements BlobStore`，在 makeStore 里加一个 case。
 */
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { Config } from '../config.ts';

export type BlobRef = { ref: string; size: number; mime: string };

export interface BlobStore {
  put(key: string, bytes: Buffer, mime: string): Promise<BlobRef>;
  get(ref: string): Promise<{ bytes: Buffer; mime: string }>;
  remove(ref: string): Promise<void>;
  exists(ref: string): Promise<boolean>;
}

/**
 * 本地磁盘实现。
 * key 只用 `id.ext`，**绝不使用用户文件名**——中文名、`../`、`.php` 都在这里被排除。
 */
class LocalDiskStore implements BlobStore {
  private readonly dir: string;

  constructor(dir: string) {
    this.dir = dir;
  }

  /** ref → 绝对路径。只取 basename，防止 ref 里塞路径穿越。 */
  private absolute(ref: string): string {
    const base = ref.split(/[/\\]/).pop() ?? '';
    return join(this.dir, base);
  }

  async put(key: string, bytes: Buffer, mime: string): Promise<BlobRef> {
    const base = key.split(/[/\\]/).pop() ?? '';
    if (!base) throw new Error('blob_key_required');
    const absolute = join(this.dir, base);
    await mkdir(dirname(absolute), { recursive: true });
    await writeFile(absolute, bytes);
    return { ref: `data/files/${base}`, size: bytes.length, mime };
  }

  async get(ref: string): Promise<{ bytes: Buffer; mime: string }> {
    const bytes = await readFile(this.absolute(ref));
    return { bytes, mime: '' };
  }

  async remove(ref: string): Promise<void> {
    try {
      await rm(this.absolute(ref));
    } catch (e) {
      /* 已经不在了就是成功：丢弃是幂等操作。 */
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
    }
  }

  async exists(ref: string): Promise<boolean> {
    try {
      await stat(this.absolute(ref));
      return true;
    } catch {
      return false;
    }
  }
}

export function makeStore(config: Config): BlobStore {
  const backend = process.env.GSC_BLOB_BACKEND ?? 'local';
  if (backend === 'local') return new LocalDiskStore(config.storageDir);
  /* 明确失败，不静默降级——存储后端配错时宁可启动就报，也不要悄悄写到本地。 */
  throw new Error(`blob backend "${backend}" 未实现（目前只支持 local）`);
}
