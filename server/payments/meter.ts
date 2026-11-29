/**
 * PAYMENT_SYSTEM_PLAN batch C — BT metering.
 * Counts agent-facing request/response bytes only. Browser reads are free.
 * Wired as a lightweight response hook in the router (no body buffering).
 */
import type { ServerResponse, IncomingMessage } from 'node:http';
import type { Database } from '../persistence/client.ts';
import { appendUsage } from '../repo/payments.ts';

const METERED_GET = /^\/api\/(items|search)(\/|\?|$)/;
const METERED_WRITE = /^\/api\/ingest\//;

export function shouldMeter(path: string, method: string, isAgent: boolean): boolean {
  if (!isAgent) return false; // browser user-token reads are free
  if (method === 'GET' || method === 'HEAD') return METERED_GET.test(path);
  /* 写请求只计 ingest 的传输体。此前这里也测 METERED_GET，导致 POST /api/items
     （用户手动建条目）被当成读取计量——语义上它既不是 agent 传输，也不该占 BT。 */
  return METERED_WRITE.test(path);
}

/** Attach a one-shot write that records response bytes when the response finishes. */
export function meterResponse(
  res: ServerResponse,
  input: { db: Database; userId: string; requestId: string; requestBytes: number },
): void {
  let done = false;
  res.once('finish', () => {
    if (done) return;
    done = true;
    const bytes = input.requestBytes + (Number(res.getHeader('content-length')) || 0);
    if (bytes > 0) {
      void appendUsage(input.db, {
        userId: input.userId, kind: 'bt', amount: bytes, requestId: input.requestId,
      }).catch(() => { /* metering must never break a request */ });
    }
  });
}

export function requestBytes(req: IncomingMessage): number {
  const n = Number(req.headers['content-length']);
  return Number.isFinite(n) && n > 0 ? n : 0;
}
