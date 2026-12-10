import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  ExternalLink,
  FileText,
  History,
  Info,
  ListChecks,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { pickLang, useI18n } from '../../i18n/locale';
import { navigate } from '../../router';
import { gscActions, useGscStore } from '../../store/store';
import type {
  ChatSourceRef,
  UiFlowEvent,
  UiFlowNode,
  UiFlowSpec,
} from '../../types/gsc';
import { resolveEffectiveTimezone } from '../../utils/time';
import { renderSpecToLineDsl, sanitizeUiValue } from '../../utils/uiflow';
import { ActionButton } from '../ui/Primitives';
import { IrreversibleGuardModal } from './IrreversibleGuardModal';

interface CatalogUiFlowBlockProps {
  chatId: string;
  blockId: string;
  spec: UiFlowSpec;
  events?: UiFlowEvent[];
  onPreviewSource?: (src: ChatSourceRef) => void;
  onFocusPlanCard?: () => void;
}

export const CatalogUiFlowBlock: React.FC<CatalogUiFlowBlockProps> = ({
  chatId,
  blockId,
  spec,
  events = [],
  onPreviewSource,
  onFocusPlanCard,
}) => {
  const store = useGscStore();
  const { language, t } = useI18n();
  const [showDsl, setShowDsl] = useState(false);
  const [showEvents, setShowEvents] = useState(false);
  const [editingCellKey, setEditingCellKey] = useState<string | null>(null);
  const [cellDraft, setCellDraft] = useState('');
  const [guardPendingNodeKey, setGuardPendingNodeKey] = useState<string | null>(null);

  const isCheckInNote =
    spec.nodes.length === 1 &&
    spec.nodes[0].component === 'callout.note' &&
    spec.nodes[0].props.tone === 'checkin';

  const commitReviewRow = (nodeKey: string, rowKey: string, nextRawValue: string) => {
    const clean = sanitizeUiValue(nextRawValue).clean;
    gscActions.updateUiFlowReviewCell(chatId, blockId, nodeKey, rowKey, clean);
    setEditingCellKey(null);
  };

  const handleConfirmSubmit = (
    nodeKey: string,
    node: Extract<UiFlowNode, { component: 'confirm.write' }>
  ) => {
    if (node.props.reversible === false) {
      setGuardPendingNodeKey(nodeKey);
      return;
    }
    gscActions.submitUiFlowConfirm(chatId, blockId, nodeKey);
  };

  const formatEventTime = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso.slice(11, 19);
    const intlLocale =
      language === 'en-US' ? 'en-US' : language === 'zh-TW' ? 'zh-TW' : 'zh-CN';
    try {
      return new Intl.DateTimeFormat(intlLocale, {
        timeZone: resolveEffectiveTimezone(store.settings.timezone),
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: (store.settings.hourCycle ?? '24h') === '12h',
      }).format(d);
    } catch {
      return iso.slice(11, 19);
    }
  };

  // Compact dedicated styling when this block is a V3.3 mixed-initiative check-in note
  if (isCheckInNote) {
    const checkInNode = spec.nodes[0] as Extract<UiFlowNode, { component: 'callout.note' }>;
    const resolved = checkInNode.props.resolvedAction;
    return (
      <div className="cf-card p-4 space-y-3 border-[var(--gsc-tau)]/40 bg-[var(--gsc-surface)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[12px] text-[var(--gsc-tau)] font-medium">
            <Info className="h-3.5 w-3.5 shrink-0" />
            <span>{t.chat.checkInBannerTitle}</span>
          </div>
          {resolved && (
            <span className="text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)]">
              {pickLang(language, {
                'zh-CN': '已选择：',
                'zh-TW': '已選擇：',
                'en-US': 'Selected: ',
              })}
              {resolved === 'continue'
                ? pickLang(language, { 'zh-CN': '继续执行', 'zh-TW': '繼續執行', 'en-US': 'Continue' })
                : resolved === 'review'
                ? pickLang(language, { 'zh-CN': '先审阅计划', 'zh-TW': '先審閱計劃', 'en-US': 'Review plan first' })
                : pickLang(language, { 'zh-CN': '停止本轮提醒', 'zh-TW': '停止本輪提醒', 'en-US': 'Stop reminders' })}
            </span>
          )}
        </div>

        <p className="text-[13px] leading-relaxed text-[var(--gsc-ink-primary)]">
          {checkInNode.props.text}
        </p>

        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          {(checkInNode.props.actions ?? [
            { id: 'continue', label: t.chat.checkInContinue },
            { id: 'review', label: t.chat.checkInReview },
            { id: 'stop', label: t.chat.checkInStop },
          ]).map((act) => {
            const isSelected = resolved === act.id;
            const localizedLabel =
              act.id === 'continue'
                ? t.chat.checkInContinue
                : act.id === 'review'
                ? t.chat.checkInReview
                : act.id === 'stop'
                ? t.chat.checkInStop
                : act.label;
            return (
              <ActionButton
                key={act.id}
                size="sm"
                variant={
                  isSelected
                    ? 'cf-primary'
                    : act.id === 'continue'
                    ? 'secondary'
                    : 'outline'
                }
                disabled={Boolean(resolved)}
                onClick={() => {
                  gscActions.handleCheckInAction(chatId, blockId, act.id);
                  if (act.id === 'review') {
                    onFocusPlanCard?.();
                  }
                }}
              >
                {localizedLabel}
              </ActionButton>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="cf-card overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/55 px-4 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <SlidersHorizontal
            className="h-3.5 w-3.5 shrink-0 text-[var(--cf-orange)]"
            strokeWidth={1.8}
          />
          <h4 className="text-[13.5px] font-semibold text-[var(--gsc-ink-primary)] truncate">
            {spec.title}
          </h4>
          <span className="hidden sm:inline text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)] whitespace-nowrap">
            · {spec.catalogVersion}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)] whitespace-nowrap">
            {spec.status === 'done'
              ? pickLang(language, { 'zh-CN': '已确认', 'zh-TW': '已確認', 'en-US': 'Confirmed' })
              : spec.status === 'abandoned'
              ? pickLang(language, { 'zh-CN': '已放弃', 'zh-TW': '已放棄', 'en-US': 'Discarded' })
              : pickLang(language, { 'zh-CN': '等待操作', 'zh-TW': '等待操作', 'en-US': 'Awaiting input' })}
          </span>

          {events.length > 0 && (
            <button
              type="button"
              onClick={() => setShowEvents((v) => !v)}
              className="inline-flex items-center gap-1 rounded-[6px] px-2 py-1 text-[11.5px] text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)] cursor-pointer whitespace-nowrap shrink-0"
              title={pickLang(language, {
                'zh-CN': '查看操作回流记录',
                'zh-TW': '查看操作回流記錄',
                'en-US': 'Inspect interaction stream',
              })}
            >
              <History className="h-3 w-3" />
              <span className="font-mono-tabular">
                {pickLang(language, {
                  'zh-CN': `${events.length} 次回流`,
                  'zh-TW': `${events.length} 次回流`,
                  'en-US': `${events.length} events`,
                })}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowDsl((v) => !v)}
            className="inline-flex items-center gap-1 rounded-[6px] px-2 py-1 text-[11.5px] text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)] cursor-pointer whitespace-nowrap shrink-0"
            title={pickLang(language, {
              'zh-CN': '切换行式 DSL 序列化快照',
              'zh-TW': '切換行式 DSL 序列化快照',
              'en-US': 'Toggle line DSL snapshot',
            })}
          >
            <Code2 className="h-3 w-3" />
            <span>DSL</span>
          </button>
        </div>
      </div>

      {/* Explicit Degraded Banner (E2 D1-D3 Honest Fallback) */}
      {spec.degraded && spec.degradeReasons.length > 0 && (
        <div className="border-b border-[var(--gsc-amber)]/30 bg-[var(--gsc-amber-soft)]/50 px-4 py-2.5 space-y-1 text-[12px]">
          <div className="flex items-center gap-1.5 font-semibold text-[var(--gsc-amber)]">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>
              {pickLang(language, {
                'zh-CN': '已触发安全降级与边界保护（拒绝静默截断与非法注入）',
                'zh-TW': '已觸發安全降級與邊界保護（拒絕靜默截斷與非法注入）',
                'en-US': 'Safety fallback & boundary guard active (silent truncation & injection blocked)',
              })}
            </span>
          </div>
          <ul className="pl-5 list-disc space-y-0.5 text-[var(--gsc-ink-secondary)]">
            {spec.degradeReasons.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Optional DSL inspection drawer */}
      {showDsl && (
        <div className="border-b border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/40 px-4 py-2.5">
          <div className="flex items-center justify-between text-[11px] text-[var(--gsc-ink-muted)] mb-1.5">
            <span>
              {pickLang(language, {
                'zh-CN': '行式 DSL 序列化快照（只读兼容层 · renderFlow）',
                'zh-TW': '行式 DSL 序列化快照（唯讀相容層 · renderFlow）',
                'en-US': 'Line DSL snapshot (read-only compatibility · renderFlow)',
              })}
            </span>
            <span className="font-mono-tabular">{spec.specVersion}</span>
          </div>
          <pre className="overflow-x-auto text-[11.5px] leading-relaxed font-mono-tabular text-[var(--gsc-ink-secondary)]">
            <code>{renderSpecToLineDsl(spec)}</code>
          </pre>
        </div>
      )}

      {/* Catalog Nodes */}
      <div className="divide-y divide-[var(--gsc-border-subtle)]">
        {spec.nodes.map((node) => {
          if (node.component === 'form.fields') {
            return (
              <div key={node.key} className="p-4 space-y-3">
                <div className="text-[11.5px] font-medium text-[var(--gsc-ink-muted)]">
                  {pickLang(language, {
                    'zh-CN': '信息收集 · form.fields',
                    'zh-TW': '資訊收集 · form.fields',
                    'en-US': 'Input fields · form.fields',
                  })}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {node.props.fields.map((field) => (
                    <div
                      key={field.name}
                      className={field.type === 'textarea' ? 'sm:col-span-2 space-y-1.5' : 'space-y-1.5'}
                    >
                      <label className="flex items-center justify-between text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
                        <span>
                          {field.label}
                          {field.required && (
                            <span className="ml-1 text-[var(--gsc-crimson)]">*</span>
                          )}
                        </span>
                      </label>

                      {field.type === 'toggle' ? (
                        <button
                          type="button"
                          onClick={() =>
                            gscActions.updateUiFlowFormField(
                              chatId,
                              blockId,
                              node.key,
                              field.name,
                              !Boolean(field.value)
                            )
                          }
                          className="flex h-9 w-full items-center justify-between rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/60 px-3 text-[12.5px] cursor-pointer"
                        >
                          <span className="text-[var(--gsc-ink-primary)]">
                            {Boolean(field.value) ? t.common.enabled : t.common.disabled}
                          </span>
                          <span
                            className={`h-4 w-7 rounded-full p-0.5 transition-colors ${
                              Boolean(field.value)
                                ? 'bg-[var(--cf-orange)]'
                                : 'bg-[var(--gsc-border-strong)]'
                            }`}
                          >
                            <span
                              className={`block h-3 w-3 rounded-full bg-white transition-transform ${
                                Boolean(field.value) ? 'translate-x-3' : 'translate-x-0'
                              }`}
                            />
                          </span>
                        </button>
                      ) : field.type === 'select' && field.options ? (
                        <select
                          value={String(field.value ?? '')}
                          onChange={(e) =>
                            gscActions.updateUiFlowFormField(
                              chatId,
                              blockId,
                              node.key,
                              field.name,
                              e.target.value
                            )
                          }
                          className="cf-input-well h-9 w-full rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-2.5 text-[12.5px] text-[var(--gsc-ink-primary)]"
                        >
                          {field.options.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      ) : field.type === 'textarea' ? (
                        <textarea
                          rows={2}
                          value={String(field.value ?? '')}
                          placeholder={
                            field.placeholder ??
                            pickLang(language, {
                              'zh-CN': `输入 ${field.label}`,
                              'zh-TW': `輸入 ${field.label}`,
                              'en-US': `Enter ${field.label}`,
                            })
                          }
                          onChange={(e) =>
                            gscActions.updateUiFlowFormField(
                              chatId,
                              blockId,
                              node.key,
                              field.name,
                              e.target.value
                            )
                          }
                          className="cf-input-well w-full rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-3 py-2 text-[12.5px] text-[var(--gsc-ink-primary)]"
                        />
                      ) : (
                        <input
                          type={field.type === 'number' ? 'number' : 'text'}
                          value={String(field.value ?? '')}
                          placeholder={
                            field.placeholder ??
                            pickLang(language, {
                              'zh-CN': `输入 ${field.label}`,
                              'zh-TW': `輸入 ${field.label}`,
                              'en-US': `Enter ${field.label}`,
                            })
                          }
                          onChange={(e) =>
                            gscActions.updateUiFlowFormField(
                              chatId,
                              blockId,
                              node.key,
                              field.name,
                              e.target.value
                            )
                          }
                          className="cf-input-well h-9 w-full rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-3 text-[12.5px] text-[var(--gsc-ink-primary)]"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          }

          if (node.component === 'table.review') {
            return (
              <div key={node.key} className="p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[var(--gsc-ink-muted)]">
                  <span className="font-medium">
                    {pickLang(language, {
                      'zh-CN': '关键信息审阅与改写 · table.review',
                      'zh-TW': '關鍵資訊審閱與改寫 · table.review',
                      'en-US': 'Key info review & inline edit · table.review',
                    })}
                  </span>
                  <span>
                    {pickLang(language, {
                      'zh-CN': '点击「修改」即可原地改写并回流到当前计划',
                      'zh-TW': '點擊「修改」即可原地改寫並回流到當前計劃',
                      'en-US': 'Click Edit to revise inline and sync back to plan',
                    })}
                  </span>
                </div>
                <div className="gsc-inner-well rounded-[10px] divide-y divide-[var(--gsc-border-subtle)] overflow-hidden">
                  {node.props.rows.map((row) => {
                    const cellId = `${node.key}:${row.key}`;
                    const isEditing = editingCellKey === cellId;
                    const changed = row.previous !== undefined && row.previous !== row.value;

                    return (
                      <div
                        key={row.key}
                        className="grid grid-cols-1 sm:grid-cols-[136px_1fr_auto] items-center gap-2 px-3 py-2.5 text-[12.5px]"
                      >
                        <div className="font-medium text-[var(--gsc-ink-muted)] flex items-center gap-1.5">
                          <span>{row.label}</span>
                          {changed && (
                            <span className="text-[11px] font-medium text-[var(--cf-orange)]">
                              {pickLang(language, { 'zh-CN': '· 已改', 'zh-TW': '· 已改', 'en-US': '· Edited' })}
                            </span>
                          )}
                        </div>

                        <div className="min-w-0">
                          {isEditing ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                autoFocus
                                value={cellDraft}
                                onChange={(e) => setCellDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    commitReviewRow(node.key, row.key, cellDraft);
                                  } else if (e.key === 'Escape') {
                                    setEditingCellKey(null);
                                  }
                                }}
                                className="cf-input-well h-8 flex-1 rounded-[6px] border border-[var(--cf-orange)] bg-[var(--gsc-surface)] px-2.5 text-[12.5px] text-[var(--gsc-ink-primary)]"
                              />
                              <ActionButton
                                size="sm"
                                variant="cf-primary"
                                onClick={() => commitReviewRow(node.key, row.key, cellDraft)}
                              >
                                {t.common.save}
                              </ActionButton>
                              <ActionButton
                                size="sm"
                                variant="ghost"
                                onClick={() => setEditingCellKey(null)}
                              >
                                {t.common.cancel}
                              </ActionButton>
                            </div>
                          ) : (
                            <div className="space-y-0.5">
                              {changed && row.previous && (
                                <div className="text-[11.5px] text-[var(--gsc-ink-muted)] line-through font-mono-tabular">
                                  {row.previous}
                                </div>
                              )}
                              <div className="flex items-center gap-1.5 font-medium text-[var(--gsc-ink-primary)] font-mono-tabular">
                                {changed && (
                                  <ArrowRight className="h-3 w-3 shrink-0 text-[var(--cf-orange)]" />
                                )}
                                <span className="break-words">{row.value}</span>
                              </div>
                            </div>
                          )}
                        </div>

                        {!isEditing && row.editable && spec.status !== 'done' && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCellKey(cellId);
                              setCellDraft(row.value);
                            }}
                            className="justify-self-start sm:justify-self-end rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)] hover:border-[var(--cf-orange)] hover:text-[var(--gsc-ink-primary)] cursor-pointer whitespace-nowrap shrink-0"
                          >
                            {t.common.edit}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          }

          if (node.component === 'choice.single' || node.component === 'choice.multi') {
            const isMulti = node.component === 'choice.multi';
            return (
              <div key={node.key} className="p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[var(--gsc-ink-muted)]">
                  <span className="font-medium">
                    {pickLang(language, {
                      'zh-CN': `候选路径选择 · ${node.component}（${isMulti ? '多选' : '单选'}）`,
                      'zh-TW': `候選路徑選擇 · ${node.component}（${isMulti ? '多選' : '單選'}）`,
                      'en-US': `Option selection · ${node.component} (${isMulti ? 'Multi' : 'Single'})`,
                    })}
                  </span>
                  {node.props.truncatedCount && node.props.truncatedCount > 0 && (
                    <span className="text-[var(--gsc-amber)] font-medium font-mono-tabular">
                      {pickLang(language, {
                        'zh-CN': `· 超出 12 项上限，已截断 ${node.props.truncatedCount} 项`,
                        'zh-TW': `· 超出 12 項上限，已截斷 ${node.props.truncatedCount} 項`,
                        'en-US': `· Exceeded 12-item cap; truncated ${node.props.truncatedCount}`,
                      })}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {node.props.options.map((opt) => {
                    const selected = node.props.selectedIds.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={spec.status === 'done'}
                        onClick={() =>
                          gscActions.toggleUiFlowChoice(
                            chatId,
                            blockId,
                            node.key,
                            opt.id,
                            isMulti
                          )
                        }
                        className={`flex items-start gap-2.5 rounded-[9px] border px-3 py-2.5 text-left transition-colors cursor-pointer disabled:cursor-default ${
                          selected
                            ? 'border-[var(--cf-orange)] bg-[var(--cf-orange-soft)]/55'
                            : 'border-[var(--gsc-border)] bg-[var(--gsc-surface)] hover:border-[var(--gsc-border-strong)]'
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center border ${
                            isMulti ? 'rounded-[4px]' : 'rounded-full'
                          } ${
                            selected
                              ? 'border-[var(--cf-orange)] bg-[var(--cf-orange)] text-white'
                              : 'border-[var(--gsc-border-strong)] bg-[var(--gsc-surface)]'
                          }`}
                        >
                          {selected && <Check className="h-2.5 w-2.5" strokeWidth={2.5} />}
                        </span>
                        <div className="min-w-0 space-y-0.5">
                          <div className="text-[12.5px] font-medium text-[var(--gsc-ink-primary)]">
                            {opt.label}
                          </div>
                          {opt.detail && (
                            <div className="text-[11.5px] text-[var(--gsc-ink-muted)] leading-snug">
                              {opt.detail}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          }

          if (node.component === 'confirm.write') {
            const isSubmitted = Boolean(node.props.submitted);
            return (
              <div key={node.key} className="p-4 space-y-3 bg-[var(--gsc-surface-muted)]/30">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[12px] font-semibold text-[var(--gsc-ink-primary)]">
                    <ShieldCheck className="h-4 w-4 text-[var(--gsc-tau)]" />
                    <span>
                      {pickLang(language, {
                        'zh-CN': '写前最终确认 · confirm.write',
                        'zh-TW': '寫前最終確認 · confirm.write',
                        'en-US': 'Final pre-write confirmation · confirm.write',
                      })}
                    </span>
                  </div>
                  {node.props.reversible === false && (
                    <span className="text-[11.5px] font-medium text-[var(--gsc-crimson)]">
                      {pickLang(language, {
                        'zh-CN': '包含不可逆操作（需二次确认）',
                        'zh-TW': '包含不可逆操作（需二次確認）',
                        'en-US': 'Contains irreversible action (double confirmation required)',
                      })}
                    </span>
                  )}
                </div>

                {node.props.diffSummary && (
                  <p className="text-[12px] text-[var(--gsc-ink-secondary)]">
                    {node.props.diffSummary}
                  </p>
                )}

                <div className="gsc-inner-well rounded-[10px] divide-y divide-[var(--gsc-border-subtle)] overflow-hidden">
                  {node.props.proposals.map((p, idx) => (
                    <div key={`${p.kind}-${idx}`} className="px-3 py-2 text-[12px] space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-[var(--gsc-ink-primary)]">
                          {p.label}
                        </span>
                        <code className="font-mono-tabular text-[11px] text-[var(--cf-blue)]">
                          {p.kind}({p.arg})
                        </code>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
                        {p.before && (
                          <>
                            <span className="rounded-[4px] bg-[var(--gsc-crimson-soft)] px-1.5 py-0.5 text-[var(--gsc-crimson)] line-through">
                              - {p.before}
                            </span>
                            <ArrowRight className="h-3 w-3 text-[var(--gsc-ink-muted)]" />
                          </>
                        )}
                        <span className="rounded-[4px] bg-[var(--gsc-emerald-soft)] px-1.5 py-0.5 text-[var(--gsc-emerald)] font-medium">
                          + {p.after}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {!isSubmitted ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <label className="inline-flex items-center gap-2 text-[12px] text-[var(--gsc-ink-primary)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={node.props.acknowledged}
                        onChange={(e) =>
                          gscActions.toggleUiFlowConfirmAck(
                            chatId,
                            blockId,
                            node.key,
                            e.target.checked
                          )
                        }
                        className="h-4 w-4 accent-[var(--cf-orange)] cursor-pointer"
                      />
                      <span>
                        {pickLang(language, {
                          'zh-CN': '我已核对上方写入 Diff，确认提交提案或落库',
                          'zh-TW': '我已核對上方寫入 Diff，確認提交提案或落庫',
                          'en-US': 'I have reviewed the write diff above and confirm submission',
                        })}
                      </span>
                    </label>

                    <div className="flex items-center gap-2">
                      <ActionButton
                        size="sm"
                        variant="outline"
                        onClick={() => gscActions.cancelUiFlow(chatId, blockId, node.key)}
                      >
                        {t.chat.writeGateCancel}
                      </ActionButton>
                      <ActionButton
                        size="sm"
                        variant={node.props.reversible === false ? 'danger' : 'tau'}
                        disabled={!node.props.acknowledged}
                        onClick={() => handleConfirmSubmit(node.key, node)}
                      >
                        <ListChecks className="h-3.5 w-3.5" />
                        <span>{t.chat.writeGateConfirm}</span>
                      </ActionButton>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--gsc-emerald)]">
                    <Check className="h-3.5 w-3.5" />
                    <span>
                      {pickLang(language, {
                        'zh-CN': '已提交结构化提案并同步更新当前计划节点状态',
                        'zh-TW': '已提交結構化提案並同步更新當前計劃節點狀態',
                        'en-US': 'Structured proposal submitted and plan stage updated',
                      })}
                    </span>
                  </div>
                )}

                <IrreversibleGuardModal
                  open={guardPendingNodeKey === node.key}
                  title={pickLang(language, {
                    'zh-CN': '确认不可逆写入动作',
                    'zh-TW': '確認不可逆寫入動作',
                    'en-US': 'Confirm irreversible write',
                  })}
                  targetLabel={node.props.proposals.map((p) => p.label).join(', ')}
                  impactDescription={pickLang(language, {
                    'zh-CN': '该阶段包含不可逆写入或覆盖动作，提交后将按提案状态锁生成最终写入操作。',
                    'zh-TW': '該階段包含不可逆寫入或覆蓋動作，提交後將按提案狀態鎖生成最終寫入操作。',
                    'en-US': 'This step contains irreversible writes or overwrites and will emit final locked write operations.',
                  })}
                  onCancel={() => setGuardPendingNodeKey(null)}
                  onConfirm={() => {
                    setGuardPendingNodeKey(null);
                    gscActions.submitUiFlowConfirm(chatId, blockId, node.key);
                  }}
                />
              </div>
            );
          }

          if (node.component === 'callout.note') {
            const toneStyle =
              node.props.tone === 'error'
                ? 'border-[var(--gsc-crimson)]/35 bg-[var(--gsc-crimson-soft)]/50 text-[var(--gsc-crimson)]'
                : node.props.tone === 'warn'
                ? 'border-[var(--gsc-amber)]/35 bg-[var(--gsc-amber-soft)]/45 text-[var(--gsc-amber)]'
                : 'border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/55 text-[var(--gsc-ink-primary)]';

            return (
              <div key={node.key} className="p-4">
                <div className={`rounded-[10px] border p-3 text-[12.5px] leading-relaxed ${toneStyle}`}>
                  {node.props.text}
                </div>
              </div>
            );
          }

          if (node.component === 'chips.refs') {
            return (
              <div key={node.key} className="p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[var(--gsc-ink-muted)]">
                  <span className="font-medium">
                    {pickLang(language, {
                      'zh-CN': '关联条目引用 · chips.refs（已按可见性过滤）',
                      'zh-TW': '關聯條目引用 · chips.refs（已按可見性過濾）',
                      'en-US': 'Linked references · chips.refs (visibility-filtered)',
                    })}
                  </span>
                  {node.props.filteredOutCount && node.props.filteredOutCount > 0 && (
                    <span className="font-mono-tabular">
                      {pickLang(language, {
                        'zh-CN': `已拦截 ${node.props.filteredOutCount} 项未授权引用`,
                        'zh-TW': `已攔截 ${node.props.filteredOutCount} 項未授權引用`,
                        'en-US': `Blocked ${node.props.filteredOutCount} unauthorized refs`,
                      })}
                    </span>
                  )}
                </div>

                {node.props.itemIds.length === 0 ? (
                  <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                    {pickLang(language, {
                      'zh-CN': '当前无可见关联材料引用。',
                      'zh-TW': '當前無可見關聯材料引用。',
                      'en-US': 'No visible linked materials.',
                    })}
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {node.props.itemIds.map((itemId) => {
                      const item = store.items.find((i) => i.id === itemId);
                      if (!item) return null;
                      return (
                        <button
                          key={itemId}
                          type="button"
                          onClick={() => {
                            if (onPreviewSource) {
                              onPreviewSource({
                                itemId: item.id,
                                title: item.title,
                                excerpt: item.summary,
                              });
                            } else {
                              navigate(
                                item.category === 'object'
                                  ? `/knowledge/objects/${item.id}`
                                  : `/raw/${item.id}`
                              );
                            }
                          }}
                          className="inline-flex items-center gap-1.5 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2.5 py-1.5 text-[12px] text-[var(--gsc-ink-primary)] hover:border-[var(--cf-orange)] transition-colors cursor-pointer"
                        >
                          <FileText className="h-3 w-3 shrink-0 text-[var(--cf-blue)]" />
                          <span className="max-w-[220px] truncate">{item.title}</span>
                          <ExternalLink className="h-3 w-3 shrink-0 text-[var(--gsc-ink-muted)]" />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }

          return null;
        })}
      </div>

      {/* Expandable Bidirectional Event History Footer (DuetUI P4) */}
      {showEvents && events.length > 0 && (
        <div className="border-t border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/45 px-4 py-3 space-y-2">
          <div className="flex items-center justify-between text-[11.5px] font-medium text-[var(--gsc-ink-secondary)]">
            <span>
              {pickLang(language, {
                'zh-CN': '双向操作回流日志（uiflow_events · 已同步至当前计划上下文）',
                'zh-TW': '雙向操作回流日誌（uiflow_events · 已同步至當前計劃上下文）',
                'en-US': 'Bidirectional event log (uiflow_events · synced to plan)',
              })}
            </span>
            <button
              type="button"
              onClick={() => setShowEvents(false)}
              className="text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
            >
              {pickLang(language, { 'zh-CN': '收起', 'zh-TW': '收起', 'en-US': 'Collapse' })}
            </button>
          </div>
          <ul className="space-y-1 max-h-36 overflow-y-auto text-[11.5px] font-mono-tabular">
            {events.slice(-8).reverse().map((ev) => (
              <li
                key={ev.id}
                className="flex items-center justify-between gap-3 text-[var(--gsc-ink-secondary)]"
              >
                <span className="truncate">
                  [{ev.eventKind}] {ev.nodeKey} → {ev.value}
                </span>
                <span className="text-[var(--gsc-ink-muted)] shrink-0">
                  {formatEventTime(ev.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Subtle footer when closed */}
      {!showEvents && events.length > 0 && (
        <button
          type="button"
          onClick={() => setShowEvents(true)}
          className="flex w-full items-center justify-between border-t border-[var(--gsc-border-subtle)] bg-[var(--gsc-surface-muted)]/30 px-4 py-1.5 text-[11px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
        >
          <span>
            {pickLang(language, {
              'zh-CN': `已捕获 ${events.length} 次直接操作并回流更新当前上下文`,
              'zh-TW': `已捕獲 ${events.length} 次直接操作並回流更新當前上下文`,
              'en-US': `Captured ${events.length} direct UI events synced back into context`,
            })}
          </span>
          <span className="inline-flex items-center gap-0.5">
            {pickLang(language, { 'zh-CN': '查看轨迹', 'zh-TW': '查看軌跡', 'en-US': 'View trace' })}{' '}
            {showEvents ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
          </span>
        </button>
      )}
    </div>
  );
};
