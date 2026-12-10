/**
 * data/source.ts — 数据桥的统一入口（FI-2c）。
 *
 * 设计取舍：接口返回**域类型**（Item/Cluster/Proposal/TraceEvent/User），
 * 而不是 DTO——这样 `remote`（调 API + 适配）与 `local`（读种子 JSON）才能真正互换，
 * store 不必关心数据来自哪里。适配在 `remote.ts` 内部完成（用 FI-2b 的 adapters）。
 *
 * 选择规则（D7：本地兜底**仅 dev**）：
 *   - 生产：永远 `remote`（动态 import 的 `local` 分支不被打进产物）。
 *   - 开发：可用 `VITE_GSC_DATA_SOURCE=local` 强制走种子数据。
 */
import type { Cluster, Item, Proposal, TraceEvent, User } from '../types/gsc';
import type { ProposalStatus } from '../api/contracts';
import { remoteDataSource } from './remote.ts';

export type DataSourceKind = 'remote' | 'local';

export type ItemDetail = {
  item: Item;
  events: TraceEvent[];
};

export interface ItemQuery {
  q?: string;
}

export interface DataSource {
  readonly kind: DataSourceKind;
  listItems(query?: ItemQuery): Promise<Item[]>;
  getItem(id: string): Promise<ItemDetail>;
  listClusters(): Promise<Cluster[]>;
  getCluster(id: string): Promise<Cluster>;
  listProposals(status?: ProposalStatus): Promise<Proposal[]>;
  listEvents(itemIds: string[]): Promise<TraceEvent[]>;
  listUsers(): Promise<User[]>;
}

export function resolveDataSourceKind(): DataSourceKind {
  const forced = import.meta.env?.VITE_GSC_DATA_SOURCE;
  if (import.meta.env?.DEV && forced === 'local') return 'local';
  return 'remote';
}

export async function createDataSource(): Promise<DataSource> {
  // 必须内联 `import.meta.env.DEV`：生产构建会把它替换为 false，
  // Rollup 才能整块删除分支与 `local.ts` 动态导入（否则种子仍进产包）。
  if (import.meta.env.DEV && import.meta.env.VITE_GSC_DATA_SOURCE === 'local') {
    const { localDataSource } = await import('./local.ts');
    return localDataSource;
  }
  return remoteDataSource;
}
