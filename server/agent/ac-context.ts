/**
 * A2 — request-scoped AC metering context.
 *
 * chatComplete() is called from 9 places (plus repair retries). Wiring each
 * call site by hand would drift. Instead the router sets one context per
 * request and chatComplete() fires one observer after a successful call.
 * Browser sessions (DEFAULT_USER_ID) and the LLM health probe are explicitly
 * non-billable (PRICING_PLAN §1: only agent work is billed).
 *
 * The observer never throws into the LLM path: a ledger write failure is
 * logged and reported as 'ac_meter_failed', never surfaced to the user.
 */
import { AsyncLocalStorage } from 'node:async_hooks';
import { log } from '../log.ts';
import { recordAcUsage } from '../payments/ac.ts';
import type { LlmResult } from './llm.ts';

export type AcContext = {
  db: Parameters<typeof recordAcUsage>[0];
  userId: string;
  /** health probe / browser session: no AC write */
  skip?: boolean;
};

const storage = new AsyncLocalStorage<AcContext>();

export function withAcContext<T>(ctx: AcContext, fn: () => Promise<T>): Promise<T> {
  return storage.run(ctx, fn);
}

export function getAcContext(): AcContext | undefined {
  return storage.getStore();
}

/** Called by chatComplete after a successful call. Never throws. */
export async function observeAcUsage(result: LlmResult): Promise<void> {
  const ctx = storage.getStore();
  if (!ctx || ctx.skip || !result.usage) return;
  try {
    await recordAcUsage(ctx.db, ctx.userId, result);
  } catch (e) {
    log('error', 'ac_meter_failed', {
      userId: ctx.userId,
      model: result.model,
      message: e instanceof Error ? e.message : 'unknown',
    });
  }
}
