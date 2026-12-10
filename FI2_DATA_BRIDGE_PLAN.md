# FI2_DATA_BRIDGE_PLAN.md — FI-2 数据桥执行计划

Status: `IN PROGRESS` — 2026-12-10。**FI-2a…FI-2f 全部完成**（剩 tag 类采纳不落库，属后端既定范围）（客户端/契约镜像/端点 → 适配层 → DataSource → store 读路径 hydrate → 写路径乐观+回滚）；FI-2f（机器写提案制）待做。
属于 `FRONTEND_INTEGRATION_PLAN.md` §5 的 FI-2。
执行前提：Q1 并存迁移 / Q2 后端为唯一事实源 / Q3 放行 Tailwind+motion 并移除 genai（已 `DECIDED`，D-158）。

---

## 0. 任务卡（七要素）

1. **Purpose（为什么）**：新前端当前把「全部实体」放在 `store.ts` 单例 + `localStorage`（假数据、确定性状态机）。要让新前端成为**真前端**，第一步是把这层换成「真实 `/api/*` 适配层」，否则后面每一页迁移都在接假数据。
2. **Scope（含什么）**：只做**数据来源的替换**，不改页面外观、不重排信息架构。范围锁定五类核心实体：
   `items` · `clusters`（含成员）· `proposals` · `contexts` · `events/relations`，外加只读的 `users`。
   读路径全通；写路径先只做「**经提案**的机器写入」与基础的人类 CRUD。
3. **Interacts with（碰谁）**：`frontend/src/store/store.ts`（8514 行，~150 个 action）· `frontend/src/types/gsc.ts` ·
   新增 `frontend/src/api/*`、`frontend/src/adapters/*`、`frontend/src/data/*` · 后端 `server/router.ts`（`ROUTES`）·
   契约真源 `src/lib/{items,clusters,proposals,contexts,events,relations}.ts` · `API_CONTRACT.md`。
4. **Does not own（不碰）**：chat/tasks/uiflows 工作面、automations、billing、integrations/extension/CLI、
   personal-model 画布、视觉与布局、i18n 文案。这些留给 FI-5/FI-6。
5. **User flow（用户怎么看）**：登录后打开 Raw / Objects / Clusters / 提案队列，看到的是**真库数据**；
   在项目里勾选材料、裁决提案、新建条目，刷新后仍在（落库）。无后端时（未启动 API）页面显示**诚实空态/错误**，不伪装成本地成功。
6. **Minimum implementation（最小可跑）**：`RemoteDataSource` 实现 items/clusters/proposals 的 list+get，
   store 首屏 hydrate 后渲染真数据；创建一条 item、裁决一条 proposal 能落库。
7. **Test method（怎么验）**：见 §6。核心一条——起真 API，走「列表→详情→新建→裁决→刷新仍在」，并用
   网络面板确认请求打到 `/api/*`、`localStorage` 里不再有实体数据。

---

## 1. 现状：两条数据流

```
【新前端 frontend/】                        【后端 server/】
组件 → useGscStore()/gscActions             /api/items /clusters /proposals /contexts /events /relations ...
   → store.ts 单例（同步 reducer）      ✗ 无往来（零网络）
   → commit() → localStorage 持久化
   → 数据初值 = src/data/*.json（假）
```

目标：

```
组件 → useGscStore()  ───────────►  store.ts（视图状态 + 本地 UI 偏好）
                                        │  gscActions 异步动作
                                        ▼
                                  data/source.ts（DataSource 接口）
                                   ├─ remote.ts  →  api/endpoints.ts → /api/*（真实）
                                   └─ local.ts   →  旧 localStorage 行为（仅开发兜底）
```

---

## 2. 架构设计

### 2.1 目录（新增，全部在 `frontend/src/` 下）

