# Agent 读写 GSC 验收指引

> 状态：已实测通过（2026-12-08）。用于 workbuddy / openresearch 双客户端交叉验收。

## 0. 结论先行

GSC 侧通道已打通，两个客户端都能**上传**并**读取**，且互相可见。
唯一需要你做的是：在各自客户端里配好 base URL + token，然后各跑一遍。

## 1. 前置条件

| 项 | 值 |
|---|---|
| GSC API | `http://127.0.0.1:8788`（本地实例） |
| 健康检查 | `GET /healthz` → `{"ok":true}` |
| 认证 | `Authorization: Bearer <token>`（设置 → 账户 → 新建 token，scope=rw） |

> 本机浏览器会话（无 token）不受限；**agent 必须带 token**，否则写入会落到 `usr_local` 而不是你的账户下。

## 2. 上传（写）

```
POST /api/v1/ingest/batch
Content-Type: application/json
Authorization: Bearer <token>
```

```json
{
  "group": { "client": "workbuddy", "project": "e2e", "session_id": "sess-001" },
  "docs": [
    { "external_id": "e2e-1", "title": "条目标题", "content_text": "正文内容" }
  ]
}
```

要点：
- `client` 只接受 `opencode | codex | workbuddy | openresearch | manual`（本轮已加 openresearch）
- `group.project` 与 `group.session_id` 必填，非空
- `docs` 每批 1–50 条；`external_id` ≤200 字符
- 返回 `item_ids`，记下来用于读取验证

成功响应示例（实测）：

```json
{"ok":true,"source_id":"src_103d4aa8-...","imported":1,"skipped":0,
 "block_proposals":1,"item_ids":["raw_8dd81394-9324-4492-baa2-2cbf098062be"]}
```

## 3. 读取（读）

| 用途 | 请求 |
|---|---|
| 读单条全文 | `GET /api/v1/items/<item_id>` |
| 搜索 | `GET /api/v1/search?q=<关键词>`（中文需 URL 编码） |
| 批量列表 | `GET /api/v1/items?limit=20` |
| 事件/变更 | `GET /api/v1/watch/changes?since=<ISO 时间>` |

读单条实测返回：

```json
{"ok":true,"item":{"id":"raw_...","title":"...","origin":"import",
 "source_label":"sync:agent:e2e-1","status":"active","version":1}}
```

注意 `origin=import`、`source_label=sync:agent:<external_id>` —— 用这两个字段判断内容是否来自 agent。

## 4. 双客户端交叉验收步骤

| # | 谁来跑 | 动作 | 期望 |
|---|---|---|---|
| 1 | workbuddy | 按 §2 上传，`client=workbuddy` | 拿到 `item_ids` |
| 2 | openresearch | 按 §2 上传，`client=openresearch` | 拿到 `item_ids` |
| 3 | workbuddy | 用 workbuddy 的 token 读 openresearch 的 item_id | 能读到，`source_label=sync:agent:<ors external_id>` |
| 4 | openresearch | 用自己的 token 读 workbuddy 的 item_id | 能读到 |
| 5 | 任一 | 搜索对方上传的标题关键词 | 能命中 |
| 6 | 你 | 打开 GSC 工作台「原始信息」 | 两条都在，`来源` 显示 agent 标签 |

已实测的结论（本轮）：

- workbuddy 上传 → `imported:1`，`raw_8dd81394…`
- openresearch 上传 → `imported:1`，`raw_a4869087…`
- workbuddy token 读 openresearch 条目 → **成功**，`title=OpenResearch 上传测试`
- 搜索「上传测试」（URL 编码）→ `hits:1`

## 5. 常见失败

| 现象 | 原因 | 处理 |
|---|---|---|
| `Invalid ingest batch body` | 缺 `group.session_id` / 用了 `items` 而非 `docs` / client 不在白名单 | 对照 §2 |
| `401 unauthorized` | token 没带或已删 | 重新建 token |
| 写入后自己看不到 | 用的是浏览器会话写入（落到 `usr_local`），却用另一个 token 读 | 统一用同一 token |
| 搜索中文无结果 | URL 未编码 | `--data-urlencode` 或 `encodeURIComponent` |
| `429 rate_limited` | AC 额度耗尽 | 充值或换账户（见 `CREDITS_PLAN.md`） |

## 6. 已知边界

- **单租户可见性**：当前 token 与本地账户同属一个 workspace；跨账户隔离靠 `owner_id`，但 agent token 默认归属创建者。
- **写入即草案**：agent 上传落到 `origin=import`、`status=active`，不自动进 cluster；聚类仍走提案流。
- **无删除权**：token scope=rw 不能 purge（需 `destroy` 权限位）。
- **文件上传另走**：二进制走 `POST /api/v1/ingest/file`，不是本文的 batch 接口。

## 7. 一键复跑（本机）

```bash
TOKEN=$(curl -s -X POST http://127.0.0.1:8788/api/v1/tokens \
  -H 'content-type: application/json' \
  -d '{"name":"agent-e2e","scope":"rw"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')

curl -s -X POST http://127.0.0.1:8788/api/v1/ingest/batch \
  -H "authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"group":{"client":"workbuddy","project":"e2e","session_id":"s1"},
       "docs":[{"external_id":"t1","title":"往返测试","content_text":"hello"}]}'

curl -s --get --data-urlencode "q=往返测试" http://127.0.0.1:8788/api/v1/search \
  -H "authorization: Bearer $TOKEN"
```

## 8. 跨客户端真实流程实测（2026-12-08）

