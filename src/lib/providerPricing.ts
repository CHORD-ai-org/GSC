/**
 * PRICING_PLAN v3 §2.2 — AI Credit (AC): 1 AC = $0.001 of real provider spend.
 * Prices are versioned server-side (provider_prices table); no guessing in bills.
 * Micro-USD = 1e-6 USD, so AC = microUSD / 1000 (rounded up, never underbill).
 */
export type Usage = {
  prompt_tokens?: number;
  completion_tokens?: number;
  /** Some providers report cached tokens inside prompt_tokens. */
  cached_tokens?: number;
};

export type PriceRow = {
  provider: string;
  model: string;
  /** USD per 1M tokens, in micro-USD per token. */
  inMicroUsd: number;
  outMicroUsd: number;
  cacheMicroUsd: number;
};

/** Official price tables as of 2026-11-28 (USD per 1M → micro-USD per token). */
export const OFFICIAL_PRICES: Record<string, PriceRow[]> = {
  mimo: [
    { provider: 'mimo', model: 'mimo-v2.6-flash', inMicroUsd: 0.14, outMicroUsd: 0.28, cacheMicroUsd: 0.0028 },
    { provider: 'mimo', model: 'mimo-v2.6-pro', inMicroUsd: 0.435, outMicroUsd: 0.87, cacheMicroUsd: 0.0036 },
  ],
  deepseek: [
    { provider: 'deepseek', model: 'deepseek-v4.1-flash', inMicroUsd: 0.15, outMicroUsd: 0.60, cacheMicroUsd: 0.003 },
    { provider: 'deepseek', model: 'deepseek-v4-pro', inMicroUsd: 0.66, outMicroUsd: 1.98, cacheMicroUsd: 0.022 },
  ],
  zhipu: [
    { provider: 'zhipu', model: 'glm-5.3-flash', inMicroUsd: 0.11, outMicroUsd: 0.39, cacheMicroUsd: 0.032 },
    { provider: 'zhipu', model: 'glm-5.3', inMicroUsd: 1.1, outMicroUsd: 3.9, cacheMicroUsd: 0.28 },
  ],
};

/**
 * API 响应里的「实际路由名」→ 价目表的「规范名」。
 *
 * 供应商会在响应 `model` 字段返回内部路由名，而不是你请求时用的名字：
 * DeepSeek 请求 `deepseek-chat`，响应回 `deepseek-flash`（实测）。
 * 不做归一 → `priceFor` 查不到 → 该模型的所有调用都不记账（且曾完全静默）。
 *
 * 注意：这里是**同一模型的别名归一**，不是估算价格。规范名取同族里保守的一档，
 * 宁可略高估成本，不要漏记。
 */
const MODEL_ALIASES: Record<string, string> = {
  'deepseek-flash': 'deepseek-v4.1-flash',
  'deepseek-chat': 'deepseek-v4.1-flash',
  'deepseek-reasoner': 'deepseek-v4-pro',
};

export function priceFor(provider: string, model: string, override?: PriceRow[]): PriceRow | null {
  const rows = override ?? [...OFFICIAL_PRICES[provider] ?? []];
  const name = MODEL_ALIASES[model] ?? model;
  return rows.find((r) => r.provider === provider && (r.model === name || name.startsWith(`${r.model}-`))) ?? null;
}

/** Weighted token cost in AC. Cached tokens are subtracted from prompt tokens. */
export function usageToAc(usage: Usage, row: PriceRow): number {
  const cached = Math.max(0, Math.min(usage.cached_tokens ?? 0, usage.prompt_tokens ?? 0));
  const miss = Math.max(0, (usage.prompt_tokens ?? 0) - cached);
  const out = Math.max(0, usage.completion_tokens ?? 0);
  const microUsd = miss * row.inMicroUsd + out * row.outMicroUsd + cached * row.cacheMicroUsd;
  return Math.ceil(microUsd / 1000); // 1 AC = 1000 micro-USD
}

/** Usage rate for a user: standard (no subscription) vs discounted (subscriber). */
export type UsageRates = { btPerGbCents: number; acPer1000Cents: number };
export const STANDARD_RATES: UsageRates = { btPerGbCents: 100, acPer1000Cents: 300 };
export const SUBSCRIBER_RATES: UsageRates = { btPerGbCents: 50, acPer1000Cents: 200 };
export const PREMIUM_RATES: UsageRates = { btPerGbCents: 30, acPer1000Cents: 150 };

export function ratesFor(plan: string | null): UsageRates {
  if (!plan || plan === 'free') return STANDARD_RATES;
  if (plan === 'max' || plan === 'business') return PREMIUM_RATES;
  return SUBSCRIBER_RATES;
}

export function chargeCents(kind: 'bt' | 'ac', amount: number, rates: UsageRates): number {
  if (kind === 'bt') {
    // amount is bytes; 1 GB = 1e9 bytes
    return Math.ceil((amount / 1_000_000_000) * rates.btPerGbCents);
  }
  // amount is AC units
  return Math.ceil((amount / 1000) * rates.acPer1000Cents);
}
