import { randomUUID } from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import type { Database } from '../persistence/client.ts';
import { proposals } from '../persistence/schema.ts';
import { createItem, updateItem } from './items.ts';
import { appendEvent } from './events.ts';
import { createRelation } from './relations.ts';
import { applyOutlineTitle } from './outline.ts';
import { addClusterMember, createCluster, listClusters } from './clusters.ts';
import { createTagValue, createTagDefinition, listTagDefinitions } from './tags.ts';
import { PROFILE_DEFINITION_ID } from '../../src/lib/tags.ts';
import { addProfileFact, addProfileRejection, supersedeProfileFact } from './profile.ts';
import type {
  CreateProposalBody,
  ProposalDTO,
  ProposalStatus,
} from '../../src/lib/proposals.ts';

type ProposalRow = typeof proposals.$inferSelect;

function toDTO(row: ProposalRow): ProposalDTO {
  return {
    id: row.id,
    kind: row.kind as ProposalDTO['kind'],
    target_id: row.target_id,
    related_id: row.related_id ?? '',
    related_definition_id: row.related_definition_id ?? undefined,
    target_path: row.target_path ?? undefined,
    proposed_value: row.proposed_value,
    rationale: row.rationale,
    source: row.source as ProposalDTO['source'],
    status: row.status as ProposalStatus,
    created_at: row.created_at.toISOString(),
    resolved_at: row.resolved_at ? row.resolved_at.toISOString() : '',
  };
}

export async function listProposals(db: Database, status?: string): Promise<ProposalDTO[]> {
  const rows = status
    ? await db.select().from(proposals).where(eq(proposals.status, status)).orderBy(desc(proposals.created_at))
    : await db.select().from(proposals).orderBy(desc(proposals.created_at));
  return rows.map(toDTO);
}

export async function getProposal(db: Database, id: string): Promise<ProposalDTO | undefined> {
  const [row] = await db.select().from(proposals).where(eq(proposals.id, id)).limit(1);
  return row ? toDTO(row) : undefined;
}

export async function createProposal(db: Database, body: CreateProposalBody): Promise<ProposalDTO> {
  const id = `prp_${randomUUID()}`;
  const now = new Date();
  await db.insert(proposals).values({
    id,
    kind: body.kind,
    target_id: body.target_id,
    related_id: body.related_id ?? null,
    related_definition_id: body.related_definition_id ?? null,
    target_path: body.target_path ?? null,
    proposed_value: body.proposed_value,
    rationale: body.rationale ?? '',
    source: body.source ?? 'agent',
    status: 'pending',
    created_at: now,
    resolved_at: null,
  });
  return (await getProposal(db, id)) as ProposalDTO;
}

export async function resolveProposal(
  db: Database,
  id: string,
  status: 'accepted' | 'rejected',
): Promise<ProposalDTO | undefined> {
  const current = await getProposal(db, id);
  if (!current) return undefined;
  /* State machine: only pending proposals can be resolved. A conditional
     update makes this atomic (no double-resolve race). Callers distinguish
     "not found" (undefined) from "already resolved" via resolveProposalOutcome. */
  const updated = await db
    .update(proposals)
    .set({ status, resolved_at: new Date() })
    .where(and(eq(proposals.id, id), eq(proposals.status, 'pending')))
    .returning({ id: proposals.id });
  if (updated.length === 0) return undefined;
  return getProposal(db, id);
}

/**
 * D-054: acceptance applies only well-defined kinds —
 * semantic_name → title update; association → related_to relation;
 * cluster → new Cluster with the target (and related) as members.
 * The rest are review-marked only.
 */
/** Read-only precondition check for resolution. Returns 'ok' | 'not_found' | 'conflict'.
    The actual state change happens in resolveProposalApplying (atomic conditional update). */
export async function checkProposalPending(
  db: Database, id: string,
): Promise<'ok' | 'not_found' | 'conflict'> {
  const current = await getProposal(db, id);
  if (!current) return 'not_found';
  return current.status === 'pending' ? 'ok' : 'conflict';
}

/** G8（D-156）: profile payload embedded in a meta_tag rationale. */
type ProfilePayload = {
  dimension: string; confidence?: string;
  evidence?: { item_id?: string; quote?: string };
  /** D-159: all evidence back-references (first == `evidence`). */
  evidences?: { item_id?: string; quote?: string }[];
  supersedes?: string; why?: string;
};
function parseProfilePayload(rationale: string | null | undefined): ProfilePayload | null {
  if (!rationale) return null;
  try {
    const j = JSON.parse(rationale) as { profile?: ProfilePayload };
    return j && j.profile && typeof j.profile.dimension === 'string' ? j.profile : null;
  } catch {
    return null;
  }
}