场景：在 workbuddy 说一个想法，之后在 openresearch 里问起它。

### 8.1 已跑通的部分

| 步骤 | 实测结果 |
|---|---|
| workbuddy 写入想法（`client=workbuddy`） | `imported:1` → `raw_e50b9d80…` |
| openresearch 搜关键词「夜间无感干预」 | `hits:1`，snippet 直接带原文 |
| openresearch 搜「智能床垫」 | `hits:1` |
| 读单条 | `fields.content_text` 是完整正文 |

### 8.2 实测发现的断点：搜索只做字面匹配

`server/repo/search.ts:48` 用的是 `LIKE '%<整串>%'`，没有分词、没有语义召回。

| openresearch 里的提问 | 结果 |
|---|---|
| 「夜间无感干预」 | ✅ 命中 |
| 「传感器」 | ✅ 命中 |
| 「我之前是不是说过一个关于床垫的想法」 | ❌ 0 命中 |
| 「睡眠数据 习惯」 | ❌ 0 命中 |

原因：整句当字面串去 `LIKE`，一个长句几乎不可能出现在正文里。

**这正是「换个客户端再问」最容易踩的坑**：用户不会用关键词提问，会直接说人话。

### 8.3 当前可用的替代路径（agent 侧）

不要整句丢给 `/api/search`，先拆词多次检索、合并去重：

```
POST /api/search?q=床垫   → hit
POST /api/search?q=智能   → hit
POST /api/search?q=干预   → hit
POST /api/search?q=想法   → miss（正文里没有这个词）
→ 合并去重得到 1 条，再 GET /api/items/<id> 取全文
```

实测：拆出「床垫 / 智能 / 干预」三个词，每个都能命中同一条 `raw_e50b9d80…`；
「想法」不命中是因为正文里确实没这个词——这是预期的，正确做法是丢弃未命中的词而不是放弃整个查询。

### 8.4 读全文的正确姿势

```
GET /api/v1/items/<id>
→ item.fields.content_text   ← 正文在这里，不在顶层
```

顶层只有 `id/type/title/domain/origin/source_label/status/version/created_at/updated_at`。

### 8.5 已实施（2026-12-08）

`/api/search` 改为多词匹配，仍在字面检索范围内（未引入向量/语义）：

| 改动 | 位置 |
|---|---|
| `searchTerms()`：拆词 + 中文内嵌切停用词 + 剔除单字 | `server/repo/search.ts` |
| items / tags / clusters / contexts 四处 OR 匹配 | 同上 |
| 按命中词数排序（命中多的在前） | 同上 |
| snippet 用首个真正命中的词开窗 | 同上 |

实测（写入一条 GSC 自述后）：

| 问句 | 修复前 | 修复后 |
|---|---|---|
| `GSC是什么` | 0 | ✅ 3 条，GSC 自述排第一 |
| `什么是GSC` | 0 | ✅ 命中 |
| `GSC是干什么的` | 0 | ✅ 命中 |
| `我之前是不是说过一个关于床垫的想法` | 0 | ✅ 命中床垫那条 |
| `传感器` / `床垫` / `干预` | 1 | 1（无回归） |
| `这个系统是做什么的` | 0 | 0（纯指代，超出字面检索） |

### 8.6 库里的 GSC 自述（2026-12-08）

L2 修好后仍需库里有内容才能回答。已从 `README.md` 写入一条权威自述：

| 项 | 值 |
|---|---|
| 条目 | `GSC 是什么（README 定义）` |
| 外部 id | `gsc-readme-what-is-gsc` |
| 来源 | `README.md` 原文（Global Shared Context / 五个核心概念 / 「不是笔记应用、向量库、agent runtime 包装」） |
| 命中 | `GSC是什么` / `什么是GSC` / `GSC是干什么的` / `GSC和笔记软件有什么区别` 均排第一 |

> 内容是 README 的原文摘录，未改写定位。要更新请改 README 后重新写入。

### 8.7 修掉的一个真问题：snippet 给的是元数据

第一版实测发现 agent 拿到的 snippet 是：
`…6-43ca-4315-8dd5-f8995733382e gsc 是什…` —— 全是 id 和来源标签，没有答案。

根因：`itemTextForFilter()` 把 `id / title / type / domain / source_label` 排在正文**前面**，
`snippetAround` 从命中位置开窗，命中 `gsc` 时窗口落在元数据上。

修法：`snippetFor(text, terms, body)` —— 命中词若出现在条目自身的 fields（正文）里，
**直接从正文开窗**；只有正文没命中才回退到整串。

修复后 agent 拿到：
`GSC — Global Shared Context。Turns fragmented information into persistent, addressable, and…`

### 8.8 后续建议（未实现）

| 优先级 | 改动 | 理由 |
|---|---|---|
| P1 | ~~多词 OR~~ | ✅ 已做 |
| P2 | ~~按命中词数排序~~ | ✅ 已做 |
| P3 | agent 侧加一层「先查 profile / cluster 再查 items」 | 用户问的常是主题而不是原文词 |
| — | 语义检索（向量） | 属于 AGENTS.md §7 禁区，本期不做 |

### 8.9 结论

**写入 → 对方读取 → 取到原文 → 用人话问起它**，四步都已实测通。

L2 现在能回答「GSC 是什么」这类问句——前提是库里确实有对应内容（§8.5 先写入了一条自述）。
如果库里没有，返回空是正确行为，不是接口故障。

仍然不做的：纯指代（「这个系统」）和语义改写，属 `DESIGN_BOUNDARIES.md` §3 禁区。
