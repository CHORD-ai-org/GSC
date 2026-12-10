/**
 * store/writeBridge.ts — 写路径的纯函数与回滚骨架（FI-2e）。
 *
 * 与 React / localStorage 解耦，便于单测：
 *   - `patchItemList` / `replaceItemList` / `patchClusterList`：不可变列表更新。
 *   - `writeWithRollback`：失败时调用一次回滚 + 上报错误，绝不吞掉异常。
 *
 * 约定：「乐观」发生在调用方（先 commit 到内存），这里只负责
 * 「发送 → 成功返回服务端实体 / 失败回滚并报错」。
 */
import type { Cluster, Item } from '../types/gsc';
import { describeDataError } from './dataBridge.ts';

export function patchItemList(items: Item[], id: string, patch: Partial<Item>): Item[] {
  return items.map((item) => (item.id === id ? { ...item, ...patch } : item));
}

/** 替换同 id 条目；不存在则插到最前（服务端新建后换掉临时条目用）。 */
export function replaceItemList(items: Item[], item: Item): Item[] {
  const found = items.some((current) => current.id === item.id);
  if (!found) return [item, ...items];
  return items.map((current) => (current.id === item.id ? item : current));
}

export function removeItemFromList(items: Item[], id: string): Item[] {
  return items.filter((item) => item.id !== id);
}

export function patchClusterList(
  clusters: Cluster[],
  id: string,
  patch: Partial<Cluster>,
): Cluster[] {
  return clusters.map((cluster) => (cluster.id === id ? { ...cluster, ...patch } : cluster));
}

export type WriteHooks = {
  /** 失败时恢复乐观改动（调用方自己决定恢复哪些字段）。 */
  rollback?: () => void;
  /** 失败时上报（横幅 / 状态切片）。 */
  onError: (message: string) => void;
  /** 动作名，用于拼错误文案，例如「重命名条目」。 */
  label?: string;
};

/**
 * 发一次写请求。成功返回结果；失败回滚并上报，返回 `undefined`。
 * 刻意不 throw：store 的 action 是 UI 事件处理器，抛错会变成未捕获的 rejection。
 */
export async function writeWithRollback<T>(
  send: () => Promise<T>,
  hooks: WriteHooks,
): Promise<T | undefined> {
  try {
    return await send();
  } catch (error) {
    hooks.rollback?.();
    const prefix = hooks.label ? `${hooks.label}失败：` : '';
    hooks.onError(`${prefix}${describeDataError(error)}`);
    return undefined;
  }
}
