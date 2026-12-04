# PLAN-11 · 云端网盘与应用连接器

> 状态：`PROPOSED`（待拍板 §7 的三条）
> 上游：`plans/PLAN-10-ingest.md`（两类资产）· `docs/ASSET_MODEL.md`（原料/原文/派生/附件）· `DECISION_LOG` D-128
> 一句话：让用户从 Google Drive / Dropbox 这类地方**把文件直接送进 GSC**，送进来的东西和本地上传**走完全相同的一条路**。

---

## 0. 这个规划要纠正的缺陷

| 阶段 | 做法 | 后果 |
|---|---|---|
| 之前 | 一切信息都吸收进上下文/语料（转成结构化文本），**原件不留** | Logo、版式、图上标注永久丢失；用户无法"再看一眼原件" |
| PLAN-10 已修 | 两类资产：视觉类**必须留原件**，文档类结构化后可丢原件（但要留凭据） | 缺陷已修，模型见 `ASSET_MODEL.md` |
| 本次 | 云盘连接器 | **必须继承同一个模型**，不能因为"来自云盘"就退回"全吸收" |

**判断标准**：云盘里的 `.png` 进来必须和拖拽上传的 `.png` 得到同样的待遇。如果两条路产生不同的条目形态，就是又造了一个体系。

---

## 1. 现状核实

### 已有的

| 资产 | 位置 | 说明 |
|---|---|---|
| `SOURCE_KINDS` 含 `drive` | `src/lib/sources.ts:1` | 枚举里有，前端也有 drive 卡片（`views.tsx:15`） |
| `sources` 表 | `schema.ts:152` | `kind / scope / status / frequency / last_sync_at / last_error` |
| `oauth_tokens` 表 | `schema.ts:396` | **已支持多 provider**（`user_id + provider + access/refresh_token + scope`） |
| X OAuth 2.0 PKCE 骨架 | `server/integrations/xoauth.ts` | 授权 URL、code 换 token、存表——Drive 可照抄结构 |
| 同步调度器 | `server/sync/scheduler.ts` | 按 `source.frequency` 定时跑 |
| 文件落盘与入库 | `server/assets/ingest.ts`（PLAN-10） | `ingestFileBatch()` 直接吃字节，判类型、存原件、建条目 |

### 缺的 / 假的

| 问题 | 位置 | 实情 |
|---|---|---|
| **drive 适配器是个空壳** | `intel/adapters/index.ts:186` | 用通用 `apiAdapter` 拉 `https://www.googleapis.com/drive/v3/files`，把返回的 JSON 里 `text/content/snippet` 当正文——**Drive 的 `/files` 返回的是文件元数据（name/mimeType/id），根本没有文件内容**。结果是：抽出"文件名"当正文，**文件从未被下载** |
| 无 OAuth 授权流程 | — | 只有 X 的；Drive 缺 authorize/callback/refresh |
| 无文件浏览与选择 | — | 用户没法看到自己云盘里有什么、勾选要哪些 |
| 无文件下载 | — | 缺 `files.get?alt=media` |
| 无增量游标 | `sources` 表 | 没有 `cursor` 字段；Drive 用 `startPageToken`，Dropbox 用 `cursor` |
| token 明文存储 | `schema.ts:399` | `access_token` / `refresh_token` 直接存文本 |

**结论**：这一块不是"从零做"，是"把一个假实现换成真的 + 补授权与浏览"。骨架（source 模型、token 表、调度器、PLAN-10 的入库）都在。

---

## 2. 三条设计决策

### D1 · 云盘就是一个 `source`，不是新体系

```
sources: { kind: 'drive', scope: '<folderId>', frequency: 'manual' | 'daily' }
```

不新建"连接器"表、不做"云盘资产"类型。进来之后一律是 `raw.filecontent` + 派生，与本地拖拽完全同构。

### D2 · 只读导入，绝不写回

GSC 不往用户云盘写、不改、不删。三个理由：
1. 写权限一旦给出，误操作会污染用户真实文件；
2. OAuth scope 可以只要 `drive.readonly`，最小权限；
3. 产品定位是"我的信息进来"，不是"帮我管云盘"。

### D3 · 两期：先手动导入，再文件夹同步

| 期 | 用户动作 | 价值 | 复杂度 |
|---|---|---|---|
| **M1 手动导入** | 连接 → 浏览云盘 → 勾选几个文件 → 导入 | 立刻可用，覆盖 80% 真实需求（"把我刚做的那份文档拉进来"） | 低 |
| **M2 文件夹同步** | 绑定一个文件夹 → 之后自动跟进 | 省事，但要做增量、去重、冲突处理 | 高 |

先 M1：**用户明确选中的文件才进来**，不存在"误把整个云盘吸进来"的风险。M2 再谈。

---

## 3. 架构

