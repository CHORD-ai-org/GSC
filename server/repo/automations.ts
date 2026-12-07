/**
 * B1 — automation rules and run logs. Owner-scoped: no global visibility.
 * Run logs keep the produced proposal id; the proposal itself remains the
 * single source of truth for human review (D-042).
 */
import { randomUUID } from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import type { Database } from '../persistence/client.ts';
import { automationRuns, automations } from '../persistence/schema.ts';
import type { AutomationCategory, AutomationTrigger } from '../automations/catalog.ts';

export type AutomationDTO = {
  id: string; owner_id: string; name: string; description: string;
  category: AutomationCategory; trigger: AutomationTrigger;
  cron_expr: string; schedule_label: string;
  target_cluster_id: string | null; instruction: string;
  status: 'active' | 'paused'; last_run_at: string | null; proposal_count: number;
  created_at: string; updated_at: string;
};

export type RunDTO = {
  id: string; automation_id: string; trigger: string; status: 'running' | 'completed' | 'failed';
  steps: string[]; summary: string; proposal_id: string | null; error: string;
  started_at: string; finished_at: string | null;
};

function dto(r: typeof automations.$inferSelect): AutomationDTO {
  return {
    id: r.id, owner_id: r.owner_id, name: r.name, description: r.description,
    category: r.category as AutomationCategory, trigger: r.trigger as AutomationTrigger,
    cron_expr: r.cron_expr, schedule_label: r.schedule_label,
    target_cluster_id: r.target_cluster_id, instruction: r.instruction,
    status: r.status as 'active' | 'paused',
    last_run_at: r.last_run_at?.toISOString() ?? null, proposal_count: r.proposal_count,
    created_at: r.created_at.toISOString(), updated_at: r.updated_at.toISOString(),
  };
}

function runDto(r: typeof automationRuns.$inferSelect): RunDTO {
  let steps: string[] = [];
  try { steps = JSON.parse(r.steps) as string[]; } catch { steps = []; }
  return {
    id: r.id, automation_id: r.automation_id, trigger: r.trigger,
    status: r.status as RunDTO['status'], steps, summary: r.summary,
    proposal_id: r.proposal_id, error: r.error,
    started_at: r.started_at.toISOString(), finished_at: r.finished_at?.toISOString() ?? null,
  };
}

export async function createAutomation(
  db: Database,
  input: { ownerId: string; name: string; description?: string; category: AutomationCategory; trigger: AutomationTrigger; cronExpr?: string; scheduleLabel?: string; targetClusterId?: string | null; instruction: string },
): Promise<AutomationDTO> {
  const now = new Date();
  const row = await db.insert(automations).values({
    id: `atm_${randomUUID()}`, owner_id: input.ownerId,
    name: input.name.slice(0, 80), description: (input.description ?? '').slice(0, 200),
    category: input.category, trigger: input.trigger,
    cron_expr: (input.cronExpr ?? '').slice(0, 120),
    schedule_label: (input.scheduleLabel ?? '').slice(0, 80),
    target_cluster_id: input.targetClusterId ?? null,
    instruction: input.instruction.slice(0, 4000),
    status: 'active', created_at: now, updated_at: now,
  }).returning().then((r) => r[0]);
  return dto(row);
}

export async function listAutomations(db: Database, ownerId: string): Promise<AutomationDTO[]> {
  const rows = await db.select().from(automations)
    .where(eq(automations.owner_id, ownerId))
    .orderBy(desc(automations.created_at));
  return rows.map(dto);
}

export async function getAutomation(db: Database, id: string, ownerId: string): Promise<AutomationDTO | undefined> {
  const row = await db.select().from(automations)
    .where(and(eq(automations.id, id), eq(automations.owner_id, ownerId)))
    .then((r) => r[0]);
  return row ? dto(row) : undefined;
}

export async function updateAutomation(
  db: Database, id: string, ownerId: string,
  patch: Partial<Pick<AutomationDTO, 'name' | 'description' | 'trigger' | 'cron_expr' | 'schedule_label' | 'target_cluster_id' | 'instruction' | 'status'>>,
): Promise<AutomationDTO | undefined> {
  const current = await getAutomation(db, id, ownerId);
  if (!current) return undefined;
  const allowed: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(patch)) {
    if (v !== undefined) allowed[k] = v;
  }
  if (Object.keys(allowed).length === 0) return current;
  const row = await db.update(automations)
    .set({ ...allowed, updated_at: new Date() })
    .where(and(eq(automations.id, id), eq(automations.owner_id, ownerId)))
    .returning().then((r) => r[0]);
  return row ? dto(row) : undefined;
}

export async function deleteAutomation(db: Database, id: string, ownerId: string): Promise<boolean> {
  const rows = await db.delete(automations)
    .where(and(eq(automations.id, id), eq(automations.owner_id, ownerId)))
    .returning({ id: automations.id });
  return rows.length > 0;
}

export async function startRun(db: Database, automationId: string, ownerId: string, trigger: string): Promise<RunDTO> {
  const row = await db.insert(automationRuns).values({
    id: `run_${randomUUID()}`, automation_id: automationId, owner_id: ownerId,
    trigger, status: 'running', steps: '[]', summary: '', error: '',
    started_at: new Date(),
  }).returning().then((r) => r[0]);
  return runDto(row);
}

export async function finishRun(
  db: Database, runId: string,
  patch: { status: 'completed' | 'failed'; steps?: string[]; summary?: string; proposalId?: string | null; error?: string },
): Promise<RunDTO> {
  const row = await db.update(automationRuns).set({
    status: patch.status,
    steps: JSON.stringify(patch.steps ?? []),
    summary: patch.summary ?? '',
    proposal_id: patch.proposalId ?? null,
    error: patch.error ?? '',
    finished_at: new Date(),
  }).where(eq(automationRuns.id, runId)).returning().then((r) => r[0]);
  return runDto(row);
}

export async function listRuns(db: Database, automationId: string, ownerId: string, limit = 50): Promise<RunDTO[]> {
  const rows = await db.select().from(automationRuns)
    .where(and(eq(automationRuns.automation_id, automationId), eq(automationRuns.owner_id, ownerId)))
    .orderBy(desc(automationRuns.started_at))
    .limit(Math.min(Math.max(limit, 1), 200));
  return rows.map(runDto);
}

export async function bumpProposalCount(db: Database, automationId: string): Promise<void> {
  const row = await db.select().from(automations).where(eq(automations.id, automationId)).then((r) => r[0]);
  if (!row) return;
  await db.update(automations).set({
    proposal_count: row.proposal_count + 1,
    last_run_at: new Date(),
  }).where(eq(automations.id, automationId));
}
