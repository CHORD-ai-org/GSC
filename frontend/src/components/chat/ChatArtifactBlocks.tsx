import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Database,
  ExternalLink,
  FileCode2,
  ListChecks,
  Scale,
  Terminal,
} from 'lucide-react';
import { pickLang, useI18n } from '../../i18n/locale';
import { navigate } from '../../router';
import { gscActions } from '../../store/store';
import type {
  AxisType,
  ChatChecklistCard,
  ChatCodeArtifact,
  ChatComparisonMatrix,
  ChatObjectPreview,
  ChatToolCall,
} from '../../types/gsc';
import { ActionButton, emitTactileToast } from '../ui/Primitives';
import { TypeIcon, getAxisLabel, getKindLabel } from '../ui/TypeIcon';

/* 1. 工具与边界检索轨迹卡片 */
export const ToolTraceBlock: React.FC<{
  calls: ChatToolCall[];
}> = ({ calls }) => {
  const { language } = useI18n();
  const [expanded, setExpanded] = useState(false);
  const totalMs = calls.reduce((acc, c) => acc + c.latencyMs, 0);
  const warnCount = calls.filter((c) => c.status === 'warn').length;

  return (
    <div className="rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/60 overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-[var(--gsc-surface-muted)] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Terminal className="h-3.5 w-3.5 shrink-0 text-[var(--cf-blue)]" strokeWidth={1.8} />
          <span className="text-[12px] font-medium text-[var(--gsc-ink-primary)] truncate">
            {pickLang(language, {
              'zh-CN': `上下文边界检索与校验 · 已调用 ${calls.length} 项工具`,
              'zh-TW': `上下文邊界檢索與校驗 · 已呼叫 ${calls.length} 項工具`,
              'en-US': `Boundary retrieval & validation · ${calls.length} tool calls`,
            })}
          </span>
          {warnCount > 0 && (
            <span className="text-[11px] font-medium text-[var(--cf-orange)] shrink-0">
              {pickLang(language, {
                'zh-CN': `· ${warnCount} 项发现冲突/提醒`,
                'zh-TW': `· ${warnCount} 項發現衝突/提醒`,
                'en-US': `· ${warnCount} warnings`,
              })}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)]">
            {totalMs}ms
          </span>
          {expanded ? (
            <ChevronDown className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)]" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)]" />
          )}
        </div>
      </button>

      <div
        className={`grid transition-[grid-template-rows,opacity] duration-260 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          expanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
        }`}
      >
        <div className="overflow-hidden min-h-0">
          <div className="border-t border-[var(--gsc-border)] divide-y divide-[var(--gsc-border-subtle)] bg-[var(--gsc-surface)]/75">
            {calls.map((call) => (
              <div
                key={call.id}
                className="flex items-start justify-between gap-3 px-3.5 py-2.5 text-[12px]"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="font-mono-tabular text-[11.5px] font-semibold text-[var(--cf-blue)]">
                      {call.tool}()
                    </code>
                    <span className="text-[11px] text-[var(--gsc-ink-muted)]">
                      {pickLang(language, {
                        'zh-CN': `边界：${call.scope}`,
                        'zh-TW': `邊界：${call.scope}`,
                        'en-US': `Scope: ${call.scope}`,
                      })}
                    </span>
                  </div>
                  <p className="text-[12px] text-[var(--gsc-ink-secondary)]">
                    {call.resultSummary}
                  </p>
                </div>

                <div className="flex flex-col items-end gap-0.5 shrink-0 font-mono-tabular text-[11px]">
                  <span
                    className={
                      call.status === 'warn'
                        ? 'font-medium text-[var(--cf-orange)]'
                        : 'text-[var(--gsc-emerald)]'
                    }
                  >
                    {call.status === 'warn'
                      ? pickLang(language, { 'zh-CN': '需留意', 'zh-TW': '需留意', 'en-US': 'Warn' })
                      : pickLang(language, { 'zh-CN': '通过', 'zh-TW': '通過', 'en-US': 'Pass' })}
                    {call.hitCount !== undefined
                      ? pickLang(language, {
                          'zh-CN': ` · ${call.hitCount} 命中`,
                          'zh-TW': ` · ${call.hitCount} 命中`,
                          'en-US': ` · ${call.hitCount} hits`,
                        })
                      : ''}
                  </span>
                  <span className="text-[var(--gsc-ink-muted)]">{call.latencyMs}ms</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

/* 2. 跨方案与证据分歧对照矩阵 */
export const ComparisonMatrixBlock: React.FC<{
  comparison: ChatComparisonMatrix;
}> = ({ comparison }) => {
  const { language } = useI18n();
  return (
    <div className="cf-card overflow-hidden">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/55 px-4 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <Scale className="h-3.5 w-3.5 shrink-0 text-[var(--cf-orange)]" strokeWidth={1.8} />
          <h4 className="text-[13px] font-semibold text-[var(--gsc-ink-primary)] truncate">
            {comparison.title}
          </h4>
        </div>
        {comparison.subtitle && (
          <span className="text-[11.5px] text-[var(--gsc-ink-muted)]">
            {comparison.subtitle}
          </span>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-[12.5px]">
          <thead>
            <tr className="border-b border-[var(--gsc-border-subtle)] bg-[var(--gsc-surface-muted)]/30 text-[11.5px] text-[var(--gsc-ink-muted)]">
              <th className="py-2 pl-4 pr-3 font-medium w-[24%]">
                {pickLang(language, {
                  'zh-CN': '对比维度',
                  'zh-TW': '對比維度',
                  'en-US': 'Dimension',
                })}
              </th>
              <th className="py-2 px-3 font-semibold text-[var(--gsc-ink-primary)] w-[38%]">
                {comparison.columns[0]}
              </th>
              <th className="py-2 pl-3 pr-4 font-semibold text-[var(--gsc-ink-primary)] w-[38%]">
                {comparison.columns[1]}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--gsc-border-subtle)]">
            {comparison.rows.map((row, idx) => (
              <tr key={idx} className="align-top">
                <td className="py-2.5 pl-4 pr-3 font-medium text-[var(--gsc-ink-secondary)]">
                  <div>{row.metric}</div>
                  {row.note && (
                    <div className="mt-0.5 text-[11px] font-normal text-[var(--gsc-ink-muted)]">
                      {row.note}
                    </div>
                  )}
                </td>
                <td
                  className={`py-2.5 px-3 font-mono-tabular ${
                    row.winner === 'left'
                      ? 'bg-[var(--gsc-emerald-soft)]/45 font-medium text-[var(--gsc-ink-primary)]'
                      : 'text-[var(--gsc-ink-secondary)]'
                  }`}
                >
                  {row.leftValue}
                </td>
                <td
                  className={`py-2.5 pl-3 pr-4 font-mono-tabular ${
                    row.winner === 'right'
                      ? 'bg-[var(--gsc-emerald-soft)]/45 font-medium text-[var(--gsc-ink-primary)]'
                      : 'text-[var(--gsc-ink-secondary)]'
                  }`}
                >
                  {row.rightValue}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {comparison.verdictSummary && (
        <div className="border-t border-[var(--gsc-border-subtle)] bg-[var(--gsc-surface-muted)]/40 px-4 py-2.5 text-[12px] text-[var(--gsc-ink-secondary)]">
          <span className="font-semibold text-[var(--gsc-ink-primary)] mr-1.5">
            {pickLang(language, {
              'zh-CN': '裁决参考：',
              'zh-TW': '裁決參考：',
              'en-US': 'Verdict note: ',
            })}
          </span>
          {comparison.verdictSummary}
        </div>
      )}
    </div>
  );
};

/* 3. 结构化对象与字段 Diff 预览卡 */
export const ObjectPreviewBlock: React.FC<{
  preview: ChatObjectPreview;
}> = ({ preview }) => {
  const { language } = useI18n();
  return (
    <div className="cf-card p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[12px] text-[var(--gsc-ink-muted)]">
          <TypeIcon kind={preview.kind} size={14} />
          <span>
            {pickLang(language, {
              'zh-CN': `结构化对象映射 · ${getKindLabel(preview.kind, language)}`,
              'zh-TW': `結構化對象映射 · ${getKindLabel(preview.kind, language)}`,
              'en-US': `Structured object mapping · ${getKindLabel(preview.kind, language)}`,
            })}
          </span>
          {preview.axis && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                {getAxisLabel(preview.axis as AxisType, language)}
              </span>
            </>
          )}
          {preview.relationsCount !== undefined && preview.relationsCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                {pickLang(language, {
                  'zh-CN': `${preview.relationsCount} 条证据关联`,
                  'zh-TW': `${preview.relationsCount} 條證據關聯`,
                  'en-US': `${preview.relationsCount} evidence links`,
                })}
              </span>
            </>
          )}
        </div>

        {preview.itemId && (
          <button
            type="button"
            onClick={() => navigate(`/knowledge/objects/${preview.itemId}`)}
            className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--cf-blue)] hover:underline cursor-pointer"
          >
            <span>
              {pickLang(language, {
                'zh-CN': '查看对象详情',
                'zh-TW': '查看對象詳情',
                'en-US': 'View object',
              })}
            </span>
            <ExternalLink className="h-3 w-3" />
          </button>
        )}
      </div>

      <div className="space-y-1">
        <h4 className="text-[14px] font-semibold text-[var(--gsc-ink-primary)]">
          {preview.title}
        </h4>
        <p className="text-[12.5px] leading-relaxed text-[var(--gsc-ink-secondary)]">
          {preview.summary}
        </p>
      </div>

      {preview.fields.length > 0 && (
        <div className="gsc-inner-well rounded-[10px] divide-y divide-[var(--gsc-border-subtle)] overflow-hidden">
          {preview.fields.map((f, idx) => (
            <div
              key={idx}
              className="grid grid-cols-1 sm:grid-cols-[110px_1fr] gap-1.5 sm:gap-3 px-3 py-2 text-[12px]"
            >
              <div className="font-medium text-[var(--gsc-ink-muted)] flex items-center gap-1.5">
                <span>{f.key}</span>
                {f.changed && (
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-[var(--cf-orange)]"
                    title={pickLang(language, {
                      'zh-CN': '拟更新字段',
                      'zh-TW': '擬更新欄位',
                      'en-US': 'Proposed field update',
                    })}
                  />
                )}
              </div>
              <div className="min-w-0 space-y-0.5">
                {f.previous && (
                  <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--gsc-ink-muted)] line-through">
                    <span>{f.previous}</span>
                  </div>
                )}
                <div className="flex items-center gap-1.5 font-medium text-[var(--gsc-ink-primary)]">
                  {f.previous && (
                    <ArrowRight className="h-3 w-3 shrink-0 text-[var(--cf-orange)]" />
                  )}
                  <span>{f.value}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/* 4. 交互式人工核验清单卡 */
export const ChecklistBlock: React.FC<{
  chatId: string;
  blockId: string;
  checklist: ChatChecklistCard;
}> = ({ chatId, blockId, checklist }) => {
  const { language } = useI18n();
  const doneCount = checklist.items.filter((i) => i.checked).length;
  const totalCount = checklist.items.length;
  const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  return (
    <div className="cf-card p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <ListChecks className="h-4 w-4 shrink-0 text-[var(--cf-blue)]" strokeWidth={1.7} />
          <div className="min-w-0">
            <h4 className="text-[13.5px] font-semibold text-[var(--gsc-ink-primary)] truncate">
              {checklist.title}
            </h4>
            {checklist.subtitle && (
              <p className="text-[11.5px] text-[var(--gsc-ink-muted)]">{checklist.subtitle}</p>
            )}
          </div>
        </div>
        <span className="font-mono-tabular text-[12px] font-medium text-[var(--gsc-ink-primary)] shrink-0">
          {pickLang(language, {
            'zh-CN': `${doneCount}/${totalCount} 已核验`,
            'zh-TW': `${doneCount}/${totalCount} 已核驗`,
            'en-US': `${doneCount}/${totalCount} verified`,
          })}
        </span>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border)]">
        <div
          className="h-full rounded-full transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            width: `${pct}%`,
            backgroundColor: doneCount === totalCount ? 'var(--gsc-emerald)' : 'var(--cf-orange)',
          }}
        />
      </div>

      <div className="space-y-1.5">
        {checklist.items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => gscActions.toggleChatChecklistItem(chatId, blockId, item.id)}
            className={`flex w-full items-start gap-3 rounded-[8px] border px-3 py-2 text-left transition-colors cursor-pointer ${
              item.checked
                ? 'border-[var(--gsc-border-subtle)] bg-[var(--gsc-surface-muted)]/45'
                : 'border-[var(--gsc-border)] bg-[var(--gsc-surface)] hover:border-[var(--gsc-border-strong)]'
            }`}
          >
            <span
              className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors ${
                item.checked
                  ? 'border-[var(--gsc-emerald)] bg-[var(--gsc-emerald)] text-white'
                  : 'border-[var(--gsc-border-strong)] bg-[var(--gsc-surface)]'
              }`}
            >
              {item.checked && <Check className="h-3 w-3" strokeWidth={2.5} />}
            </span>

            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center gap-2">
                <span
                  className={`text-[12.5px] font-medium ${
                    item.checked
                      ? 'line-through text-[var(--gsc-ink-muted)]'
                      : 'text-[var(--gsc-ink-primary)]'
                  }`}
                >
                  {item.label}
                </span>
                {item.priority === 'required' && !item.checked && (
                  <span className="text-[11px] font-medium text-[var(--cf-orange)] shrink-0">
                    {pickLang(language, {
                      'zh-CN': '· 必检项',
                      'zh-TW': '· 必檢項',
                      'en-US': '· Required',
                    })}
                  </span>
                )}
              </div>
              {item.detail && (
                <p className="text-[11.5px] text-[var(--gsc-ink-muted)] leading-relaxed">
                  {item.detail}
                </p>
              )}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};

/* 5. 可复制与沉淀的交付片段（Markdown / JSON / Rule Spec） */
export const ArtifactBlock: React.FC<{
  chatId: string;
  blockId: string;
  clusterId?: string;
  artifact: ChatCodeArtifact;
}> = ({ chatId, blockId, clusterId, artifact }) => {
  const { language, t } = useI18n();
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(true);

  const handleCopy = () => {
    navigator.clipboard?.writeText(artifact.body).catch(() => {});
    setCopied(true);
    emitTactileToast(
      pickLang(language, {
        'zh-CN': `已复制「${artifact.title}」内容`,
        'zh-TW': `已複製「${artifact.title}」內容`,
        'en-US': `Copied "${artifact.title}"`,
      }),
      'success'
    );
    window.setTimeout(() => setCopied(false), 1500);
  };

  const handleSaveAsRaw = () => {
    if (artifact.savedItemId) {
      navigate(`/raw/${artifact.savedItemId}`);
      return;
    }
    const newItemId = gscActions.saveChatArtifactAsRaw({
      chatId,
      blockId,
      title: artifact.title,
      body: artifact.body,
      clusterId,
    });
    if (newItemId) {
      emitTactileToast(
        pickLang(language, {
          'zh-CN': '已沉淀为原始材料，可在资料库随时查阅',
          'zh-TW': '已沉澱為原始材料，可在資料庫隨時查閱',
          'en-US': 'Saved as raw material in your Library',
        }),
        'success'
      );
    }
  };

  return (
    <div className="cf-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/60 px-3.5 py-2.5">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
        >
          <FileCode2 className="h-3.5 w-3.5 shrink-0 text-[var(--cf-orange)]" strokeWidth={1.8} />
          <span className="text-[12.5px] font-semibold text-[var(--gsc-ink-primary)] truncate">
            {artifact.title}
          </span>
          {artifact.filename && (
            <span className="hidden sm:inline font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)] shrink-0">
              · {artifact.filename}
            </span>
          )}
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="cf-keycap inline-flex h-7 items-center gap-1 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
          >
            {copied ? (
              <Check className="h-3 w-3 text-[var(--gsc-emerald)]" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
            <span>{copied ? t.common.copied : t.common.copy}</span>
          </button>

          <ActionButton
            size="sm"
            variant={artifact.savedItemId ? 'outline' : 'secondary'}
            onClick={handleSaveAsRaw}
          >
            <Database className="h-3 w-3 text-[var(--cf-blue)]" />
            <span>
              {artifact.savedItemId
                ? pickLang(language, {
                    'zh-CN': '查看已存材料',
                    'zh-TW': '查看已存材料',
                    'en-US': 'View saved material',
                  })
                : pickLang(language, {
                    'zh-CN': '沉淀为材料',
                    'zh-TW': '沉澱為材料',
                    'en-US': 'Save as material',
                  })}
            </span>
          </ActionButton>
        </div>
      </div>

      {expanded && (
        <pre className="overflow-x-auto bg-[var(--gsc-surface)]/80 px-4 py-3 text-[12px] leading-[1.65] font-mono-tabular text-[var(--gsc-ink-primary)] max-h-[260px]">
          <code>{artifact.body}</code>
        </pre>
      )}
    </div>
  );
};
