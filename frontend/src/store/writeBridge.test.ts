/**
 * FI-2e 单元验证：写路径的回滚语义。
 *
 * 「断网回滚」在浏览器里靠断网测，成本高且不稳定；这里把它拆成三条可断言的事实：
 *  1. 成功时不回滚、返回服务端结果；
 *  2. 失败时回滚恰好一次、上报一次错误、返回 undefined（**不抛**，否则 UI 事件处理器会炸）；
 *  3. 列表更新不修改入参（乐观改动前的快照必须还能用来还原）。
 */
import { describe, expect, it, vi } from 'vitest';
import {
  patchClusterList,
  patchItemList,
  replaceItemList,
  writeWithRollback,
} from './writeBridge.ts';
import type { Cluster, Item } from '../types/gsc';

function item(id: string, title: string): Item {
  return {
    id,
    title,
    category: 'raw',
    kind: 'document',
    domain: 'knowledge',
    sourceName: '',
    sourceType: '',
    summary: '',
    content: '',
    tags: [],
    clusterIds: [],
    fields: {},
    relations: [],
    evidenceItemIds: [],
    createdAt: '',
    lastTouchedAt: '',
    authorId: '',
  };
}

describe('writeWithRollback', () => {
  it('returns the server result and never rolls back on success', async () => {
    const rollback = vi.fn();
    const onError = vi.fn();
    const saved = item('i1', '服务端标题');

    const result = await writeWithRollback(async () => saved, { rollback, onError, label: '重命名' });

    expect(result).toBe(saved);
    expect(rollback).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
  });

  it('rolls back once and reports once when the request fails', async () => {
    const rollback = vi.fn();
    const onError = vi.fn();

    const result = await writeWithRollback(
      async () => { throw new Error('fetch failed'); },
      { rollback, onError, label: '重命名条目' },
    );

    expect(result).toBeUndefined();
    expect(rollback).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledTimes(1);
    const message = onError.mock.calls[0][0] as string;
    expect(message).toContain('重命名条目失败');
    expect(message).toContain('fetch failed');
  });

  it('works without a rollback hook (nothing to restore)', async () => {
    const onError = vi.fn();
    const result = await writeWithRollback(
      async () => { throw new Error('boom'); },
      { onError },
    );
    expect(result).toBeUndefined();
    expect(onError).toHaveBeenCalledWith('boom');
  });
});

describe('list helpers keep the previous snapshot intact', () => {
  it('patchItemList returns a new array and leaves the original untouched', () => {
    const before = [item('a', '原标题'), item('b', 'B')];
    const after = patchItemList(before, 'a', { title: '新标题' });

    expect(after).not.toBe(before);
    expect(after[0].title).toBe('新标题');
    expect(before[0].title).toBe('原标题');  // 回滚要靠这份旧值
  });

  it('replaceItemList swaps by id and inserts when missing', () => {
    const before = [item('a', 'A')];
    const swapped = replaceItemList(before, item('a', 'A2'));
    expect(swapped).toHaveLength(1);
    expect(swapped[0].title).toBe('A2');

    const inserted = replaceItemList(before, item('new', 'N'));
    expect(inserted).toHaveLength(2);
    expect(inserted[0].id).toBe('new');
  });

  it('patchClusterList updates only the target cluster', () => {
    const cluster = (id: string, name: string): Cluster => ({
      id, name, definition: '', symbol: 'default', tintHex: '', darkTintHex: '',
      members: [], itemIds: [], selectedSourceIds: [], needsRecompute: false,
      questions: [], sharedPublic: false, lastTouchedAt: '',
    });
    const before = [cluster('c1', '一号'), cluster('c2', '二号')];
    const after = patchClusterList(before, 'c2', { name: '二号改' });
    expect(after[1].name).toBe('二号改');
    expect(after[0].name).toBe('一号');
    expect(before[1].name).toBe('二号');
  });
});
