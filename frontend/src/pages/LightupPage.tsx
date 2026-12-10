import React, { useMemo, useState } from 'react';
import { Check, Plus, Search, X } from 'lucide-react';
import { CfCornerTicks } from '../components/brand/CloudflareArt';
import { ActionButton, EmptyState } from '../components/ui/Primitives';
import { TypeIcon, getAxisLabel, getKindLabel } from '../components/ui/TypeIcon';
import { pickLang, useI18n } from '../i18n/locale';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type { AxisType } from '../types/gsc';

const AXES: AxisType[] = ['信息', '轨迹', '方向', '立场'];

interface LightupPageProps {
  embedded?: boolean;
}

export const LightupPage: React.FC<LightupPageProps> = ({ embedded = false }) => {
  const store = useGscStore();
  const { language } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) => pickLang(language, m);
  const currentUser = store.users.find((u) => u.id === store.loggedInUserId) ?? store.users[0];

  const [search, setSearch] = useState('');
  const [unclusteredFirst, setUnclusteredFirst] = useState(true);

  const candidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = store.items
      .filter((i) => i.category === 'raw' && i.storageMode !== 'ephemeral_pending_purge')
      .filter((i) => {
        if (!q) return true;
        return (
          i.title.toLowerCase().includes(q) ||
          i.summary.toLowerCase().includes(q) ||
          i.sourceName.toLowerCase().includes(q)
        );
      });
    return [...list].sort((a, b) => {
      if (unclusteredFirst) {
        const aUn = a.clusterIds.length === 0 ? 0 : 1;
        const bUn = b.clusterIds.length === 0 ? 0 : 1;
        if (aUn !== bUn) return aUn - bUn;
      }
      return b.lastTouchedAt.localeCompare(a.lastTouchedAt);
    });
  }, [store.items, search, unclusteredFirst]);

  const [selectedItemId, setSelectedItemId] = useState<string>(candidates[0]?.id ?? '');
  const selectedItem = candidates.find((i) => i.id === selectedItemId) ?? candidates[0];

  const [customTitle, setCustomTitle] = useState<string>(selectedItem?.title ?? '');
  const [selectedAxis, setSelectedAxis] = useState<AxisType>(selectedItem?.axis ?? '信息');
  const [targetClusterId, setTargetClusterId] = useState<string>(
    store.clusters[0]?.id ?? ''
  );
  const [completedBanner, setCompletedBanner] = useState(false);

  // 内联新建项目
  const [creatingCluster, setCreatingCluster] = useState(false);
  const [newClusterName, setNewClusterName] = useState('');

  const targetCluster = store.clusters.find((c) => c.id === targetClusterId) ?? store.clusters[0];

  if (
    store.items.filter((i) => i.category === 'raw' && i.storageMode !== 'ephemeral_pending_purge')
      .length === 0 ||
    store.clusters.length === 0
  ) {
    return (
      <div className={embedded ? 'max-w-[960px]' : 'gsc-page-enter max-w-[960px]'}>
        {!embedded && (
          <h1 className="text-[28px] font-semibold tracking-tight mb-6">
            {L({ 'zh-CN': '手动点亮', 'zh-TW': '手動點亮', 'en-US': 'Manual Lightup' })}
          </h1>
        )}
        <EmptyState
          description={L({
            'zh-CN': '需要至少一条材料与一个 Cluster 才能执行手动归类。',
            'zh-TW': '需要至少一條材料與一個 Cluster 才能執行手動歸類。',
            'en-US': 'At least one material and one Cluster are required for manual assignment.',
          })}
          actionLabel={L({ 'zh-CN': '前往 Cluster 列表', 'zh-TW': '前往 Cluster 列表', 'en-US': 'Go to Clusters' })}
          onAction={() => navigate('/clusters')}
        />
      </div>
    );
  }

  const handleSelectItem = (id: string) => {
    setSelectedItemId(id);
    const found = candidates.find((i) => i.id === id);
    if (found) {
      setCustomTitle(found.title);
      setSelectedAxis(found.axis ?? '信息');
    }
    setCompletedBanner(false);
  };

  const handleCreateInlineCluster = async () => {
    const clean = newClusterName.trim();
    if (!clean) return;
    /* FI-2e：失败返回 null，错误已上报；此时不要清空输入、不要让用户以为建成了 */
    const created = await gscActions.createCluster(clean, '', { withTemplateQuestions: true });
    if (!created) return;
    setTargetClusterId(created.id);
    setNewClusterName('');
    setCreatingCluster(false);
    setCompletedBanner(false);
  };

  const handleApply = () => {
    if (!selectedItem || !targetCluster) return;
    gscActions.lightupItem(selectedItem.id, customTitle, targetCluster.id, selectedAxis);
    setCompletedBanner(true);
  };

  const previousClusters = (selectedItem?.clusterIds ?? [])
    .map((cid) => store.clusters.find((c) => c.id === cid)?.name)
    .filter(Boolean) as string[];

  return (
    <div className={`${embedded ? '' : 'gsc-page-enter '}max-w-[1100px] space-y-6`}>
      {!embedded && (
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight">
            {L({ 'zh-CN': '手动点亮', 'zh-TW': '手動點亮', 'en-US': 'Manual Lightup' })}
          </h1>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="space-y-6">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[13px] font-semibold">
                {L({
                  'zh-CN': `1 · 选中条目（全部 ${candidates.length} 条）`,
                  'zh-TW': `1 · 選中條目（全部 ${candidates.length} 條）`,
                  'en-US': `1 · Select item (${candidates.length} total)`,
                })}
              </div>
              <label className="inline-flex items-center gap-1.5 text-[12px] text-[var(--gsc-ink-secondary)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={unclusteredFirst}
                  onChange={(e) => setUnclusteredFirst(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--cf-orange)] cursor-pointer"
                />
                <span>
                  {L({
                    'zh-CN': '未归组材料优先',
                    'zh-TW': '未歸組材料優先',
                    'en-US': 'Unassigned first',
                  })}
                </span>
              </label>
            </div>

            <div className="relative">
              <Search
                className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)] absolute left-3 top-2.5 pointer-events-none"
                strokeWidth={1.5}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={L({
                  'zh-CN': '筛选待点亮的材料标题或来源…',
                  'zh-TW': '篩選待點亮的材料標題或來源…',
                  'en-US': 'Filter candidate title or source…',
                })}
                className="cf-input-well w-full h-8 pl-8 pr-7 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-2 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                  aria-label={L({ 'zh-CN': '清空材料搜索', 'zh-TW': '清空材料搜尋', 'en-US': 'Clear material search' })}
                >
                  <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                </button>
              )}
            </div>

            <div className="cf-card max-h-[260px] overflow-y-auto p-2 space-y-1">
              {candidates.length === 0 ? (
                <div className="py-6 text-center text-[12px] text-[var(--gsc-ink-muted)]">
                  {L({
                    'zh-CN': '没有匹配的材料，请调整搜索关键词。',
                    'zh-TW': '沒有符合的材料，請調整搜尋關鍵詞。',
                    'en-US': 'No matching materials. Try another search keyword.',
                  })}
                </div>
              ) : (
                candidates.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectItem(item.id)}
                    className={`flex w-full items-center justify-between gap-2.5 rounded-[6px] border px-3 h-10 text-left text-[13px] transition-all duration-75 cursor-pointer ${
                      selectedItem?.id === item.id
                        ? 'bg-[var(--gsc-surface-muted)] border-[var(--cf-orange)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                        : 'border-transparent text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)]/70'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <TypeIcon kind={item.kind} size={14} className="shrink-0" />
                      <span className="truncate">{item.title}</span>
                    </span>
                    <span className="shrink-0 text-[11px] tabular-nums text-[var(--gsc-ink-muted)]">
                      {item.clusterIds.length === 0
                        ? L({ 'zh-CN': '未归组', 'zh-TW': '未歸組', 'en-US': 'Unassigned' })
                        : L({
                            'zh-CN': `已归 ${item.clusterIds.length} 项`,
                            'zh-TW': `已歸 ${item.clusterIds.length} 項`,
                            'en-US': `In ${item.clusterIds.length}`,
                          })}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="space-y-3">
            <div className="space-y-2">
              <label htmlFor="lightup-title" className="block text-[13px] font-semibold">
                {L({
                  'zh-CN': '2 · 输入名称与标定四轴',
                  'zh-TW': '2 · 輸入名稱與標定四軸',
                  'en-US': '2 · Name & calibrate axis',
                })}
              </label>
              <input
                id="lightup-title"
                type="text"
                value={customTitle}
                onChange={(e) => {
                  setCustomTitle(e.target.value);
                  setCompletedBanner(false);
                }}
                className="cf-input-well w-full h-10 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] text-[14px] focus:outline-none focus:border-[var(--cf-orange)]"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[12px] text-[var(--gsc-ink-muted)]">
                {L({ 'zh-CN': '四轴归属：', 'zh-TW': '四軸歸屬：', 'en-US': 'Axis:' })}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {AXES.map((ax) => (
                  <button
                    key={ax}
                    type="button"
                    onClick={() => {
                      setSelectedAxis(ax);
                      setCompletedBanner(false);
                    }}
                    className={`px-3 h-8 rounded-[6px] border text-[12px] cursor-pointer transition-all duration-75 ${
                      selectedAxis === ax
                        ? 'bg-[var(--cf-orange-soft)] border-[var(--cf-orange)] text-[var(--gsc-ink-primary)] font-medium shadow-[var(--shadow-btn-secondary)]'
                        : 'bg-[var(--gsc-surface)] border-[var(--gsc-border)] text-[var(--gsc-ink-secondary)] shadow-[var(--shadow-btn-secondary)] hover:text-[var(--gsc-ink-primary)]'
                    }`}
                  >
                    {getAxisLabel(ax, language)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="text-[13px] font-semibold">
                {L({ 'zh-CN': '3 · 确认归类', 'zh-TW': '3 · 確認歸類', 'en-US': '3 · Confirm Cluster' })}
              </div>
              <button
                type="button"
                onClick={() => setCreatingCluster((v) => !v)}
                className="inline-flex items-center gap-1 text-[12px] text-[var(--cf-blue)] hover:underline cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>{L({ 'zh-CN': '新建 Cluster', 'zh-TW': '新建 Cluster', 'en-US': 'New Cluster' })}</span>
              </button>
            </div>

            {creatingCluster && (
              <div className="cf-card flex items-center gap-2 p-2.5">
                <input
                  type="text"
                  value={newClusterName}
                  onChange={(e) => setNewClusterName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleCreateInlineCluster();
                    }
                  }}
                  placeholder={L({
                    'zh-CN': '输入新 Cluster 名称…',
                    'zh-TW': '輸入新 Cluster 名稱…',
                    'en-US': 'Enter new Cluster name…',
                  })}
                  className="cf-input-well flex-1 h-8 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[13px] focus:outline-none focus:border-[var(--cf-orange)]"
                />
                <ActionButton
                  size="sm"
                  variant="cf-primary"
                  disabled={!newClusterName.trim()}
                  onClick={handleCreateInlineCluster}
                >
                  {L({ 'zh-CN': '创建并选中', 'zh-TW': '建立並選中', 'en-US': 'Create & select' })}
                </ActionButton>
                <ActionButton
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setCreatingCluster(false);
                    setNewClusterName('');
                  }}
                >
                  {L({ 'zh-CN': '放弃', 'zh-TW': '放棄', 'en-US': 'Cancel' })}
                </ActionButton>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {store.clusters.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setTargetClusterId(c.id);
                    setCompletedBanner(false);
                  }}
                  className={`px-3 h-9 rounded-[6px] border text-[13px] cursor-pointer transition-all duration-75 ${
                    targetCluster?.id === c.id
                      ? 'bg-[var(--cf-orange-soft)] border-[var(--cf-orange)] text-[var(--gsc-ink-primary)] font-medium shadow-[var(--shadow-btn-secondary)]'
                      : 'bg-[var(--gsc-surface)] border-[var(--gsc-border)] text-[var(--gsc-ink-secondary)] shadow-[var(--shadow-btn-secondary)] hover:text-[var(--gsc-ink-primary)]'
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 flex items-center gap-3">
            <ActionButton
              variant="cf-primary"
              disabled={!selectedItem || !targetCluster}
              onClick={handleApply}
            >
              <Check className="h-4 w-4" strokeWidth={1.5} />
              <span>{L({ 'zh-CN': '完成点亮归类', 'zh-TW': '完成點亮歸類', 'en-US': 'Complete Lightup' })}</span>
            </ActionButton>
            {completedBanner && targetCluster && (
              <ActionButton
                variant="outline"
                onClick={() => navigate(`/clusters/${targetCluster.id}`)}
              >
                {L({
                  'zh-CN': `打开「${targetCluster.name}」查看`,
                  'zh-TW': `打開「${targetCluster.name}」查看`,
                  'en-US': `Open "${targetCluster.name}"`,
                })}
              </ActionButton>
            )}
          </div>
        </div>

        <aside className="cf-card relative p-6 space-y-5 h-fit lg:sticky lg:top-6">
          <CfCornerTicks />
          <div className="text-[12px] text-[var(--gsc-ink-muted)]">
            {L({
              'zh-CN': '实时预览 · 归类后将变成',
              'zh-TW': '即時預覽 · 歸類後將變成',
              'en-US': 'Live preview · After assignment',
            })}
          </div>

          {selectedItem && targetCluster ? (
            <div className="cf-panel p-5 space-y-4">
              <div className="flex items-center justify-between text-[12px] text-[var(--gsc-ink-muted)]">
                <span>
                  {L({
                    'zh-CN': `目标 Cluster：${targetCluster.name}`,
                    'zh-TW': `目標 Cluster：${targetCluster.name}`,
                    'en-US': `Target Cluster: ${targetCluster.name}`,
                  })}
                </span>
                <span>
                  {getKindLabel(selectedItem.kind, language)} ·{' '}
                  {L({
                    'zh-CN': `${getAxisLabel(selectedAxis, language)}轴`,
                    'zh-TW': `${getAxisLabel(selectedAxis, language)}軸`,
                    'en-US': `${getAxisLabel(selectedAxis, language)} axis`,
                  })}
                </span>
              </div>
              <div className="text-[16px] font-semibold text-[var(--gsc-ink-primary)]">
                {customTitle.trim() || selectedItem.title}
              </div>
              <p className="text-[13px] text-[var(--gsc-ink-secondary)] leading-relaxed">
                {selectedItem.summary}
              </p>

              <div className="rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-3 py-2 text-[12px] space-y-1 shadow-[var(--shadow-card)]">
                <div className="text-[var(--gsc-ink-muted)]">
                  {L({ 'zh-CN': '归属变更前：', 'zh-TW': '歸屬變更前：', 'en-US': 'Before: ' })}
                  <span className="text-[var(--gsc-ink-secondary)]">
                    {previousClusters.length > 0
                      ? previousClusters.join(language === 'en-US' ? ', ' : '、')
                      : L({
                          'zh-CN': '未归属任何 Cluster',
                          'zh-TW': '未歸屬任何 Cluster',
                          'en-US': 'Unassigned',
                        })}
                  </span>
                </div>
                <div className="text-[var(--gsc-ink-primary)] font-medium">
                  {L({ 'zh-CN': '归属变更后：', 'zh-TW': '歸屬變更後：', 'en-US': 'After: ' })}
                  {(previousClusters.includes(targetCluster.name)
                    ? previousClusters
                    : [...previousClusters, targetCluster.name]
                  ).join(language === 'en-US' ? ', ' : '、')}
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--gsc-border)] flex items-center justify-between gap-2 text-[12px] text-[var(--gsc-ink-muted)]">
                <span>
                  {L({
                    'zh-CN': `操作者：${currentUser?.name ?? 'Ceaser'}（人工确认，无待确认标记）`,
                    'zh-TW': `操作者：${currentUser?.name ?? 'Ceaser'}（人工確認，無待確認標記）`,
                    'en-US': `Operator: ${currentUser?.name ?? 'Ceaser'} (human-confirmed, no pending mark)`,
                  })}
                </span>
                <span className="tabular-nums shrink-0">
                  {(() => {
                    const nextCount = targetCluster.itemIds.includes(selectedItem.id)
                      ? targetCluster.itemIds.length
                      : targetCluster.itemIds.length + 1;
                    return L({
                      'zh-CN': `Cluster 材料将变为 ${nextCount} 份`,
                      'zh-TW': `Cluster 材料將變為 ${nextCount} 份`,
                      'en-US': `Cluster will have ${nextCount} materials`,
                    });
                  })()}
                </span>
              </div>
            </div>
          ) : (
            <div className="text-[13px] text-[var(--gsc-ink-muted)]">
              {L({
                'zh-CN': '请先从左侧选择一条待点亮的材料。',
                'zh-TW': '請先從左側選擇一條待點亮的材料。',
                'en-US': 'Select a material from the left first.',
              })}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
