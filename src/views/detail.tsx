import { humanizeProposalValue } from './pages.tsx';
import { narrate, type FeedLine } from '../lib/narrate.ts';
import { listEventsFor, getProjectExport } from '../services/api.ts';
import type { ProjectExportDTO } from '../services/api.ts';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Button } from '../components/ui.tsx';
import { MemberRow } from '../components/MemberRow.tsx';
import { useToast } from '../components/Toast.tsx';
import { SemTag } from '../components/SemTag.tsx';
import { Glyph } from '../components/Glyph.tsx';
import { ITEM_LABELS, OBJECT_TYPES } from '../lib/items.ts';
import type { ItemDTO, ItemType } from '../lib/items.ts';
import type { ClusterDTO } from '../lib/clusters.ts';
import type { ProposalDTO } from '../lib/proposals.ts';
import type { ItemDetailResponse, OutlineNodeDTO } from '../services/api.ts';
import { listProposals, resolveProposal, listOutline, ensureOutlineTitles, listRelationsFor } from '../services/api.ts';
import type { ShareRole } from '../services/api.ts';
import type { ContextIndexEntry } from './pages.tsx';
import { useI18n, useT } from '../lib/i18n.tsx';
import { fieldLabel } from '../lib/itemFields.ts';
import styles from './views.module.css';

export type ClusterIndexEntry = ClusterDTO & { member_ids: string[] };

/* U3: field vocabulary single-sourced in lib/itemFields.ts (was fieldLabels here). */

const definitionFields: Record<string, string[]> = {
  'object.concept': ['definition'],
  'object.hypothesis': ['claim'],
  'object.methodology': ['name', 'steps'],
  'object.decision': ['statement', 'reasoning'],
  'object.evidencereference': ['claim'],
};

function isObject(type: ItemType): boolean {
  return (OBJECT_TYPES as readonly string[]).includes(type);
}

function DetailShell({
  kicker, title, subtitle, footprint, onBack, actions, rail, children,
}: {
  kicker: string;
  title: string;
  subtitle?: string;
  footprint?: ReactNode;
  onBack: () => void;
  actions?: ReactNode;
  rail?: ReactNode;
  children: ReactNode;
}) {
  const t = useT();
  return (
    <div className={styles.detailPage}>
      <button type="button" className={styles.backButton} onClick={onBack}>
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M9.5 3.5L5 8l4.5 4.5" /></svg>
        {t('detail.back')}
      </button>
      <div className={styles.detailKicker}>{kicker}</div>
      <div className={styles.detailTitleRow}>
        <h1 className={styles.detailTitle}>{title}</h1>
        {actions ? <div className={styles.detailActions}>{actions}</div> : null}
      </div>
      {subtitle ? <div className={styles.detailSubtitle}>{subtitle}</div> : null}
      {footprint}
      {rail ? (
        <div className={styles.detailCols}>
          <div className={styles.detailMain}>{children}</div>
          <aside className={styles.detailRail}>{rail}</aside>
        </div>
      ) : children}
    </div>
  );
}

/* V1 engagement traces: footprint line — you N · Agent N · last at. */
function FootprintLine({ events }: { events: { actor: string; at: string }[] }) {
  const t = useT();
  const user = events.filter((e) => e.actor === 'user').length;
  const agent = events.filter((e) => e.actor === 'agent').length;
  const last = events[0]?.at;
  return (
    <div className={styles.footprint}>
      <span className={styles.footU}>{t('detail.fpYou', { n: user })}</span>
      <span className={styles.footA}>{t('detail.fpAgent', { n: agent })}</span>
      {last ? <span>{t('detail.fpLast', { time: last.slice(5, 16).replace('T', ' ') })}</span> : null}
    </div>
  );
}

/* V3 (M3): field-level attribution dot + inline proposal rows (Layout 4). */
function OwnerDot({ owner }: { owner?: 'user' | 'agent' }) {
  if (!owner) return null;
  return <span className={owner === 'agent' ? styles.dotA : styles.dotU} title={owner === 'agent' ? 'Agent' : 'You'} />;
}

const PROPOSAL_KIND_KEY: Record<string, string> = {
  semantic_name: 'prop.semantic_name',
  classification: 'prop.classification',
  meta_tag: 'prop.meta_tag',
  pending_definition: 'prop.pending_definition',
  association: 'prop.association',
  cluster: 'prop.cluster',
  metadata: 'prop.metadata',
  source_update: 'prop.source_update',
};

