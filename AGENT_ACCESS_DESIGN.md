# AGENT_ACCESS_DESIGN.md — Agent 调取 GSC 的数据契约与 MCP 演进（设计+执行方案）

Status: `DECIDED` — 2026-11-28（创始人「开始执行」；MA-1/MA-2/MA-4 内核已落，MA-3+宿主注册待办）。
承接「用户的 agent 应该如何调取 GSC 的数据」问答 + MCP 现状盘点。

## 0. 盘点发现（含 2026-11-28 自我更正）

1. **【更正：非 bug】** MCP 调 `/api/v1/*`——router.ts:1763 **已有 v1 归一层**
   （`pathname.replace(/^\/api\/v1(?=\/|$)/, '/api')`）→ 方案 A（v1 冻结别名面）
   **事实上已实现**。初版盘点误报 404（grep 转义斜杠未命中），特此更正。
   真实缺口=**mcp.test.ts 全 mock fetch、无真链断言**——「测试过」≠「真链过」。
2. **版本治理名义化**：v1 别名已存在但无文档承诺/无冻结语义——需要把它"宣布"为契约面
   （foragents.md+openapi 标注）。
3. **画像投影（G6）未接**：`gsc_get_cluster/get_context` 返回原始聚合，不是设计承诺的
   「完整画像+覆盖度/时效/范围标注」；这是数据契约的最后一块。

## 1. 数据契约（设计核心）

**Agent 不读数据库，读画像投影；读自由、写提案、边界带标注。**

### 1.1 三级读取面（按问题类型）

| 级 | 问题 | 工具/端点 | 返回 |
|---|---|---|---|
| L1 人 | 这个人是谁 | `gsc_get_user_profile` / `gsc://profile` | confirmed 画像值（推断不混入） |
| L2 单元 | X 是什么 | `gsc_get_chunk` / `gsc_search` | 原文+来源（原文不动） |
| L3 投影 | 某主题全貌 | `gsc_get_cluster` / `gsc_get_context` | **画像投影**（§1.2） |
| 流 | 最近怎样 | `gsc://proposals/pending` / feed | 叙事流/提案 |
| 写 | 我建议 | `gsc_propose` | pending 提案（人裁决） |

### 1.2 画像投影返回 schema（G6 落地形状，投影层不新增存储）

```json
{
  "id": "...", "title": "...", "description": "...",
  "four_asks": {
    "info": "这个单元是什么（定义式一句话）",
    "trajectory": "何以至此（成员事件的时间叙事，narrate 同源）",
    "vision": "正在走向哪里（活跃主题/最近动向推断，标注 inferred）",
    "position": "立场/偏好（仅 confirmed 标注可断言）"
  },
  "members": [{ "id": "...", "title": "...", "type": "raw.document" }],
  "relations": [{ "kind": "derived_from", "to": "..." }],
  "boundary": {
    "coverage": { "strong": ["成员充分的主题"], "thin": ["只有一两条的"], "absent": ["明确答不了的"] },
    "freshness": { "last_event_at": "...", "stale": false },
    "scope": { "visible": "owner|shared:cluster", "hidden_counts": 0 }
  }
}
```

**设计原则**：
- 四问中 info/trajectory 可从数据强算；**vision/position 必须标注 `inferred` 或只出
  confirmed**——「无幻觉式我懂你」（Calibration 同构）。
- `boundary` 是契约的一部分：**答不了的必须说答不了**（创始人「哪些问题不能回答」原话）。
- 全部现算（items/relations/events/tag_values），无新表无 JSONB（G6 口径不变）。

## 2. MCP v0.4 设计

### 2.1 版本治理（修订：A 已存在，转为"宣布+守门"）
- v1 归一层已在 router.ts:1763（方案 A 事实落地）→ 执行改为：
  ① 在 foragents.md/openapi **宣布 /api/v1 为冻结契约面**；
  ② 补**真链测试**（mcp handler × 真实 router，不再 mock fetch）+ 路由守门测试
  （任何 /api/v1 请求必须命中对应 /api 路由）。