export async function resolveProposalApplying(
  db: Database,
  id: string,
  status: 'accepted' | 'rejected',
  /** G9：谁裁决的；写进事件的 actor_id，团队里能看出是张三还是李四批的。 */
  actorId?: string,
): Promise<ProposalDTO | undefined> {
  const existing = await getProposal(db, id);
  if (!existing) return undefined;
  /* pending_definition flow: a meta_tag whose definition is still `new:<name>`
     cannot be consumed — leave it PENDING (with a trace) until the definition
     lands, so it can be accepted for real afterwards. */
  if (status === 'accepted' && existing.kind === 'meta_tag'
    && existing.related_definition_id?.startsWith('new:')) {
    await appendEvent(db as unknown as Database, {
      item_id: existing.target_id,
      actor: 'agent',
      actor_id: actorId ?? null,
      action: 'updated',
      detail: `meta_tag | blocked: definition pending (${existing.related_definition_id.slice(4)})`,
    });
    return existing;
  }
  // O1-4: resolve + apply commit or roll back together (no half-applied proposals).
  return db.transaction(async (tx) => {
    const t = tx as unknown as Database;
    const resolved = await resolveProposal(t, id, status);
    if (!resolved) return resolved;
    /* G8（D-156）：画像提案的拒绝进入「禁止再犯」记忆（重跑不再提同一句）。 */
    if (status === 'rejected') {
      const payload = parseProfilePayload(existing.rationale);
      if (payload && existing.kind === 'meta_tag') {
        await addProfileRejection(t, {
          owner_id: actorId ?? 'usr_local',
          dimension: payload.dimension,
          statement: existing.proposed_value,
          reason: 'rejected by user',
        });
      }
      return resolved;
    }
    if (existing.kind === 'semantic_name') {
      if (existing.target_path) {
        /* SEMANTIC_TITLE_PLAN: node-scoped title — lands on the outline node;
           applyOutlineTitle never overwrites a user title. */
        await applyOutlineTitle(t, existing.target_id, existing.target_path, existing.proposed_value, 'agent');
      } else {
        /* V3 (M3): machine-originated change — actor=agent, flagged with the proposal id. */
        await updateItem(t, existing.target_id, { title: existing.proposed_value }, { actor: 'agent', via: existing.id });
      }
    } else if (existing.kind === 'association' && existing.related_id) {
      /* D-166: honor the proposed relation kind (e.g. CQ conflicts propose
         `challenges`); fall back to `related_to`. */
      const REL = ['related_to', 'supports', 'challenges', 'derived_from', 'references', 'mentions'];
      const kind = REL.includes(existing.proposed_value) ? existing.proposed_value : 'related_to';
      await createRelation(t, {
        kind: kind as 'related_to' | 'supports' | 'challenges' | 'derived_from' | 'references' | 'mentions',
        from_id: existing.target_id,
        to_id: existing.related_id,
        note: `proposal ${existing.id}`,
        created_by: 'agent',
      });
    } else if (existing.kind === 'meta_tag' && existing.target_id && existing.related_definition_id) {
      /* META_TAG_V1: related_definition_id = tag definition id, proposed_value = tag value.
         Accepting IS the user confirmation (D-066) → confirmed=1. Idempotent:
         the (definition, item, value, scope) uniqueness absorbs replays.
         `new:<name>` refs mean the definition is still pending — the assignment
         is skipped until the pending_definition proposal is accepted (and this
         proposal's ref upgraded). Proposal-embedded params are DEFERRED. */
      if (existing.related_definition_id.startsWith('new:')) {
        await appendEvent(t, {
          item_id: existing.target_id,
          actor: 'agent',
          actor_id: actorId ?? null,
          action: 'updated',
          detail: `meta_tag | blocked: definition pending (${existing.related_definition_id.slice(4)})`,
        });
      } else {
        await createTagValue(t, {
          definition_id: existing.related_definition_id,
          item_id: existing.target_id,
          value: existing.proposed_value,
          scope: 'global',
          confirmed: true,
        }, actorId ?? 'usr_local');
        /* G8（D-156）：画像提案落地时同时写入 profile_facts（维度+证据+置信度）。 */
        const payload = parseProfilePayload(existing.rationale);
        if (payload && existing.related_definition_id === PROFILE_DEFINITION_ID) {
          const evs = (payload.evidences && payload.evidences.length)
            ? payload.evidences.map((e) => ({ item_id: e.item_id ?? null, quote: e.quote ?? '' }))
            : [{ item_id: payload.evidence?.item_id ?? existing.target_id ?? null, quote: payload.evidence?.quote ?? '' }];
          const fact = await addProfileFact(t, {
            owner_id: actorId ?? 'usr_local',
            dimension: payload.dimension,
            statement: existing.proposed_value,
            confidence: payload.confidence ?? 'medium',
            source: 'agent',
            evidence: evs,
          });
          if (payload.supersedes) await supersedeProfileFact(t, payload.supersedes, fact.id);
        }
        await appendEvent(t, {
          item_id: existing.target_id,
          actor: 'agent',
          actor_id: actorId ?? null,
          action: 'updated',
          detail: `meta_tag | via proposal ${existing.id}`,
        });
      }
    } else if (existing.kind === 'pending_definition' && existing.proposed_value) {
      /* META_TAG_V1 pending_definition flow: accepting creates the tag
         definition (by name, idempotent) and upgrades every pending meta_tag
         proposal waiting on `new:<name>` to the real definition id. */
      const name = existing.proposed_value.trim();
      const defs = await listTagDefinitions(t);
      const found = defs.find((d) => d.name === name);
      const def = found ?? await createTagDefinition(t, { name });
      await t.update(proposals).set({ related_definition_id: def.id })
        .where(and(
          eq(proposals.kind, 'meta_tag'),
          eq(proposals.related_definition_id, `new:${name}`),
          eq(proposals.status, 'pending'),
        ));
      await appendEvent(t, {
        item_id: existing.target_id,
        actor: 'agent',
        actor_id: actorId ?? null,
        action: 'updated',
        detail: `pending_definition | tag "${name}" ${found ? 'existed' : 'created'} via proposal ${existing.id}`,
      });
    } else if (existing.kind === 'cluster') {
      /* G2 merge semantics: a same-title cluster already exists → join it as a
         member instead of creating a duplicate block. */
      const known = await listClusters(t);
      const same = known.find((c) => c.title === existing.proposed_value);
      const cluster = same ?? await createCluster(t, {
        title: existing.proposed_value,
        description: `From proposal ${existing.id}`,
      });
      await addClusterMember(t, cluster.id, existing.target_id);
      if (existing.related_id) await addClusterMember(t, cluster.id, existing.related_id);
      await appendEvent(t, {
        item_id: existing.target_id,
        actor: 'agent',
        actor_id: actorId ?? null,
        action: 'updated',
        detail: `cluster | via proposal ${existing.id}`,
      });
    } else if (existing.kind === 'project_brief') {
      /* G10 M3：把起草的定义落成真东西——3 条 CQ + 每条的材料来源边 + 定义卡内容。
         target_id 是「项目定义」锚点条目（事件外键必须指向 item），cluster 在 payload 里。 */
      const payload = parseBriefPayload(existing.proposed_value);
      const clusterId = payload?.cluster_id || existing.related_id || '';
      if (payload && clusterId) {
        for (const q of payload.questions) {
          const cq = await createItem(t, {
            type: 'object.competency_question',
            title: q.question.slice(0, 60),
            domain: 'knowledge',
            origin: 'agent',
            fields: { question: q.question, axis: q.axis, done_looks_like: q.done_looks_like },
          });
          await addClusterMember(t, clusterId, cq.id);
          for (const sourceId of q.source_ids) {
            /* 来源条目可能已被删；单条失败不该让整份定义落不下来。 */
            try {
              await createRelation(t, {
                kind: 'derived_from',
                from_id: cq.id,
                to_id: sourceId,
                note: 'from project brief',
                created_by: 'agent',
              }, actorId);
            } catch { /* 跳过失效来源 */ }
          }
        }
        /* 锚点条目存「一句话目标 + 不做什么」，成为项目的可读定义卡。 */
        const text = [payload.summary, ...payload.boundaries.map((b) => `不做：${b}`)]
          .filter(Boolean)
          .join('\n');
        if (text) await updateItem(t, existing.target_id, { fields: { content_text: text } });
      }
      await appendEvent(t, {
        item_id: existing.target_id,
        actor: 'agent',
        actor_id: actorId ?? null,
        action: 'updated',
        detail: `project_brief | ${payload ? payload.questions.length : 0} questions`,
      });
    } else if (existing.kind === 'entity_map') {
      /* G10 M4：实体地图落成真条目。entity.kind=decision → object.decision，
         其余 → object.concept + entity_kind 字段（人/系统不新建类型）。 */
      const payload = parseEntityMapPayload(existing.proposed_value);
      const clusterId = payload?.cluster_id || existing.related_id || '';
      if (payload && clusterId) {
        const nameToId = new Map<string, string>();
        for (const e of payload.entities) {
          const isDecision = e.kind === 'decision';
          const item = await createItem(t, {
            type: isDecision ? 'object.decision' : 'object.concept',
            title: e.name.slice(0, 80),
            domain: 'knowledge',
            origin: 'agent',
            fields: isDecision
              ? { statement: e.name, reasoning: e.definition }
              : { definition: e.definition, entity_kind: e.kind as 'person' | 'system' | 'concept' },
          });
          await addClusterMember(t, clusterId, item.id);
          nameToId.set(e.name.toLowerCase(), item.id);
          for (const sid of e.source_ids) {
            try {
              await createRelation(t, {
                kind: 'derived_from', from_id: item.id, to_id: sid,
                note: 'entity map source', created_by: 'agent',
              }, actorId);
            } catch { /* 来源已删：实体仍在 */ }
          }
        }
        for (const r of payload.relations) {
          const fromId = nameToId.get(r.from.toLowerCase());
          const toId = nameToId.get(r.to.toLowerCase());
          if (!fromId || !toId) continue;
          try {
            await createRelation(t, {
              kind: r.kind, from_id: fromId, to_id: toId,
              note: 'entity map relation', created_by: 'agent',
            }, actorId);
          } catch { /* 重复边或非法组合：跳过 */ }
        }
      }
      await appendEvent(t, {
        item_id: existing.target_id,
        actor: 'agent',
        actor_id: actorId ?? null,
        action: 'updated',
        detail: `entity_map | ${payload ? payload.entities.length : 0} entities`,
      });
    } else if (existing.kind === 'source_update') {
      /* D-162 P0: accept a source revision — update the item's title/content and
         record the event. The newer snapshot version is already in source_snapshots;
         history is kept, nothing else is overwritten. */
      const payload = parseSourceUpdatePayload(existing.rationale);
      if (payload) {
        const body: { title?: string; fields: { content_text: string } } = {
          fields: { content_text: payload.content_text },
        };
        if (payload.title || existing.proposed_value) body.title = payload.title || existing.proposed_value;
        await updateItem(t, existing.target_id, body, { actor: 'agent', via: existing.id });
      }
      await appendEvent(t, {
        item_id: existing.target_id,
        actor: 'agent',
        actor_id: actorId ?? null,
        action: 'updated',
        detail: `source_update | via proposal ${existing.id}`,
      });
    } else if (existing.kind === 'dedupe') {
      /* D-165 (P2-9): accept a duplicate — relate it to the canonical item and
         archive the duplicate (raw items support 'archived'; nothing is deleted). */
      if (existing.related_id) {
        try {
          await createRelation(t, {
            kind: 'related_to', from_id: existing.target_id, to_id: existing.related_id,
            note: 'duplicate', created_by: 'agent',
          }, actorId);
        } catch { /* relation already exists */ }
        await updateItem(t, existing.target_id, { status: 'archived' }, { actor: 'agent', via: existing.id });
      }
      await appendEvent(t, {
        item_id: existing.target_id,
        actor: 'agent',
        actor_id: actorId ?? null,
        action: 'updated',
        detail: `dedupe | merged into ${existing.related_id || '?'}`,
      });
    }
    return resolved;
  }) as Promise<ProposalDTO | undefined>;
}