| 路径 | 职责 |
|---|---|
| `api/http.ts` | fetch 包装：`/api` 前缀、`Authorization: Bearer`、错误类型（镜像 `src/lib/api.ts` 的 `ApiError`） |
| `api/contracts.ts` | **契约类型镜像**（`ItemDTO`/`ClusterDTO`/`ProposalDTO`/`ContextDTO`/`EventDTO`/`RelationDTO`/`UserDTO`） |
| `api/endpoints.ts` | 五类实体的 typed 调用（list/get/create/update/delete + 成员 + resolve） |
| `adapters/*.ts` | DTO ↔ 前端域类型 的双向映射（纯函数，可单测） |
| `data/source.ts` | `DataSource` 接口（唯一数据入口） |
| `data/remote.ts` | 生产实现，调 `endpoints.ts` |
| `data/local.ts` | 开发兜底（= 现 store 行为），供离线/未接后端时使用 |

> **契约镜像的纪律**：`api/contracts.ts` 是 `src/lib/*` 的**快照**，不是第二真源。契约变更时同步更新并在文件头标注
> 「mirror of API_CONTRACT.md v1；改动须同步 `src/lib/*`」。FI-7 收口时考虑去重（抽共享包）。

### 2.2 DataSource 接口（草案）

```ts
export interface DataSource {
  listItems(q?: ItemQuery): Promise<ItemDTO[]>;
  getItem(id: string): Promise<ItemDetail>;         // item + relations + events
  createItem(b: CreateItemBody): Promise<ItemDTO>;
  updateItem(id: string, b: UpdateItemBody): Promise<ItemDTO>;
  listClusters(): Promise<ClusterDTO[]>;
  getCluster(id: string): Promise<ClusterDetailDTO>; // + member_ids
  listProposals(status?: ProposalStatus): Promise<ProposalDTO[]>;
  resolveProposal(id: string, status: 'accepted' | 'rejected'): Promise<ProposalDTO>;
  listContexts(): Promise<ContextDTO[]>;
  listEvents(itemIds: string[]): Promise<EventDTO[]>;
  listRelations(itemIds: string[]): Promise<RelationDTO[]>;
  listUsers(): Promise<UserDTO[]>;
}
```

`RemoteDataSource` 逐条调 `/api/*`；`LocalDataSource` 直接返回 `src/data/*.json` 的旧行为（保留演示能力）。

### 2.3 store 改造策略（关键：保持同步内核）

现 store 是**同步 reducer**（`commit(next)`）。不重写成异步框架，采用最小侵入：

1. **保留** `state` / `commit` / `useSyncExternalStore` 结构。
2. **新增异步 hydrate**：`loadItems() / loadClusters() / loadProposals() / loadContexts()`，fetch 后 `commit` 映射结果。
   视图 `useEffect` 挂载时触发（或在 `AppShell` 统一触发）。
3. **新增状态切片**：`dataStatus: { items: 'idle'|'loading'|'ready'|'error', … }` 与 `lastError`。
   页面据它渲染 loading / 空态 / 错误（**不显示假成功**）。
4. **写动作改造**：`create/update/裁决` 先乐观更新，再调 DataSource，成功后以服务端返回**对账**，失败回滚并报错。
5. **本地 UI 偏好不动**：`settings`（theme/fontDensity/reduceMotion/sidebar…）继续 `localStorage`（Q2）。
6. **实体不再持久化**：`commit` 写 `localStorage` 时**剔除** items/clusters/proposals/contexts/events（只留偏好与 UI 状态）。

### 2.4 鉴权与错误

- `api/http.ts` 复用后端 Bearer 语义（现有旧前端 `src/services/api.ts` 已带 token；新前端先接**开发态免鉴权**，
  `GSC_AUTH_REQUIRED` 关闭时可用）。登录接入属 FI-5/FI-6。
- 错误按 `ApiErrorKind` 分类：`unauthorized→引导登录`、`conflict→提示重载`、`rate_limited→Retry-After`、
  `db_unavailable/internal→可重试`；**一律可见**，不静默。

---

