import { describe, expect, it } from 'vitest';
import { runBench } from '../bench/run.ts';
import { compareScorecards } from '../bench/compare.ts';

describe('V3.4 基准（Step 15）：mock 档 + 对比器自检', () => {
  it('mock 档：12 用例全过、总分 ≥ 90、D9 = 100', async () => {
    const card = await runBench('mock');
    expect(card.blocked).toBeUndefined();
    expect(card.cases).toHaveLength(12);
    expect(card.cases.every((c) => c.ok)).toBe(true);
    expect(card.total).not.toBeNull();
    expect(card.total!).toBeGreaterThanOrEqual(90);
    const d9 = card.dims.find((d) => d.id === 'D9');
    expect(d9?.score).toBe(100);
    const d11 = card.dims.find((d) => d.id === 'D11');
    expect(d11?.score).toBe(100);
    const d12 = card.dims.find((d) => d.id === 'D12');
    expect(d12?.score).toBe(100);
    const d6 = card.dims.find((d) => d.id === 'D6');
    expect(d6?.score).toBeNull(); // mock 不计延迟
  }, 60_000);

  it('对比器：任一维下降即红；容差内不红', async () => {
    const card = await runBench('mock');
    const tampered = structuredClone(card);
    tampered.total = (card.total ?? 100) - 10;
    tampered.dims[0] = { ...tampered.dims[0], score: (card.dims[0].score ?? 100) - 5 };
    const red = compareScorecards(card, tampered);
    expect(red.ok).toBe(false);
    expect(red.regressions.length).toBeGreaterThanOrEqual(1);

    const equal = compareScorecards(card, structuredClone(card));
    expect(equal.ok).toBe(true);

    const near = structuredClone(card);
    near.dims[0] = { ...near.dims[0], score: (card.dims[0].score ?? 100) - 1 };
    expect(compareScorecards(card, near, 1).ok).toBe(true); // 容差 1 内不红
  }, 60_000);

  it('llm 档无 key → blocked（不静默假分）', async () => {
    const saved = process.env.GSC_LLM_API_KEY;
    delete process.env.GSC_LLM_API_KEY;
    try {
      const card = await runBench('llm');
      expect(card.blocked).toBeTruthy();
      expect(card.total).toBeNull();
    } finally {
      if (saved !== undefined) process.env.GSC_LLM_API_KEY = saved;
    }
  }, 60_000);
});
