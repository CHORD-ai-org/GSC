import React, { useEffect } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  IdCard,
  Palette,
  Sparkles,
} from 'lucide-react';
import { pickLang, useI18n } from '../../i18n/locale';
import { gscActions } from '../../store/store';
import type {
  Cluster,
  Item,
  ProjectHomeStyle,
  Proposal,
  TraceEvent,
} from '../../types/gsc';
import { getAccentMeta, getPresetMeta } from '../../utils/projectHomeStyle';
import { ActionButton } from '../ui/Primitives';
import { ClusterSymbol } from '../ui/TypeIcon';
import { ProjectHomeOverview } from './ProjectHomeOverview';
import { ProjectStyleDrawer } from './ProjectStyleDrawer';

interface OverviewDocDrawerProps {
  open: boolean;
  cluster: Cluster;
  allItems: Item[];
  clusterItems: Item[];
  clusterObjects: Item[];
  pendingProposals: Proposal[];
  draftItems: Item[];
  clusterEvents: TraceEvent[];
  homeStyle: ProjectHomeStyle;
  isPreviewingStyle: boolean;
  styleDrawerOpen: boolean;
  isDark: boolean;
  companionName: string;
  copiedHandoff: boolean;
  onClose: () => void;
  onToggleStyleDrawer: () => void;
  onDraftStyleChange: (next: ProjectHomeStyle) => void;
  onApplyPreviewStyle: () => void;
  onCancelPreviewStyle: () => void;
  onResetDefaultStyle: () => void;
  onCloseStyleDrawer: () => void;
  onAdjudicate: (proposalId: string, decision: 'accepted' | 'rejected') => void;
  onInspectProposal: (proposal: Proposal) => void;
  onOpenQuestion: (cqId: string) => void;
  onOpenObject: (objId: string) => void;
  onOpenSource: (itemId: string) => void;
  onOpenAddMaterial: () => void;
  onOpenCreateQuestion: () => void;
  onOpenCreateObject: () => void;
  onDraftQuestionWithCompanion: (prompt: string, supportingIds: string[]) => void;
  onFilterDrafts: () => void;
  onCopyHandoff: (e: React.MouseEvent) => void;
  onOpenPassport: () => void;
}