## 3. 契约映射（逐实体）

图例：✅ 直接对齐 · 🟡 需映射 · ❌ 后端无对应

### 3.1 `Item`（前端 `Item` ↔ 后端 `ItemDTO`）

| 前端字段 | 后端字段 | 处理 |
|---|---|---|
| `id` | `id` | ✅ |
| `category: 'raw'\|'object'` | 由 `type` 前缀派生 | 🟡 派生 |
| `kind` | `type` | 🟡 **映射表**（下） |
| `title` | `title` | ✅ |
| `domain` | `domain`（枚举 knowledge/work/user/coworker/artifact） | 🟡 前端收窄为枚举 |
| `axis`（信息/轨迹/方向/立场） | 仅 `object.competency_question.fields.axis` | 🟡 口径待定（C/A8） |
| `sourceName` | `source_label` | 🟡 改名 |
| `sourceType` | ❌ | 由 `type`/来源派生或本地 |
| `summary` | ❌ | 缺失；先留空或落 `fields.notes` |
| `content` | `fields.content_text` | 🟡 |
| `tags: string[]` | `tag_values`（独立端点） | 🟡 需 join |
| `clusterIds` | `cluster_members`（cluster 侧） | 🟡 需 join |
| `fields` | `fields`（typed `ItemFields`） | 🟡 key 映射 |
| `relations` | `relations`（独立端点） | 🟡 需 join |
| `evidenceItemIds` | `relations(kind=answers/derived_from)` | 🟡 需 join |
| `createdAt` | `created_at` | ✅ |
| `lastTouchedAt` | `updated_at` | 🟡 改名 |
| `authorId` | `owner_id`（待核） | 🟡 |
| `isDraft` / `storageMode` / `cloudAsset` / `pipelineMeta` | 部分在 `raw.filecontent.fields`；`isDraft` ❌ | 🟡 分级降级 |

**`kind` ↔ `type` 映射表**：

| 前端 kind | 后端 type |
|---|---|
| `document` | `raw.document` |
| `conversation` | `raw.message` |
| `file` | `raw.filecontent`（`raw.evidence` 也归此族） |
| `concept` | `object.concept` |
| `decision` | `object.decision` |
| `hypothesis` | `object.hypothesis` |
| `cq` | `object.competency_question` |
| —（前端缺） | `object.methodology` · `object.evidencereference`（**保留后端能力**，前端需补 kind 或归并） |

> 结论：前端 `kind` 是后端子集的**收窄**。适配层必须能双向映射，且遇到前端没有的后端类型时**不丢**（归到最接近的前端 kind 并在 UI 标注）。

### 3.2 `ItemRelation`（前端 `{targetId,label}`）↔ `RelationDTO`

| 前端 | 后端 | 处理 |
|---|---|---|
| `targetId` | `to_id`（或 `from_id`，按方向） | 🟡 |
| `label`（自由文本） | `kind`（枚举 9 种）+ `note` | 🟡 **前端需引入 kind**，`label` 落 `note` |
| — | `created_by` | 供归因显示 |

> 后端 `kind`：`derived_from/references/related_to/supports/challenges/superseded_by/mentions/answers/attached_to`。
> 前端目前无枚举 → FI-2 引入枚举（可放 `adapters/relation.ts`）。

### 3.3 `Cluster`（前端 `Cluster`）↔ `ClusterDTO`/`ClusterDetailDTO`

| 前端 | 后端 | 处理 |
|---|---|---|
| `id` | `id` | ✅ |
| `name` | `title` | 🟡 改名 |
| `definition` | `description` | 🟡 改名 |
| `itemIds` | `member_ids`（detail） | 🟡 |
| `members[{userId,role}]` | `owner_id` + `cluster_shares`（`shareRole`） | 🟡 **角色词对齐**（C5）：后端 `owner/view/add/manage` ↔ 前端 `owner/editor/viewer` |
| `questions[]`（CQ） | `object.competency_question` items + `relations(answers)` | 🟡 装配（`/api/clusters/:id/profile`） |
| `symbol`/`tintHex`/`darkTintHex` | ❌ | 前端派生（id-hash 取色） |
| `selectedSourceIds`/`needsRecompute` | ❌（前端语义） | 本地派生 |
| `sharedPublic` | shares/`share_links` | 🟡 |
| `lastTouchedAt` | `updated_at` | 🟡 |
| `homeStyle` | ❌（A5，待定） | 暂本地 |

