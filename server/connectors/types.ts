/**
 * PLAN-11 M3 · 连接器接口。**只有到第二家（Dropbox）时抽才有意义**——一家的时候抽出来是猜的。
 *
 * 接口只描述"怎么列出/下载/拿增量"，不描述业务：
 *  - 判类型、存原件、建条目都在 `assets/`（PLAN-10），连接器不许碰。
 *  - 增量去重的版本信号统一叫 `version`：Drive 是 md5Checksum / modifiedTime，Dropbox 是 rev。
 */
import type { Config } from '../config.ts';

export type ConnectorId = 'google' | 'dropbox';

/** 连接器视角的一个文件。`version` 只用于判断"变没变"，不参与任何业务判断。 */
export type ConnectorFile = {
  id: string;
  name: string;
  mime: string;
  version: string;
  size?: number;
  /** 所属文件夹；空表示不知道（增量结果里常有缺失）。 */
  parents?: string[];
  /** 有的家（Dropbox）下载要按路径取，光有 id 不够。 */
  path?: string;
};

export type ConnectorChange = { fileId: string; removed: boolean; file?: ConnectorFile };

export type ConnectorToken = { access_token: string; refresh_token?: string; scope?: string };

export interface FileConnector {
  id: ConnectorId;
  configured(config: Config): boolean;
  authorizeUrl(config: Config, redirectUri: string, verifier: string, state: string): string;

  exchangeCode(config: Config, code: string, verifier: string, redirectUri: string, fetchImpl?: typeof fetch): Promise<ConnectorToken>;
  refreshToken(config: Config, refreshToken: string, fetchImpl?: typeof fetch): Promise<ConnectorToken>;

  /** 列某个位置（文件夹 id / 路径）；`q` 是各家自己的搜索语法。 */
  list(
    config: Config,
    accessToken: string,
    opts: { folder?: string; q?: string; pageToken?: string },
    fetchImpl?: typeof fetch,
  ): Promise<{ files: ConnectorFile[]; nextPageToken?: string }>;

  download(
    config: Config,
    accessToken: string,
    file: ConnectorFile,
    fetchImpl?: typeof fetch,
  ): Promise<{ name: string; mime: string; bytes: Buffer }>;

  /** 增量起点：Drive 是 startPageToken，Dropbox 是 get_latest_cursor。 */
  startCursor(config: Config, accessToken: string, folder: string, fetchImpl?: typeof fetch): Promise<string>;

  /** 自游标以来的变化。翻页到 `nextCursor` 出现才算追平。 */
  listChanges(
    config: Config,
    accessToken: string,
    cursor: string,
    fetchImpl?: typeof fetch,
  ): Promise<{ changes: ConnectorChange[]; nextCursor?: string }>;
}
