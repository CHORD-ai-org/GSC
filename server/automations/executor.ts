/**
 * B1 — deterministic run pipeline. No LLM dependency (OPEN O1): produces a
 * real pending proposal from visible items, with three explicit steps the UI
 * can show. A future LLM-backed executor can replace buildProposal without
 * changing the run/proposal contract.
 */
import { eq } from 'drizzle-orm';
import type { Database } from '../persistence/client.ts';
import { clusterMembers, items } from '../persistence/schema.ts';
import { createProposal } from '../repo/proposals.ts';

export type ExecOutcome = {
  steps: string[];
  summary: string;
  proposalId: string | null;
  error?: string;
};

/** Pick one visible item as the proposal target (OPEN O2). */
async function targetItem(db: Database, clusterId: string | null, visibleIds: Set<string> | null): Promise<string | null> {
  if (clusterId) {
    const memberRows = await db.select({ item_id: clusterMembers.item_id })
      .from(clusterMembers).where(eq(clusterMembers.cluster_id, clusterId));
    for (const row of memberRows) {
      if (!visibleIds || visibleIds.has(row.item_id)) return row.item_id;
    }
    return null;
  }
  /* Prefer confirmed facts, but fall back to any visible non-deleted item so
     an automation can still produce a review target on a young workspace. */
  const rows = await db.select({ id: items.id, status: items.status }).from(items).limit(100);
  rows.sort((a, b) => (a.status === 'confirmed' ? -1 : 0) - (b.status === 'confirmed' ? -1 : 0));
  for (const row of rows) {
    if (!visibleIds || visibleIds.has(row.id)) return row.id;
  }
  return null;
}

export async function executeAutomation(
  db: Database,
  input: {
    automationId: string; name: string; instruction: string;
    targetClusterId: string | null; ownerId: string;
    visibleIds?: Set<string> | null;
  },
): Promise<ExecOutcome> {
  const steps: string[] = [];
  try {
    steps.push(`检索边界：${input.targetClusterId ? `cluster ${input.targetClusterId}` : '当前可见全部条目'}`);
    const target = await targetItem(db, input.targetClusterId, input.visibleIds ?? null);
    steps.push(`提取证据：${target ? `命中条目 ${target}` : '范围内无可见条目'}`);
    if (!target) {
      steps.push('构造提案：跳过（无目标条目）');
      return { steps, summary: '自动化已执行，但范围内没有可引用的条目', proposalId: null };
    }
    const proposal = await createProposal(db, {
      kind: 'metadata',
      target_id: target,
      proposed_value: `[自动化] ${input.name}：${input.instruction.slice(0, 300)}`,
      rationale: `由自动化 ${input.automationId} 生成，待人工裁决。原始指令：${input.instruction.slice(0, 200)}`,
      source: 'agent',
    });
    steps.push(`构造提案：已生成 ${proposal.id}`);
    return { steps, summary: `${input.name} 产出 1 条待裁决提案`, proposalId: proposal.id };
  } catch (e) {
    steps.push(`构造提案：失败`);
    return {
      steps, summary: '自动化执行失败',
      proposalId: null,
      error: e instanceof Error ? e.message : 'unknown error',
    };
  }
}