### 3.4 `Proposal`（前端 `type`）↔ `ProposalDTO.kind` —— **两套分类学不一致**

| 前端 type | 最接近的后端 kind | 处理 |
|---|---|---|
| `rename` | `semantic_name` | 🟡 映射 |
| `group` | `cluster` / `association` | 🟡 二选一规则 |
| `tag` | `meta_tag` | 🟡 |
| `definition` | `pending_definition` / `project_brief` | 🟡 需按上下文区分 |
| `style` | ❌（A5） | 降级 |
| `pipeline_doc` | ❌ | 降级 |
| `portrait` | ❌（G8 用 `meta_tag` + `tag_user_profile`） | 🟡 需对齐 |
| `plan_patch` | — 属 `task_patches`，非 proposals | 🟡 走 FI-5 |
| —（前端缺） | `dedupe` · `metadata` · `entity_map` · `classification` | 前端需补或 UI 标注 |

`status`: 前端 `pending/accepted/rejected` ↔ 后端同（后端无「暂缓」）→ ✅（C4 已一致）。
`proposed_value`/`rationale` ↔ 前端 `proposedValue`/`reason` 🟡 改名。

### 3.5 `Context` —— **口径根本不同**

- 后端：独立的 `contexts` 表（`{id,title,subject,scope,purpose}` + `member_ids`），显式成员。
- 前端：**没有 Context 实体**；`ContextsPage` 是 `store.items` 的**筛选视图**（按 query/axis/category/cluster 过滤）。

> 处理：这是 C 类对齐的硬骨头。FI-2 **先不接** `/api/contexts`，把前端「Contexts」暂时保留为筛选视图并在
> `FRONTEND_RECONCILIATION.md` 记「待裁定」；是否引入后端显式 Context 属 FI-3/产品决策。**不要在 FI-2 里假装它们是一回事。**

### 3.6 `Event`/痕迹 ↔ `EventDTO`

| 前端 `TraceEvent` | 后端 `EventDTO` | 处理 |
|---|---|---|
| `id` | `id` | ✅ |
| `narrative` | `detail` | 🟡 改名（后端 detail 是键值串，需 humanize） |
| `createdAt` | `at` | 🟡 |
| `actorId` | `actor_id`（可空） | 🟡 |
| `actorName` | ❌（需 join users） | 🟡 派生 |
| `sourceIcon` | ❌ | 由 item type 派生 |
| `clusterId`/`itemId` | `item_id` | 🟡 cluster 归属需派生 |
| `action` | `action`（枚举 8 种） | 🟡 前端需引入 |

### 3.7 `User`

| 前端 `User` | 后端 `UserDTO` | 处理 |
|---|---|---|
| `id`/`name` | `id`/`name` | ✅ |
| `role`/`roleLabel` | `is_admin` | 🟡 |
| `initial`/`color`/`bio` | ❌ | 前端派生（首字母 + id-hash 色） |

---

## 4. 提案制红线（写路径）

- **人类动作**（新建条目、改名、挂/撤材料、裁决提案）可直连 API——这本来就是「人裁决」。
- **机器产生的写**（命名/归组/打标/起草/实体地图）**必须**落为 `pending` 提案，人裁决后才 `accepted` 落库
  （后端 `isApplicableProposalKind` 决定 accept 是否写数据）。前端**不得**提供任何「直接写入」捷径。
- 前端 UI 上，凡机器产出 = `PendingMarker`（Tau 粉 + 待确认），与 `docs/design-system/05` 一致。

