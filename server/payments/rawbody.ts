import type { IncomingMessage } from 'node:http';

/** Read the exact raw bytes of a webhook request (signature verification needs the original text). */
export async function readRawBody(req: IncomingMessage, maxBytes = 1_048_576): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buf.length;
    if (size > maxBytes) throw new Error('webhook_payload_too_large');
    chunks.push(buf);
  }
  return Buffer.concat(chunks).toString('utf8');
}
