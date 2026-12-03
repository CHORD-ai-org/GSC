/**
 * D-128 · multipart/form-data 解析（手写，不引 busboy）。
 *
 * 场景窄：一次最多 20 个文件 + 少量文本字段，没有流式落盘需求（有 20/40MB 上限）。
 * 手写的好处是可测、无新依赖（AGENTS §7：加依赖须记录理由）。
 * 将来要 GB 级流式上传再引库，并在此处留接口。
 */
import type { IncomingMessage } from 'node:http';

export type MultipartFile = { field: string; filename: string; mime: string; bytes: Buffer };
export type MultipartBody = { fields: Record<string, string>; files: MultipartFile[] };

/* 注意：Node 的类型剥离（strip-only）不支持构造器参数属性，字段必须显式赋值。 */
export type MultipartErrorCode = 'payload_too_large' | 'not_multipart' | 'malformed' | 'too_many_files';

export class MultipartError extends Error {
  readonly code: MultipartErrorCode;

  constructor(code: MultipartErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

const CRLF = Buffer.from('\r\n');

/** 从 Content-Type 头里取 boundary。 */
export function boundaryOf(contentType: string | undefined): string | null {
  if (!contentType) return null;
  const m = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType);
  const raw = (m?.[1] ?? m?.[2] ?? '').trim();
  return raw || null;
}

function parseHeaders(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split('\r\n')) {
    const idx = line.indexOf(':');
    if (idx <= 0) continue;
    out[line.slice(0, idx).trim().toLowerCase()] = line.slice(idx + 1).trim();
  }
  return out;
}

function dispositionOf(value: string): { field: string; filename?: string } {
  const field = /name="([^"]*)"/i.exec(value)?.[1] ?? '';
  const filename = /filename="([^"]*)"/i.exec(value)?.[1];
  return filename === undefined ? { field } : { field, filename };
}

/**
 * 读完整 body 再解析。`maxBytes` 边读边算，超限立即抛——**不等读完再判**，
 * 否则一个 2GB 的请求会把内存吃光才发现超限。
 */
export async function readMultipart(
  req: IncomingMessage,
  opts: { maxBytes: number; maxFiles?: number },
): Promise<MultipartBody> {
  const boundary = boundaryOf(req.headers['content-type']);
  if (!boundary) throw new MultipartError('not_multipart', '需要 multipart/form-data 请求');

  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as string);
    total += buf.length;
    if (total > opts.maxBytes) {
      throw new MultipartError('payload_too_large', `请求体超过 ${Math.round(opts.maxBytes / 1024 / 1024)}MB`);
    }
    chunks.push(buf);
  }
  const body = Buffer.concat(chunks, total);

  const delimiter = Buffer.from(`--${boundary}`);
  const files: MultipartFile[] = [];
  const fields: Record<string, string> = {};
  const maxFiles = opts.maxFiles ?? 20;

  let cursor = body.indexOf(delimiter);
  if (cursor < 0) throw new MultipartError('malformed', '缺少 boundary 分隔符');

  while (cursor >= 0) {
    let start = cursor + delimiter.length;
    /* 结尾是 `--`（可能后跟 CRLF）：结束 */
    if (body.slice(start, start + 2).toString() === '--') break;
    if (body.slice(start, start + 2).equals(CRLF)) start += 2;

    const headerEnd = body.indexOf(Buffer.from('\r\n\r\n'), start);
    if (headerEnd < 0) throw new MultipartError('malformed', '分段缺少头部结束标记');
    const headers = parseHeaders(body.slice(start, headerEnd).toString('utf8'));

    const next = body.indexOf(delimiter, headerEnd + 4);
    /* 段体末尾有一个 CRLF 属于分隔符，不属于内容 */
    const contentEnd = next < 0 ? body.length : next - 2;
    const bytes = body.slice(headerEnd + 4, contentEnd);

    const disp = dispositionOf(headers['content-disposition'] ?? '');
    if (disp.filename !== undefined) {
      if (files.length >= maxFiles) throw new MultipartError('too_many_files', `一次最多 ${maxFiles} 个文件`);
      files.push({
        field: disp.field,
        filename: disp.filename,
        mime: (headers['content-type'] ?? '').split(';')[0].trim().toLowerCase(),
        bytes,
      });
    } else if (disp.field) {
      fields[disp.field] = bytes.toString('utf8');
    }

    if (next < 0) break;
    cursor = next;
  }

  return { fields, files };
}