/** G10 M3：brief 提案的载荷（ProjectBrief JSON）。结构不对就整体放弃，不做半套。 */
/** D-162 P0: payload of a `source_update` proposal (the revision body). */
type SourceUpdatePayload = {
  content_text: string;
  content_hash?: string;
  external_id?: string;
  title?: string;
  url?: string;
  author?: string;
  captured_at?: string;
};

function parseSourceUpdatePayload(value: string): SourceUpdatePayload | null {
  try {
    const b = JSON.parse(value) as Record<string, unknown>;
    if (typeof b.content_text !== 'string' || !b.content_text) return null;
    const str = (v: unknown) => (typeof v === 'string' ? v : undefined);
    return {
      content_text: b.content_text,
      content_hash: str(b.content_hash),
      external_id: str(b.external_id),
      title: str(b.title),
      url: str(b.url),
      author: str(b.author),
      captured_at: str(b.captured_at),
    };
  } catch {
    return null;
  }
}

type BriefPayload = {
  cluster_id: string;
  summary: string;
  boundaries: string[];
  questions: {
    question: string;
    axis: 'info' | 'trajectory' | 'vision' | 'position';
    done_looks_like: string;
    source_ids: string[];
  }[];
};

function parseBriefPayload(value: string): BriefPayload | null {
  try {
    const b = JSON.parse(value) as Record<string, unknown>;
    const rows = Array.isArray(b.questions) ? b.questions : [];
    const questions: BriefPayload['questions'] = [];
    for (const raw of rows) {
      if (typeof raw !== 'object' || raw === null) continue;
      const q = raw as Record<string, unknown>;
      if (typeof q.question !== 'string' || !q.question.trim()) continue;
      const axis = ['info', 'trajectory', 'vision', 'position'].includes(String(q.axis))
        ? (q.axis as BriefPayload['questions'][number]['axis'])
        : 'info';
      questions.push({
        question: q.question.trim(),
        axis,
        done_looks_like: typeof q.done_looks_like === 'string' ? q.done_looks_like.trim() : '',
        source_ids: Array.isArray(q.source_ids) ? q.source_ids.filter((x): x is string => typeof x === 'string') : [],
      });
      if (questions.length >= 3) break;
    }
    if (questions.length === 0) return null;
    return {
      cluster_id: typeof b.cluster_id === 'string' ? b.cluster_id : '',
      summary: typeof b.summary === 'string' ? b.summary.trim() : '',
      boundaries: Array.isArray(b.boundaries)
        ? b.boundaries.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
        : [],
      questions,
    };
  } catch {
    return null;
  }
}

