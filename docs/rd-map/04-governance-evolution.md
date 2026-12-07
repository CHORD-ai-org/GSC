# Part IV — Governance & Evolution（治理与演化）

> Status: `PROPOSED` · 领域 09–10 · 对应总览 [README.md](README.md)
>
> GSC 的信息会被不同 Agent 使用，也会随着人的认知、项目和环境变化。治理解决
> 「谁可以用」，演化解决「如何可靠地变」。

## 1. 这一层要解决什么

当 GSC 从单人本地工具变成多 Agent、多用户的基础设施，两个问题会同时出现：

1. **治理**：某个 Agent 能读什么、写什么、共享什么？如何追溯、撤销、审计？
2. **演化**：新信息与旧信息冲突时怎么办？如何保留历史认知，而不是简单覆盖？

这两个问题不能等到「以后再做」。数据模型如果假设「所有人可见、所有写入都是事实」，
后面很难补。

---

## 09. Context Governance — 上下文治理

### 定位

建立可靠的权限、身份、溯源和审计机制，让不同 Agent 可以安全地使用 GSC。

### 要解决的问题

- 谁可以读取、修改和共享某个 Context？
- 如何限制 Agent 的访问范围？
- 如何追溯某条信息由谁提交？
- 如何管理 Agent 写入的信息？
- 如何防止不同 Agent 越权访问？

### 具体工作

- Authentication。
- Authorization。
- Context-level Permissions。
- Object-level Permissions。
- Agent Identity。
- Access Scope。
- Provenance。
- Audit Logs。
- Data Ownership。
- Sharing Policies。
- Revocation。

### 关键研究问题

1. 权限的最小粒度是什么：对象、Context、Cluster，还是字段？
2. Agent 身份是「一个 Agent 一个身份」，还是「一个用户一个身份 + Agent 标记」？
3. 共享是复制、引用，还是授权访问？撤销后已读取的内容怎么办？
4. 如何防止 Agent 通过关系/搜索间接推断出越权内容？
5. 审计记录到什么程度：每次读取、每次写入、每次提案裁决？
6. 本地 PAT 与远程 OAuth/CHORD 如何统一成一套授权语义？
7. 多租户/团队/组织权限是否进入 MVP，还是明确延后？

### 当前基础

- PAT token（`read` / `rw`），本地存储；`GSC_AUTH_REQUIRED` 控制强制鉴权。
- `owner_id` 所有权；`shares`（view / edit / manage；`cluster_shares` 已在 0023
  迁入通用 `shares`）；`share_links`。
- `events.actor_id` 记录操作者；提案裁决记录。
- CHORD 资源服务器校验（JWT/JWKS、`gsc.read` / `gsc.propose`、subject→user；
  `server/auth/chord.ts`、`0026_chord_identities.sql`）。
- `SECURITY_MODEL.md` 记录威胁面、授权模型和残余风险。

### 主要缺口

- 没有 object-level ACL；权限主要停留在 Cluster/共享层。
- Agent 身份不完整：PAT 是单一身份；CHORD 只覆盖资源服务器侧，授权服务器/客户端
  全流程未完成。
- 没有正式的权限矩阵（principal × resource × action）。
- `manage` 目前能写内容和加成员，但不能管理 shares；只有 owner 能管理 shares。
- 提案裁决没有 cluster 级角色校验；`proposals` 仍是单用户面（`KNOWN_ISSUES.md`）。
- 没有「读取审计」的完整记录；目前更偏写入/事件。
- 撤销语义不完整：撤销共享后，缓存/已读内容如何处理没有定义。
- 多用户/团队权限明确未进入 MVP，但模型不能假设无限制访问。

### 建议的第一个纵向切片

写一份 **Permission Matrix**，先覆盖最小集合：

| Principal | Resource | Action | 允许条件 | 审计 |
|---|---|---|---|---|
| Owner | Cluster | read / write / share | owner_id 匹配 | 是 |
| Shared user (view) | Cluster | read | share 存在且未撤销 | 是 |
| Shared user (edit) | Cluster | read + write content / propose | share 角色为 edit | 是 |
| Shared user (manage) | Cluster | read + write + adjudicate + manage shares | share 角色为 manage | 是 |
| Agent (read) | Context | read | token scope + 可见性 | 是 |
| Agent (rw) | Context | read + propose | token scope + 可见性 | 是 |
| Agent | Object | write | 只能通过 proposal | 是 |

然后写一组「拒绝优先」测试：未授权读取、越权搜索、撤销后访问、跨 Cluster 推断。

### 验证信号

- 未授权访问返回 0 次（用测试兜底，不靠人工检查）。
- 每次写入都能回答「谁、何时、通过什么身份、改了什么」。
- 撤销共享后，后续访问立即失败；缓存/上下文包有过期策略。
- Agent 只能通过 proposal 写入；没有直写旁路。
- 权限模型不依赖某个 Agent 框架或 LLM Provider。

### 风险

