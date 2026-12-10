/**
 * store/dataBridge.ts — 读路径的纯函数（FI-2d）。
 *
 * 与 React / localStorage 解耦，便于单测：
 *   - `mergeHydration`：把四个 `PromiseSettledResult` 合成一次状态补丁（部分失败保留旧数据）。
 *   - `toPersistedWorkspace`：**白名单**持久化，实体永不写 localStorage。
 */
import type { DataStatusMap, GscState } from './store.ts';
import type { Cluster, Item, Proposal, User } from '../types/gsc';

/** 与 `PromiseSettledResult` 结构一致，便于直接传入。 */
export type Settled<T> =
  | { status: 'fulfilled'; value: T }
  | { status: 'rejected'; reason: unknown };

export type HydrationResults = {
  users: Settled<User[]>;
  clusters: Settled<Cluster[]>;
  items: Settled<Item[]>;
  proposals: Settled<Proposal[]>;
};

type EntitySlice = Pick<GscState, 'users' | 'clusters' | 'items' | 'proposals' | 'loggedInUserId'>;

export type HydrationMerge = {
  patch: EntitySlice;
  status: Partial<DataStatusMap>;
  errors: string[];
};

export function describeDataError(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return String(error);
}

function take<T>(result: Settled<T>, fallback: T): { value: T; ok: boolean; error?: string } {
  if (result.status === 'fulfilled') return { value: result.value, ok: true };
  return { value: fallback, ok: false, error: describeDataError(result.reason) };
}

/** 成功的切片替换、失败的切片保留旧值；任一失败都会累积到 `errors`。 */
export function mergeHydration(current: EntitySlice, results: HydrationResults): HydrationMerge {
  const users = take(results.users, current.users);
  const clusters = take(results.clusters, current.clusters);
  const items = take(results.items, current.items);
  const proposals = take(results.proposals, current.proposals);

  const errors: string[] = [];
  if (!users.ok) errors.push(`用户：${users.error}`);
  if (!clusters.ok) errors.push(`项目：${clusters.error}`);
  if (!items.ok) errors.push(`条目：${items.error}`);
  if (!proposals.ok) errors.push(`提案：${proposals.error}`);

  return {
    patch: {
      users: users.value,
      clusters: clusters.value,
      items: items.value,
      proposals: proposals.value,
      loggedInUserId: current.loggedInUserId || users.value[0]?.id || '',
    },
    status: {
      users: users.ok ? 'ready' : 'error',
      clusters: clusters.ok ? 'ready' : 'error',
      items: items.ok ? 'ready' : 'error',
      proposals: proposals.ok ? 'ready' : 'error',
    },
    errors,
  };
}

export type PersistedWorkspace = Pick<
  GscState,
  | 'chats'
  | 'syncSources'
  | 'canvasFragments'
  | 'settings'
  | 'subscription'
  | 'extensionGateway'
  | 'integrationsGateway'
  | 'automations'
  | 'automationRuns'
  | 'onboardingCompleted'
  | 'loggedInUserId'
>;

/** 只持久化偏好与尚未接后端的本地态；实体（items/clusters/…）永不落盘。 */
export function toPersistedWorkspace(state: GscState): PersistedWorkspace {
  return {
    chats: state.chats,
    syncSources: state.syncSources,
    canvasFragments: state.canvasFragments,
    settings: state.settings,
    subscription: state.subscription,
    extensionGateway: state.extensionGateway,
    integrationsGateway: state.integrationsGateway,
    automations: state.automations,
    automationRuns: state.automationRuns,
    onboardingCompleted: state.onboardingCompleted,
    loggedInUserId: state.loggedInUserId,
  };
}
