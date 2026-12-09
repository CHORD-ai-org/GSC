# bench — 对话 Flow 基准（V3.4，Step 15）

蓝本：`CHAT_BENCHMARK_PLAN.md`；维度定义见 `CONVERSATION_SYSTEM_DESIGN.md` §8。

## 跑法

```sh
npm run bench:mock      # 脚本化 LLM，零成本、CI 可跑 → bench/out/scorecard-mock-*.{json,md}
npm run bench:llm       # 真 LLM（需 GSC_LLM_API_KEY）→ bench/out/scorecard-llm-*.{json,md}
npm run bench:compare -- <old.json> <new.json> [--tolerance 0]   # 回归对比（任一维 ↓ 即红）
```

## 维度

| 维度 | 含义 | mock | llm |
|---|---|---|---|
| D1 计划质量 | stage 序列是否匹配 golden | ✅ | ✅ |
| D2 界面质量 | 规格是否合法（未降级） | ✅ | ✅ |
| D3 LLM 任务层 | 回退是否符合预期 | ✅ | ✅ |
| D4 管线执行 | 停点是否正确 | ✅ | ✅ |
| D5 提案质量 | 期望提案 kind 是否出现 | ✅ | ✅ |
| D6 延迟 | 任务卡/停点 P50/P95 | n/a | ✅ |
| D7 成本 | token / 调用数 | n/a | ✅ |
| D8 计划局部性 | 节点可寻址、评论=针对该节点的提案 | ✅ | ✅ |
| D9 界面安全 | 40 例 DSL 边界/注入回归 | ✅ | ✅ |

总分 = 已评维度加权（mock 自动按剩余维度归一）。

## 基线纪律（拟记 D-114）

改动 `server/agent/` 或 `src/lib/uiflow*.ts` 后，必须 `bench:mock` + `compare` 无回归方可合入——与 vitest 全绿同级门。

## 说明

- 用例与脚本化应答在 `bench/cases.ts`；D9 复用 `src/lib/uiflowCases.ts`（与 CI 回归同一份）。
- `bench/out/` 被 `.gitignore` 忽略（可复跑）；首个基线另存 `bench/baseline.json`。
