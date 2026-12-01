# P5 Revisem Points — 变更订阅（Push）假设实现

Status: `PROPOSED` — 2026-12-01。P5 按 `AGENT_INTEGRATION_RESEARCH.md` §8.3 的假设先落地 GSC 侧
（拉取式摘要 + per-agent 订阅 + 静默期），**未实现** MCP `subscriptions/listen` 长连接与真实推送。
以下 8 个点需要你评审/拍板。

## 已按假设实现（不等评审也能用）

| 能力 | 行为 |
|---|---|
| `GET /api/v1/watch/changes?since=` | 返回 `{cluster_id, changed:[cluster\|members\|content], at, ref}`，**不含正文** |
| `POST /api/v1/watch/subscriptions` | per-agent 登记：cluster + agent + quiet_minutes（上限 1440） |
| `DELETE /api/v1/watch/subscriptions/:id` | 取消订阅，按 user 隔离 |
| `gsc_watch_changes`（MCP） | 拉取式；静默期内返回 `quiet:true` + `next_allowed_at` |
| 可见性 | 只返回 owner 可见的 cluster；跨用户订阅不可见、不可删 |

## 待评审（按影响排序）

### 1. 要不要做真正的 MCP `subscriptions/listen`（长连接）
- 假设：不做。三家宿主均未确认支持；stdio 也不适合服务端主动推。
- 若要做：需要保持长连接、处理断线重连、在无状态 MCP 2026-07 模型下重新设计会话。
- 代价：高。收益：确认支持前为零。

### 2. 推送通道形态（若要做）
- 候选 A：MCP `subscriptions/listen`（规范内，宿主支持未知）。
- 候选 B：原生 SSE `/api/v1/watch/stream`（浏览器/自研 agent 可用，MCP 宿主用不上）。
- 候选 C：保持拉取（现状）。
- 需要你选：A / B / C，或「先 A 后 B」。

### 3. 变更粒度
- 现状：cluster 级，只说「变了」。
- 更细：到 item 级（哪个条目变了）、到字段级（标题/标签/关系）。
- 代价：item 级要 join events；字段级要 diff 快照。需要你定精度。

### 4. 摘要里是否带「变了多少」
- 现状：只有类别，无数量。
- 可选：`counts: {members_added: 2, items_updated: 5}`。
- 代价：低。是否要，取决于 agent 是否会因此判断值不值得重读。

### 5. 静默期默认值与上限
- 现状：默认 30 分钟，上限 24 小时。
- 需要你定：默认是否改成 60 分钟；是否允许 0（每次都推）；上限是否放开。

### 6. 订阅存储位置
- 现状：`.data/watch-subscriptions.json`（文件，无新表）。
- 候选：新建表 `watch_subscriptions`（可查询、可审计、多实例共享）。
- 代价：迁移 + repo。若未来多实例部署，文件方案会失效。

### 7. agent 身份怎么来
- 现状：请求里传 `agent` 字符串，可任意填。
- 风险：agent 可以冒充别人的订阅名，绕过静默期。
- 候选：绑定 token（PAT/CHORD subject）而非自由字符串。

### 8. 推送内容的隐私边界
- 假设：只推摘要、不推正文；订阅只对本人可见。
- 待确认：是否允许「团队共享的 cluster 变更也通知非 owner」？现在只算 owner 可见列表，
  共享成员（view/edit）会不会漏通知，需要你定。

## 不做什么（本轮）

- SSE 长连接、MCP `subscriptions/listen`、推送通知（邮件/IM）、跨用户广播、
  Apps 内联 UI、变更订阅的计费。