```
① 授权        用户点「连接 Google Drive」
              → /api/auth/google/authorize（PKCE，照 xoauth.ts）
              → 回调换 token → 存 oauth_tokens(provider='google')
                 （scope 只要 drive.readonly + 用户信息）

② 浏览        GET /api/connectors/google/files?q=&folder=
              → Drive files.list（fields=id,name,mimeType,size,modifiedTime）
              → 返回列表给 UI，用户勾选

③ 下载        POST /api/connectors/google/import  { fileIds: [...] }
              → 逐个 files.get?alt=media（带 token；过期先 refresh）
              → 拿到字节 → 直接调 ingestFileBatch(db, config, files, {...})

④ 入库        与本地上传同一条路：
              registry 判类型 → store.put 存原件 → 建 raw.filecontent
              → 派生（文本类立刻有正文；pdf 见 §6 缺口）
```

**关键**：③ 之后没有任何"云盘专用"逻辑。导入的 png 和拖拽的 png 在库里长得一模一样。

---

## 4. 数据模型

### 复用（不改）

`oauth_tokens`、`sources`、`item_content`、`source_snapshots`。

### 新增（M2 才需要）

`sources` 加两列：

| 字段 | 用途 |
|---|---|
| `cursor` | 增量游标（Drive `startPageToken` / Dropbox `cursor`） |
| `last_cursor_at` | 游标对应时间（判断是否需要全量重扫） |

M1 不需要动表——手动导入不留 source 记录也可以（或建一条 `frequency='manual'` 的来源做审计）。

---

## 5. 分批

### M1 · 手动导入（1.5 天）· 🟡 代码骨架已落（2026-12-04），等 OAuth client

- [ ] `server/integrations/google-oauth.ts`：authorize URL（PKCE + state）、callback 换 token、refresh 逻辑
- [ ] `server/connectors/google-drive.ts`：`listFiles(q, folderId)`、`downloadFile(id)`（**替换掉现在的空壳 adapter**）
- [ ] 路由三件：`/api/auth/google/{authorize,callback}`、`/api/connectors/google/files`、`/api/connectors/google/import`
- [ ] UI：云盘卡片 → 连接状态 → 文件浏览器（列表 + 勾选 + 导入按钮 + 进度）
- [ ] 导入复用 `ingestFileBatch`，返回与上传一致的 descriptor
- **验收**：连接 Drive → 浏览到 `gsc-logo.png` → 导入 → 条目详情页显示原图、字节与原文件一致

**已落（2026-12-04，骨架）**

| 文件 | 内容 |
|---|---|
| `server/integrations/google-oauth.ts` | PKCE 授权 URL（`access_type=offline` 拿 refresh_token）、code 换 token、refresh；**scope 只有 `drive.readonly`** |
| `server/connectors/google-drive.ts` | `listFiles`（自带 `trashed=false` + 排除文件夹 + fields 限制）、`downloadFile`（`alt=media`；Google 原生文档走 `/export` 转 text/csv） |
| `server/repo/oauth.ts` | 补 `getOauthToken`（原来只有 has/save，取不出 token） |
| `config` | `GSC_GOOGLE_CLIENT_ID` / `GSC_GOOGLE_CLIENT_SECRET`，缺省=未配置 |
| 5 个端点 | `/api/auth/google/{status,start,callback}`、`/api/connectors/google/{files,import}` |
| 测试 | 7 个（未配置上报、只读 scope、PKCE、refresh、列表过滤、二进制下载、原生文档导出、不支持类型拒绝） |

**实测（未配置状态下）**

```json
GET /api/auth/google/status → { "configured": false, "connected": false }
GET /api/auth/google/start  → 400 contract「Google OAuth 未配置（GSC_GOOGLE_CLIENT_ID/SECRET 缺失）」
GET /api/connectors/google/files → 同上
```

**还缺**：① OAuth client（GCP 控制台，只有你能建）② UI（连接状态 + 文件浏览器 + 勾选导入）
③ 真链路验证（没有 client 跑不了）。

### M2 · 文件夹增量同步（1 天）· ✅ 代码已落（2026-12-04），含单测

- [ ] 绑定文件夹（存 `sources.scope` + `frequency`）
- [ ] `changes.list` 拿增量（首次全量 + `startPageToken` 续传）
- [ ] 去重：`externalId = drive:<fileId> + revisionId`，走 `source_snapshots` 的 identity 唯一约束
- [ ] 接现有 `sync/scheduler.ts`
- **验收**：绑一个文件夹 → 加一张图 → 下次同步自动出现；同一文件不改不重复导

**已落（2026-12-04）**

| 文件 | 内容 |
|---|---|
| migration `0032` | `sources.cursor` / `cursor_at`（Drive 用 startPageToken，Dropbox 用 cursor） |
| `google-drive.ts` | `getStartPageToken`、`listChanges`（翻页到 `newStartPageToken` 才算追平）；listFields 加 `md5Checksum` / `parents` |
| `connectors/sync-drive.ts` | 首次全量（列表 → 逐个导 → 存 token）+ 增量（changes → 过滤文件夹 → **md5 相同则零下载**） |
| 接入 | `hSourceSync` 与 `runDueSyncs` 都加了 drive 分支（用 `oauth_tokens` 而非 source 级 secret） |
| 测试 | 3 个：首次全量存游标、第二次 md5 未变**不下载**、md5 变化才下载且忽略文件夹外的文件 |

