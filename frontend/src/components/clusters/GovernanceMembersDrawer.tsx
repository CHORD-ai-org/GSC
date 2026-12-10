import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  IdCard,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { pickLang, useI18n } from '../../i18n/locale';
import { navigate } from '../../router';
import { gscActions } from '../../store/store';
import type { Cluster, Proposal, TraceEvent, User } from '../../types/gsc';
import { formatRelativeTime } from '../../utils/time';
import { ActionButton, PendingMarker } from '../ui/Primitives';

export type GovernanceDrawerTab = 'proposals' | 'members' | 'traces';

interface GovernanceMembersDrawerProps {
  open: boolean;
  initialTab: GovernanceDrawerTab;
  cluster: Cluster;
  users: User[];
  pendingProposals: Proposal[];
  acceptedProposals: Proposal[];
  clusterEvents: TraceEvent[];
  answeredCount: number;
  objectCount: number;
  fadingAcceptedId: string | null;
  copiedHandoff: boolean;
  onClose: () => void;
  onInspectProposal: (p: Proposal) => void;
  onAdjudicate: (id: string, decision: 'accepted' | 'rejected') => void;
  onCopyHandoff: (e: React.MouseEvent) => void;
  onOpenPassport: () => void;
}

export const GovernanceMembersDrawer: React.FC<GovernanceMembersDrawerProps> = ({
  open,
  initialTab,
  cluster,
  users,
  pendingProposals,
  acceptedProposals,
  clusterEvents,
  answeredCount,
  objectCount,
  fadingAcceptedId,
  copiedHandoff,
  onClose,
  onInspectProposal,
  onAdjudicate,
  onCopyHandoff,
  onOpenPassport,
}) => {
  const { language } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) => pickLang(language, m);

  const [activeTab, setActiveTab] = useState<GovernanceDrawerTab>(initialTab);
  const [showAddMember, setShowAddMember] = useState(false);
  const [newMemberId, setNewMemberId] = useState('');
  const [newMemberRole, setNewMemberRole] = useState<'editor' | 'viewer'>('editor');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const ownerMember =
    cluster.members.find((m) => m.role === 'owner') ?? cluster.members[0];
  const ownerName =
    users.find((u) => u.id === ownerMember?.userId)?.name ?? 'Ceaser';

  const availableUsersToAdd = users.filter(
    (u) => !cluster.members.some((m) => m.userId === u.id)
  );

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      {/* Backdrop */}
      <button
        type="button"
        onClick={onClose}
        aria-label={L({ 'zh-CN': '关闭治理抽屉', 'zh-TW': '關閉治理抽屜', 'en-US': 'Close governance drawer' })}
        className="flex-1 bg-black/45 backdrop-blur-[2px] cursor-pointer"
      />

      {/* Slide-over Panel */}
      <aside
        className="gsc-page-enter relative flex h-full w-full max-w-[400px] flex-col border-l border-[var(--gsc-border)] bg-[var(--gsc-canvas)] shadow-[var(--shadow-overlay)]"
        role="dialog"
        aria-modal="true"
        aria-label={L({ 'zh-CN': 'Cluster 治理、成员与痕迹', 'zh-TW': 'Cluster 治理、成員與痕跡', 'en-US': 'Cluster Governance, Members & Traces' })}
      >
        <div className="flex items-center justify-between gap-3 border-b border-[var(--gsc-border)] px-5 py-4">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="h-4 w-4 text-[var(--gsc-tau)] shrink-0" strokeWidth={2.2} />
            <h2 className="text-[15px] font-bold text-[var(--gsc-ink-primary)] truncate">
              {L({ 'zh-CN': '治理、成员与痕迹', 'zh-TW': '治理、成員與痕跡', 'en-US': 'Governance, Members & Traces' })}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[6px] p-1 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
            aria-label={L({ 'zh-CN': '关闭', 'zh-TW': '關閉', 'en-US': 'Close' })}
          >
            <X className="h-4 w-4" strokeWidth={2.2} />
          </button>
        </div>

        {/* Drawer Tabs */}
        <div className="px-5 pt-3">
          <div
            className="grid grid-cols-3 gap-0.5 rounded-[8px] bg-[var(--gsc-surface-muted)] p-0.5 border border-[var(--gsc-border)]"
            role="tablist"
          >
            {(
              [
                {
                  id: 'proposals',
                  label:
                    pendingProposals.length > 0
                      ? L({
                          'zh-CN': `待裁决 (${pendingProposals.length})`,
                          'zh-TW': `待裁決 (${pendingProposals.length})`,
                          'en-US': `Pending (${pendingProposals.length})`,
                        })
                      : L({ 'zh-CN': '提案与产出', 'zh-TW': '提案與產出', 'en-US': 'Proposals' }),
                },
                {
                  id: 'members',
                  label: L({
                    'zh-CN': `成员 (${cluster.members.length})`,
                    'zh-TW': `成員 (${cluster.members.length})`,
                    'en-US': `Members (${cluster.members.length})`,
                  }),
                },
                {
                  id: 'traces',
                  label: L({
                    'zh-CN': `痕迹 (${clusterEvents.length})`,
                    'zh-TW': `痕跡 (${clusterEvents.length})`,
                    'en-US': `Traces (${clusterEvents.length})`,
                  }),
                },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={activeTab === t.id}
                onClick={() => setActiveTab(t.id)}
                className={`h-7 rounded-[6px] text-[11.5px] font-semibold whitespace-nowrap cursor-pointer transition-all ${
                  activeTab === t.id
                    ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] border border-[var(--gsc-border)] shadow-[var(--shadow-btn-secondary)]'
                    : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] border border-transparent'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {activeTab === 'proposals' && (
            <div className="space-y-4">
              {pendingProposals.length === 0 ? (
                <div className="cf-panel p-4 text-[12.5px] text-[var(--gsc-ink-secondary)]">
                  {L({
                    'zh-CN': '当前没有待裁决提案，所有结构化共识已对齐。',
                    'zh-TW': '當前沒有待裁決提案，所有結構化共識已對齊。',
                    'en-US': 'No pending proposals. All structured consensus is aligned.',
                  })}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {pendingProposals.map((p) => {
                    const isFading = fadingAcceptedId === p.id;
                    return (
                      <div
                        key={p.id}
                        className={`cf-card border-[var(--gsc-tau)]/55 p-3.5 space-y-2 transition-all duration-150 ${
                          isFading ? 'opacity-30 scale-[0.98]' : 'opacity-100'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onInspectProposal(p)}
                          className="w-full text-left cursor-pointer group"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13px] font-bold text-[var(--gsc-ink-primary)] truncate group-hover:underline">
                              {p.type === 'definition'
                                ? L({ 'zh-CN': 'Cluster 定义草案', 'zh-TW': 'Cluster 定義草案', 'en-US': 'Cluster definition draft' })
                                : L({ 'zh-CN': `${p.typeLabel}建议`, 'zh-TW': `${p.typeLabel}建議`, 'en-US': `${p.typeLabel} proposal` })}
                            </span>
                            <PendingMarker
                              label={
                                isFading
                                  ? L({ 'zh-CN': '已采纳', 'zh-TW': '已採納', 'en-US': 'Accepted' })
                                  : L({ 'zh-CN': '待确认', 'zh-TW': '待確認', 'en-US': 'Pending' })
                              }
                            />
                          </div>
                          <p className="mt-1 text-[12px] text-[var(--gsc-ink-secondary)] line-clamp-2">
                            {p.title}
                          </p>
                        </button>

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => onInspectProposal(p)}
                            className="text-[11px] font-semibold text-[var(--cf-blue)] hover:underline cursor-pointer"
                          >
                            {L({ 'zh-CN': '查看影响范围', 'zh-TW': '查看影響範圍', 'en-US': 'Inspect impact' })}
                          </button>
                          <div className="flex items-center gap-1.5">
                            <ActionButton
                              size="sm"
                              variant="outline"
                              onClick={() => onAdjudicate(p.id, 'rejected')}
                            >
                              {L({ 'zh-CN': '不用', 'zh-TW': '不用', 'en-US': 'Dismiss' })}
                            </ActionButton>
                            <ActionButton
                              size="sm"
                              variant="tau"
                              onClick={() => onAdjudicate(p.id, 'accepted')}
                            >
                              {L({ 'zh-CN': '采用', 'zh-TW': '採用', 'en-US': 'Accept' })}
                            </ActionButton>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {acceptedProposals.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-[var(--gsc-border-subtle)]">
                  <div className="text-[11.5px] font-bold text-[var(--gsc-ink-muted)]">
                    {L({ 'zh-CN': '近期已采纳提案', 'zh-TW': '近期已採納提案', 'en-US': 'Recently Accepted' })}
                  </div>
                  {acceptedProposals.slice(0, 3).map((p) => (
                    <div
                      key={p.id}
                      className="cf-panel px-3 py-2 flex items-center justify-between gap-2 opacity-85"
                    >
                      <span className="text-[12px] font-semibold text-[var(--gsc-ink-secondary)] truncate">
                        {p.title}
                      </span>
                      <span className="text-[11px] text-[var(--gsc-ink-muted)] shrink-0">
                        {L({ 'zh-CN': '已采纳', 'zh-TW': '已採納', 'en-US': 'Accepted' })}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Export & Handoff */}
              <div className="cf-card p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-bold text-[var(--gsc-ink-primary)]">
                    {L({ 'zh-CN': '导出与交接', 'zh-TW': '匯出與交接', 'en-US': 'Export & Handoff' })}
                  </span>
                  <span className="text-[11px] text-[var(--gsc-ink-muted)]">
                    {L({ 'zh-CN': '实时同步', 'zh-TW': '即時同步', 'en-US': 'Live sync' })}
                  </span>
                </div>
                <p className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                  {L({
                    'zh-CN': `含 Cluster 定义、${answeredCount} 条已答问题及 ${objectCount} 项结构化对象`,
                    'zh-TW': `含 Cluster 定義、${answeredCount} 條已答問題及 ${objectCount} 項結構化對象`,
                    'en-US': `Includes Cluster definition, ${answeredCount} answered CQs, and ${objectCount} objects`,
                  })}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <ActionButton size="sm" variant="outline" onClick={onCopyHandoff}>
                    {copiedHandoff ? (
                      <>
                        <Check className="h-3 w-3" strokeWidth={2.2} />
                        <span>{L({ 'zh-CN': '已复制', 'zh-TW': '已複製', 'en-US': 'Copied' })}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" strokeWidth={2.2} />
                        <span>{L({ 'zh-CN': '复制摘要', 'zh-TW': '複製摘要', 'en-US': 'Copy Brief' })}</span>
                      </>
                    )}
                  </ActionButton>
                  <ActionButton size="sm" variant="outline" onClick={onOpenPassport}>
                    <IdCard className="h-3 w-3 text-[var(--cf-orange)]" strokeWidth={2.2} />
                    <span>{L({ 'zh-CN': '携带卡', 'zh-TW': '攜帶卡', 'en-US': 'Passport' })}</span>
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    variant="ghost"
                    onClick={() => navigate('/sync')}
                  >
                    {L({ 'zh-CN': '完整导出', 'zh-TW': '完整匯出', 'en-US': 'Full Export' })}
                  </ActionButton>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'members' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[13px] font-bold">
                  <Users className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)]" strokeWidth={2.2} />
                  <span>{L({ 'zh-CN': '成员与共享权限', 'zh-TW': '成員與共享權限', 'en-US': 'Members & Sharing' })}</span>
                </span>
                <div className="flex items-center gap-1">
                  {availableUsersToAdd.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowAddMember((v) => !v);
                        if (!newMemberId && availableUsersToAdd[0]) {
                          setNewMemberId(availableUsersToAdd[0].id);
                        }
                      }}
                      className="p-1.5 rounded-[6px] text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                      title={L({ 'zh-CN': '添加协作者', 'zh-TW': '新增協作者', 'en-US': 'Add collaborator' })}
                      aria-label={L({ 'zh-CN': '添加协作者', 'zh-TW': '新增協作者', 'en-US': 'Add collaborator' })}
                    >
                      <UserPlus className="h-3.5 w-3.5" strokeWidth={2.2} />
                    </button>
                  )}
                  <ActionButton
                    size="sm"
                    variant="outline"
                    onClick={() => gscActions.toggleClusterShare(cluster.id)}
                  >
                    {cluster.sharedPublic
                      ? L({ 'zh-CN': '团队共享', 'zh-TW': '團隊共享', 'en-US': 'Team Shared' })
                      : L({ 'zh-CN': '仅自己', 'zh-TW': '僅自己', 'en-US': 'Private' })}
                  </ActionButton>
                </div>
              </div>

              {showAddMember && availableUsersToAdd.length > 0 && (
                <div className="cf-card p-3 space-y-2.5">
                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label={L({ 'zh-CN': '选择成员', 'zh-TW': '選擇成員', 'en-US': 'Select member' })}
                      value={newMemberId || availableUsersToAdd[0]?.id}
                      onChange={(e) => setNewMemberId(e.target.value)}
                      className="cf-input-well flex-1 h-8 px-2 rounded-[6px] bg-[var(--gsc-surface-muted)] text-[12px] border border-[var(--gsc-border)] focus:outline-none focus:border-[var(--cf-orange)]"
                    >
                      {availableUsersToAdd.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label={L({ 'zh-CN': '选择角色', 'zh-TW': '選擇角色', 'en-US': 'Select role' })}
                      value={newMemberRole}
                      onChange={(e) =>
                        setNewMemberRole(e.target.value as 'editor' | 'viewer')
                      }
                      className="cf-input-well h-8 px-2 rounded-[6px] bg-[var(--gsc-surface-muted)] text-[12px] border border-[var(--gsc-border)] focus:outline-none focus:border-[var(--cf-orange)]"
                    >
                      <option value="editor">{L({ 'zh-CN': '协作者', 'zh-TW': '協作者', 'en-US': 'Editor' })}</option>
                      <option value="viewer">{L({ 'zh-CN': '只读', 'zh-TW': '唯讀', 'en-US': 'Viewer' })}</option>
                    </select>
                  </div>
                  <div className="flex justify-end gap-1.5">
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      onClick={() => setShowAddMember(false)}
                    >
                      {L({ 'zh-CN': '取消', 'zh-TW': '取消', 'en-US': 'Cancel' })}
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      variant="cf-primary"
                      onClick={() => {
                        const targetId = newMemberId || availableUsersToAdd[0]?.id;
                        if (targetId) {
                          gscActions.addClusterMember(cluster.id, targetId, newMemberRole);
                        }
                        setShowAddMember(false);
                      }}
                    >
                      {L({ 'zh-CN': '加入 Cluster', 'zh-TW': '加入 Cluster', 'en-US': 'Add to Cluster' })}
                    </ActionButton>
                  </div>
                </div>
              )}

              <ul className="divide-y divide-[var(--gsc-border-subtle)] rounded-[12px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-3.5">
                {cluster.members.map((m, idx) => {
                  const u = users.find((user) => user.id === m.userId);
                  const isOwner = m.role === 'owner';
                  return (
                    <li
                      key={`${m.userId}-${idx}`}
                      className="flex items-center justify-between gap-2 text-[12.5px] py-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                          style={{ backgroundColor: u?.color ?? '#6B7280' }}
                        >
                          {u?.initial ?? m.userId.slice(0, 1).toUpperCase()}
                        </span>
                        <span className="truncate font-semibold text-[var(--gsc-ink-primary)]">
                          {u?.name ?? m.userId}
                        </span>
                      </div>

                      {isOwner ? (
                        <span className="text-[11px] font-semibold text-[var(--gsc-ink-muted)] shrink-0">
                          {L({ 'zh-CN': '所有者', 'zh-TW': '擁有者', 'en-US': 'Owner' })}
                        </span>
                      ) : (
                        <div className="flex items-center gap-1 shrink-0">
                          <select
                            aria-label={L({
                              'zh-CN': `${u?.name ?? m.userId} 角色权限`,
                              'zh-TW': `${u?.name ?? m.userId} 角色權限`,
                              'en-US': `${u?.name ?? m.userId} role`,
                            })}
                            value={m.role}
                            onChange={(e) =>
                              gscActions.updateClusterMemberRole(
                                cluster.id,
                                m.userId,
                                e.target.value as 'editor' | 'viewer'
                              )
                            }
                            className="cf-input-well h-7 px-2 rounded-[6px] bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border)] text-[11px] text-[var(--gsc-ink-secondary)] cursor-pointer focus:outline-none focus:border-[var(--cf-orange)]"
                          >
                            <option value="editor">{L({ 'zh-CN': '协作者', 'zh-TW': '協作者', 'en-US': 'Editor' })}</option>
                            <option value="viewer">{L({ 'zh-CN': '只读', 'zh-TW': '唯讀', 'en-US': 'Viewer' })}</option>
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              gscActions.removeClusterMember(cluster.id, m.userId)
                            }
                            className="p-1 rounded-[6px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-crimson)] cursor-pointer"
                            title={L({ 'zh-CN': '移出成员', 'zh-TW': '移出成員', 'en-US': 'Remove member' })}
                            aria-label={L({ 'zh-CN': `移出 ${u?.name ?? m.userId}`, 'zh-TW': `移出 ${u?.name ?? m.userId}`, 'en-US': `Remove ${u?.name ?? m.userId}` })}
                          >
                            <X className="h-3.5 w-3.5" strokeWidth={2.2} />
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>

              <p className="text-[11.5px] text-[var(--gsc-ink-muted)] leading-relaxed">
                {cluster.sharedPublic
                  ? L({
                      'zh-CN': '只读成员可查看已采纳结论与导出物，不可确认修改提案。',
                      'zh-TW': '唯讀成員可查看已採納結論與匯出物，不可確認修改提案。',
                      'en-US': 'Viewers can read accepted conclusions & exports, but cannot approve proposals.',
                    })
                  : L({
                      'zh-CN': `当前设为私有，仅所有者 ${ownerName} 可见完整材料与提案。`,
                      'zh-TW': `當前設為私有，僅擁有者 ${ownerName} 可見完整材料與提案。`,
                      'en-US': `Currently private — only owner ${ownerName} can see full materials and proposals.`,
                    })}
              </p>
            </div>
          )}

          {activeTab === 'traces' && (
            <div className="space-y-3">
              {clusterEvents.length === 0 ? (
                <div className="cf-panel p-4 text-[12.5px] text-[var(--gsc-ink-muted)]">
                  {L({ 'zh-CN': '暂无操作痕迹记录。', 'zh-TW': '暫無操作痕跡記錄。', 'en-US': 'No trace events yet.' })}
                </div>
              ) : (
                <ul className="divide-y divide-[var(--gsc-border-subtle)] rounded-[12px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-3.5">
                  {clusterEvents.slice(0, 12).map((evt) => (
                    <li key={evt.id} className="py-3 space-y-1 text-[12px]">
                      <p className="font-semibold text-[var(--gsc-ink-primary)] leading-snug">
                        {evt.narrative}
                      </p>
                      <div className="text-[11px] text-[var(--gsc-ink-muted)] tabular-nums">
                        {evt.actorName} · {formatRelativeTime(evt.createdAt, language)}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