/**
 * E2 — bulk rejection. Rejection has no side effects (unlike acceptance), so it
 * is safe to apply across a whole kind. Each row keeps its own event trace.
 */
export async function rejectProposalsBulk(
  db: Database,
  input: { kind?: string; ids?: string[]; actorId?: string; visibleItemIds?: Set<string> | null },
): Promise<{ rejected: number; ids: string[] }> {
  const pending = await listProposals(db, 'pending');
  const selected = pending.filter((p) => {
    /* C1：按 kind 批退会扫全库提案——先按目标条目可见性收窄。 */
    if (input.visibleItemIds && !input.visibleItemIds.has(p.target_id)) return false;
    if (input.ids?.length) return input.ids.includes(p.id);
    return input.kind ? p.kind === input.kind : true;
  });
  const ids: string[] = [];
  for (const p of selected) {
    const result = await resolveProposalApplying(db, p.id, 'rejected', input.actorId);
    if (result) ids.push(p.id);
  }
  return { rejected: ids.length, ids };
}

/** G10 M4：实体地图载荷。结构不对就整体放弃，不做半套。 */
type EntityMapPayload = {
  cluster_id: string;
  entities: { kind: 'person' | 'system' | 'concept' | 'decision'; name: string; definition: string; source_ids: string[] }[];
  relations: { kind: 'supports' | 'challenges' | 'derived_from' | 'related_to'; from: string; to: string }[];
};

