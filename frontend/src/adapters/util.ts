/**
 * adapters/util.ts — 适配层的纯工具（FI-2b）。
 * 无副作用、无网络、无 UI 依赖，便于单测。
 */

/** FNV-1a 32 位散列：给缺失后端的展示属性（色/符号）一个稳定的派生源。 */
export function hashString(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function pickFrom<T>(arr: readonly T[], seed: string): T {
  return arr[hashString(seed) % arr.length];
}

/** 把内容压成一行短摘要（纯展示派生，不落库）。 */
export function deriveSummary(content: string, max = 140): string {
  const line = content
    .split('\n')
    .map((s) => s.trim())
    .find((s) => s.length > 0);
  if (!line) return '';
  return line.length > max ? `${line.slice(0, max)}…` : line;
}
