import React, { useEffect, useState } from 'react';
import { Check, Flame, X } from 'lucide-react';
import { pickLang, useI18n } from '../../i18n/locale';
import type { Proposal } from '../../types/gsc';
import { formatBytes } from '../../utils/materialPipeline';
import {
  getAccentMeta,
  getPresetMeta,
  getSectionLabels,
} from '../../utils/projectHomeStyle';
import {
  ActionButton,
  emitTactileToast,
  PendingMarker,
  useOverlayLifecycle,
} from '../ui/Primitives';
import { getAxisLabel } from '../ui/TypeIcon';

interface VerdictModalProps {
  proposal: Proposal | null;
  onClose: () => void;
  onAdjudicate: (id: string, decision: 'accepted' | 'rejected') => void;
}

/**
 * 提案就地裁决浮层：阻尼进退场、Esc 关闭、点击裁决后短暂定格印章确认再平滑收起
 */
export const VerdictModal: React.FC<VerdictModalProps> = ({
  proposal,
  onClose,
  onAdjudicate,
}) => {
  const { language } = useI18n();
  const L = (map: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, map);
  const presetMeta = getPresetMeta(language);
  const sectionLabels = getSectionLabels(language);
  const accentMeta = getAccentMeta(language);

  const { mounted, visible } = useOverlayLifecycle(Boolean(proposal), 280);
  const [cachedProposal, setCachedProposal] = useState<Proposal | null>(proposal);
  const [settledDecision, setSettledDecision] = useState<
    'accepted' | 'rejected' | null
  >(null);

  useEffect(() => {
    if (proposal) {
      setCachedProposal(proposal);
      setSettledDecision(null);
    }
  }, [proposal]);

  useEffect(() => {
    if (!proposal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !settledDecision) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [proposal, settledDecision, onClose]);

  if (!mounted || !cachedProposal) return null;

  const proposalTypeLabel = L(
    cachedProposal.type === 'pipeline_doc'
      ? { 'zh-CN': '定稿', 'zh-TW': '定稿', 'en-US': 'Canonical Doc' }
      : cachedProposal.type === 'definition'
      ? { 'zh-CN': '定义', 'zh-TW': '定義', 'en-US': 'Definition' }
      : cachedProposal.type === 'group'
      ? { 'zh-CN': '归组', 'zh-TW': '歸組', 'en-US': 'Grouping' }
      : cachedProposal.type === 'rename'
      ? { 'zh-CN': '命名', 'zh-TW': '命名', 'en-US': 'Rename' }
      : cachedProposal.type === 'tag'
      ? { 'zh-CN': '标签', 'zh-TW': '標籤', 'en-US': 'Tag' }
      : cachedProposal.type === 'style'
      ? { 'zh-CN': '风格', 'zh-TW': '風格', 'en-US': 'Style' }
      : cachedProposal.type === 'portrait'
      ? { 'zh-CN': '画像', 'zh-TW': '畫像', 'en-US': 'Portrait' }
      : { 'zh-CN': '计划', 'zh-TW': '計劃', 'en-US': 'Plan Patch' }
  );

  const handleVerdict = (decision: 'accepted' | 'rejected') => {
    if (settledDecision) return;
    setSettledDecision(decision);
    window.setTimeout(() => {
      onAdjudicate(cachedProposal.id, decision);
      emitTactileToast(
        decision === 'accepted'
          ? L({
              'zh-CN': `已采纳「${cachedProposal.title}」`,
              'zh-TW': `已採納「${cachedProposal.title}」`,
              'en-US': `Accepted "${cachedProposal.title}"`,
            })
          : L({
              'zh-CN': `已归档跳过「${cachedProposal.title}」`,
              'zh-TW': `已歸檔跳過「${cachedProposal.title}」`,
              'en-US': `Dismissed "${cachedProposal.title}"`,
            }),
        decision === 'accepted' ? 'tau' : 'info'
      );
      onClose();
    }, 260);
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-[2px] px-4 py-6 transition-opacity duration-[340ms] [transition-timing-function:var(--ease-glide)] ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
      onClick={() => {
        if (!settledDecision) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={L({ 'zh-CN': '确认提案', 'zh-TW': '確認提案', 'en-US': 'Review proposal' })}
    >
      <div
        className={`cf-card max-h-[88vh] overflow-y-auto w-full max-w-[580px] p-6 transition-all duration-[460ms] [transition-timing-function:var(--ease-glide-lag)] will-change-transform ${
          visible
            ? 'opacity-100 translate-y-0 scale-100'
            : 'opacity-0 translate-y-7 scale-[0.96]'
        } ${
          settledDecision === 'accepted'
            ? 'border-[var(--gsc-tau)] ring-2 ring-[var(--gsc-tau-soft)]'
            : settledDecision === 'rejected'
            ? 'border-[var(--gsc-border-strong)] opacity-90'
            : ''
        }`}
        style={{ boxShadow: 'var(--shadow-overlay)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-[12px] text-[var(--gsc-ink-muted)]">
            <span>
              {L({
                'zh-CN': `${proposalTypeLabel}建议`,
                'zh-TW': `${proposalTypeLabel}建議`,
                'en-US': `${proposalTypeLabel} Proposal`,
              })}
            </span>
            <span aria-hidden="true">·</span>
            {settledDecision ? (
              <span
                className={`text-[12px] font-semibold ${
                  settledDecision === 'accepted'
                    ? 'text-[var(--gsc-tau)]'
                    : 'text-[var(--gsc-ink-secondary)]'
                }`}
              >
                {settledDecision === 'accepted'
                  ? L({ 'zh-CN': '✓ 已采纳落定', 'zh-TW': '✓ 已採納落定', 'en-US': '✓ Accepted' })
                  : L({ 'zh-CN': '已归档不用', 'zh-TW': '已歸檔不用', 'en-US': 'Dismissed' })}
              </span>
            ) : (
              <PendingMarker />
            )}
          </div>
          <button
            type="button"
            disabled={Boolean(settledDecision)}
            onClick={onClose}
            className="rounded-[6px] p-1 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] disabled:opacity-40 cursor-pointer"
            aria-label={L({ 'zh-CN': '关闭浮层', 'zh-TW': '關閉浮層', 'en-US': 'Close dialog' })}
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <h3 className="mt-3 text-[16px] font-semibold text-[var(--gsc-ink-primary)] text-balance">
          {cachedProposal.title}
        </h3>

        <div
          className={`cf-panel mt-4 space-y-3 p-4 transition-all duration-[460ms] [transition-timing-function:var(--ease-glide-lag)] ${
            visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
          }`}
          style={{ transitionDelay: visible ? '70ms' : '0ms' }}
        >
          <div>
            <div className="text-[12px] text-[var(--gsc-ink-muted)]">
              {L({ 'zh-CN': '提议理由', 'zh-TW': '提議理由', 'en-US': 'Rationale' })}
            </div>
            <p className="mt-1 text-[13px] text-[var(--gsc-ink-secondary)]">
              {cachedProposal.reason}
            </p>
          </div>
          <div>
            <div className="text-[12px] text-[var(--gsc-ink-muted)]">
              {L({ 'zh-CN': '影响范围', 'zh-TW': '影響範圍', 'en-US': 'Impact Scope' })}
            </div>
            <p className="mt-1 text-[13px] text-[var(--gsc-ink-primary)]">
              {cachedProposal.impactScope}
            </p>
          </div>

          {cachedProposal.proposedCanonicalDoc && (
            <div className="pt-2 border-t border-[var(--gsc-border)] space-y-2.5">
              <div className="flex items-start gap-2 rounded-[6px] border border-[var(--gsc-tau)]/45 bg-[var(--gsc-tau-soft)]/55 px-3 py-2 text-[12px] text-[var(--gsc-ink-primary)]">
                <Flame
                  className="h-3.5 w-3.5 text-[var(--gsc-tau)] shrink-0 mt-0.5"
                  strokeWidth={1.6}
                />
                <span>
                  {L({
                    'zh-CN': '原始文档处置声明：点击',
                    'zh-TW': '原始文件處置聲明：點擊',
                    'en-US': 'Source disposal notice: clicking ',
                  })}
                  <strong>{L({ 'zh-CN': '采用', 'zh-TW': '採用', 'en-US': 'Accept' })}</strong>
                  {L({
                    'zh-CN': `后，将写入下方统一口径文档并永久销毁原始文件「${cachedProposal.proposedCanonicalDoc.originalFileName}」（${formatBytes(cachedProposal.proposedCanonicalDoc.originalSizeBytes)}）。`,
                    'zh-TW': `後，將寫入下方統一口徑文件並永久銷毀原始文件「${cachedProposal.proposedCanonicalDoc.originalFileName}」（${formatBytes(cachedProposal.proposedCanonicalDoc.originalSizeBytes)}）。`,
                    'en-US': ` writes the canonical doc below and permanently removes "${cachedProposal.proposedCanonicalDoc.originalFileName}" (${formatBytes(cachedProposal.proposedCanonicalDoc.originalSizeBytes)}).`,
                  })}
                </span>
              </div>

              <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                {L({
                  'zh-CN': '统一模板预览',
                  'zh-TW': '統一模板預覽',
                  'en-US': 'Canonical Template Preview',
                })}{' '}
                · {cachedProposal.proposedCanonicalDoc.canonicalTemplate}
              </div>

              <div className="max-h-48 overflow-y-auto rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-3 text-[12.5px] leading-relaxed text-[var(--gsc-ink-secondary)] whitespace-pre-line">
                {cachedProposal.proposedCanonicalDoc.content}
              </div>
            </div>
          )}

          {cachedProposal.proposedQuestions &&
            cachedProposal.proposedQuestions.length > 0 && (
              <div>
                <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                  {L({
                    'zh-CN': `采用后将同步写入的能力问题（${cachedProposal.proposedQuestions.length} 条）`,
                    'zh-TW': `採用後將同步寫入的能力問題（${cachedProposal.proposedQuestions.length} 條）`,
                    'en-US': `Capability questions to sync on acceptance (${cachedProposal.proposedQuestions.length})`,
                  })}
                </div>
                <ul className="mt-1.5 space-y-1 text-[13px] text-[var(--gsc-ink-secondary)]">
                  {cachedProposal.proposedQuestions.map((q) => (
                    <li key={q.id}>
                      <span className="text-[12px] font-mono-tabular text-[var(--gsc-ink-muted)] mr-1.5">
                        [{getAxisLabel(q.axis, language)}]
                      </span>
                      {q.prompt}
                    </li>
                  ))}
                </ul>
              </div>
            )}

          {cachedProposal.proposedHomeStyle && (
            <div>
              <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                {L({
                  'zh-CN': '拟应用的主页视觉规格',
                  'zh-TW': '擬應用的主頁視覺規格',
                  'en-US': 'Proposed Workspace Home Layout',
                })}
              </div>
              <div className="mt-1.5 space-y-1 text-[13px] text-[var(--gsc-ink-secondary)]">
                <div>
                  {L({ 'zh-CN': '模板：', 'zh-TW': '模板：', 'en-US': 'Preset: ' })}
                  {presetMeta[cachedProposal.proposedHomeStyle.preset].label} ·{' '}
                  {L({ 'zh-CN': '密度：', 'zh-TW': '密度：', 'en-US': 'Density: ' })}
                  {cachedProposal.proposedHomeStyle.density === 'compact'
                    ? L({ 'zh-CN': '紧凑作业', 'zh-TW': '緊湊作業', 'en-US': 'Compact' })
                    : L({ 'zh-CN': '舒展阅读', 'zh-TW': '舒展閱讀', 'en-US': 'Airy' })}{' '}
                  · {L({ 'zh-CN': '强调色：', 'zh-TW': '強調色：', 'en-US': 'Accent: ' })}
                  {accentMeta[cachedProposal.proposedHomeStyle.accent].label}
                </div>
                <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                  {L({ 'zh-CN': '板块顺序：', 'zh-TW': '板塊順序：', 'en-US': 'Section order: ' })}
                  {cachedProposal.proposedHomeStyle.sectionOrder
                    .map((s) => sectionLabels[s])
                    .join(' → ')}
                </div>
              </div>
            </div>
          )}

          {cachedProposal.proposedPortrait && (
            <div className="pt-2 border-t border-[var(--gsc-border)] space-y-1.5">
              <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                {cachedProposal.proposedPortrait.kind === 'rule'
                  ? L({
                      'zh-CN': '拟写入 AI 协作边界红线',
                      'zh-TW': '擬寫入 AI 協作邊界紅線',
                      'en-US': 'Proposed AI Collaboration Boundary',
                    })
                  : L({
                      'zh-CN': '拟写入已验证画像断言',
                      'zh-TW': '擬寫入已驗證畫像斷言',
                      'en-US': 'Proposed Verified Portrait Assertion',
                    })}{' '}
                · {cachedProposal.proposedPortrait.clusterLabel}
                {cachedProposal.proposedPortrait.axis
                  ? ` · ${getAxisLabel(cachedProposal.proposedPortrait.axis, language)}`
                  : ''}
              </div>
              <div className="rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-3 py-2 text-[13px] font-medium text-[var(--gsc-ink-primary)]">
                {cachedProposal.proposedPortrait.assertion}
              </div>
            </div>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between gap-3">
          <span className="text-[12px] text-[var(--gsc-ink-muted)]">
            {settledDecision
              ? L({ 'zh-CN': '正在落定写入…', 'zh-TW': '正在落定寫入…', 'en-US': 'Committing verdict…' })
              : L({ 'zh-CN': '按 Esc 暂不裁决', 'zh-TW': '按 Esc 暫不裁決', 'en-US': 'Press Esc to decide later' })}
          </span>
          <div className="flex items-center gap-2">
            <ActionButton
              variant="outline"
              disabled={Boolean(settledDecision)}
              onClick={() => handleVerdict('rejected')}
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>
                {settledDecision === 'rejected'
                  ? L({ 'zh-CN': '已跳过', 'zh-TW': '已跳過', 'en-US': 'Dismissed' })
                  : L({ 'zh-CN': '不用', 'zh-TW': '不用', 'en-US': 'Dismiss' })}
              </span>
            </ActionButton>
            <ActionButton
              variant="tau"
              disabled={Boolean(settledDecision)}
              onClick={() => handleVerdict('accepted')}
            >
              <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>
                {settledDecision === 'accepted'
                  ? L({ 'zh-CN': '已落定', 'zh-TW': '已落定', 'en-US': 'Accepted' })
                  : L({ 'zh-CN': '采用', 'zh-TW': '採用', 'en-US': 'Accept' })}
              </span>
            </ActionButton>
          </div>
        </div>
      </div>
    </div>
  );
};
