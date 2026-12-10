import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { gscActions, useGscStore } from '../../store/store';
import { pickLang } from '../../i18n/locale';

/**
 * DataStatusBanner（FI-2d）——把「数据源的真实状态」放到界面上。
 *
 * 存在理由：实体不再来自种子/ localStorage，首屏是真空的。
 * 加载中给一个轻提示；失败时显示真实错误 + 重试，绝不用假数据糊过去。
 */
export const DataStatusBanner: React.FC = () => {
  const store = useGscStore();
  const lang = store.settings.language ?? 'zh-CN';

  const core = ['users', 'clusters', 'items', 'proposals'] as const;
  const failed = core.filter((slice) => store.dataStatus[slice] === 'error');
  const loading = core.some((slice) => store.dataStatus[slice] === 'loading');

  if (failed.length === 0 && !loading) return null;

  if (failed.length > 0) {
    const copy = pickLang(lang, {
      'zh-CN': {
        title: '工作区数据未同步',
        body: '页面保持空态，不显示本地假数据。请确认后端服务可用后重试。',
        retry: '重试',
      },
      'zh-TW': {
        title: '工作區資料未同步',
        body: '頁面維持空狀態，不顯示本機假資料。請確認後端服務可用後重試。',
        retry: '重試',
      },
      'en-US': {
        title: 'Workspace data not synced',
        body: 'The page stays empty instead of showing local fake data. Check the backend and retry.',
        retry: 'Retry',
      },
    });
    return (
      <div
        role="alert"
        className="fixed left-1/2 top-16 z-50 w-[min(560px,calc(100vw-32px))] -translate-x-1/2 rounded-[14px] border border-[var(--gsc-amber)]/40 bg-[var(--gsc-surface)] px-4 py-3 shadow-[var(--shadow-card)]"
      >
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--gsc-amber)]" strokeWidth={2} />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="text-[13px] font-bold text-[var(--gsc-ink-primary)]">{copy.title}</div>
            <div className="text-[12px] leading-relaxed text-[var(--gsc-ink-muted)]">{copy.body}</div>
            {store.lastDataError && (
              <div className="truncate font-mono text-[11px] text-[var(--gsc-ink-muted)]/80" title={store.lastDataError}>
                {store.lastDataError}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => void gscActions.hydrateWorkspace()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-[8px] border border-[var(--gsc-border)] px-2.5 py-1.5 text-[12px] font-semibold text-[var(--gsc-ink-primary)] hover:bg-[var(--gsc-surface-muted)]"
          >
            <RefreshCw className="h-3.5 w-3.5" strokeWidth={2} />
            {copy.retry}
          </button>
        </div>
      </div>
    );
  }

  const copy = pickLang(lang, {
    'zh-CN': '正在从工作区同步数据…',
    'zh-TW': '正在從工作區同步資料…',
    'en-US': 'Syncing workspace data…',
  });
  return (
    <div
      role="status"
      className="pointer-events-none fixed bottom-6 left-1/2 z-40 -translate-x-1/2 rounded-full border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-3 py-1.5 text-[12px] font-semibold text-[var(--gsc-ink-muted)] shadow-[var(--shadow-card)] backdrop-blur-sm"
    >
      {copy}
    </div>
  );
};