- **过度设计**：在 MVP 阶段引入企业级 ACL/组织/审批流，拖慢核心验证。
- **身份碎片化**：PAT、OAuth、CHORD、本地用户四套身份并存，审计无法统一。
- **隐式放宽**：共享一个 Cluster 意外暴露其成员的全部关系。
- **撤销不彻底**：已缓存的 Context 仍然可读。
- **权限与检索耦合**：检索层忘记过滤，导致越权内容出现在结果里。

---

## 10. Context Evolution — 上下文演化

### 定位

让 Context 随着新信息、新认知和新决策可靠地变化，而不是静态覆盖。

### 要解决的问题

- 当新信息与旧信息冲突时怎么办？
- 如何区分事实变化与观点变化？
- 如何保留历史认知，而不是简单覆盖？
- 如何判断一条信息已经过时？
- Agent 更新 Context 时，如何确保不会破坏原有结构？

### 具体工作

- Context Update。
- Versioning。
- Change Tracking。
- Conflict Detection。
- Information Validation。
- Belief Revision。
- Temporal Context。
- Obsolete Information Detection。
- Human Confirmation。
- Agent Contribution Review。

### 关键研究问题

1. 变更的最小单位是什么：字段、对象、关系、Context 成员，还是整个 Context？
2. 版本是线性历史、分支历史，还是事件流？
3. 如何区分「事实变了」「观点变了」「只是补充」？
4. 冲突是自动检测、Agent 提议，还是人工标记？
5. 过时的信息是删除、归档、标记，还是保留但降低权重？
6. Agent 的更新如何不破坏 Context 的结构和边界？
7. 如何让「旧认知」仍然可查，但不误导当前任务？

### 当前基础

- 提案制：所有机器变更先进入 `proposals`，人工裁决后生效。
- `events` 追加式事件；`item_content` 保留原文。
- `confirmed` 标签；`superseded` / `outdated` 状态（R3 T302）。
- `POST /api/clusters/:id/conflicts`：在同一 CQ 的答案材料之间检测冲突（G10 M4；
  需要 LLM key，无 key 时返回明确原因）。
- `server/agent/export.ts` 的自检包含未解决冲突。
- 软删除与恢复。

### 主要缺口

- 没有统一的版本模型：对象、关系、Context 成员的版本语义不一致。
- 冲突检测目前只在特定场景（同一 CQ 的答案材料）可用，不是通用能力。
- 没有 belief revision / temporal context 的正式模型。
- 过时检测主要靠人工/规则，没有系统化的时效策略。
- Agent 贡献的审查流程有提案制，但缺少「结构破坏」检查。
- 没有「历史认知视图」：旧版本可查，但默认视图如何呈现未定义。

### 建议的第一个纵向切片

先定义 **Change Semantics**，用四种变更覆盖大多数场景：

| 变更类型 | 含义 | 例子 | 处理 |
|---|---|---|---|
| **Append** | 新增信息，不否定旧信息 | 新增一条证据 | 新对象/新关系，旧对象不变 |
| **Correct** | 修正错误，旧信息不再成立 | 修正日期/名称 | 保留旧版本，标记 corrected |
| **Supersede** | 新信息替代旧信息 | 新决策替代旧决策 | 旧对象 `superseded_by` 新对象 |
| **Conflict** | 两条信息不能同时为真 | 两个来源给出相反结论 | 保留两者，生成冲突提案，等待裁决 |

然后为每种变更写一个真实案例和测试，确保：

- 历史可重建；
- 冲突不会被静默合并；
- 旧信息仍然可寻址；
- Agent 不能通过「更新」绕过提案制。

### 验证信号

- 任意一次变更都能重建「之前是什么、之后是什么、为什么」。
- 冲突不会被静默覆盖，而是以 proposal/flag 呈现。
- 过时信息仍然可查，但默认视图/检索会降低权重或提示。
- Agent 更新 Context 时，结构约束（必填字段、关系类型、成员边界）仍然成立。
- 人类确认是最终权威；Agent 只能提议。

### 风险

- **静默覆盖**：为了简单，直接 UPDATE，历史丢失。
- **历史膨胀**：每个字段都存版本，存储和查询成本失控。
- **冲突疲劳**：每个小差异都生成冲突，用户不再处理。
- **语义漂移**：同一字段在不同版本中含义变化，无法比较。
- **过度自动化**：Agent 自动「修正」事实，绕过人类确认。

---

## 这一层的完成标准

Phase 04 结束时，至少应能证明：

1. 权限矩阵可执行，未授权访问为 0。
2. 每次写入可追溯到身份、时间、来源和变更类型。
3. 冲突不会被静默合并；旧认知可查。
4. 版本/变更语义在对象、关系、Context 成员上一致。
5. 撤销共享/权限后，后续访问立即失效。

> 治理与演化不是「上线前再补」的安全层。它们会反向约束数据模型、检索和 Agent 接入，
> 应在 Phase 01–03 就保留扩展点。
