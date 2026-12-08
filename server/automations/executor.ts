/**
 * B2/B3 — run pipeline. Calls the real LLM when a key is configured; when the
 * key is absent or the call fails, falls back to a deterministic proposal and
 * records the mode so the UI can be honest about it (OPEN O1).
 * Either way the output is a pending proposal — never a direct write.
 */
import { eq } from 'drizzle-orm';
import type { Config } from '../config.ts';
import type { Database } from '../persistence/client.ts';
import { clusterMembers, items } from '../persistence/schema.ts';
import { createProposal } from '../repo/proposals.ts';
import { chatComplete, extractJson, LlmError } from '../agent/llm.ts';

export type ExecOutcome = {
  steps: string[];
  summary: string;
  proposalId: string | null;
  error?: string;
  /** How the proposal text was produced. */
  mode: 'llm' | 'fallback';
};

/** Pick one visible item as the proposal target (OPEN O2). */
export async function targetItem(
  db: Database, clusterId: string | null, visibleIds: Set<string> | null,
): Promise<{ id: string; title: string } | null> {
  if (clusterId) {
    const memberRows = await db.select({ item_id: clusterMembers.item_id })
      .from(clusterMembers).where(eq(clusterMembers.cluster_id, clusterId));
    for (const row of memberRows) {
      if (!visibleIds || visibleIds.has(row.item_id)) {
        const found = await db.select({ id: items.id, title: items.title }).from(items)
          .where(eq(items.id, row.item_id)).then((r) => r[0]);
        if (found) return found;
      }
    }
    return null;
  }
  /* Prefer confirmed facts, but fall back to any visible item so an automation
     can still produce a review target on a young workspace. */
  const rows = await db.select({ id: items.id, title: items.title, status: items.status }).from(items).limit(100);
  rows.sort((a, b) => (a.status === 'confirmed' ? -1 : 0) - (b.status === 'confirmed' ? -1 : 0));
  for (const row of rows) {
    if (!visibleIds || visibleIds.has(row.id)) return { id: row.id, title: row.title };
  }
  return null;
}

type LlmProposal = { value: string; rationale: string };

/** Ask the model for one reviewable proposal about the target item. */
async function proposeWithLlm(
  config: Config, automationName: string, instruction: string, targetTitle: string,
): Promise<LlmProposal | null> {
  const result = await chatComplete(config, [
    {
      role: 'system',
      content: 'You are GSC automation. Produce ONE reviewable proposal as JSON: {"value": string (<=300 chars, the proposed fact/tag/summary), "rationale": string (<=200 chars, why)}. No prose outside JSON.',
    },
    {
      role: 'user',
      content: `Automation: ${automationName}\nInstruction: ${instruction}\nTarget item: ${targetTitle}`,
    },
  ]);
  const parsed = extractJson(result.content) as Partial<LlmProposal> | null;
  if (!parsed || typeof parsed.value !== 'string' || !parsed.value.trim()) return null;
  return { value: parsed.value.trim().slice(0, 300), rationale: String(parsed.rationale ?? '').slice(0, 200) };
}

function deterministic(
  input: { name: string; instruction: string }, targetTitle: string,
): LlmProposal {
  return {
    value: `[自动化] ${input.name}：${input.instruction.slice(0, 240)}`,
    rationale: `基于条目「${targetTitle}」的规则匹配结果`,
  };
}

export async function executeAutomation(
  db: Database,
  input: {
    automationId: string; name: string; instruction: string;
    targetClusterId: string | null; ownerId: string;
    visibleIds?: Set<string> | null;
    /** Present = try the real LLM; absent = deterministic fallback. */
    config?: Config;
  },
): Promise<ExecOutcome> {
  const steps: string[] = [];
  try {
    steps.push(`检索边界：${input.targetClusterId ? `cluster ${input.targetClusterId}` : '当前可见全部条目'}`);
    const target = await targetItem(db, input.targetClusterId, input.visibleIds ?? null);
    steps.push(`提取证据：${target ? `命中条目 ${target.title}` : '范围内无可见条目'}`);
    if (!target) {
      steps.push('构造提案：跳过（无目标条目）');
      return { steps, summary: '自动化已执行，但范围内没有可引用的条目', proposalId: null, mode: 'fallback' };
    }

    let proposalText: LlmProposal;
    let mode: ExecOutcome['mode'] = 'fallback';
    if (input.config) {
      try {
        const llm = await proposeWithLlm(input.config, input.name, input.instruction, target.title);
        if (llm) {
          proposalText = llm;
          mode = 'llm';
          steps.push('构造提案：LLM 已生成');
        } else {
          proposalText = deterministic(input, target.title);
          steps.push('构造提案：LLM 返回不可解析，已降级');
        }
      } catch (e) {
        const kind = e instanceof LlmError ? e.kind : 'provider';
        proposalText = deterministic(input, target.title);
        steps.push(`构造提案：LLM 不可用（${kind}），已降级`);
      }
    } else {
      proposalText = deterministic(input, target.title);
      steps.push('构造提案：未配置 LLM，使用确定性模板');
    }

    const proposal = await createProposal(db, {
      kind: 'metadata',
      target_id: target.id,
      proposed_value: proposalText.value,
      rationale: `${proposalText.rationale}（来源：自动化 ${input.automationId}，${mode === 'llm' ? 'LLM' : '规则'}）`,
      source: 'agent',
    });
    steps.push(`已生成提案 ${proposal.id}，等待裁决`);
    return { steps, summary: `${input.name} 产出 1 条待裁决提案`, proposalId: proposal.id, mode };
  } catch (e) {
    steps.push('构造提案：失败');
    return {
      steps, summary: '自动化执行失败',
      proposalId: null,
      error: e instanceof Error ? e.message : 'unknown error',
      mode: 'fallback',
    };
  }
}
