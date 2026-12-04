/**
 * PLAN-11 M3 · 连接器注册表。加第三家（OneDrive 等）只需要在 CONNECTORS 里加一行，
 * 路由与同步逻辑都不改——与 `assets/registry.ts` 同一个思路。
 */
import type { ConnectorId, FileConnector } from './types.ts';
import { googleConnector } from './google.ts';
import { dropboxConnector } from './dropbox.ts';

export const CONNECTORS: Record<ConnectorId, FileConnector> = {
  google: googleConnector,
  dropbox: dropboxConnector,
};

export function connectorFor(id: string): FileConnector | null {
  return (CONNECTORS as Record<string, FileConnector>)[id] ?? null;
}

export const CONNECTOR_IDS = Object.keys(CONNECTORS) as ConnectorId[];

export type { ConnectorFile, ConnectorChange, FileConnector } from './types.ts';
