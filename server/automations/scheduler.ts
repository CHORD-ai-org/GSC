/**
 * B3 — due scan + event hooks for automations. No queue, no event bus:
 * one 60s worker tick and two direct calls at existing execution points.
 * A run may produce at most one proposal, keyed by automation + run id.
 */
import type { Config } from '../config.ts';
import type { Database } from '../persistence/client.ts';
import { automations } from '../persistence/schema.ts';
import { eq } from 'drizzle-orm';
import { executeAutomation } from './executor.ts';
import {
  startRun, finishRun, bumpProposalCount, type AutomationDTO,
} from '../repo/automations.ts';

export type DuePolicy = { kind: 'interval'; minutes: number } | { kind: 'daily'; hour: number; minute: number } | { kind: 'weekly'; day: number; hour: number; minute: number };

/** Parse the small cron subset used by the UI. Unparseable => never due. */
export function parseDuePolicy(expr: string): DuePolicy | null {
  const s = (expr ?? '').trim();
  let m = /^every:(\d+)$/.exec(s);
  if (m) {
    const minutes = Math.max(5, Number(m[1]));
    return { kind: 'interval', minutes };
  }
  m = /^daily:(\d{1,2}):(\d{1,2})$/.exec(s);
  if (m) return { kind: 'daily', hour: +m[1], minute: +m[2] };
  m = /^weekly:(\d):(\d{1,2}):(\d{1,2})$/.exec(s);
  if (m) return { kind: 'weekly', day: +m[1], hour: +m[2], minute: +m[3] };
  return null;
}

export function isDue(auto: AutomationDTO, now: Date): boolean {
  if (auto.status !== 'active' || auto.trigger !== 'schedule') return false;
  const policy = parseDuePolicy(auto.cron_expr);
  if (!policy) return false;
  if (!auto.last_run_at) return true;
  const last = new Date(auto.last_run_at);
  if (policy.kind === 'interval') return now.getTime() - last.getTime() >= policy.minutes * 60_000;
  // daily / weekly: due when the scheduled slot has passed since last run.
  const slot = new Date(now);
  slot.setHours(policy.hour, policy.minute, 0, 0);
  if (policy.kind === 'weekly') {
    const delta = (policy.day - slot.getDay() + 7) % 7;
    slot.setDate(slot.getDate() + delta);
  }
  if (slot > now) slot.setDate(slot.getDate() - (policy.kind === 'weekly' ? 7 : 1));
  return slot > last;
}

/** Run one rule through the same executor as Run Now; returns proposal id or null. */
async function performRun(db: Database, auto: AutomationDTO, trigger: string, config?: Config): Promise<string | null> {
  const run = await startRun(db, auto.id, auto.owner_id, trigger);
  const outcome = await executeAutomation(db, {
    automationId: auto.id, name: auto.name, instruction: auto.instruction,
    targetClusterId: auto.target_cluster_id, ownerId: auto.owner_id, config,
  });
  await finishRun(db, run.id, {
    status: outcome.error ? 'failed' : 'completed',
    steps: outcome.steps, summary: outcome.summary,
    proposalId: outcome.proposalId, error: outcome.error ?? '',
  });
  if (outcome.proposalId) await bumpProposalCount(db, auto.id);
  return outcome.proposalId;
}

/** Worker tick. Sequential by design: bounded by the small number of rules. */
export async function runDueAutomations(db: Database, now = new Date(), config?: Config): Promise<{ due: number; proposals: number }> {
  const rows = await db.select().from(automations);
  const due = rows.filter((r) => isDue({
    id: r.id, owner_id: r.owner_id, name: r.name, description: r.description,
    category: r.category as AutomationDTO['category'], trigger: r.trigger as AutomationDTO['trigger'],
    cron_expr: r.cron_expr, schedule_label: r.schedule_label,
    target_cluster_id: r.target_cluster_id, instruction: r.instruction,
    status: r.status as AutomationDTO['status'],
    last_run_at: r.last_run_at?.toISOString() ?? null,
    proposal_count: r.proposal_count,
    created_at: r.created_at.toISOString(), updated_at: r.updated_at.toISOString(),
  }, now));
  let proposals = 0;
  for (const auto of due) {
    const result = await performRun(db, {
      id: auto.id, owner_id: auto.owner_id, name: auto.name, description: auto.description,
      category: auto.category as AutomationDTO['category'], trigger: auto.trigger as AutomationDTO['trigger'],
      cron_expr: auto.cron_expr, schedule_label: auto.schedule_label,
      target_cluster_id: auto.target_cluster_id, instruction: auto.instruction,
      status: auto.status as AutomationDTO['status'],
      last_run_at: auto.last_run_at?.toISOString() ?? null,
      proposal_count: auto.proposal_count,
      created_at: auto.created_at.toISOString(), updated_at: auto.updated_at.toISOString(),
    }, 'schedule', config);
    if (result) proposals += 1;
  }
  return { due: due.length, proposals };
}

/** Event hooks: only rules whose trigger matches and which belong to the actor. */
export async function fireAutomationHook(
  db: Database,
  input: { trigger: 'on_material' | 'on_conflict'; ownerId: string; clusterId?: string | null; config?: Config },
): Promise<{ fired: number; proposals: number }> {
  const rows = await db.select().from(automations)
    .where(eq(automations.owner_id, input.ownerId));
  const matched = rows.filter((r) =>
    r.status === 'active' && r.trigger === input.trigger
    && (!input.clusterId || !r.target_cluster_id || r.target_cluster_id === input.clusterId));
  let proposals = 0;
  for (const r of matched) {
    const result = await performRun(db, {
      id: r.id, owner_id: r.owner_id, name: r.name, description: r.description,
      category: r.category as AutomationDTO['category'], trigger: r.trigger as AutomationDTO['trigger'],
      cron_expr: r.cron_expr, schedule_label: r.schedule_label,
      target_cluster_id: r.target_cluster_id ?? input.clusterId ?? null,
      instruction: r.instruction, status: r.status as AutomationDTO['status'],
      last_run_at: r.last_run_at?.toISOString() ?? null, proposal_count: r.proposal_count,
      created_at: r.created_at.toISOString(), updated_at: r.updated_at.toISOString(),
    }, input.trigger, input.config);
    if (result) proposals += 1;
  }
  return { fired: matched.length, proposals };
}
