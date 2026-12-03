/**
 * D-128 · 资产类型注册表。**加一种新文件类型只改这里**——路由、存储、UI 都不该出现 mime 判断。
 *
 * 一个 profile 决定五件事：归哪一类、落盘用什么扩展名、多大算超限、详情页怎么预览、
 * 上传后要跑哪些派生、原件留不留。
 */
import type { Config } from '../config.ts';

export type AssetClass = 'image' | 'document' | 'text' | 'table' | 'audio' | 'video' | 'archive' | 'other';

export type ProcessorId = 'text-layer' | 'ocr' | 'thumbnail' | 'transcribe' | 'table-parse';

export type AssetProfile = {
  class: AssetClass;
  /** 命中即用；返回 false 继续试下一个 profile。空 mime 时用 filename 兜底判断。 */
  match: (mime: string, filename: string) => boolean;
  /** 落盘扩展名，**不从用户文件名取**（防 .php / 路径穿越）。 */
  ext: string;
  maxBytes: number;
  preview: 'image' | 'text' | 'none';
  /** 派生管线；空数组 = 纯资产，不做任何加工。 */
  processors: ProcessorId[];
  /** keep = 原件永远保留；derive-then-discard = 派生完成且满足条件后可丢（见 decideRetention）。 */
  retention: 'keep' | 'derive-then-discard';
};

const KB = 1024;
const MB = 1024 * KB;

/** 浏览器偶尔给空 mime，按扩展名兜底。只列白名单内认识的类型。 */
const MIME_BY_EXT: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  avif: 'image/avif',
  pdf: 'application/pdf',
  md: 'text/markdown',
  markdown: 'text/markdown',
  txt: 'text/plain',
  json: 'application/json',
  csv: 'text/csv',
};

export function resolveMime(mime: string, filename: string): string {
  const clean = (mime ?? '').split(';')[0].trim().toLowerCase();
  if (clean && clean !== 'application/octet-stream') return clean;
  const ext = filename.toLowerCase().split('.').pop() ?? '';
  return MIME_BY_EXT[ext] ?? '';
}

const IMAGE_MIMES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml', 'image/avif'];
const TEXT_MIMES = ['text/plain', 'text/markdown', 'application/json'];

export const PROFILES: AssetProfile[] = [
  {
    /* 视觉资产：原件是全部价值，永不丢弃；不跑派生（切图只会产垃圾条目）。 */
    class: 'image',
    match: (mime) => IMAGE_MIMES.includes(mime),
    ext: 'png',
    maxBytes: 20 * MB,
    preview: 'image',
    processors: [],
    retention: 'keep',
  },
  {
    /* pdf：原件要留（版式本身是信息），同时抽文本层供搜索与引用。 */
    class: 'document',
    match: (mime) => mime === 'application/pdf',
    ext: 'pdf',
    maxBytes: 40 * MB,
    preview: 'none',
    processors: ['text-layer'],
    retention: 'keep',
  },
  {
    /* 纯文本/JSON：派生正文就是它本身，原件可在派生后释放。 */
    class: 'text',
    match: (mime) => TEXT_MIMES.includes(mime),
    ext: 'txt',
    maxBytes: 5 * MB,
    preview: 'text',
    processors: ['text-layer'],
    retention: 'derive-then-discard',
  },
  {
    class: 'table',
    match: (mime) => mime === 'text/csv',
    ext: 'csv',
    maxBytes: 10 * MB,
    preview: 'text',
    processors: ['text-layer'],
    retention: 'derive-then-discard',
  },
];

export function profileFor(mime: string, filename: string): AssetProfile | null {
  const resolved = resolveMime(mime, filename);
  if (!resolved) return null;
  return PROFILES.find((p) => p.match(resolved, filename)) ?? null;
}

/** 落盘用的扩展名：由 profile 决定，与用户文件名无关。 */
export function extFor(profile: AssetProfile, mime: string): string {
  /* 图片按实际 mime 取扩展名，避免 png 内容存成 .png 但 mime 是 jpeg 的错配。 */
  if (profile.class === 'image') {
    const byMime: Record<string, string> = {
      'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp',
      'image/gif': 'gif', 'image/svg+xml': 'svg', 'image/avif': 'avif',
    };
    return byMime[mime] ?? profile.ext;
  }
  return profile.ext;
}

/** 为了让测试能构造小上限，允许 config 覆盖（GSC_ASSET_MAX_MB）。 */
export function maxBytesFor(profile: AssetProfile, _config?: Config): number {
  const override = Number(process.env.GSC_ASSET_MAX_MB ?? '');
  if (Number.isFinite(override) && override > 0) return override * MB;
  return profile.maxBytes;
}
