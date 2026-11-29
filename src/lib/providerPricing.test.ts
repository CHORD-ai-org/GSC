import { describe, expect, it } from 'vitest';
import {
  chargeCents, OFFICIAL_PRICES, priceFor, PREMIUM_RATES, ratesFor, STANDARD_RATES,
  SUBSCRIBER_RATES, usageToAc,
} from './providerPricing.ts';

describe('PRICING_PLAN v3 — AC conversion from real prices', () => {
  it('computes AC = microUSD / 1000 with cached tokens subtracted from prompt', () => {
    const row = priceFor('deepseek', 'deepseek-v4.1-flash')!;
    // 1M input (miss) × $0.15 + 100k output × $0.60 = $0.15 + $0.06 = $0.21 = 210 AC
    expect(usageToAc({ prompt_tokens: 1_000_000, completion_tokens: 100_000 }, row)).toBe(210);
    // same prompt but 900k cached → 100k miss ×0.15 + 100k out ×0.60 + 900k cached ×0.003 = $0.0777 → 78 AC
    expect(usageToAc({ prompt_tokens: 1_000_000, cached_tokens: 900_000, completion_tokens: 100_000 }, row)).toBe(78);
  });

  it('covers all three official providers and ceiling-rounds', () => {
    for (const provider of ['mimo', 'deepseek', 'zhipu']) {
      expect(OFFICIAL_PRICES[provider].length).toBeGreaterThan(0);
      expect(priceFor(provider, OFFICIAL_PRICES[provider][0].model)).not.toBeNull();
    }
    const row = priceFor('mimo', 'mimo-v2.6-flash')!;
    expect(usageToAc({ prompt_tokens: 1, completion_tokens: 0 }, row)).toBe(1); // never zero-bill
  });

  it('matches a model with a version suffix', () => {
    expect(priceFor('deepseek', 'deepseek-v4.1-flash-20261128')?.model).toBe('deepseek-v4.1-flash');
  });
});

describe('v4 usage rates — subscribers pay less', () => {
  it('selects rates by plan', () => {
    expect(ratesFor(null)).toEqual(STANDARD_RATES);
    expect(ratesFor('free')).toEqual(STANDARD_RATES);
    expect(ratesFor('pro')).toEqual(SUBSCRIBER_RATES);
    expect(ratesFor('max')).toEqual(PREMIUM_RATES);
    expect(ratesFor('business')).toEqual(PREMIUM_RATES);
  });

  it('charges discounted cents for subscribers', () => {
    expect(chargeCents('bt', 1_000_000_000, STANDARD_RATES)).toBe(100);
    expect(chargeCents('bt', 1_000_000_000, SUBSCRIBER_RATES)).toBe(50);
    expect(chargeCents('ac', 1_000, STANDARD_RATES)).toBe(300);
    expect(chargeCents('ac', 1_000, SUBSCRIBER_RATES)).toBe(200);
    expect(chargeCents('ac', 1_000, PREMIUM_RATES)).toBe(150);
  });
});
