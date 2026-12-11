/**
 * PAYMENT_SYSTEM_PLAN batch C — record AI Credit for a billable LLM call.
 * Wire as the optional 4th arg of chatComplete() in agent workflows.
 */
import type { Database } from '../persistence/client.ts';
import type { LlmResult } from '../agent/llm.ts';
import { detectProvider } from '../../src/lib/providers.ts';
import { priceFor, usageToAc } from '../../src/lib/providerPricing.ts';
import { appendUsage } from '../repo/payments.ts';
import { log } from '../log.ts';

export async function recordAcUsage(
  db: Database,
  userId: string,
  result: LlmResult,
  requestId?: string,
): Promise<number> {
  if (!result.usage) return 0;
  const provider = detectProvider(result.model) ?? 'mimo';
  const row = priceFor(provider, result.model);
  if (!row) {
    /* 不猜单价是刻意的（猜错会算错账），但**绝不能静默**：
       价格表里没有的模型名会让这个用户的所有调用都白用，且运营侧完全看不见。
       留一条 warn，让「有调用但没计价」可被发现；补价目见 src/lib/providerPricing.ts。 */
    log('warn', 'ac.unknown_model', {
      model: result.model,
      provider,
      prompt_tokens: result.usage.prompt_tokens,
      completion_tokens: result.usage.completion_tokens,
    });
    return 0;
  }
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
