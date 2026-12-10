import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, IdCard, X } from 'lucide-react';
import { pickLang, useI18n } from '../../i18n/locale';
import {
  ActionButton,
  emitTactileToast,
  SegmentedControl,
  useOverlayLifecycle,
} from '../ui/Primitives';
import { useGscStore } from '../../store/store';
import { buildContextPassport, type PassportFormat } from '../../utils/passport';

interface ContextPassportModalProps {
  open: boolean;
  onClose: () => void;
  initialClusterId?: string;
}

export const ContextPassportModal: React.FC<ContextPassportModalProps> = ({
  open,
  onClose,
  initialClusterId = 'all',
}) => {
  const store = useGscStore();
  const { language } = useI18n();
  const L = (map: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, map);

  const [scopeClusterId, setScopeClusterId] = useState<string>(initialClusterId);
  const [format, setFormat] = useState<PassportFormat>('prompt');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setScopeClusterId(initialClusterId);
  }, [initialClusterId, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const passport = useMemo(
    () => buildContextPassport(store, { scopeClusterId, format, language }),
    [store, scopeClusterId, format, language]
  );

  const { mounted, visible } = useOverlayLifecycle(open, 280);

  if (!mounted) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(passport.content);
      setCopied(true);
      emitTactileToast(
        L({
          'zh-CN': 'Context Passport 已复制到剪贴板',
          'zh-TW': 'Context Passport 已複製到剪貼簿',
          'en-US': 'Context Passport copied to clipboard',
        }),
        'success'
      );
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback handled via manual select
    }
  };

  const handleDownload = () => {
    const ext = format === 'mcp' ? 'json' : 'md';
    const mime =
      format === 'mcp' ? 'application/json;charset=utf-8' : 'text/markdown;charset=utf-8';
    const blob = new Blob([passport.content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gsc-context-passport.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
    emitTactileToast(
      L({
        'zh-CN': `已导出 gsc-context-passport.${ext}`,
        'zh-TW': `已匯出 gsc-context-passport.${ext}`,
        'en-US': `Exported gsc-context-passport.${ext}`,
      }),
      'success'
    );
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-[2px] px-4 transition-opacity duration-[340ms] [transition-timing-function:var(--ease-glide)] ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={L({
        'zh-CN': 'Context Passport 上下文携带卡',
        'zh-TW': 'Context Passport 上下文攜帶卡',
        'en-US': 'Context Passport card',
      })}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`cf-card w-full max-w-[660px] p-6 space-y-5 transition-all duration-[460ms] [transition-timing-function:var(--ease-glide-lag)] will-change-transform ${
          visible
            ? 'opacity-100 translate-y-0 scale-100'
            : 'opacity-0 translate-y-7 scale-[0.96]'
        }`}
        style={{ boxShadow: 'var(--shadow-overlay)' }}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[16px] font-semibold text-[var(--gsc-ink-primary)]">
              <IdCard className="h-4 w-4 text-[var(--cf-orange)]" strokeWidth={1.6} />
              <span>
                {L({
                  'zh-CN': 'Context Passport · 即插即用携带卡',
                  'zh-TW': 'Context Passport · 即插即用攜帶卡',
                  'en-US': 'Context Passport · Portable Context Card',
                })}
              </span>
            </div>
            <p className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
              {L({
                'zh-CN': `已聚合 ${passport.confirmedItemsCount} 条已确认上下文 · 覆盖 ${passport.clusterCount} 个 Cluster · 已自动隔离 ${passport.excludedPendingCount} 条未裁决提案`,
                'zh-TW': `已聚合 ${passport.confirmedItemsCount} 條已確認上下文 · 覆蓋 ${passport.clusterCount} 個 Cluster · 已自動隔離 ${passport.excludedPendingCount} 條未裁決提案`,
                'en-US': `Aggregated ${passport.confirmedItemsCount} confirmed facts · ${passport.clusterCount} Clusters · Excluded ${passport.excludedPendingCount} pending proposals`,
              })}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-[6px] p-1 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors duration-75 cursor-pointer"
            aria-label={L({ 'zh-CN': '关闭', 'zh-TW': '關閉', 'en-US': 'Close' })}
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <select
            aria-label={L({
              'zh-CN': '选择携带卡 Cluster 范围',
              'zh-TW': '選擇攜帶卡 Cluster 範圍',
              'en-US': 'Select passport cluster scope',
            })}
            value={scopeClusterId}
            onChange={(e) => setScopeClusterId(e.target.value)}
            className="cf-input-well h-8 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] focus:outline-none"
          >
            <option value="all">
              {L({
                'zh-CN': `全部个人背景与 Cluster（${store.clusters.length}）`,
                'zh-TW': `全部個人背景與 Cluster（${store.clusters.length}）`,
                'en-US': `All personal profile & Clusters (${store.clusters.length})`,
              })}
            </option>
            {store.clusters.map((c) => (
              <option key={c.id} value={c.id}>
                {L({
                  'zh-CN': `仅「${c.name}」上下文`,
                  'zh-TW': `僅「${c.name}」上下文`,
                  'en-US': `"${c.name}" context only`,
                })}
              </option>
            ))}
          </select>

          <SegmentedControl<PassportFormat>
            ariaLabel={L({
              'zh-CN': '携带卡格式切换',
              'zh-TW': '攜帶卡格式切換',
              'en-US': 'Switch passport format',
            })}
            value={format}
            onChange={setFormat}
            options={[
              {
                id: 'prompt',
                label: L({
                  'zh-CN': '对话粘贴胶囊',
                  'zh-TW': '對話貼上膠囊',
                  'en-US': 'Prompt Capsule',
                }),
              },
              { id: 'markdown', label: 'Markdown' },
              { id: 'mcp', label: 'Agent MCP JSON' },
            ]}
          />
        </div>

        <pre
          key={`${format}-${scopeClusterId}`}
          className="gsc-tab-glide cf-panel cf-input-well max-h-[280px] overflow-auto p-4 text-[12px] font-mono-tabular text-[var(--gsc-ink-secondary)] whitespace-pre-wrap leading-relaxed"
        >
          {passport.content}
        </pre>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="text-[12px] text-[var(--gsc-ink-muted)]">
            {L({
              'zh-CN': '直接粘贴到 Claude / ChatGPT / Cursor，无需重复解释背景。',
              'zh-TW': '直接貼上到 Claude / ChatGPT / Cursor，無需重複解釋背景。',
              'en-US': 'Paste straight into Claude, ChatGPT, or Cursor without repeating context.',
            })}
          </span>
          <div className="flex items-center gap-2">
            <ActionButton size="sm" variant="outline" onClick={handleDownload}>
              <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>
                {L({ 'zh-CN': '下载文件', 'zh-TW': '下載檔案', 'en-US': 'Download' })}
              </span>
            </ActionButton>
            <ActionButton size="sm" variant="cf-primary" onClick={handleCopy}>
              {copied ? (
                <Check className="h-3.5 w-3.5" strokeWidth={1.6} />
              ) : (
                <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
              )}
              <span>
                {copied
                  ? L({ 'zh-CN': '已复制到剪贴板', 'zh-TW': '已複製到剪貼簿', 'en-US': 'Copied to clipboard' })
                  : L({ 'zh-CN': '一键复制带走', 'zh-TW': '一鍵複製帶走', 'en-US': 'Copy Passport' })}
              </span>
            </ActionButton>
          </div>
        </div>
      </div>
    </div>
  );
};
