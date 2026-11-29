/**
 * PAYMENT_SYSTEM_PLAN batch C — record AI Credit for a billable LLM call.
 * Wire as the optional 4th arg of chatComplete() in agent workflows.
 */
import type { Database } from '../persistence/client.ts';
import type { LlmResult } from '../agent/llm.ts';
import { detectProvider } from '../../src/lib/providers.ts';
import { priceFor, usageToAc } from '../../src/lib/providerPricing.ts';
import { appendUsage } from '../repo/payments.ts';

export async function recordAcUsage(
  db: Database,
  userId: string,
  result: LlmResult,
  requestId?: string,
): Promise<number> {
  if (!result.usage) return 0;
  const provider = detectProvider(result.model) ?? 'mimo';
  const row = priceFor(provider, result.model);
  if (!row) return 0; // unknown model: do not guess a price
  const ac = usageToAc({
    prompt_tokens: result.usage.prompt_tokens,
    completion_tokens: result.usage.completion_tokens,
    cached_tokens: (result.usage as { cached_tokens?: number }).cached_tokens,
  }, row);
  await appendUsage(db, {
    userId, kind: 'ac', amount: ac,
    provider, model: result.model, requestId,
  });
  return ac;
}