**踩坑**：`sources` 与 `capture_tasks` 都有 `last_error` 字段，脚本替换时把 `cursor` 加到了**两张表**——
capture_tasks 表实际没有这两列，insert 直接报错（`hygiene.test.ts` 抓到）。教训：按字段名批量替换必须带表上下文。

### M3 · 第二家 provider（Dropbox，1 天）· ✅ 已落（2026-12-04）

- [ ] 此时才抽 `FileConnector` 接口：`list/download/refreshToken`
- [ ] Dropbox 用 cursor 增量（比 Drive 简单）
- **为什么放到第三批**：只有一家时抽接口是猜的；两家时才看得出真正的共同点。

**已落（2026-12-04）**

| 文件 | 内容 |
|---|---|
| `connectors/types.ts` | `FileConnector` 接口：configured / authorizeUrl / exchangeCode / refreshToken / list / download / startCursor / listChanges；`ConnectorFile` 带 `version`（去重信号）与 `path`（Dropbox 下载要用） |
| `connectors/google.ts` | Drive 包装成接口（**没有新逻辑**，只是转发 M1/M2 已验证的函数） |
| `connectors/dropbox.ts` | 全量实现：PKCE + `token_access_type=offline`、`files/list_folder`、`get_latest_cursor`、`continue`、`content/download`（`Dropbox-API-Arg` 头带路径） |
| `connectors/index.ts` | 注册表 `CONNECTORS` —— 加第三家只加一行 |
| `connectors/sync-connector.ts` | 通用同步（**没有任何 provider 名字**）；`sync-drive.ts` 降级为转发层 |
| 路由 | `/api/auth/:provider/*`、`/api/connectors/:provider/*`（google / dropbox 共用一套 handler） |
| `SOURCE_KINDS` | 加 `dropbox`；同步页加卡片（品牌图标暂用通用文件图标） |

**抽接口后暴露的三个真实差异**（这就是为什么接口值得等到第二家才抽）

| 差异 | Drive | Dropbox |
|---|---|---|
| 类型 | 返回 mimeType | **不给 mime**，只能靠扩展名 → registry 兜底 |
| 下载定位 | 用 file id | **用路径**（`Dropbox-API-Arg`），所以 `ConnectorFile` 必须带 `path` |
| 增量 | `startPageToken` + `changes.list`，结果不保证在目标文件夹 → **要按 parents 过滤** | `get_latest_cursor` + `continue`，本身就在文件夹内 → 不用过滤 |

**测试**：6 个（注册表、未配置上报、离线+只读 scope、条目解析、按路径下载、删除映射）。

---

## 6. 风险与缺口

| 风险 | 应对 |
|---|---|
| **token 明文存库** | 现在 `oauth_tokens` 就是明文。M1 可以沿用（本地单用户），但上云前必须加密——`server/storage/secrets.ts` 已有加密能力，可复用 |
| Drive API 配额 | 默认 1000 请求/100 秒/用户；批量导入时逐个下载会撞上限 → 加并发上限（3）与退避 |
| 大文件 | PLAN-10 的 registry 有上限（图片 20MB / pdf 40MB）；超限直接拒绝并告诉用户，不静默截断 |
| **pdf 仍无正文** | 底层的 `text-layer` 还没实现（需要引入 pdf 解析库）。云盘里最可能出现的恰恰是 pdf——这个缺口会在这里第一次变成真痛点 |
| 网络抖动 | 下载超时重试 2 次；失败的文件逐条报原因，不整批回滚 |
| 隐私误选 | M1 只导入"用户勾选的"，默认不选任何文件；M2 绑文件夹时明确提示"这个文件夹里的东西都会进 GSC" |

---

## 7. 待你拍板

1. **先做哪家**？我按 Google Drive 规划（你点名的），Dropbox 放 M3。如果实际用 Dropbox 更多，顺序对调。
2. **OAuth 凭据从哪来**？需要在 Google Cloud Console 建一个 OAuth client（client id + secret + 授权回调地址）。这一步只能你做，我做不了。没有它 M1 无法真跑（只能写代码 + 用假数据测）。
3. **pdf 缺口**：云盘接进来后，pdf 会成为主力类型。要不要**同时**批准引入 pdf 解析库（`pdfjs-dist` 或 `pdf-parse`）？否则导进来的 pdf 只有原件、没有正文，检索不到。

---

## 8. 和已有设计的关系

| 已有 | 本规划怎么用 |
|---|---|
| `sources` + `SOURCE_KINDS.drive` | 直接当来源用，不新增体系 |
| `oauth_tokens` | 存 token（provider='google'），X 已用同一张表 |
| `xoauth.ts` PKCE | 照抄结构改 provider |
| `sync/scheduler.ts` | M2 的增量同步直接挂上去 |
| `assets/registry.ts`（PLAN-10） | 判类型、定上限、定是否保原件 |
| `assets/ingest.ts` | 字节进来后唯一的入库口 |
| `source_snapshots` | M2 的去重凭据（externalId + hash 唯一） |
| **不做** | 双向写回、云盘文件管理、跨账号共享、把整个云盘自动吸进来 |
