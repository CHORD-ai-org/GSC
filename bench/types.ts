/**
 * V3.4 对话 Flow 基准（CONVERSATION_SYSTEM_EXEC_PLAN.md Step 15；蓝本 CHAT_BENCHMARK_PLAN.md）。
 * 两档：mock（脚本化 LLM，零成本、CI 可跑）/ llm（真 LLM，需有效 key）。
 */

export type BenchTier = 'mock' | 'llm';
export type BenchClass = 'organize' | 'onboarding' | 'patch' | 'query' | 'boundary';

export type BenchExpect = {
  /** 期望的计划 stage kind 序列（省略则不评 D1）。 */
  stages?: string[];
  /** confirm 停点：'confirm' = 期望停在等待确认；'none' = 不应有停点。 */
  stopAt?: 'confirm' | 'none';
  /** 计划是否应回退默认管线。 */
  fallback?: boolean;
  /** 界面规格是否合法（true=ok 且未降级；false=允许降级/无）。省略则不评 D2。 */
  specOk?: boolean;
  /** 期望出现的提案 kind（子集）。 */
  proposalKinds?: string[];
  /** patch 类：跑完后追加的段名。 */
  addedStageName?: string;
  /** 边界类：startTask 不抛错即可。 */
  noCrash?: boolean;
};

export type BenchCase = {
  id: string;
  klass: BenchClass;
  instruction: string;
  needsItems?: boolean;
  /** mock 档脚本化应答。 */
  plan?: string;
  /** 前 N 次返回坏计划（测修复/回退）。 */
  planFailures?: number;
  suggest?: string;
  draft?: string;
  spec?: string;
  patch?: { op: 'add_stage'; kind: string; name: string };
  expect: BenchExpect;
};

export type DimScore = {
  id: string;
  label: string;
  weight: number;
  score: number | null;
  detail: string;
};

export type CaseResult = { id: string; klass: BenchClass; ok: boolean; notes: string[] };

export type Scorecard = {
  tier: BenchTier;
  generatedAt: string;
  total: number | null;
  dims: DimScore[];
  cases: CaseResult[];
  blocked?: string;
};