### 2.2 工具面升级
- `gsc_get_cluster` / `gsc_get_context` 返回 §1.2 画像投影（含 boundary）。
- `gsc_list_chunks` / `gsc_search` 保持；`gsc_propose` 不变（唯一写）。
- 每工具安全标注保持（READ_ONLY / propose 单独标注）。

### 2.3 transport 双模
- stdio（现状，本地单用户）保持。
- 新增 **Streamable HTTP**：`POST /mcp`（PAT 鉴权）——同一 `createMcpHandler`
  （已 fetch-based 解耦，套 HTTP 壳即可）。远程/多用户宿主走这条。

### 2.4 prompts / resources
- resources URI 统一 `gsc://v1/...`；新增 `gsc://v1/cluster/{id}`（画像投影）。
- prompts 增「校准工作流」（逐条提案裁决建议）与「回顾工作流」（feed+提案汇总）。

## 3. 宿主接入设计（原 F2 扩展）

**核对矩阵**（执行前逐家对官方文档核对格式，防过期示例）：

| 宿主 | 配置面 | 形态 | 验证协议 |
|---|---|---|---|
| codex CLI | 配置文件 | stdio command | tools/list=9 工具 + gsc_search 真调一次 |
| opencode | 配置文件 | stdio command | 同上 |
| WorkBuddy | `~/.workbuddy/mcp.json` | stdio command | 同上 + resources/list |

**验证协议**（真机，不 mock）：注册 → `tools/list` 断言 9 名单 → `gsc_search`
真调出真结果 → `gsc_propose` 造一条提案 → 人裁决落库 → 全链记录进档。

## 4. 执行方案（设计定稿后分批）

| 批 | 内容 | 出口 | 优先级 |
|---|---|---|---|
| **MA-1** | v1 契约面宣布（foragents/openapi）+ **真链测试**（mcp×真实 router+守门） | ✅（mcp_real 3/3 真链+v1 别名真证+foragents 3.5 节） | P0 |
| **MA-2** | 画像投影 schema（四问+boundary 现算）接 `gsc_get_cluster/get_context` | ✅（projection.ts+GET /api/clusters/:id/profile+四问/boundary 断言；get_context 待同构） | P1 |
| **MA-3** | Streamable HTTP transport（/mcp+PAT） | 远程宿主可连 | P2 |
| **MA-4** | 宿主真机验证（三家核对矩阵+验证协议） | 🟡 内核已证（stdio 真子进程 e2e 1/1）；三家宿主注册=手工步骤待做 | P1 |

## 5. 任务卡（整体，七项）

1. **Purpose** 给外部 agent 一份稳定、带边界、可长期演进的 GSC 数据契约（最后一块拼图）。
2. **Scope** 版本治理+真链测试+画像投影 schema+HTTP transport+宿主真机验证。
3. **Interacts** mcp/index.ts·tools.ts·router.ts（v1 别名）·agent/（投影现算）·foragents.md（契约文档同步）。
4. **Does not own** 新表/JSONB · 自动落库 · 外网部署 · agent 框架依赖。
5. **User flow** 用户的 agent 读 foragents → 配 MCP → 按问题调三级面 → 收到带边界画像 → 提案回写。
6. **Minimum** MA-1（P0 修 bug+真链）。
7. **Test method** 真链测试取代 mock 断言 + 9 工具端到端 + 宿主真机记录 + foragents.md 契约同步。

## 6. 待确认

1. 版本治理选 **A（v1 别名层，推荐）** 还是 B（MCP 改指 /api）？
2. `boundary.coverage` 三档（strong/thin/absent）字段名与语义 OK？（absent=「明确答不了」）
3. 执行顺序：MA-1 先行修 P0，然后 MA-2（契约主体）→ MA-4（真机）→ MA-3（HTTP）？（建议此序）