function AttributionPanel({
  detail, itemId, onRefresh,
}: {
  detail: ItemDetailResponse;
  itemId: string;
  onRefresh?: () => void;
}) {
  const t = useT();
  const toast = useToast();
  const [proposals, setProposals] = useState<ProposalDTO[]>([]);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  useEffect(() => {
    let cancelled = false;
    listProposals('pending')
      .then((r) => {
        if (!cancelled) {
          setProposals(r.proposals.filter((p) => p.target_id === itemId || p.related_id === itemId));
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [itemId]);

  const visible = proposals.filter((p) => !hidden.has(p.id));
  const u = detail.attribution?.user_edits ?? 0;
  const a = detail.attribution?.agent_edits ?? 0;
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set());
  if (u + a + visible.length === 0) return null;

  const act = async (id: string, status: 'accepted' | 'rejected') => {
    try {
      await resolveProposal(id, status);
      toast(t('detail.proposalResolved'), 'ok');
      setProposals((prev) => prev.filter((r) => r.id !== id));
      onRefresh?.();
    } catch (e) {
      toast(e instanceof Error ? e.message : t('model.saveFailed'), 'error');
    }
  };

  /* P1 hygiene: fold same-kind proposals into one expandable row (12 rows → 3 groups). */
  const groups = new Map<string, ProposalDTO[]>();
  for (const p of visible) {
    const list = groups.get(p.kind) ?? [];
    list.push(p);
    groups.set(p.kind, list);
  }
  const renderRow = (p: ProposalDTO) => (
    <div key={p.id} className={styles.propRow}>
      <span className={styles.propChip}>{t((PROPOSAL_KIND_KEY[p.kind] ?? 'prop.metadata') as Parameters<typeof t>[0])}</span>
      <span className={styles.propBody}>
        <b>{humanizeProposalValue(p.kind, p.proposed_value)}</b>
        {p.related_id === itemId && p.target_id !== itemId ? <span className={styles.propWhy}>{t('prop.related')}</span> : null}
        {p.rationale ? <span className={styles.propWhy}>{p.rationale}</span> : null}
      </span>
      <button type="button" className={styles.propBtn} onClick={() => void act(p.id, 'accepted')}>{t('detail.adopt')}</button>
      <button type="button" className={styles.propBtn} onClick={() => void act(p.id, 'rejected')}>{t('detail.reject')}</button>
      <button type="button" className={styles.linkButton} onClick={() => setHidden((s) => new Set(s).add(p.id))}>{t('detail.defer')}</button>
    </div>
  );

  return (
    <>
      <div className={styles.attrStrip}>
        {u > 0 ? <span className={styles.attrU}>{t('detail.attrYou', { n: u })}</span> : null}
        {a > 0 ? <span className={styles.attrA}>{t('detail.attrAgent', { n: a })}</span> : null}
        {visible.length > 0 ? <span className={styles.attrP}>{t('detail.attrProposals', { n: visible.length })}</span> : null}
      </div>
      {[...groups.entries()].map(([kind, list]) => {
        if (list.length === 1) return renderRow(list[0]);
        const open = openGroups.has(kind);
        return (
          <div key={kind} className={styles.propGroup}>
            <button
              type="button"
              className={styles.propGroupHead}
              onClick={() => setOpenGroups((s) => {
                const next = new Set(s);
                if (open) next.delete(kind);
                else next.add(kind);
                return next;
              })}
            >
              <span className={styles.propChip}>{t((PROPOSAL_KIND_KEY[kind] ?? 'prop.metadata') as Parameters<typeof t>[0])}</span>
              <span className={styles.propBody}>{t('detail.propCount', { n: list.length })}</span>
              <span className={styles.propChevron}>{open ? '▾' : '▸'}</span>
            </button>
            {open ? list.map(renderRow) : null}
          </div>
        );
      })}
    </>
  );
}

/* P3 INTERACTION_UX_PLAN: attribute rail — badges first, low-frequency kv folded. */
/* SEMANTIC_TITLE_PLAN (batch C): outline with three-state title badges.
   Generation is on-demand (G4 待定点③) — ensure-titles only proposes for
   rule-title nodes; user/agent titles are never regenerated. */
function OutlinePanel({ itemId }: { itemId: string }) {
  const t = useT();
  const [nodes, setNodes] = useState<OutlineNodeDTO[]>([]);
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void listOutline(itemId)
      .then((r) => { setNodes(r.outline); setPending(new Set(r.pending_paths ?? [])); })
      .catch(() => setNodes([]));
  }, [itemId]);
  const generate = () => {
    if (busy) return;
    setBusy(true);
    void ensureOutlineTitles(itemId)
      .then((r) => { setNodes(r.outline); setPending(new Set(r.pending_paths)); })
      .catch(() => undefined)
      .finally(() => setBusy(false));
  };
  if (nodes.length === 0) return null;
  const childrenOf = new Map<string, OutlineNodeDTO[]>();
  for (const node of nodes) {
    const parent = node.path.includes('.') ? node.path.slice(0, node.path.lastIndexOf('.')) : '';
    childrenOf.set(parent, [...(childrenOf.get(parent) ?? []), node]);
  }
  const hidden = (node: OutlineNodeDTO): boolean => {
    let p = node.path.includes('.') ? node.path.slice(0, node.path.lastIndexOf('.')) : '';
    while (p) {
      if (collapsed.has(p)) return true;
      p = p.includes('.') ? p.slice(0, p.lastIndexOf('.')) : '';
    }
    return false;
  };
  const badge = (node: OutlineNodeDTO): string => {
    if (node.nameOrigin === 'user') return t('outline.badgeUser');
    if (node.nameOrigin === 'agent') return t('outline.badgeAgent');
    return pending.has(node.path) ? t('outline.badgePending') : t('outline.badgeRule');
  };
  return (
    <Block title={t('outline.title')}>
      <div className={styles.list}>
        {nodes.map((node) => (hidden(node) ? null : (
          <div className={styles.listRow} key={node.id} style={{ paddingLeft: 4 + (node.level - 1) * 16 }}>
            {childrenOf.has(node.path) ? (
              <button
                type="button"
                className={styles.linkButton}
                onClick={() => setCollapsed((prev) => {
                  const next = new Set(prev);
                  if (next.has(node.path)) next.delete(node.path);
                  else next.add(node.path);
                  return next;
                })}
              >
                {collapsed.has(node.path) ? '[+]' : '[–]'}
              </button>
            ) : (
              <span className={styles.rowType}>·</span>
            )}
            <span className={styles.rowTitle}>{node.title}</span>
            <span className={styles.rowType}>{badge(node)}</span>
          </div>
        )))}
      </div>
      <Button small onClick={generate}>{busy ? t('outline.generating') : t('outline.generate')}</Button>
    </Block>
  );
}

function RailBadges({ badges }: { badges: [string, string][] }) {
  return (
    <div className={styles.railBadges}>
      {badges.map(([label, value]) => (
        <span key={label} className={styles.railBadge} title={value}>{value}</span>
      ))}
    </div>
  );
}

function RailKvs({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <div className={styles.railKvs}>
      {rows.map(([label, value]) => (
        <div className={styles.railKv} key={label}>
          <span className={styles.railKvLabel}>{label}</span>
          <span className={styles.railKvValue}>{value}</span>
        </div>
      ))}
    </div>
  );
}

function More({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className={styles.more}>
      <summary className={styles.moreSummary}>{label}</summary>
      {children}
    </details>
  );
}

function Block({ title, tag, children }: { title: string; tag?: ReactNode; children: ReactNode }) {
  return (
    <section className={styles.block}>
      <h2 className={styles.blockTitle}>{title}{tag ? <span style={{ marginLeft: 8 }}>{tag}</span> : null}</h2>
      {children}
    </section>
  );
}

function contextsContaining(index: ContextIndexEntry[], id: string): ContextIndexEntry[] {
  return index.filter((c) => c.member_ids.includes(id));
}

export function RawDetailView({
  detail, items, contextIndex, tags, onBack, onEdit, onDelete, onOpenItem, onOpenContext, onAddToContext, onRefresh,
}: {
  detail?: ItemDetailResponse;
  items: ItemDTO[];
  contextIndex: ContextIndexEntry[];
  tags?: ReactNode;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onOpenItem: (id: string) => void;
  onOpenContext: (id: string) => void;
  onAddToContext: (contextId: string) => Promise<void> | void;
  onRefresh?: () => void;
}) {
  const [pickCtx, setPickCtx] = useState('');

  const { t, lang } = useI18n();  if (!detail) return <div className={styles.detailPage}><div className={styles.hint}>{t('detail.loading')}</div></div>;
  const { item, relations, events } = detail;
  const titleOf = (id: string) => items.find((i) => i.id === id)?.title ?? id;
  const derived = relations.outgoing.find((r) => r.kind === 'derived_from');
  const referencedBy = relations.incoming.filter((r) => isObject(items.find((i) => i.id === r.from_id)?.type ?? 'raw.document'));
  const inContexts = contextsContaining(contextIndex, item.id);
  const extraFields = Object.entries(item.fields)
    .filter(([key, value]) => key !== 'content_text' && typeof value === 'string' && value.trim());

  return (
    <DetailShell
      kicker={`${t('nav.raw')} › ${ITEM_LABELS[item.type]}`}
      title={item.title}
      footprint={<FootprintLine events={events} />}
      onBack={onBack}
      actions={<><Button small onClick={onEdit}>{t('common.edit')}</Button><Button small onClick={onDelete}>{t('common.delete')}</Button></>}
      rail={(
        <>
          <RailBadges badges={[[t('detail.type'), item.type], [t('detail.domain'), item.domain], [t('detail.status'), item.status]]} />
          <RailKvs rows={[
            [t('detail.origin'), item.origin],
            [t('detail.sourceLabel'), item.source_label || '—'],
            [t('detail.derivedFrom'), derived
              ? <button type="button" className={styles.linkButton} onClick={() => onOpenItem(derived.to_id)}>{titleOf(derived.to_id)}</button>
              : t('detail.independent')],
          ]} />
          <More label={t('detail.more')}>
            <RailKvs rows={[
              [t('detail.createdUpdated'), `${item.created_at.slice(0, 16).replace('T', ' ')} · ${item.updated_at.slice(0, 16).replace('T', ' ')}`],
              [t('detail.id'), item.id],
              ...extraFields.map(([key, value]) => [fieldLabel(key, lang), <>{value}<OwnerDot owner={detail.attribution?.field_owners[`fields.${key}`]} /></>] as [string, ReactNode]),
            ]} />
          </More>
        </>
      )}
    >
      {referencedBy.length > 0 ? (
        <div className={styles.pairChipRow}>
          <button type="button" className={styles.pairChip} onClick={() => onOpenItem(referencedBy[0].from_id)}>
            {t('detail.pairObject', { name: titleOf(referencedBy[0].from_id) })}
          </button>
        </div>
      ) : null}

      <AttributionPanel detail={detail} itemId={item.id} onRefresh={onRefresh} />

      <OutlinePanel itemId={item.id} />

      {String(item.fields.mime_type ?? '').startsWith('image/') && item.fields.storage_ref ? (
        /* D-128：视觉资产显示原图，而不是把二进制当"正文"渲染。 */
        <Block title="原图" tag={<SemTag kind="original" />}>
          <img
            src={`/api/items/${item.id}/file`}
            alt={String(item.fields.filename ?? item.title)}
            style={{ maxWidth: '100%', borderRadius: 10, display: 'block' }}
          />
          <div className={styles.hint} style={{ marginTop: 8 }}>
            {String(item.fields.filename ?? '')}
            {item.fields.file_size ? ` · ${item.fields.file_size} 字节` : ''}
            {item.fields.original_state === 'discarded' ? ' · 原文件已释放' : ''}
          </div>
        </Block>
      ) : (
        <Block title={t('detail.rawContent')} tag={<SemTag kind="original" />}>
          <div className={styles.rawContent}>{item.fields.content_text ?? t('detail.noText')}</div>
        </Block>
      )}

      {tags ? <Block title={t('overview.metaTags')}>{tags}</Block> : null}

      {referencedBy.length === 0 && inContexts.length === 0 ? null : (
        <>
          <Block title={t('detail.referencedBy')}>
            {referencedBy.length === 0 ? (
              <div className={styles.hint}>{t('detail.noRefs')}</div>
            ) : referencedBy.map((r) => (
              <div className={styles.refRow} key={r.id}>
                <span className={styles.refKind}>{r.kind}</span>
                <button type="button" className={styles.linkButton} onClick={() => onOpenItem(r.from_id)}>{titleOf(r.from_id)}</button>
                {r.note ? <span className={styles.refNote}>{r.note}</span> : null}
              </div>
            ))}
          </Block>

          <Block title={t('detail.inContexts')}>
            {inContexts.length === 0 ? (
              <div className={styles.hint}>{t('detail.noContexts')}</div>
            ) : inContexts.map((c) => (
              <div className={styles.refRow} key={c.id}>
                <span className={styles.refKind}>member</span>
                <button type="button" className={styles.linkButton} onClick={() => onOpenContext(c.id)}>{c.title}</button>
              </div>
            ))}
            {/* GAP-13 quick reuse: reference this object into another context */}
            {contextIndex.some((c) => !inContexts.some((i) => i.id === c.id)) ? (
              <div className={styles.pairChipRow}>
                <select className={styles.pickSelect} value={pickCtx} onChange={(e) => setPickCtx(e.target.value)}>
                  <option value="">{t('detail.pickContext')}</option>
                  {contextIndex.filter((c) => !inContexts.some((i) => i.id === c.id)).map((c) => (
                    <option key={c.id} value={c.id}>{c.title}</option>
                  ))}
                </select>
                <button type="button" className={styles.pairChip} disabled={!pickCtx} onClick={() => { const id = pickCtx; setPickCtx(''); void onAddToContext(id); }}>
                  {t('detail.addToContext')}
                </button>
              </div>
            ) : null}
          </Block>
        </>
      )}

      <More label={`${t('detail.history')} · ${events.length}`}>
        {events.map((event) => (
          <div className={styles.refRow} key={event.id}>
            <span className={styles.refKind}>{event.at.slice(0, 10)}</span>
            <span className={styles.kvValue}>{event.actor} · {event.action} — {event.detail}</span>
          </div>
        ))}
      </More>
    </DetailShell>
  );
}

export function ObjectDetailView({
  detail, items, contextIndex, tags, onBack, onEdit, onDelete, onOpenItem, onOpenContext, onAddToContext, onRefresh,
}: {
  detail?: ItemDetailResponse;
  items: ItemDTO[];
  contextIndex: ContextIndexEntry[];
  tags?: ReactNode;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onOpenItem: (id: string) => void;
  onOpenContext: (id: string) => void;
  onAddToContext: (contextId: string) => Promise<void> | void;
  onRefresh?: () => void;
}) {
  const [pickCtx, setPickCtx] = useState('');

  const { t, lang } = useI18n();  if (!detail) return <div className={styles.detailPage}><div className={styles.hint}>{t('detail.loading')}</div></div>;
  const { item, relations, events } = detail;
  const titleOf = (id: string) => items.find((i) => i.id === id)?.title ?? id;
  const typeOf = (id: string) => items.find((i) => i.id === id)?.type;

  const defKeys = definitionFields[item.type] ?? [];
  /* §4.3 semantic layout: defining fields lead, per object type. */
  const FIELD_PRIORITY: Record<string, string[]> = {
    'object.concept': ['definition', 'notes'],
    'object.hypothesis': ['claim', 'notes'],
    'object.methodology': ['name', 'steps', 'principles', 'notes'],
    'object.decision': ['statement', 'reasoning', 'alternatives', 'consequences', 'notes'],
    'object.evidencereference': ['claim', 'notes'],
  };
  const order = FIELD_PRIORITY[item.type] ?? [];
  const coreFields = Object.entries(item.fields)
    .filter(([key, value]) => defKeys.includes(key) && typeof value === 'string' && value.trim())
    .sort(([a], [b]) => {
      const pa = order.indexOf(a);
      const pb = order.indexOf(b);
      return (pa < 0 ? order.length : pa) - (pb < 0 ? order.length : pb);
    });
  const BLOCK_TITLE: Record<string, string> = {
    'object.concept': 'detail.definition',
    'object.hypothesis': 'detail.claimBody',
    'object.evidencereference': 'detail.claimBody',
    'object.methodology': 'detail.methodBody',
    'object.decision': 'detail.decisionBody',
  };
  const blockTitleKey = BLOCK_TITLE[item.type] ?? 'detail.definition';
  const propFields = Object.entries(item.fields).filter(([key, value]) => !defKeys.includes(key) && key !== 'source_item_id' && typeof value === 'string' && value.trim());

  const related = relations.outgoing.filter((r) => isObject(typeOf(r.to_id) ?? 'raw.document'));
  const relatedIncoming = relations.incoming.filter((r) => isObject(typeOf(r.from_id) ?? 'raw.document'));
  const sources = relations.outgoing.filter((r) => !isObject(typeOf(r.to_id) ?? 'object.concept'));
  const supersededBy = relations.outgoing.find((r) => r.kind === 'superseded_by');
  const sourceItemId = typeof item.fields.source_item_id === 'string' ? item.fields.source_item_id : '';
  const sourceRows = [...sources];
  const inContexts = contextsContaining(contextIndex, item.id);

  return (
    <DetailShell
      kicker={`${t('nav.objects')} › ${ITEM_LABELS[item.type]}`}
      title={item.title}
      footprint={<FootprintLine events={detail.events} />}
      onBack={onBack}
      actions={<><Button small onClick={onEdit}>{t('common.edit')}</Button><Button small onClick={onDelete}>{t('common.delete')}</Button></>}
      rail={(
        <>
          <RailBadges badges={[[t('detail.type'), item.type], [t('detail.domain'), item.domain], [t('detail.status'), item.status]]} />
          <RailKvs rows={[
            [t('detail.origin'), item.origin],
            [t('detail.sourceLabel'), item.source_label || '—'],
          ]} />
          <More label={t('detail.more')}>
            <RailKvs rows={[
              [t('detail.createdUpdated'), `${item.created_at.slice(0, 16).replace('T', ' ')} · ${item.updated_at.slice(0, 16).replace('T', ' ')}`],
              [t('detail.id'), item.id],
              ...propFields.map(([key, value]) => [fieldLabel(key, lang), value as string] as [string, ReactNode]),
            ]} />
          </More>
        </>
      )}
    >
      {sources.length > 0 || sourceItemId ? (
        <div className={styles.pairChipRow}>
          <button type="button" className={styles.pairChip} onClick={() => onOpenItem(sources[0]?.to_id ?? sourceItemId)}>
            {t('detail.pairSource', { name: titleOf(sources[0]?.to_id ?? sourceItemId) })}
          </button>
        </div>
      ) : null}

      <AttributionPanel detail={detail} itemId={item.id} onRefresh={onRefresh} />

      {(item.status === 'superseded' || item.status === 'outdated') ? (
        <div className={styles.error}>
          <strong>{item.status === 'superseded' ? t('detail.superseded') : t('detail.outdated')}</strong>
          {supersededBy ? <> · {t('detail.supersededBy')} <button type="button" className={styles.linkButton} onClick={() => onOpenItem(supersededBy.to_id)}>{titleOf(supersededBy.to_id)}</button></> : null}
        </div>
      ) : null}

      <Block title={t(blockTitleKey as Parameters<typeof t>[0])} tag={<SemTag kind={item.origin === 'agent' ? 'machine' : 'confirmed'} label={item.origin === 'agent' ? t('detail.machineCreated') : t('detail.semanticIdentity')} />}>
        {coreFields.length === 0 ? (
          <div className={styles.hint}>{t('detail.noDefinition')}</div>
        ) : coreFields.map(([key, value]) => (
          <div className={styles.fieldBlock} key={key}>
            <div className={styles.kvLabel}>{fieldLabel(key, lang)}</div>
            <div className={styles.fieldValue}>{value}<OwnerDot owner={detail.attribution?.field_owners[`fields.${key}`]} /></div>
          </div>
        ))}
      </Block>

      {tags ? <Block title={t('overview.metaTags')}>{tags}</Block> : null}

      <Block title={t('detail.relationships')}>
        {related.length === 0 && relatedIncoming.length === 0 ? (
          <div className={styles.hint}>{t('detail.noRelations')}</div>
        ) : (
          <>
            {related.map((r) => (
              <div className={styles.refRow} key={r.id}>
                <span className={styles.refKind}>{r.kind} →</span>
                <button type="button" className={styles.linkButton} onClick={() => onOpenItem(r.to_id)}>{titleOf(r.to_id)}</button>
                {r.note ? <span className={styles.refNote}>{r.note}</span> : null}
              </div>
            ))}
            {relatedIncoming.map((r) => (
              <div className={styles.refRow} key={r.id}>
                <span className={styles.refKind}>{r.kind} ←</span>
                <button type="button" className={styles.linkButton} onClick={() => onOpenItem(r.from_id)}>{titleOf(r.from_id)}</button>
                {r.note ? <span className={styles.refNote}>{r.note}</span> : null}
              </div>
            ))}
            <div className={styles.hint}>{t('detail.relationsNote')}</div>
          </>
        )}
      </Block>

      <Block title={t('detail.sources')}>
        {sourceRows.length === 0 && !sourceItemId ? (
          <div className={styles.hint}>{t('detail.noSources')}</div>
        ) : (
          <>
            {sourceRows.map((r) => (
              <div className={styles.refRow} key={r.id}>
                <span className={styles.refKind}>{r.kind}</span>
                <button type="button" className={styles.linkButton} onClick={() => onOpenItem(r.to_id)}>{titleOf(r.to_id)}</button>
                <span className={styles.refNote}>{typeOf(r.to_id) ? ITEM_LABELS[typeOf(r.to_id) as ItemType] : ''}</span>
              </div>
            ))}
            {sourceItemId ? (
              <div className={styles.refRow}>
                <span className={styles.refKind}>source_item_id</span>
                <button type="button" className={styles.linkButton} onClick={() => onOpenItem(sourceItemId)}>{titleOf(sourceItemId)}</button>
              </div>
            ) : null}
          </>
        )}
      </Block>

      <Block title={t('detail.contextsBlock')}>
        {inContexts.length === 0 ? (
          <div className={styles.hint}>{t('detail.noContextUse')}</div>
        ) : inContexts.map((c) => (
          <div className={styles.refRow} key={c.id}>
            <span className={styles.refKind}>member</span>
            <button type="button" className={styles.linkButton} onClick={() => onOpenContext(c.id)}>{c.title}</button>
          </div>
        ))}
        {/* GAP-13 quick reuse: reference this object into another context */}
        {contextIndex.some((c) => !inContexts.some((i) => i.id === c.id)) ? (
          <div className={styles.pairChipRow}>
            <select className={styles.pickSelect} value={pickCtx} onChange={(e) => setPickCtx(e.target.value)}>
              <option value="">{t('detail.pickContext')}</option>
              {contextIndex.filter((c) => !inContexts.some((i) => i.id === c.id)).map((c) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </select>
            <button type="button" className={styles.pairChip} disabled={!pickCtx} onClick={() => { const id = pickCtx; setPickCtx(''); void onAddToContext(id); }}>
              {t('detail.addToContext')}
            </button>
          </div>
        ) : null}
      </Block>

      <More label={`${t('detail.history')} · ${events.length}`}>
        {events.map((event) => (
          <div className={styles.refRow} key={event.id}>
            <span className={styles.refKind}>{event.at.slice(0, 10)}</span>
            <span className={styles.kvValue}>{event.actor} · {event.action} — {event.detail}</span>
          </div>
        ))}
      </More>
    </DetailShell>
  );
}

/** G10 M1：先只放 3 条能力问题——多了会变成需求文档，少了覆盖不住。 */
const CQ_LIMIT = 3;
const CQ_AXES = ['info', 'trajectory', 'vision', 'position'] as const;

export function ClusterDetailView({
  detail, items, shares, users, onBack, onEdit, onDelete, onAdd, onRemove, onOpenItem, onShare, onRevoke,
  pendingProposals = [], onResolve, onCreateCq, onLinkAnswer, onUnlinkAnswer, onDeleteCq, onDraftBrief,
  onDraftEntities, onCheckConflicts,
}: {
  detail?: ClusterIndexEntry;
  items: ItemDTO[];
  shares?: { user_id: string; name: string; role: ShareRole }[];
  users?: { id: string; name: string }[];
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onAdd: (itemId: string) => void;
  onRemove: (itemId: string) => void;
  onOpenItem: (id: string) => void;
  onShare: (name: string, role: ShareRole) => Promise<void>;
  onRevoke: (userId: string) => Promise<void>;
  /** G10 M1：在项目里新增一条能力问题 */
  onCreateCq?: (input: { question: string; axis: string; done: string }) => Promise<void>;
  /** G10 M2：把一份材料挂到某个问题下（或撤下） */
  onLinkAnswer?: (cqId: string, itemId: string) => Promise<void>;
  onUnlinkAnswer?: (relationId: string) => Promise<void>;
  onDeleteCq?: (cqId: string) => Promise<void>;
  /** G10 M3：用项目材料起草一份项目定义（提案） */
  onDraftBrief?: () => Promise<void>;
  /** G10 M4：从材料抽实体地图 / 在 CQ 答案间查冲突（均产提案） */
  onDraftEntities?: () => Promise<void>;
  onCheckConflicts?: () => Promise<void>;
  /* CL2：语义名提案就地裁决 + 归块履历 */
  pendingProposals?: { id: string; kind: string; target_id: string; proposed_value: string; related_id?: string | null }[];
  onResolve?: (id: string, status: 'accepted' | 'rejected') => Promise<void>;
}) {
  const t = useT();
  const [shareName, setShareName] = useState('');
  const [shareRole, setShareRole] = useState<ShareRole>('view');
  const [addQuery, setAddQuery] = useState('');
  const [history, setHistory] = useState<FeedLine[]>([]);
  const [cqDraft, setCqDraft] = useState('');
  const [cqAxis, setCqAxis] = useState<string>('info');
  const [cqBusy, setCqBusy] = useState(false);
  const [cqLinks, setCqLinks] = useState<Record<string, { id: string; to_id: string }[]>>({});
  const [expandedCq, setExpandedCq] = useState<string | null>(null);
  const [linksVersion, setLinksVersion] = useState(0);

  /* G10 M2：每条 CQ 的「已答」判定 = 至少一条 answers 边。批量拉一次，操作后 bump 版本重拉。 */
  const cqIds = detail
    ? items.filter((i) => i.type === 'object.competency_question' && detail.member_ids.includes(i.id)).map((i) => i.id)
    : [];
  const cqKey = cqIds.join(',');
  useEffect(() => {
    if (cqIds.length === 0) { setCqLinks({}); return undefined; }
    let alive = true;
    void listRelationsFor(cqIds).then((r) => {
      if (!alive) return;
      const next: Record<string, { id: string; to_id: string }[]> = {};
      for (const rel of r.relations) {
        if (rel.kind !== 'answers') continue;
        (next[rel.from_id] ??= []).push({ id: rel.id, to_id: rel.to_id });
      }
      setCqLinks(next);
    }).catch(() => { if (alive) setCqLinks({}); });
    return () => { alive = false; };
  }, [cqKey, linksVersion]);

  /* 归块履历：成员事件合流（narrate 同源管道，倒序 ≤12）。 */
  useEffect(() => {
    if (!detail || detail.member_ids.length === 0) { setHistory([]); return; }
    void listEventsFor(detail.member_ids.slice(0, 100), { limit: 40 })
      .then((r) => {
        const rows: FeedLine[] = r.events.map((e) => ({
          at: e.at,
          actor: e.actor,
          /* 自己的动作仍说「你」，别人的动作说名字——团队协作里这条区别很重要。 */
          actor_name: e.actor_id && e.actor_id !== 'usr_local'
            ? users?.find((u) => u.id === e.actor_id)?.name
            : undefined,
          kind: 'event' as const,
          verb: e.action,
          target_title: items.find((i) => i.id === e.item_id)?.title ?? '（已删除条目）',
        }));
        setHistory(rows.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 12));
      })
      .catch(() => setHistory([]));
  }, [detail?.id, detail?.member_ids.join(','), items, users]);

  if (!detail) return <div className={styles.detailPage}><div className={styles.hint}>{t('detail.loading')}</div></div>;

  const candidates = items.filter((item) => !detail.member_ids.includes(item.id)
    && (!addQuery.trim() || item.title.toLowerCase().includes(addQuery.trim().toLowerCase()))).slice(0, 8);
  /* G10 M1：项目里的能力问题（CQ 是 item，加入 cluster 成员）。 */
  const cqs = items.filter((i) => i.type === 'object.competency_question' && detail.member_ids.includes(i.id));
  const axisLabel = (axis?: string) => {
    const key = axis === 'trajectory' || axis === 'vision' || axis === 'position' ? axis : 'info';
    return t(`cq.axis.${key}` as Parameters<typeof t>[0]);
  };
  const submitCq = async () => {
    const question = cqDraft.trim();
    if (!question || cqBusy || !onCreateCq) return;
    setCqBusy(true);
    try {
      await onCreateCq({ question, axis: cqAxis, done: '' });
      setCqDraft('');
    } finally {
      setCqBusy(false);
    }
  };

  /* G10 M2：覆盖率 = 至少有一条 answers 边的 CQ 占比；没有答案的就是缺口。
     条目删除是软删（关系为还原而保留），所以要把已删材料过滤掉——否则删了材料
     覆盖率不掉，等于自己骗自己。items 只含未删条目，用它当白名单。 */
  const liveLinks = (links: { id: string; to_id: string }[]) => links.filter((l) => items.some((i) => i.id === l.to_id));
  const answeredCount = cqs.filter((c) => liveLinks(cqLinks[c.id] ?? []).length > 0).length;
  const memberItems = items.filter((i) => detail.member_ids.includes(i.id) && i.type !== 'object.competency_question');
  const titleOf = (id: string) => items.find((i) => i.id === id)?.title ?? '（已删除）';
  const runLink = async (cqId: string, itemId: string) => {
    if (!itemId || !onLinkAnswer) return;
    await onLinkAnswer(cqId, itemId);
    setLinksVersion((v) => v + 1);
  };
  const runUnlink = async (relId: string) => {
    if (!onUnlinkAnswer) return;
    await onUnlinkAnswer(relId);
    setLinksVersion((v) => v + 1);
  };

  /* 语义名提案（就地裁决）：挂在此 cluster 的 pending semantic_name。 */
  const nameProposals = pendingProposals.filter((pr) => pr.kind === 'semantic_name' && (pr.target_id === detail.id || pr.related_id === detail.id));
  /* G10 M5：导出前自检。三项任一不过就不给下载（否则「自检」只是装饰）。 */
  const [exportState, setExportState] = useState<ProjectExportDTO | 'loading' | null>(null);
  const [exportNarrative, setExportNarrative] = useState(false);
  /* G10 M4：实体地图 / 冲突检测（都产提案，人来裁决）。 */
  const [m4Busy, setM4Busy] = useState(false);
  const [m4Msg, setM4Msg] = useState('');
  async function runExportCheck() {
    if (!detail) return;
    setExportState('loading');
    try {
      const res = await getProjectExport(detail.id, { narrative: exportNarrative });
      setExportState(res.export);
    } catch {
      setExportState(null);
    }
  }
  function downloadExport() {
    if (!detail || !exportState || exportState === 'loading') return;
    const blob = new Blob([exportState.markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${detail.title.replace(/[\\/:*?"<>|]/g, '_')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  /* G10 M3：项目定义提案——展示 3 条问题与来源，人裁决后才落成真条目。 */
  const briefProposals = pendingProposals
    .filter((pr) => pr.kind === 'project_brief')
    .map((pr) => {
      let payload: { cluster_id?: string; summary?: string; boundaries?: string[]; generated_by?: string; questions?: { question: string; axis: string; done_looks_like?: string; source_ids?: string[] }[] } | null;
      try { payload = JSON.parse(pr.proposed_value); } catch { payload = null; }
      return { ...pr, payload };
    })
    /* 提案挂在项目的锚点条目上，而 pendingProposals 是全局的：不按 cluster 过滤，
       别的项目的起草卡会串到这个项目页（2026-12-02 实测踩到）。 */
    .filter((pr) => !pr.payload?.cluster_id || pr.payload.cluster_id === detail?.id);

  /* G10 M4：实体地图提案（JSON 载荷）与 CQ 冲突提案（association，proposed_value=challenges）。 */
  const entityProposals = pendingProposals
    .filter((pr) => pr.kind === 'entity_map' && pr.target_id)
    .map((pr) => {
      let payload: { cluster_id?: string; entities?: { name?: string; kind?: string }[]; relations?: unknown[] } | null;
      try { payload = JSON.parse(pr.proposed_value); } catch { payload = null; }
      return { ...pr, payload };
    })
    .filter((pr) => !pr.payload?.cluster_id || pr.payload.cluster_id === detail?.id);
  const conflictProposals = pendingProposals.filter((pr) => pr.kind === 'association' && pr.proposed_value === 'challenges');

  async function runM4(kind: 'entities' | 'conflicts') {
    setM4Busy(true); setM4Msg('');
    try {
      await (kind === 'entities' ? onDraftEntities?.() : onCheckConflicts?.());
      setM4Msg('已提交，见上方卡片；没出现多半是材料/答案不够，或模型 key 未配置。');
    } catch {
      setM4Msg('请求失败。');
    } finally {
      setM4Busy(false);
    }
  }

  return (
    <DetailShell
      kicker={t('nav.clusters')}
      title={detail.title}
      onBack={onBack}
      /* G9 T0：成员行只在这个单元被共享过之后出现——私有单元挂一排空头像只是噪音。 */
      footprint={(shares?.length ?? 0) > 0 ? (
        <MemberRow
          members={(shares ?? []).map((s) => ({ user_id: s.user_id, name: s.name, role: s.role }))}
          owner={{ name: users?.find((u) => u.id === detail.owner_id)?.name ?? detail.owner_id }}
          onRevoke={(userId) => void onRevoke(userId)}
        />
      ) : undefined}
      actions={<><Button small onClick={onEdit}>{t('common.edit')}</Button><Button small onClick={onDelete}>{t('common.delete')}</Button></>}
    >
      {briefProposals.map((pr) => (
        <div key={pr.id} style={{ background: 'var(--tint-hover)', borderRadius: 12, padding: '12px 14px', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 8 }}>
            <span style={{ fontSize: 13, color: 'var(--ink)' }}>
              起草了一份项目定义{pr.payload?.questions?.length ? `：${pr.payload.questions.length} 条能力问题` : ''}
            </span>
            <span style={{ flex: 1 }} />
            {onResolve ? (
              <>
                <button type="button" style={{ border: 0, background: '#2fae55', color: '#fff', borderRadius: 999, padding: '4px 14px', cursor: 'pointer', font: 'inherit', fontSize: 12 }} onClick={() => void onResolve(pr.id, 'accepted')}>采用</button>
                <button type="button" style={{ border: '1px solid var(--line)', background: 'transparent', borderRadius: 999, padding: '4px 14px', cursor: 'pointer', font: 'inherit', fontSize: 12 }} onClick={() => void onResolve(pr.id, 'rejected')}>不用</button>
              </>
            ) : null}
          </div>
          {pr.payload?.summary ? (
            <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginBottom: 8 }}>{pr.payload.summary}</div>
          ) : null}
          {(pr.payload?.questions ?? []).map((q, i) => (
            <div key={`${pr.id}-${i}`} style={{ display: 'flex', gap: 8, fontSize: 12.5, color: 'var(--ink)', padding: '3px 0' }}>
              <span style={{ flex: 'none', minWidth: 40, fontSize: 10, letterSpacing: '.04em', color: 'var(--ink-3)', textTransform: 'uppercase' }}>{q.axis}</span>
              <span style={{ flex: 1 }}>{q.question}</span>
              <span style={{ flex: 'none', fontSize: 10.5, color: 'var(--ink-3)' }}>
                {(q.source_ids ?? []).length > 0 ? `${(q.source_ids ?? []).length} 份来源` : '待确认'}
              </span>
            </div>
          ))}
          {(pr.payload?.boundaries ?? []).length > 0 ? (
            <div style={{ fontSize: 11.5, color: 'var(--ink-3)', marginTop: 6 }}>
              不做：{pr.payload!.boundaries!.join('；')}
            </div>
          ) : null}
          <div style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 8 }}>
            {pr.payload?.generated_by === 'template' ? '模板草稿（模型未参与）' : '依据项目材料生成 · 采用后会建 3 条能力问题'}
          </div>
        </div>
      ))}

      {nameProposals.map((pr) => (
        <div key={pr.id} style={{ display: 'flex', alignItems: 'center', gap: 12, background: 'var(--tint-hover)', borderRadius: 12, padding: '10px 14px', marginBottom: 14 }}>
          <span style={{ flex: 1, fontSize: 13, color: 'var(--ink)' }}>
            Agent 给这个书架想好了名字：<b>{humanizeProposalValue(pr.kind, pr.proposed_value)}</b>
          </span>
          {onResolve ? (
            <>
              <button type="button" style={{ border: 0, background: '#2fae55', color: '#fff', borderRadius: 999, padding: '4px 14px', cursor: 'pointer', font: 'inherit', fontSize: 12 }} onClick={() => void onResolve(pr.id, 'accepted')}>✓ 用这个</button>
              <button type="button" style={{ border: '1px solid var(--line)', background: 'transparent', borderRadius: 999, padding: '4px 14px', cursor: 'pointer', font: 'inherit', fontSize: 12 }} onClick={() => void onResolve(pr.id, 'rejected')}>✕ 不用</button>
            </>
          ) : null}
        </div>
      ))}

      {entityProposals.map((pr) => (
        <div key={pr.id} style={{ background: 'var(--tint-hover)', borderRadius: 12, padding: '12px 14px', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
            <span style={{ fontSize: 13, color: 'var(--ink)' }}>
              Agent 从材料里读出了这张实体地图：{pr.payload?.entities?.length ?? 0} 个实体{pr.payload?.relations?.length ? `、${pr.payload.relations.length} 条关系` : ''}
            </span>
            <span style={{ flex: 1 }} />
            {onResolve ? (
              <>
                <button type="button" style={{ border: 0, background: '#2fae55', color: '#fff', borderRadius: 999, padding: '4px 14px', cursor: 'pointer', font: 'inherit', fontSize: 12 }} onClick={() => void onResolve(pr.id, 'accepted')}>采用</button>
                <button type="button" style={{ border: '1px solid var(--line)', background: 'transparent', borderRadius: 999, padding: '4px 14px', cursor: 'pointer', font: 'inherit', fontSize: 12 }} onClick={() => void onResolve(pr.id, 'rejected')}>不用</button>
              </>
            ) : null}
          </div>
          <div style={{ fontSize: 12, color: 'var(--ink-2)', marginTop: 8, lineHeight: 1.7 }}>
            {(pr.payload?.entities ?? []).slice(0, 12).map((e, i) => (
              <span key={`${pr.id}-e-${i}`} style={{ display: 'inline-block', border: '1px solid var(--line)', borderRadius: 999, padding: '2px 10px', marginRight: 6, marginTop: 4 }}>
                {e.name}<span style={{ color: 'var(--ink-3)', fontSize: 10, marginLeft: 4 }}>{e.kind === 'decision' ? '决策' : e.kind === 'person' ? '人' : e.kind === 'system' ? '系统' : '概念'}</span>
              </span>
            ))}
          </div>
          <div style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 8 }}>采用后会建条目并挂回材料来源；每条都能追溯。</div>
        </div>
      ))}

      {conflictProposals.map((pr) => (
        <div key={pr.id} style={{ background: 'var(--tint-hover)', borderRadius: 12, padding: '12px 14px', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
            <span style={{ fontSize: 13, color: 'var(--ink)' }}>
              ⚠️ 两条材料对同一个能力问题给了冲突的说法，Agent 请你裁一下
            </span>
            <span style={{ flex: 1 }} />
            {onResolve ? (
              <>
                <button type="button" style={{ border: 0, background: '#2fae55', color: '#fff', borderRadius: 999, padding: '4px 14px', cursor: 'pointer', font: 'inherit', fontSize: 12 }} onClick={() => void onResolve(pr.id, 'accepted')}>记下这张冲突</button>
                <button type="button" style={{ border: '1px solid var(--line)', background: 'transparent', borderRadius: 999, padding: '4px 14px', cursor: 'pointer', font: 'inherit', fontSize: 12 }} onClick={() => void onResolve(pr.id, 'rejected')}>忽略</button>
              </>
            ) : null}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--ink-3)', marginTop: 6 }}>
            {titleOf(pr.target_id)} ↔ {pr.related_id ? titleOf(pr.related_id) : '?'}
          </div>
        </div>
      ))}

      <Block title={t('detail.clusterDef')}>
        <div className={styles.kv}>
          <div className={styles.kvRow}>
            <span className={styles.kvLabel}>{t('detail.title')}</span>
            <span className={styles.kvValue}>{detail.title}</span>
          </div>
          <div className={styles.kvRow}>
            <span className={styles.kvLabel}>{t('detail.description')}</span>
            <span className={styles.kvValue}>{detail.description || '—'}</span>
          </div>
        </div>
      </Block>

      <Block title={t('detail.members')}>
        {detail.member_ids.length === 0 ? (
          <div className={styles.emptyLine}>{t('detail.noMembers')}</div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 10 }}>
            {detail.member_ids.map((id) => {
              const item = items.find((x) => x.id === id);
              return (
                <div key={id} style={{ position: 'relative', border: '1px solid var(--line)', borderRadius: 12, padding: '10px 30px 10px 12px', background: 'var(--bg)' }}>
                  <button type="button" onClick={() => onOpenItem(id)} style={{ border: 0, background: 'transparent', padding: 0, cursor: 'pointer', font: 'inherit', display: 'flex', flexDirection: 'column', gap: 4, textAlign: 'left', width: '100%' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                      {item ? <Glyph kind={item.type} /> : <Glyph kind="raw.document" />}
                      <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item?.title ?? id}</span>
                    </span>
                    <span style={{ fontSize: 11, color: 'var(--ink-3)' }}>{item ? ITEM_LABELS[item.type] : id}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={t('detail.remove')}
                    onClick={() => onRemove(id)}
                    style={{ position: 'absolute', top: 8, right: 8, width: 20, height: 20, border: 0, borderRadius: 99, background: 'transparent', color: 'var(--ink-3)', cursor: 'pointer', lineHeight: 1 }}
                  >✕</button>
                </div>
              );
            })}
          </div>
        )}
        <div className={styles.addRow} style={{ marginTop: 12, position: 'relative' }}>
          <input
            className={styles.settingInput}
            placeholder="搜索条目，点选添加…"
            value={addQuery}
            onChange={(e) => setAddQuery(e.target.value)}
            style={{ flex: 1 }}
          />
        </div>
        {addQuery.trim() && candidates.length > 0 ? (
          <div style={{ border: '1px solid var(--line)', borderRadius: 10, marginTop: 6, overflow: 'hidden' }}>
            {candidates.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => { onAdd(item.id); setAddQuery(''); }}
                style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', border: 0, borderBottom: '0.5px solid var(--line)', background: 'var(--bg)', padding: '8px 12px', cursor: 'pointer', font: 'inherit', textAlign: 'left' }}
              >
                <Glyph kind={item.type} />
                <span style={{ flex: 1, fontSize: 12.5, color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.title}</span>
                <span style={{ fontSize: 11, color: 'var(--ink-3)' }}>+ 添加</span>
              </button>
            ))}
          </div>
        ) : null}
      </Block>

      <Block title="归块履历">
        {history.length === 0 ? (
          <div className={styles.emptyLine}>这个书架还没有动静。</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {history.map((h, i) => (
              <div key={`${h.at}-${i}`} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12.5, color: 'var(--ink)' }}>
                <span style={{ width: 6, height: 6, borderRadius: 99, background: 'var(--ink-3)', opacity: 0.5, flex: 'none' }} />
                <span style={{ flex: 1 }}>{narrate(h)}</span>
                <span style={{ fontSize: 11, color: 'var(--ink-3)', flex: 'none' }}>{new Date(h.at).toLocaleDateString()}</span>
              </div>
            ))}
          </div>
        )}
      </Block>

      {/* G10 M1/M2：能力问题 + 覆盖率——先回答「要回答什么」，再谈材料够不够 */}

      <Block title={t('cq.title')}>
        <div className={styles.hint} style={{ marginBottom: 10 }}>
          {cqs.length === 0 ? t('cq.lead') : t('cq.leadCount', { a: answeredCount, n: cqs.length })}
        </div>
        {cqs.length === 0 ? (
          <>
            <div className={styles.hint}>{t('cq.empty')}</div>
            {onDraftBrief ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 10 }}>
                <Button small onClick={() => void onDraftBrief()}>用材料起草</Button>
                <span className={styles.hint}>从项目里的材料提 3 条问题，你改完再采用</span>
              </div>
            ) : null}
          </>
        ) : cqs.map((cq) => {
          const links = liveLinks(cqLinks[cq.id] ?? []);
          const expanded = expandedCq === cq.id;
          return (
            <div key={cq.id}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
                <span style={{ flex: 'none', fontSize: 10, letterSpacing: '.04em', color: 'var(--ink-3)', textTransform: 'uppercase', minWidth: 44 }}>
                  {axisLabel(cq.fields.axis)}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenItem(cq.id)}
                  style={{ flex: 1, border: 0, background: 'transparent', textAlign: 'left', font: 'inherit', fontSize: 13.5, color: 'var(--ink)', cursor: 'pointer', padding: 0 }}
                >
                  {cq.fields.question || cq.title}
                </button>
                <span style={{ flex: 'none', fontSize: 11, color: links.length > 0 ? 'var(--ink)' : 'var(--ink-3)' }}>
                  {links.length > 0 ? t('cq.answered', { n: links.length }) : t('cq.unanswered')}
                </span>
                <button
                  type="button"
                  onClick={() => setExpandedCq(expanded ? null : cq.id)}
                  style={{ flex: 'none', border: '1px solid var(--line)', background: 'transparent', borderRadius: 999, padding: '2px 10px', font: 'inherit', fontSize: 11, color: 'var(--ink-3)', cursor: 'pointer' }}
                >
                  {t('cq.link')}{links.length > 0 ? ` · ${links.length}` : ''}
                </button>
              </div>
              {expanded ? (
                <div style={{ padding: '10px 0 12px 54px', display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                  {links.map((l) => (
                    <span key={l.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, border: '1px solid var(--line)', borderRadius: 999, padding: '3px 10px', fontSize: 11.5, color: 'var(--ink)' }}>
                      {titleOf(l.to_id)}
                      <button
                        type="button"
                        onClick={() => void runUnlink(l.id)}
                        style={{ border: 0, background: 'transparent', color: 'var(--ink-3)', cursor: 'pointer', font: 'inherit', fontSize: 12, padding: 0 }}
                      >×</button>
                    </span>
                  ))}
                  {memberItems.filter((i) => !links.some((l) => l.to_id === i.id)).length === 0 && links.length > 0 ? (
                    <span className={styles.hint}>{t('cq.allLinked')}</span>
                  ) : memberItems.length === 0 ? (
                    <span className={styles.hint}>{t('cq.noMaterial')}</span>
                  ) : (
                    <select
                      className={styles.select}
                      value=""
                      onChange={(e) => { void runLink(cq.id, e.target.value); }}
                    >
                      <option value="">{t('cq.pickItem')}</option>
                      {memberItems
                        .filter((i) => !links.some((l) => l.to_id === i.id))
                        .map((i) => <option key={i.id} value={i.id}>{i.title}</option>)}
                    </select>
                  )}
                  {onDeleteCq ? (
                    <button
                      type="button"
                      onClick={() => { void onDeleteCq(cq.id); setExpandedCq(null); }}
                      style={{ marginLeft: 'auto', border: 0, background: 'transparent', color: 'var(--ink-3)', font: 'inherit', fontSize: 11, cursor: 'pointer', padding: 0 }}
                    >
                      {t('cq.delete')}
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          );
        })}
        {cqs.length < CQ_LIMIT ? (
          <div className={styles.addRow} style={{ marginTop: 10 }}>
            <input
              className={styles.settingInput}
              value={cqDraft}
              placeholder={t('cq.placeholder')}
              onChange={(e) => setCqDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') void submitCq(); }}
            />
            <select className={styles.select} value={cqAxis} onChange={(e) => setCqAxis(e.target.value)}>
              {CQ_AXES.map((a) => <option key={a} value={a}>{axisLabel(a)}</option>)}
            </select>
            <Button small onClick={() => void submitCq()}>{t('cq.add')}</Button>
          </div>
        ) : (
          <div className={styles.hint} style={{ marginTop: 10 }}>{t('cq.limit', { n: CQ_LIMIT })}</div>
        )}
      </Block>

      <Block title="项目结构">
        <div className={styles.hint} style={{ marginBottom: 10 }}>
          从材料里长出实体（人/系统/概念/决策）与它们的关系；再检查两条材料是否对同一问题给了互相打架的说法。
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          {onDraftEntities ? (
            <Button small onClick={() => void runM4('entities')}>{m4Busy ? '处理中…' : '生成实体地图'}</Button>
          ) : null}
          {onCheckConflicts ? (
            <Button small onClick={() => void runM4('conflicts')}>{m4Busy ? '处理中…' : '检查冲突'}</Button>
          ) : null}
          <span className={styles.hint}>都只出提案，采用后才落成条目</span>
        </div>
        {m4Msg ? <div className={styles.hint} style={{ marginTop: 8 }}>{m4Msg}</div> : null}
      </Block>

      <Block title="导出交接文档">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <Button small onClick={() => void runExportCheck()}>
            {exportState === 'loading' ? '自检中…' : '检查并导出'}
          </Button>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--ink-3)', cursor: 'pointer' }}>
            <input type="checkbox" checked={exportNarrative} onChange={(e) => setExportNarrative(e.target.checked)} />
            用模型润色成文（据材料写，带来源）
          </label>
          <span className={styles.hint}>导出前自检三项：来源、覆盖率、未裁决冲突</span>
        </div>
        {exportState && exportState !== 'loading' ? (
          <div style={{ marginTop: 10 }}>
            {exportState.self_check.map((c) => (
              <div key={c.name} style={{ display: 'flex', gap: 8, alignItems: 'baseline', fontSize: 12.5, padding: '3px 0' }}>
                <span style={{ width: 16, flex: 'none' }}>{c.ok ? '✅' : '⚠️'}</span>
                <span style={{ flex: 'none', minWidth: 118 }}>{c.label ?? c.name}</span>
                <span style={{ flex: 1, color: 'var(--ink-3)', fontSize: 11.5 }}>{c.detail}</span>
              </div>
            ))}
            <div style={{ marginTop: 8 }}>
              {exportState.ready ? (
                <Button small onClick={downloadExport}>下载 .md</Button>
              ) : (
                <span className={styles.hint}>自检未通过：先处理上面的 ⚠️ 项再导出</span>
              )}
            </div>
          </div>
        ) : null}
      </Block>

      <Block title={t('detail.sharing')}>
        <div className={styles.addRow}>
          <select className={styles.settingInput} value={shareName} onChange={(e) => setShareName(e.target.value)}>
            <option value="">{t('detail.pickUser')}</option>
            {(users ?? []).map((u) => <option key={u.id} value={u.name}>{u.name}</option>)}
          </select>
          <select className={styles.select} value={shareRole} onChange={(e) => setShareRole(e.target.value as ShareRole)}>
            <option value="view">{t('detail.roleView')}</option>
            <option value="edit">{t('detail.roleEdit')}</option>
            <option value="manage">{t('detail.roleManage')}</option>
          </select>
          <Button small onClick={() => { if (shareName) { void onShare(shareName, shareRole); setShareName(''); } }}>{t('detail.share')}</Button>
        </div>
        {/* 成员名单已由标题下的成员行承担（含回收），这里只说规则，不再重复一遍人。 */}
        <div className={styles.hint}>
          {(shares ?? []).length === 0 ? t('detail.shareEmpty') : t('detail.auditHint')}
        </div>
      </Block>
    </DetailShell>
  );
}

export function ContextDetailView({
  detail, items, onBack, onEdit, onAdd, onRemove, onOpenItem,
}: {
  detail?: { id: string; title: string; subject: string; scope: string; purpose: string; member_ids: string[] };
  items: ItemDTO[];
  onBack: () => void;
  onEdit: () => void;
  onAdd: (itemId: string) => void;
  onRemove: (itemId: string) => void;
  onOpenItem: (id: string) => void;
}) {

  const t = useT();  if (!detail) return <div className={styles.detailPage}><div className={styles.hint}>{t('detail.loading')}</div></div>;
  const candidates = items.filter((item) => !detail.member_ids.includes(item.id));
  return (
    <DetailShell
      kicker={t('nav.contexts')}
      title={detail.title}
      onBack={onBack}
      actions={<Button small onClick={onEdit}>{t('common.edit')}</Button>}
    >
      <Block title={t('detail.ctxInfo')}>
        <div className={styles.kv}>
          <div className={styles.kvRow}>
            <span className={styles.kvLabel}>{t('detail.subject')}</span>
            <span className={styles.kvValue}>{detail.subject}</span>
          </div>
          <div className={styles.kvRow}>
            <span className={styles.kvLabel}>{t('detail.scope')}</span>
            <span className={styles.kvValue}>{detail.scope}</span>
          </div>
          <div className={styles.kvRow}>
            <span className={styles.kvLabel}>{t('detail.purpose')}</span>
            <span className={styles.kvValue}>{detail.purpose}</span>
          </div>
        </div>
      </Block>

      <Block title={t('detail.members')}>
        <div className={styles.list}>
          {detail.member_ids.length === 0 ? (
            <div className={styles.emptyLine}>{t('detail.noMembers')}</div>
          ) : detail.member_ids.map((id) => {
            const item = items.find((x) => x.id === id);
            return (
              <div className={styles.listRow} key={id}>
                <span className={styles.rowGlyph}>{item ? <Glyph kind={item.type} /> : <Glyph kind="raw.document" />}</span>
                <button type="button" className={styles.linkButton} onClick={() => onOpenItem(id)}>
                  {item?.title ?? id}
                </button>
                <span className={styles.rowType}>{item ? ITEM_LABELS[item.type] : id}</span>
                <button type="button" className={styles.removeButton} onClick={() => onRemove(id)}>{t('detail.remove')}</button>
              </div>
            );
          })}
        </div>
        <div className={styles.addRow}>
          <select className={styles.settingInput} id="ctx-add-picker" defaultValue="">
            <option value="">{t('detail.addItems')} — select an item —</option>
            {candidates.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select>
          <Button small onClick={() => {
            const picker = document.getElementById('ctx-add-picker') as HTMLSelectElement | null;
            if (picker?.value) { onAdd(picker.value); picker.value = ''; }
          }}>Add</Button>
        </div>
      </Block>
    </DetailShell>
  );
}
