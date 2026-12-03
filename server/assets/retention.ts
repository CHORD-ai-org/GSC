/**
 * D-128 · 生命周期判定。**纯函数**——所有输入都由调用方查好传进来，方便穷举测试。
 *
 * 顺序即优先级，先命中者生效。核心约束：没有 snapshot 就不许丢（否则溯源断链）。
 */
import type { AssetProfile } from './registry.ts';

export type RetentionReason =
  | 'no-original'      // 本来就没有原件（或已丢）
  | 'profile-keep'     // 类型决定必须留（图片）
  | 'global-keep'      // 全局开关开着（默认）
  | 'no-snapshot'      // 缺快照，不许丢
  | 'derive-pending'   // 派生还没跑完，不许丢
  | 'discard';         // 可以丢

export type RetentionDecision = { keepOriginal: boolean; reason: RetentionReason };

export type RetentionInput = {
  profile: AssetProfile | null;
  originalState: string;
  hasSnapshot: boolean;
  pendingProcessors: string[];
  keepOriginals: boolean;
};

export function decideRetention(input: RetentionInput): RetentionDecision {
  if (input.originalState === 'discarded') return { keepOriginal: true, reason: 'no-original' };
  if (!input.profile) return { keepOriginal: true, reason: 'no-original' };
  if (input.profile.retention === 'keep') return { keepOriginal: true, reason: 'profile-keep' };
  if (input.keepOriginals) return { keepOriginal: true, reason: 'global-keep' };
  if (!input.hasSnapshot) return { keepOriginal: true, reason: 'no-snapshot' };
  if (input.pendingProcessors.length > 0) return { keepOriginal: true, reason: 'derive-pending' };
  return { keepOriginal: false, reason: 'discard' };
}

export const RETENTION_MESSAGE: Record<RetentionReason, string> = {
  'no-original': '没有可释放的原文件',
  'profile-keep': '这类资产的原件必须保留（视觉内容一旦丢弃无法重建）',
  'global-keep': '全局保留开关开着（GSC_KEEP_ORIGINALS=1），先不删原件',
  'no-snapshot': '缺少原件快照，丢弃会断掉溯源，已阻止',
  'derive-pending': '还有派生任务没跑完，先别丢原件',
  discard: '可以释放',
};