function parseEntityMapPayload(value: string): EntityMapPayload | null {
  try {
    const b = JSON.parse(value) as Record<string, unknown>;
    const rows = Array.isArray(b.entities) ? b.entities : [];
    const entities: EntityMapPayload['entities'] = [];
    for (const raw of rows) {
      if (typeof raw !== 'object' || raw === null) continue;
      const e = raw as Record<string, unknown>;
      const name = typeof e.name === 'string' ? e.name.trim() : '';
      if (!name) continue;
      const kind = ['person', 'system', 'concept', 'decision'].includes(String(e.kind))
        ? (e.kind as EntityMapPayload['entities'][number]['kind'])
        : 'concept';
      entities.push({
        kind,
        name,
        definition: typeof e.definition === 'string' ? e.definition : '',
        source_ids: Array.isArray(e.source_ids) ? e.source_ids.filter((x): x is string => typeof x === 'string') : [],
      });
    }
    if (entities.length === 0) return null;
    const relRows = Array.isArray(b.relations) ? b.relations : [];
    const relations: EntityMapPayload['relations'] = [];
    for (const raw of relRows) {
      if (typeof raw !== 'object' || raw === null) continue;
      const r = raw as Record<string, unknown>;
      const from = typeof r.from === 'string' ? r.from : '';
      const to = typeof r.to === 'string' ? r.to : '';
      if (!from || !to) continue;
      const kind = ['supports', 'challenges', 'derived_from', 'related_to'].includes(String(r.kind))
        ? (r.kind as EntityMapPayload['relations'][number]['kind'])
        : 'related_to';
      relations.push({ kind, from, to });
    }
    return {
      cluster_id: typeof b.cluster_id === 'string' ? b.cluster_id : '',
      entities,
      relations,
    };
  } catch {
    return null;
  }
}
