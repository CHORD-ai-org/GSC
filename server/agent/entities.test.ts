import { describe, expect, it } from 'vitest';
import { extractEntities } from './entities.ts';

describe('G10 M4 — rule-based entity extraction', () => {
  it('finds persons, systems, concepts and decisions with provenance', () => {
    const out = extractEntities([
      { id: 'i1', title: '支付改造', text: '负责人：Ceaser。我们使用 DeepSeek 做分类。关于 webhook 幂等。方案定为 event_id 去重。' },
      { id: 'i2', title: '画像', text: '关于 webhook 幂等。决定采用乐观锁。' },
    ]);
    expect(out.some((e) => e.kind === 'person' && e.name.includes('Ceaser'))).toBe(true);
    expect(out.some((e) => e.kind === 'system' && e.name === 'DeepSeek')).toBe(true);
    expect(out.some((e) => e.kind === 'concept' && e.name.includes('webhook'))).toBe(true);
    expect(out.some((e) => e.kind === 'decision' && e.name.includes('event_id'))).toBe(true);
    expect(out.every((e) => e.itemId.length > 0)).toBe(true);
  });

  it('deduplicates within one item', () => {
    const out = extractEntities([{ id: 'i1', title: 't', text: '关于 Alpha。关于 Alpha。关于 Alpha。' }]);
    expect(out.filter((e) => e.name === 'Alpha')).toHaveLength(1);
  });
});