---

## 5. 分步（FI-2a…FI-2f，每步一个可验收切片）

### FI-2a · API 客户端与契约镜像
> ✅ **完成（2026-12-10）**：`api/{contracts,http,endpoints}.ts` + `http.test.ts`（7 测）；
> 前端引入 vitest（`npm test`）；联调 `GET /api/items` 200。
- **Purpose**：让前端能调 `/api/*`。
- **Scope**：`api/http.ts` · `api/contracts.ts` · `api/endpoints.ts`（仅五类实体）。
- **Interacts**：`src/lib/*`（镜像依据）· 后端 `ROUTES`。
- **Does not own**：页面、store。
- **Minimum**：`listItems()` 在浏览器里返回真数据。
- **Test**：单测 `http.ts` 的错误分类；联调 `GET /api/items` 200。

### FI-2b · 适配层（纯函数）
> ✅ **完成（2026-12-10）**：`adapters/{util,item,relation,cluster,proposal,event,user}.ts` + 18 测
> （往返 + 边界）。`ItemKind` 扩到与后端 10 类型双射；`ItemRelation` 补 `kind`。
- **Purpose**：DTO ↔ 域类型双向映射，集中所有 🟡 改名/派生/口径。
- **Scope**：`adapters/{item,cluster,proposal,relation,event,user}.ts`。
- **Does not own**：网络、store。
- **Minimum**：`toItem(dto)` / `toItemPatch(item)`。
- **Test**：**往返测试**（`dto → 域 → dto` 幂等）+ 边界（前端缺的后端类型不丢）。

### FI-2c · DataSource + 本地兜底
> ✅ **完成（2026-12-10）**：`data/{source,remote,local}.ts` + 11 测。`source` 返回**域类型**（不是 DTO），
> `remote` 内部调 endpoints + adapters；`local` 读种子 JSON（深拷贝）。开关：`VITE_GSC_DATA_SOURCE=local`
> **仅 DEV** 生效，生产恒为 remote。⚠️ 种子 JSON 目前仍被 `store.ts` 静态 import，因此**仍会打进产包**——
> FI-2d 去掉 store 的种子 import 后才真正剥离线数据。
- **Purpose**：统一数据入口。
- **Scope**：`data/source.ts` · `data/remote.ts` · `data/local.ts`。
- **Minimum**：`remote` 与 `local` 可切换（env 开关）。
- **Test**：同一次渲染，两种源返回同构结果。

### FI-2d · store 改造（读路径）
> ✅ **完成（2026-12-10）**：store 实体默认空，`hydrateWorkspace()` 从 `DataSource` 并行拉
> users/clusters/items/proposals（单飞 + 已就绪短路）；`dataStatus` 切片 + `lastDataError`；
> `DataStatusBanner` 显示加载/错误并可重试。localStorage **白名单持久化**（实体不再写盘）。
> 实测修正：后端按 `fieldKeysFor(type)` 裁剪字段，正文必须写进各类型的「主文本」键
> （concept→definition、hypothesis→claim、decision→statement…），已修适配层。
- **Purpose**：首屏 hydrate 真数据。
- **Scope**：`loadItems/loadClusters/loadProposals` + `dataStatus` 切片 + 实体不再写 localStorage。
- **Minimum**：Raw/Objects/Clusters/提案队列显示真库数据。
- **Test**：起真 API，页面数据 = API 数据；断 API，页面显示错误空态而非假数据。

### FI-2e · 写路径（人类 CRUD + 裁决）· ✅ 完成（D-163）
- **Purpose**：写动作落库。
- **Scope**：`createItem`/`updateItem`/`createCluster`/`addClusterMember`/`resolveProposal`；乐观 + 对账 + 回滚。
- **Minimum**：新建条目、挂材料、裁决提案后刷新仍在。
- **Test**：端到端脚本 + 断网回滚验证（乐观更新被撤销 + 可见错误）。