export const OverviewDocDrawer: React.FC<OverviewDocDrawerProps> = ({
  open,
  cluster,
  allItems,
  clusterItems,
  clusterObjects,
  pendingProposals,
  draftItems,
  clusterEvents,
  homeStyle,
  isPreviewingStyle,
  styleDrawerOpen,
  isDark,
  companionName,
  copiedHandoff,
  onClose,
  onToggleStyleDrawer,
  onDraftStyleChange,
  onApplyPreviewStyle,
  onCancelPreviewStyle,
  onResetDefaultStyle,
  onCloseStyleDrawer,
  onAdjudicate,
  onInspectProposal,
  onOpenQuestion,
  onOpenObject,
  onOpenSource,
  onOpenAddMaterial,
  onOpenCreateQuestion,
  onOpenCreateObject,
  onDraftQuestionWithCompanion,
  onFilterDrafts,
  onCopyHandoff,
  onOpenPassport,
}) => {
  const { language } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) => pickLang(language, m);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const accentMeta = getAccentMeta(language)[homeStyle.accent];
  const accentHex = isDark ? accentMeta.darkColor : accentMeta.lightColor;
  const presetLabel = getPresetMeta(language)[homeStyle.preset].label;

  return (
    <div
      className="gsc-page-enter absolute inset-0 z-30 flex flex-col bg-[var(--gsc-canvas)] overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={L({
        'zh-CN': `${cluster.name} Overview 文档`,
        'zh-TW': `${cluster.name} Overview 文件`,
        'en-US': `${cluster.name} Overview Document`,
      })}
    >
      {/* Top Sticky Return & Document Toolbar */}
      <header className="cf-glass-bar shrink-0 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--gsc-border)] px-5 lg:px-7 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <ActionButton size="sm" variant="outline" onClick={onClose}>
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2.2} />
            <span>{L({ 'zh-CN': '返回工作台', 'zh-TW': '返回工作台', 'en-US': 'Back to Workspace' })}</span>
          </ActionButton>
          <span style={{ color: accentHex }} className="shrink-0">
            <ClusterSymbol symbol={cluster.symbol} size={18} />
          </span>
          <div className="min-w-0">
            <div className="text-[14px] font-bold text-[var(--gsc-ink-primary)] truncate">
              {L({
                'zh-CN': `${cluster.name} · Overview 文档`,
                'zh-TW': `${cluster.name} · Overview 文件`,
                'en-US': `${cluster.name} · Overview Doc`,
              })}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <ActionButton
            size="sm"
            variant={styleDrawerOpen ? 'cf-primary' : 'outline'}
            onClick={onToggleStyleDrawer}
          >
            <Palette
              className="h-3.5 w-3.5 shrink-0"
              style={styleDrawerOpen ? undefined : { color: accentHex }}
              strokeWidth={2.2}
            />
            <span>{presetLabel}</span>
          </ActionButton>
          <ActionButton
            size="sm"
            variant="outline"
            onClick={() => gscActions.draftClusterDefinition(cluster.id)}
          >
            <Sparkles className="h-3.5 w-3.5 text-[var(--gsc-tau)]" strokeWidth={2.2} />
            <span>{L({ 'zh-CN': '用材料起草', 'zh-TW': '用材料起草', 'en-US': 'Draft from Materials' })}</span>
          </ActionButton>
          <ActionButton size="sm" variant="outline" onClick={onCopyHandoff}>
            {copiedHandoff ? (
              <>
                <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
                <span>{L({ 'zh-CN': '已复制', 'zh-TW': '已複製', 'en-US': 'Copied' })}</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" strokeWidth={2.2} />
                <span>{L({ 'zh-CN': '复制 Markdown', 'zh-TW': '複製 Markdown', 'en-US': 'Copy Markdown' })}</span>
              </>
            )}
          </ActionButton>
          <ActionButton size="sm" variant="outline" onClick={onOpenPassport}>
            <IdCard className="h-3.5 w-3.5 text-[var(--cf-orange)]" strokeWidth={2.2} />
            <span>{L({ 'zh-CN': '携带卡', 'zh-TW': '攜帶卡', 'en-US': 'Passport' })}</span>
          </ActionButton>
        </div>
      </header>

      {/* Inline Project Visual Style Customizer */}
      <ProjectStyleDrawer
        open={styleDrawerOpen}
        cluster={cluster}
        clusterItems={clusterItems}
        clusterObjects={clusterObjects}
        pendingCount={pendingProposals.length}
        companionName={companionName}
        draftStyle={homeStyle}
        isDirty={isPreviewingStyle}
        isDark={isDark}
        onDraftChange={onDraftStyleChange}
        onApply={onApplyPreviewStyle}
        onResetDefault={onResetDefaultStyle}
        onClose={onCloseStyleDrawer}
      />

      {/* Full-Page Editorial Overview Document Canvas */}
      <div className="flex-1 overflow-y-auto px-5 sm:px-8 py-7">
        <div className="mx-auto max-w-[900px] pb-12">
          <ProjectHomeOverview
            cluster={cluster}
            allItems={allItems}
            clusterItems={clusterItems}
            clusterObjects={clusterObjects}
            pendingProposals={pendingProposals}
            draftItems={draftItems}
            clusterEvents={clusterEvents}
            homeStyle={homeStyle}
            isPreviewingStyle={isPreviewingStyle}
            isDark={isDark}
            companionName={companionName}
            onApplyPreviewStyle={onApplyPreviewStyle}
            onCancelPreviewStyle={onCancelPreviewStyle}
            onOpenStyleDrawer={onToggleStyleDrawer}
            onAdjudicate={onAdjudicate}
            onInspectProposal={onInspectProposal}
            onOpenQuestion={(cqId) => {
              onClose();
              onOpenQuestion(cqId);
            }}
            onOpenObject={(objId) => {
              onClose();
              onOpenObject(objId);
            }}
            onOpenSource={(itemId) => {
              onClose();
              onOpenSource(itemId);
            }}
            onOpenAddMaterial={() => {
              onClose();
              onOpenAddMaterial();
            }}
            onOpenCreateQuestion={() => {
              onClose();
              onOpenCreateQuestion();
            }}
            onOpenCreateObject={() => {
              onClose();
              onOpenCreateObject();
            }}
            onDraftQuestionWithCompanion={(prompt, ids) => {
              onClose();
              onDraftQuestionWithCompanion(prompt, ids);
            }}
            onFilterDrafts={() => {
              onClose();
              onFilterDrafts();
            }}
          />
        </div>
      </div>
    </div>
  );
};
