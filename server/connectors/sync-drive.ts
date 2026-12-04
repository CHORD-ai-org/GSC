/**
 * 兼容层：M2 时这个文件是 Drive 专用同步。M3 抽了 `FileConnector` 之后逻辑搬到了
 * `sync-connector.ts`（对所有 provider 一样）。这里只做转发，保留旧导出名，
 * 免得路由/调度器/测试为了改名而改。
 */
export { runConnectorSync as runDriveSync, type ConnectorSyncResult as DriveSyncResult } from './sync-connector.ts';
