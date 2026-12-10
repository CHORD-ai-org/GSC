import React from 'react';
import { RefreshCw } from 'lucide-react';
import { pickLang, useI18n } from '../../i18n/locale';
import { navigate } from '../../router';
import { gscActions, useGscStore } from '../../store/store';
import type { AxisType } from '../../types/gsc';
import type {
  BridgeSignal,
  MaterialTrackFilter,
  OverviewAnalytics,
} from '../../utils/overviewAnalytics';
import { formatLocalizedNumber, formatRelativeTime } from '../../utils/time';
import { CoverageMeter } from '../brand/CloudflareArt';
import { AnimatedNumber, emitTactileToast } from '../ui/Primitives';
import { ClusterSymbol } from '../ui/TypeIcon';

interface OverviewAnalyticsDeckProps {
  analytics: OverviewAnalytics;
  activeTrackFilter: MaterialTrackFilter;
  activeAxisFilter: AxisType | 'all';
  onSelectTrackFilter: (track: MaterialTrackFilter) => void;
  onSelectAxisFilter: (axis: AxisType | 'all') => void;
  onOpenCluster: (clusterId: string) => void;
  onFocusZone: (zone: 'proposals' | 'drafts' | 'projects' | 'materials') => void;
}

export const OverviewAnalyticsDeck: React.FC<OverviewAnalyticsDeckProps> = ({
  analytics,
  activeTrackFilter,
  activeAxisFilter,
  onSelectTrackFilter,
  onSelectAxisFilter,
  onOpenCluster,
  onFocusZone,
}) => {
  const store = useGscStore();
  const { language } = useI18n();
  const L = (map: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, map);

  const handleBridgeAction = (sig: BridgeSignal) => {
    switch (sig.action.kind) {
      case 'open_cluster':
        onOpenCluster(sig.action.clusterId);
        return;
      case 'sync_source':
        gscActions.syncSourceNow(sig.action.sourceId);
        emitTactileToast(
          L({ 'zh-CN': '正在同步外部数据源…', 'zh-TW': '正在同步外部資料來源…', 'en-US': 'Syncing external source…' }),
          'info'
        );
        return;
      case 'confirm_all_drafts':
        gscActions.confirmAllDraftItems();
        emitTactileToast(
          L({ 'zh-CN': '已将全部草稿一键转正入库', 'zh-TW': '已將全部草稿一鍵轉正入庫', 'en-US': 'Promoted all drafts to confirmed facts' }),
          'success'
        );
        return;
      case 'focus_proposals':
        onFocusZone('proposals');
        return;
    }
  };

  return (
    <section
      aria-label={L({ 'zh-CN': '全局数据看板区', 'zh-TW': '全域資料看板區', 'en-US': 'Workspace analytics' })}
      className="space-y-4"
    >
      {/* 4 格结构化 KPI 标尺 */}
      <div className="cf-card grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[var(--gsc-border)]">
        <button
          type="button"
          onClick={() => onFocusZone('proposals')}
          className="p-4 space-y-1 text-left hover:bg-[var(--gsc-surface-muted)]/55 transition-colors duration-75 cursor-pointer"
        >
          <div className="text-[12px] text-[var(--gsc-ink-muted)]">
            {L({ 'zh-CN': '待我拍板建议', 'zh-TW': '待我拍板建議', 'en-US': 'Pending Proposals' })}
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[22px] font-semibold font-mono-tabular text-[var(--gsc-tau)]">
              <AnimatedNumber value={analytics.pendingProposals.length} />
            </span>
            <span className="text-[11px] text-[var(--gsc-ink-muted)] whitespace-nowrap">
              {L({ 'zh-CN': '确认后才生效', 'zh-TW': '確認後才生效', 'en-US': 'Requires verdict' })}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onFocusZone('projects')}
          className="p-4 space-y-1 text-left hover:bg-[var(--gsc-surface-muted)]/55 transition-colors duration-75 cursor-pointer"
        >
          <div className="text-[12px] text-[var(--gsc-ink-muted)]">
            {L({ 'zh-CN': '推进中 Cluster', 'zh-TW': '推進中 Cluster', 'en-US': 'Active Clusters' })}
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[22px] font-semibold font-mono-tabular text-[var(--gsc-ink-primary)]">
              <AnimatedNumber value={store.clusters.length} />
            </span>
            <span className="text-[11px] font-mono-tabular text-[var(--cf-orange)] font-medium whitespace-nowrap">
              {analytics.answeredQuestions}/{analytics.totalQuestions}{' '}
              {L({ 'zh-CN': '问题已答', 'zh-TW': '問題已答', 'en-US': 'answered' })}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onFocusZone('materials')}
          className="p-4 space-y-1 text-left hover:bg-[var(--gsc-surface-muted)]/55 transition-colors duration-75 cursor-pointer"
        >
          <div className="text-[12px] text-[var(--gsc-ink-muted)]">
            {L({ 'zh-CN': '已沉淀事实与资产', 'zh-TW': '已沉澱事實與資產', 'en-US': 'Confirmed Assets' })}
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[22px] font-semibold font-mono-tabular text-[var(--gsc-ink-primary)]">
              <AnimatedNumber value={analytics.confirmedItemsCount} />
            </span>
            <span className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)] whitespace-nowrap">
              {L({
                'zh-CN': `含云图 ${analytics.cloudVisualCount} · 草稿 ${analytics.draftItems.length}`,
                'zh-TW': `含雲圖 ${analytics.cloudVisualCount} · 草稿 ${analytics.draftItems.length}`,
                'en-US': `${analytics.cloudVisualCount} visuals · ${analytics.draftItems.length} drafts`,
              })}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/sync')}
          className="p-4 space-y-1 text-left hover:bg-[var(--gsc-surface-muted)]/55 transition-colors duration-75 cursor-pointer"
        >
          <div className="text-[12px] text-[var(--gsc-ink-muted)]">
            {L({ 'zh-CN': '近 24h 新增与同步', 'zh-TW': '近 24h 新增與同步', 'en-US': '24h Activity & Sync' })}
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[22px] font-semibold font-mono-tabular text-[var(--cf-orange)]">
              +{analytics.todayCount}
            </span>
            <span className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)] whitespace-nowrap">
              {L({
                'zh-CN': `在线 ${analytics.connectedSyncCount}/${store.syncSources.length} 来源`,
                'zh-TW': `在線 ${analytics.connectedSyncCount}/${store.syncSources.length} 來源`,
                'en-US': `${analytics.connectedSyncCount}/${store.syncSources.length} sources live`,
              })}
            </span>
          </div>
        </button>
      </div>

      {/* 3 栏核心数据看板网格 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* 4A: 近 7 日沉淀节奏 */}
        <div className="cf-card p-5 flex flex-col justify-between gap-4 min-w-0 overflow-hidden">
          <div className="flex items-baseline justify-between gap-2 min-w-0">
            <div className="min-w-0">
              <h2 className="text-[14px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                {L({ 'zh-CN': '近 7 日沉淀趋势', 'zh-TW': '近 7 日沉澱趨勢', 'en-US': '7-Day Capture Trend' })}
              </h2>
              <p className="text-[11.5px] text-[var(--gsc-ink-muted)] truncate">
                {L({
                  'zh-CN': `近 7 天累计变更 ${formatLocalizedNumber(analytics.sevenDayTotal, language)} 次`,
                  'zh-TW': `近 7 天累計變更 ${formatLocalizedNumber(analytics.sevenDayTotal, language)} 次`,
                  'en-US': `${formatLocalizedNumber(analytics.sevenDayTotal, language)} updates in 7 days`,
                })}
              </p>
            </div>
            <span className="text-[12px] font-mono-tabular text-[var(--cf-orange)] whitespace-nowrap shrink-0">
              {L({ 'zh-CN': '今日', 'zh-TW': '今日', 'en-US': 'Today' })} +{analytics.todayCount}
            </span>
          </div>

          {analytics.sevenDayTotal === 0 ? (
            <div className="flex h-32 items-center justify-center rounded-[6px] border border-dashed border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/50 px-4 text-center text-[12px] text-[var(--gsc-ink-muted)]">
              {L({
                'zh-CN': '暂无沉淀记录，上传资料或随手记一条即可点亮趋势曲线。',
                'zh-TW': '暫無沉澱記錄，上傳資料或隨手記一條即可點亮趨勢曲線。',
                'en-US': 'No captures yet. Upload material or save a quick note to light up the trend.',
              })}
            </div>
          ) : (
            <div className="relative h-32 pt-2 border-b border-[var(--gsc-border)] pb-1 min-w-0">
              <div
                className="pointer-events-none absolute inset-x-0 top-3 bottom-6 flex flex-col justify-between"
                aria-hidden="true"
              >
                <div className="border-t border-dashed border-[var(--gsc-border)]/75" />
                <div className="border-t border-dashed border-[var(--gsc-border)]/75" />
                <div className="border-t border-dashed border-[var(--gsc-border)]/75" />
              </div>

              <div className="relative z-10 grid grid-cols-7 items-end gap-1 sm:gap-1.5 h-full w-full min-w-0">
                {analytics.sevenDayBars.map((b, idx) => {
                  const heightPct = Math.round(
                    (b.count / analytics.maxBarCount) * 100
                  );
                  return (
                    <div
                      key={b.day}
                      className="group flex min-w-0 w-full flex-col items-center gap-1 h-full justify-end"
                    >
                      <span className="text-[10.5px] font-mono-tabular text-[var(--gsc-ink-muted)] group-hover:text-[var(--gsc-ink-primary)] transition-colors whitespace-nowrap leading-none">
                        {b.count}
                      </span>
                      <div
                        className="gsc-bar-grow w-full max-w-[34px] mx-auto rounded-[3px] transition-[height] duration-[460ms] [transition-timing-function:var(--ease-glide-lag)]"
                        style={{
                          height: `${Math.max(14, Math.round(heightPct * 0.6))}%`,
                          animationDelay: `${idx * 45}ms`,
                          background: b.isToday
                            ? 'linear-gradient(180deg, #ff953d 0%, var(--cf-orange) 100%)'
                            : 'linear-gradient(180deg, var(--gsc-border-strong) 0%, var(--gsc-border) 100%)',
                          boxShadow: b.isToday
                            ? 'inset 0 1px 0 rgba(255,255,255,0.34), 0 1px 2px rgba(246,130,31,0.22)'
                            : 'inset 0 1px 0 rgba(255,255,255,0.2)',
                        }}
                      />
                      <span
                        className={`text-[10px] sm:text-[10.5px] font-mono-tabular whitespace-nowrap leading-none ${
                          b.isToday
                            ? 'font-semibold text-[var(--gsc-ink-primary)]'
                            : 'text-[var(--gsc-ink-muted)]'
                        }`}
                      >
                        {b.day}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* 4B: 内容维度与资产轨道分布（点击可联动下方资料列表筛选） */}
        <div className="cf-card p-5 flex flex-col justify-between gap-3.5 min-w-0 overflow-hidden">
          <div className="flex items-baseline justify-between gap-2 min-w-0">
            <div className="min-w-0">
              <h2 className="text-[14px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                {L({
                  'zh-CN': '内容维度与资产分布',
                  'zh-TW': '內容維度與資產分佈',
                  'en-US': 'Dimensions & Asset Tracks',
                })}
              </h2>
              <p className="text-[11.5px] text-[var(--gsc-ink-muted)] truncate">
                {L({
                  'zh-CN': '点击维度或资产类型，直接筛选下方列表',
                  'zh-TW': '點擊維度或資產類型，直接篩選下方列表',
                  'en-US': 'Click a dimension or track to filter below',
                })}
              </p>
            </div>
            {(activeAxisFilter !== 'all' || activeTrackFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  onSelectAxisFilter('all');
                  onSelectTrackFilter('all');
                }}
                className="text-[11.5px] text-[var(--cf-blue)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                {L({ 'zh-CN': '清除筛选', 'zh-TW': '清除篩選', 'en-US': 'Clear' })}
              </button>
            )}
          </div>

          {/* 四维认知分布 */}
          <div className="space-y-2">
            {analytics.axisRows.map((row) => {
              const isSelected = activeAxisFilter === row.axis;
              return (
                <button
                  key={row.axis}
                  type="button"
                  title={row.description}
                  onClick={() => {
                    onSelectAxisFilter(isSelected ? 'all' : row.axis);
                    onFocusZone('materials');
                  }}
                  className={`gsc-row-glide w-full flex items-center gap-2.5 rounded-[5px] px-1.5 py-1 text-left cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--cf-orange-soft)]'
                      : 'hover:bg-[var(--gsc-surface-muted)]/75'
                  }`}
                >
                  <span
                    className={`w-20 text-[12px] shrink-0 truncate ${
                      isSelected
                        ? 'font-semibold text-[var(--cf-orange)]'
                        : 'text-[var(--gsc-ink-secondary)]'
                    }`}
                  >
                    {row.label}
                  </span>
                  <div className="flex-1 h-2 rounded-[3px] bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border)] overflow-hidden">
                    <div
                      className="h-full rounded-[2px] transition-[width,background-color] duration-[480ms] [transition-timing-function:var(--ease-glide-lag)]"
                      style={{
                        width: `${row.count > 0 ? Math.max(8, row.pct) : 0}%`,
                        backgroundColor: isSelected
                          ? 'var(--cf-orange)'
                          : 'var(--cf-blue)',
                      }}
                    />
                  </div>
                  <span className="w-8 text-right text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)] shrink-0">
                    {row.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 资产存储轨道构成 */}
          <div className="pt-2.5 border-t border-[var(--gsc-border)] grid grid-cols-2 gap-1.5">
            {analytics.trackRows.map((track) => {
              const isClickable = Boolean(track.filterKey);
              const isSelected =
                track.filterKey !== undefined && activeTrackFilter === track.filterKey;
              return (
                <button
                  key={track.id}
                  type="button"
                  disabled={!isClickable}
                  onClick={() => {
                    if (!track.filterKey) return;
                    onSelectTrackFilter(isSelected ? 'all' : track.filterKey);
                    onFocusZone('materials');
                  }}
                  className={`flex items-center justify-between rounded-[5px] border px-2 py-1 text-[11.5px] transition-colors duration-75 ${
                    isSelected
                      ? 'border-[var(--cf-orange)] bg-[var(--cf-orange-soft)] text-[var(--gsc-ink-primary)] font-medium'
                      : 'border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/55 text-[var(--gsc-ink-secondary)]'
                  } ${
                    isClickable
                      ? 'hover:border-[var(--gsc-border-strong)] cursor-pointer'
                      : 'cursor-default'
                  }`}
                >
                  <span className="truncate">{track.label}</span>
                  <span className="font-mono-tabular text-[var(--gsc-ink-primary)] font-medium ml-1.5">
                    {track.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 4C: 项目完整度与外部来源健康 */}
        <div className="cf-card p-5 flex flex-col justify-between gap-3.5 min-w-0 overflow-hidden">
          <div className="flex items-baseline justify-between gap-2 min-w-0">
            <div className="min-w-0">
              <h2 className="text-[14px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                {L({
                  'zh-CN': 'Cluster 问题完整度 & 同步源',
                  'zh-TW': 'Cluster 問題完整度 & 同步源',
                  'en-US': 'Cluster Readiness & Sources',
                })}
              </h2>
              <p className="text-[11.5px] text-[var(--gsc-ink-muted)] truncate">
                {L({
                  'zh-CN': '点击 Cluster 直接展开抽屉补齐证据',
                  'zh-TW': '點擊 Cluster 直接展開抽屜補齊證據',
                  'en-US': 'Click a Cluster to inspect & attach evidence',
                })}
              </p>
            </div>
            <span className="text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)] whitespace-nowrap shrink-0">
              {analytics.answeredQuestions}/{analytics.totalQuestions}{' '}
              {L({ 'zh-CN': '已答', 'zh-TW': '已答', 'en-US': 'answered' })}
            </span>
          </div>

          {analytics.clusterReadiness.length === 0 ? (
            <div className="py-4 text-center text-[12px] text-[var(--gsc-ink-muted)]">
              {L({
                'zh-CN': '暂无推进中的 Cluster。',
                'zh-TW': '暫無推進中的 Cluster。',
                'en-US': 'No active Clusters yet.',
              })}
            </div>
          ) : (
            <div className="space-y-2">
              {analytics.clusterReadiness.slice(0, 3).map((row) => (
                <button
                  key={row.cluster.id}
                  type="button"
                  onClick={() => onOpenCluster(row.cluster.id)}
                  className="gsc-row-glide w-full space-y-1 rounded-[5px] px-1.5 py-1 text-left hover:bg-[var(--gsc-surface-muted)]/75 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2 text-[12px]">
                    <span className="flex items-center gap-1.5 min-w-0 font-medium text-[var(--gsc-ink-primary)]">
                      <ClusterSymbol symbol={row.cluster.symbol} size={13} />
                      <span className="truncate">{row.cluster.name}</span>
                    </span>
                    <span className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)] shrink-0">
                      {row.totalQuestions > 0
                        ? `${row.answeredCount}/${row.totalQuestions}`
                        : L({
                            'zh-CN': `${row.itemCount} 份`,
                            'zh-TW': `${row.itemCount} 份`,
                            'en-US': `${row.itemCount} items`,
                          })}
                    </span>
                  </div>
                  <CoverageMeter
                    value={row.totalQuestions > 0 ? row.answeredCount : row.itemCount}
                    max={row.totalQuestions > 0 ? row.totalQuestions : Math.max(1, row.itemCount)}
                    accent={row.unansweredCount > 0 ? 'orange' : 'emerald'}
                  />
                </button>
              ))}
            </div>
          )}

          {/* 外部接入源实时健康状态 */}
          <div className="pt-2.5 border-t border-[var(--gsc-border)] space-y-1.5">
            {store.syncSources.slice(0, 3).map((src) => {
              const isStale = src.status === 'stale';
              const isSyncing = src.status === 'syncing';
              return (
                <div
                  key={src.id}
                  className="flex items-center justify-between gap-2 text-[11.5px]"
                >
                  <div className="min-w-0 flex items-center gap-1.5">
                    <span className="truncate text-[var(--gsc-ink-secondary)]">
                      {src.name}
                    </span>
                    <span className="text-[var(--gsc-ink-muted)] font-mono-tabular shrink-0">
                      · {formatRelativeTime(src.lastSyncedAt, language)}
                    </span>
                  </div>
                  {isStale ? (
                    <button
                      type="button"
                      onClick={() => {
                        gscActions.syncSourceNow(src.id);
                        emitTactileToast(
                          L({
                            'zh-CN': `已触发同步「${src.name}」`,
                            'zh-TW': `已觸發同步「${src.name}」`,
                            'en-US': `Triggered sync for "${src.name}"`,
                          }),
                          'info'
                        );
                      }}
                      className="cf-keycap inline-flex items-center gap-1 font-medium text-[var(--cf-orange)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RefreshCw className="h-3 w-3" strokeWidth={1.7} />
                      <span>
                        {L({
                          'zh-CN': '立即同步',
                          'zh-TW': '立即同步',
                          'en-US': 'Sync now',
                        })}
                      </span>
                    </button>
                  ) : (
                    <span
                      className={`whitespace-nowrap shrink-0 ${
                        isSyncing
                          ? 'text-[var(--cf-blue)]'
                          : 'text-[var(--gsc-emerald)]'
                      }`}
                    >
                      {isSyncing
                        ? L({ 'zh-CN': '同步中…', 'zh-TW': '同步中…', 'en-US': 'Syncing…' })
                        : L({ 'zh-CN': '已同步', 'zh-TW': '已同步', 'en-US': 'Synced' })}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 4D: 数据到行动桥接条 */}
      <div className="cf-panel px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-[12px]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <span className="font-medium text-[var(--gsc-ink-primary)]">
            {L({
              'zh-CN': '当前待关注信号：',
              'zh-TW': '目前待關注訊號：',
              'en-US': 'Attention Signals:',
            })}
          </span>
          {analytics.bridgeSignals.length === 0 ? (
            <span className="text-[var(--gsc-ink-muted)]">
              {L({
                'zh-CN': '工作台结构完整，暂无核心缺口或待刷新外部源。',
                'zh-TW': '工作台結構完整，暫無核心缺口或待刷新外部源。',
                'en-US': 'Workspace is well-aligned with no open gaps or stale sources.',
              })}
            </span>
          ) : (
            analytics.bridgeSignals.map((sig, idx) => (
              <span key={sig.id} className="inline-flex items-center gap-1.5">
                {idx > 0 && (
                  <span className="text-[var(--gsc-border-strong)] mr-2" aria-hidden="true">
                    |
                  </span>
                )}
                <span className="text-[var(--gsc-ink-secondary)]">{sig.text}</span>
                <button
                  type="button"
                  onClick={() => handleBridgeAction(sig)}
                  className="font-medium text-[var(--cf-orange)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  [{sig.actionLabel}]
                </button>
              </span>
            ))
          )}
        </div>
      </div>
    </section>
  );
};
