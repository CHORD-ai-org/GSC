# MODEL_CONFORMANCE.md — 信息模型 v1 对表（行为 ↔ 实现 ↔ 证据）

G6 验收口径（`GOALS_2026-11-23.md`）：**INFORMATION_MODEL v1 全部行为落地并有实证记录**。
本文档 = `INFORMATION_MODEL_V1_PLAN.md` batch A 的产出：把 `INFORMATION_MODEL.md` 的每条行为
落到实现与可复核证据。判定：✅ 一致 · 🟡 漂移（已记入 `INFORMATION_MODEL.md` 修订记录）· ❌ 缺口。

更新：2026-12-10（V1_PLAN 执行完成，D-169）。

| Spec | 行为 | 实现 | 证据 | 判定 |
|---|---|---|---|---|
| §2 | raw/object 双形、不强制抽取 | 9 类型 + `derived_from`/`references` 边 | `src/lib/items.ts`（ITEM_TYPES）· `server/relationships` 测试 | ✅ |
| §3 | 三级是概念区分、**不建层级基础设施** | 无层级表/层 | 迁移目录无 layer 表 | ✅（负向） |
| §4 | 五域保留（user/coworker/artifact 仅保留值） | `DOMAINS` 五值 | `src/lib/items.ts` | ✅ |
| §5 | 共享元数据字段组、无 JSONB 系统记录 | `items`/`item_content` 显式列 | `server/persistence/schema.ts` | ✅ |
| §6 | raw: active/archived；object: draft/active/superseded | 同 + `outdated`（有意扩展） | `src/lib/items.ts`（RAW_STATUSES/OBJECT_STATUSES） | 🟡 已记 |
| §6 | 「agent 创建的 object 从 draft 起」 | `defaultStatus(object)=draft` | `server/model_v1.test.ts` / `src/lib/items.ts` | ✅ |
| §6 | 「archiving never deletes content」 | archived 不触正文 | `server/answers.test.ts`（软删后内容仍在） | ✅ |
| §7 | 五种 history action | created/updated/status_changed/relation_added/**relation_removed** | `server/repo/relations.ts`（deleteRelation append `relation_removed`）· `server/model_v1.test.ts` | ✅（缺口已补） |
| §7 | history 只追加、删除=archived/superseded | events append-only；另有软删除（trash/purge） | `src/lib/events.ts`（EventAction）· `KNOWN_ISSUES`/修订记录 | 🟡 已记（软删除注记） |
| §8 | Context=显式成员、不推断 | `contexts` + `context_members` 显式表 | `server/repo/contexts.ts` | ✅ |
| §9 | 「MVP 无权限系统」 | 已有：PAT scope、owner scoping、cluster shares、authz 模块 | `server/router.ts` authz · `server/authz_matrix.test.ts` | 🟡 已记（正向） |
| §11 | Semantic Name=每 Chunk 一名 | items.title + D-107 大纲节点级标题 | `SEMANTIC_TITLE_PLAN.md` · `server/agent/titler.ts` | 🟡 已记（扩展） |
| §11 | Meta Tag「三层未落地」 | G5 已落地（组/标签/指派三层 + typed 参数） | `server/repo/tags.ts` · `server/meta_tags.test.ts` | 🟡 已记（正向） |
| §11 | 四轴 info/trajectory/vision/position | **投影层现算**（`four_asks`）+ **锚点层**（G5 meta group `四轴` 4 标签） | `server/agent/projection.ts` · 迁移 `0048_axis_group.sql` · `server/model_v1.test.ts` | ✅ |
| §12 | Cluster=显式成员、可多重归属 | `clusters` + `cluster_members` | `server/repo/clusters.ts` | ✅ |
| §13 | 提案五 kind、append-only、accept 走普通更新 | ✓；D-106 扩 `pending_definition`、G8/G10 扩 `source_update`/`dedupe`/`project_brief`/`entity_map` | `src/lib/proposals.ts` · `server/repo/proposals.ts` | ✅（扩展已记） |
| 四问出口 | cluster 与 context 的 `four_asks + boundary` **同构** | 一套 `buildScopeProjection` 供两者 | `server/agent/projection.ts`（`buildClusterProjection`/`buildContextProjection`）· `/api/clusters/:id/profile` `/api/contexts/:id/profile` · `server/model_v1.test.ts`（键一致断言） | ✅（E5） |
| MCP 出口 | `gsc_get_cluster` 与 `gsc_get_context` 同构 | 两工具都读 `/api/v1/{clusters,contexts}/:id/profile` | `server/mcp/index.ts` · `server/mcp/mcp.test.ts` | ✅ |

## 复核方式

- 单元/集成：`npx vitest run server/model_v1.test.ts server/authz_matrix.test.ts server/answers.test.ts server/meta_tags.test.ts server/mcp/mcp.test.ts`。
- 手动：`GET /api/clusters/:id/profile` 与 `GET /api/contexts/:id/profile` 返回同一 JSON 形状（`four_asks` 四键 + `boundary{coverage,freshness,scope}`）。
