/**
 * C7：非条目资源的归属解析。
 *
 * 条目有共享通道（owner / edit / manage / view），所以走 authz 的角色分档。
 * 其余资源（schedule / capture / conversation / context）没有共享通道，
 * 判定永远只有一条：owner 就是唯一有权限的人。
 *
 * 把「怎么找 owner」集中在这里，pipeline 的 enforceAccess 不认表结构，
 * 新增一类资源 = 这里加一个 case。
 */
import { eq } from 'drizzle-orm';
import type { Database } from './persistence/client.ts';
import { captureTasks, contexts, conversations, schedules } from './persistence/schema.ts';

export type OwnedResource = 'schedule' | 'capture' | 'conversation' | 'context' | 'item';

/** 返回 undefined = 资源不存在；'' = 存在但无归属（老数据）。 */
export async function resolveOwner(db: Database, resource: OwnedResource, id: string): Promise<string | undefined> {
  switch (resource) {
    case 'schedule': {
      const [r] = await db.select({ owner: schedules.owner_id }).from(schedules).where(eq(schedules.id, id)).limit(1);
      return r?.owner ?? undefined;
    }
    case 'capture': {
      const [r] = await db.select({ owner: captureTasks.owner_id }).from(captureTasks).where(eq(captureTasks.id, id)).limit(1);
      return r?.owner ?? undefined;
    }
    case 'conversation': {
      const [r] = await db.select({ owner: conversations.owner_id }).from(conversations).where(eq(conversations.id, id)).limit(1);
      return r?.owner ?? undefined;
    }
    case 'context': {
      const [r] = await db.select({ owner: contexts.owner_id }).from(contexts).where(eq(contexts.id, id)).limit(1);
      return r?.owner ?? undefined;
    }
    case 'item':
      return undefined; // 条目走 authz，不在这里
  }
}