### FI-2f · 提案制对齐（机器写）· ✅ 完成（D-164，tag 类受限）
- **Purpose**：机器产出全部 pending。
- **Scope**：把前端「本地直接生成提案并可能直接生效」的路径，改为「落后端 pending → 人裁决 → accepted 落库」。
- **Minimum**：至少 `rename`/`tag`/`group` 三类走通 pending→resolve。
- **Test**：勾选机器建议 → 后端出现 pending → 裁决 → 数据变化 + 事件留痕。

---

## 6. 验收标准（FI-2 总）

1. **真数据**：五类实体页面显示的是 `/api/*` 数据；`localStorage` 里**无实体**（仅偏好）。
2. **诚实降级**：后端不可用时页面报错/空态，**不**回退成「假成功」。
3. **往返无损**：适配层对后端全部 `ItemType`/`ProposalKind`/`RelationKind` 的往返不丢字段、不崩。
4. **提案制**：机器写全部 pending；无任何前端直写事实库路径。
5. **工程**：`frontend` `tsc` 0 错 · 适配层单测全绿 · 根 `tsc`/`vitest` 不受影响。
6. **对账**：`FRONTEND_RECONCILIATION.md` 中 C1–C5、A8 关闭或明确挂起。

---

## 7. 风险与缓解

| 风险 | 缓解 |
|---|---|
| store 8514 行、~150 action，改动面大 | 只加「hydrate + 写对账」，**不重写** reducer；旧本地路径保留为 `local.ts` |
| 前端假数据被当真数据 | `commit` 剔除实体；`dataStatus` 驱动真实态；验收第 2 条 |
| 两套契约漂移 | `api/contracts.ts` 标注为镜像；契约变更同步；FI-7 去重 |
| 分类学不一致（Proposal/Item/Relation）导致静默丢字段 | FI-2b 往返测试 + 「未知类型保留并标注」 |
| Contexts 口径冲突被掩盖 | FI-2 **不接** `/api/contexts`，显式挂起（§3.5） |
| 乐观更新与服务端冲突（乐观锁 409） | 带 `expected_version`；409 → 回滚 + 提示重载 |

---

## 8. 开放问题（执行前需定）

| # | 问题 | 建议 |
|---|---|---|
| D1 | `api/contracts.ts` 用「镜像」还是「抽共享包」 | 先镜像（快、低耦合）；FI-7 去重 |
| D2 | `axis` 四轴是否入库 | 先派生展示；入库属 A8 |
| D3 | 前端 `summary` 从哪来 | 先空；或落 `fields.notes` |
| D4 | 前端是否引入 `methodology`/`evidencereference` kind | 建议引入，避免丢后端能力 |
| D5 | Contexts 是否接后端显式 Context | 挂起，FI-3/产品定 |
| D6 | 开发态默认免鉴权还是接登录 | 先免鉴权（`GSC_AUTH_REQUIRED` 关闭），登录属 FI-5/6 |
| D7 | `local.ts` 兜底是否随生产构建 | 建议仅 dev（`import.meta.env.DEV`） |

---

## 9. 不做（FI-2）

- 不改视觉、布局、信息架构、i18n 文案。
- 不接 chat/tasks/uiflows、automations、billing、integrations/extension/CLI、personal-model、tags 细节（除 item 展示所需）。
- 不接入登录/鉴权流程。
- 不让前端直持密钥、不让前端直写事实库。
- 不删旧 `src/` 任何代码（并存迁移）。

---

## 10. 变更记录

- 2026-12-10 — 初稿（`PROPOSED`）。基于 `frontend/src/store/store.ts`（8514 行 / ~150 action）、
  `frontend/src/types/gsc.ts`、后端 `src/lib/{items,clusters,proposals,contexts,events,relations,api}.ts` 与
  `server/router.ts` 的 `ROUTES` 实测对账。等确认 §8 后进入 FI-2a。
