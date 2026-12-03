import { Readable } from 'node:stream';
import type { IncomingMessage } from 'node:http';
import { describe, expect, it } from 'vitest';
import { MultipartError, boundaryOf, readMultipart } from './http-multipart.ts';

/** 构造真实 multipart body（含二进制与中文文件名）。 */
function buildBody(boundary: string, parts: { name: string; filename?: string; mime?: string; bytes: Buffer }[]): Buffer {
  const chunks: Buffer[] = [];
  for (const p of parts) {
    const disp = `Content-Disposition: form-data; name="${p.name}"${p.filename ? `; filename="${p.filename}"` : ''}`;
    const head = [`--${boundary}`, disp];
    if (p.mime) head.push(`Content-Type: ${p.mime}`);
    chunks.push(Buffer.from(`${head.join('\r\n')}\r\n\r\n`, 'utf8'), p.bytes, Buffer.from('\r\n', 'utf8'));
  }
  chunks.push(Buffer.from(`--${boundary}--\r\n`, 'utf8'));
  return Buffer.concat(chunks);
}

function reqOf(body: Buffer, contentType: string): IncomingMessage {
  const req = Readable.from([body]) as IncomingMessage;
  Object.assign(req, { headers: { 'content-type': contentType } });
  return req;
}

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0xff, 0x00, 0x01]);

describe('multipart parsing (D-128)', () => {
  it('parses a binary file byte-for-byte', async () => {
    const boundary = '----gsc';
    const body = buildBody(boundary, [{ name: 'files', filename: 'logo.png', mime: 'image/png', bytes: PNG }]);
    const out = await readMultipart(reqOf(body, `multipart/form-data; boundary=${boundary}`), { maxBytes: 1e6 });
    expect(out.files).toHaveLength(1);
    expect(out.files[0].filename).toBe('logo.png');
    expect(out.files[0].mime).toBe('image/png');
    expect(out.files[0].bytes.equals(PNG)).toBe(true);
  });

  it('parses multiple files plus text fields, keeping utf8 filenames', async () => {
    const boundary = 'xYz';
    const body = buildBody(boundary, [
      { name: 'cluster_id', bytes: Buffer.from('clu_1', 'utf8') },
      { name: 'files', filename: '访谈记录.md', mime: 'text/markdown', bytes: Buffer.from('# 标题\n正文', 'utf8') },
      { name: 'files', filename: 'b.png', mime: 'image/png', bytes: PNG },
    ]);
    const out = await readMultipart(reqOf(body, `multipart/form-data; boundary="${boundary}"`), { maxBytes: 1e6 });
    expect(out.fields.cluster_id).toBe('clu_1');
    expect(out.files).toHaveLength(2);
    expect(out.files[0].filename).toBe('访谈记录.md');
    expect(out.files[0].bytes.toString('utf8')).toBe('# 标题\n正文');
  });

  it('rejects oversized bodies while reading, not after', async () => {
    const boundary = 'b';
    const body = buildBody(boundary, [{ name: 'files', filename: 'big.png', mime: 'image/png', bytes: Buffer.alloc(4096) }]);
    await expect(
      readMultipart(reqOf(body, `multipart/form-data; boundary=${boundary}`), { maxBytes: 1024 }),
    ).rejects.toMatchObject({ code: 'payload_too_large' });
  });

  it('rejects non-multipart requests and missing boundaries', async () => {
    await expect(readMultipart(reqOf(Buffer.from('{}'), 'application/json'), { maxBytes: 1e6 })).rejects.toBeInstanceOf(MultipartError);
    expect(boundaryOf('multipart/form-data; boundary="a b"')).toBe('a b');
    expect(boundaryOf('text/plain')).toBeNull();
  });

  it('caps the number of files', async () => {
    const boundary = 'c';
    const body = buildBody(boundary, [
      { name: 'files', filename: '1.png', mime: 'image/png', bytes: PNG },
      { name: 'files', filename: '2.png', mime: 'image/png', bytes: PNG },
    ]);
    await expect(
      readMultipart(reqOf(body, `multipart/form-data; boundary=${boundary}`), { maxBytes: 1e6, maxFiles: 1 }),
    ).rejects.toMatchObject({ code: 'too_many_files' });
  });
});
