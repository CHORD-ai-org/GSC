/**
 * G8（D-156）：画像事实 + 拒绝记忆的仓储（显式列，系统记录是 profile_facts；
 * 提案仍是写入闸门——事实只在提案 accept 时落）。
 */
import { randomUUID } from 'node:crypto';
import { and, desc, eq, inArray } from 'drizzle-orm';
import type { Database } from '../persistence/client.ts';
import { profileFacts, profileRejections, profileFactEvidence } from '../persistence/schema.ts';

/** 固定 5 维（O2 默认）：工作方式 / 偏好 / 边界 / 动机 / 领域。 */
export const PROFILE_DIMENSIONS = ['work', 'preference', 'boundary', 'motivation', 'domain'] as const;
export type ProfileDimension = typeof PROFILE_DIMENSIONS[number];

export type ProfileEvidence = { item_id: string | null; quote: string };

export type ProfileFactDTO = {
  id: string; owner_id: string; dimension: string; statement: string;
  confidence: string; source: string;
  evidence_item_id: string | null; evidence_quote: string;
  /** D-159：全部证据回指（含主证据）；`evidence_item_id/quote` 是第 1 条。 */
  evidence: ProfileEvidence[];
  status: string; superseded_by: string | null; created_at: string;
};

export async function addProfileFact(
  db: Database,
  f: {
    owner_id: string; dimension: string; statement: string; confidence?: string; source?: string;
    evidence_item_id?: string | null; evidence_quote?: string;
    /** D-159：多证据；缺省时用单品证据构造 1 条。 */
    evidence?: ProfileEvidence[];
  },
): Promise<ProfileFactDTO> {
  const id = `pf_${randomUUID()}`;
  const now = new Date();
  const evs: ProfileEvidence[] = (f.evidence && f.evidence.length)
    ? f.evidence.map((e) => ({ item_id: e.item_id ?? null, quote: (e.quote ?? '').slice(0, 500) }))
    : [{ item_id: f.evidence_item_id ?? null, quote: (f.evidence_quote ?? '').slice(0, 500) }];
  const primary = evs[0];
  const row = {
    id, owner_id: f.owner_id, dimension: f.dimension.slice(0, 40), statement: f.statement.slice(0, 200),
    confidence: (f.confidence ?? 'medium').slice(0, 16), source: (f.source ?? 'agent').slice(0, 16),
    evidence_item_id: primary.item_id, evidence_quote: primary.quote,
    status: 'confirmed', superseded_by: null, created_at: now,
  };
  await db.insert(profileFacts).values(row);
  if (evs.length) {
    await db.insert(profileFactEvidence).values(evs.map((e) => ({
      id: `pfe_${randomUUID()}`, fact_id: id, item_id: e.item_id, quote: e.quote, created_at: now,
    })));
  }
  return { ...row, created_at: now.toISOString(), evidence: evs };
}

export async function listProfileFacts(db: Database, ownerId: string, status = 'confirmed'): Promise<ProfileFactDTO[]> {
  const rows = await db.select().from(profileFacts)
    .where(and(eq(profileFacts.owner_id, ownerId), eq(profileFacts.status, status)))
    .orderBy(desc(profileFacts.created_at));
  const ids = rows.map((r) => r.id);
  const evRows = ids.length
    ? await db.select().from(profileFactEvidence).where(inArray(profileFactEvidence.fact_id, ids))
    : [];
  const byFact = new Map<string, ProfileEvidence[]>();
  for (const e of evRows) {
    const list = byFact.get(e.fact_id) ?? [];
    list.push({ item_id: e.item_id, quote: e.quote });
    byFact.set(e.fact_id, list);
  }
  return rows.map((r) => {
    const evidence = byFact.get(r.id) ?? (r.evidence_quote || r.evidence_item_id
      ? [{ item_id: r.evidence_item_id, quote: r.evidence_quote }] : []);
    return {
      id: r.id, owner_id: r.owner_id, dimension: r.dimension, statement: r.statement,
      confidence: r.confidence, source: r.source, evidence_item_id: r.evidence_item_id,
      evidence_quote: r.evidence_quote, evidence, status: r.status, superseded_by: r.superseded_by,
      created_at: r.created_at.toISOString(),
    };
  });
}

export async function supersedeProfileFact(db: Database, factId: string, byId: string): Promise<void> {
  await db.update(profileFacts).set({ status: 'superseded', superseded_by: byId }).where(eq(profileFacts.id, factId));
}

export async function addProfileRejection(
  db: Database, r: { owner_id: string; dimension: string; statement: string; reason?: string },
): Promise<void> {
  await db.insert(profileRejections).values({
    id: `prj_${randomUUID()}`, owner_id: r.owner_id, dimension: r.dimension.slice(0, 40),
    statement: r.statement.slice(0, 200), reason: (r.reason ?? '').slice(0, 200), created_at: new Date(),
  });
}

export async function listProfileRejections(db: Database, ownerId: string): Promise<{ dimension: string; statement: string }[]> {
  const rows = await db.select().from(profileRejections).where(eq(profileRejections.owner_id, ownerId));
  return rows.map((r) => ({ dimension: r.dimension, statement: r.statement }));
}

/** 覆盖度：每维 strong(≥2) / thin(1) / absent(0)。 */
export function profileCoverage(facts: ProfileFactDTO[]): { strong: string[]; thin: string[]; absent: string[] } {
  const byDim = new Map<string, number>();
  for (const d of PROFILE_DIMENSIONS) byDim.set(d, 0);
  for (const f of facts) byDim.set(f.dimension, (byDim.get(f.dimension) ?? 0) + 1);
  const strong: string[] = []; const thin: string[] = []; const absent: string[] = [];
  for (const [dim, n] of byDim) (n >= 2 ? strong : n === 1 ? thin : absent).push(dim);
  return { strong, thin, absent };
}

/** 新鲜度阈值（天）：超过则标记 stale（P3.11；O6 定期 refresh 默认关，仅标记不改）。 */
export const PROFILE_STALE_DAYS = 180;

/**
 * 新鲜度：`last_evidence_at` = 最新事实时间；`stale` = 无事实或最新证据早于阈值。
 * 不做自动刷新（O6 默认关），只报告，供外部 agent 决定是否补充材料。
 */
export function profileFreshness(
  facts: ProfileFactDTO[],
  now: Date = new Date(),
  staleDays = PROFILE_STALE_DAYS,
): { last_evidence_at: string | null; stale: boolean } {
  if (facts.length === 0) return { last_evidence_at: null, stale: true };
  const last = facts.reduce((m, f) => (f.created_at > m ? f.created_at : m), '');
  const ageMs = now.getTime() - new Date(last).getTime();
  return { last_evidence_at: last, stale: ageMs > staleDays * 86400000 };
}
