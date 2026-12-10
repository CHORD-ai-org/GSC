import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  GitBranch,
  Pause,
  Play,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { AutomationBuilderModal } from '../components/automations/AutomationBuilderModal';
import {
  AUTOMATION_ACCENT_BG_MAP,
  getAutomationCategoryLabels,
  renderAutomationGlyph,
} from '../components/automations/automationVisuals';
import { getLocalizedAutomationCatalog } from '../data/automations';
import { pickLang, useI18n } from '../i18n/locale';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type {
  AutomationCatalogPreset,
  AutomationCategory,
  AutomationRule,
} from '../types/gsc';
import { formatRelativeTime } from '../utils/time';
import { ActionButton, emitTactileToast } from '../components/ui/Primitives';

type CatalogFilterTab = 'all' | AutomationCategory;

export interface AutomationsPageProps {
  initialOpenCreate?: boolean;
}

export const AutomationsPage: React.FC<AutomationsPageProps> = ({
  initialOpenCreate = false,
}) => {
  const store = useGscStore();
  const { language } = useI18n();
  const L = (map: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, map);

  const categoryLabels = useMemo(
    () => getAutomationCategoryLabels(language),
    [language]
  );
  const localizedCatalog = useMemo(
    () => getLocalizedAutomationCatalog(language),
    [language]
  );
  const categoryTabs: Array<{ id: CatalogFilterTab; label: string }> = useMemo(
    () => [
      { id: 'all', label: L({ 'zh-CN': '所有的', 'zh-TW': '全部', 'en-US': 'All' }) },
      { id: 'gsc_pipeline', label: categoryLabels.gsc_pipeline },
      { id: 'news', label: categoryLabels.news },
      { id: 'research', label: categoryLabels.research },
      { id: 'productivity', label: categoryLabels.productivity },
    ],
    [categoryLabels, language]
  );

  const [searchText, setSearchText] = useState('');
  const [activeCategory, setActiveCategory] = useState<CatalogFilterTab>('all');
  const [bannerCollapsed, setBannerCollapsed] = useState(false);

  // Manage drawer & tabs
  const [manageOpen, setManageOpen] = useState(false);
  const [manageTab, setManageTab] = useState<'rules' | 'logs'>('rules');
  const [focusedRuleId, setFocusedRuleId] = useState<string | null>(null);
  const [runningRuleId, setRunningRuleId] = useState<string | null>(null);
  const [editingPromptRuleId, setEditingPromptRuleId] = useState<string | null>(null);
  const [promptDraft, setPromptDraft] = useState('');

  // Guided creation studio modal
  const [builderOpen, setBuilderOpen] = useState(initialOpenCreate);
  const [builderPreset, setBuilderPreset] =
    useState<AutomationCatalogPreset | null>(null);

  useEffect(() => {
    if (initialOpenCreate) {
      setBuilderPreset(null);
      setBuilderOpen(true);
    }
  }, [initialOpenCreate]);

  useEffect(() => {
    if (!manageOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !builderOpen) {
        setManageOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [manageOpen, builderOpen]);

  const activeCount = useMemo(
    () => store.automations.filter((a) => a.enabled).length,
    [store.automations]
  );
  const pausedCount = store.automations.length - activeCount;

  const q = searchText.trim().toLowerCase();

  const matchesSearch = (name: string, description: string) => {
    if (!q) return true;
    return (
      name.toLowerCase().includes(q) || description.toLowerCase().includes(q)
    );
  };

  const featuredPresets = useMemo(
    () =>
      localizedCatalog.filter(
        (item) => item.featured && matchesSearch(item.name, item.description)
      ),
    [localizedCatalog, q]
  );

  const categorizedSections = useMemo(() => {
    const order: AutomationCategory[] =
      activeCategory === 'all'
        ? ['gsc_pipeline', 'news', 'research', 'productivity']
        : [activeCategory];

    return order
      .map((cat) => ({
        category: cat,
        label: categoryLabels[cat],
        items: localizedCatalog.filter(
          (item) =>
            item.category === cat && matchesSearch(item.name, item.description)
        ),
      }))
      .filter((sec) => sec.items.length > 0);
  }, [activeCategory, categoryLabels, localizedCatalog, q]);

  const openCustomBuilder = (preset: AutomationCatalogPreset | null = null) => {
    setBuilderPreset(preset);
    setBuilderOpen(true);
  };

  const handleAddPreset = (preset: AutomationCatalogPreset) => {
    const existing = store.automations.find(
      (a) => a.templateId === preset.templateId
    );
    if (existing) {
      setFocusedRuleId(existing.id);
      setManageTab('rules');
      setManageOpen(true);
      return;
    }
    const created = gscActions.addAutomationFromCatalog(preset);
    emitTactileToast(
      L({
        'zh-CN': `已添加并启用「${created.name}」`,
        'zh-TW': `已新增並啟用「${created.name}」`,
        'en-US': `Added and enabled "${created.name}"`,
      }),
      'success'
    );
  };

  const handleRunNow = (rule: AutomationRule) => {
    setRunningRuleId(rule.id);
    window.setTimeout(() => {
      const result = gscActions.runAutomationNow(rule.id);
      setRunningRuleId(null);
      if (result) {
        emitTactileToast(
          L({
            'zh-CN': `「${rule.name}」试跑完成，已写入 1 条待裁决提案`,
            'zh-TW': `「${rule.name}」試跑完成，已寫入 1 條待裁決提案`,
            'en-US': `"${rule.name}" test run finished · 1 proposal queued for verdict`,
          }),
          'success'
        );
        setManageTab('logs');
        setManageOpen(true);
      }
    }, 420);
  };

  const handleCreatedFromStudio = (
    created: AutomationRule,
    runImmediately: boolean
  ) => {
    setFocusedRuleId(created.id);
    if (runImmediately) {
      emitTactileToast(
        L({
          'zh-CN': `已创建「${created.name}」，正在执行首次试跑…`,
          'zh-TW': `已建立「${created.name}」，正在執行首次試跑…`,
          'en-US': `Created "${created.name}", running first test…`,
        }),
        'info'
      );
      handleRunNow(created);
    } else {
      emitTactileToast(
        L({
          'zh-CN': `已创建并启用「${created.name}」`,
          'zh-TW': `已建立並啟用「${created.name}」`,
          'en-US': `Created and enabled "${created.name}"`,
        }),
        'success'
      );
    }
  };

  const renderPresetRow = (preset: AutomationCatalogPreset) => {
    const installed = store.automations.find(
      (a) => a.templateId === preset.templateId
    );
    return (
      <div
        key={preset.templateId}
        className="group flex items-center justify-between gap-4 rounded-[12px] px-2 py-2.5 -mx-2 hover:bg-[var(--gsc-surface-muted)]/45 transition-colors"
      >
        <button
          type="button"
          onClick={() => openCustomBuilder(preset)}
          title={L({
            'zh-CN': '基于此模板定制创建',
            'zh-TW': '基於此模板客製建立',
            'en-US': 'Customize from this template',
          })}
          className="flex items-center gap-3.5 min-w-0 flex-1 text-left cursor-pointer"
        >
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] shadow-xs ${AUTOMATION_ACCENT_BG_MAP[preset.accentColor]}`}
          >
            {renderAutomationGlyph(preset.icon, 'h-[18px] w-[18px]')}
          </div>
          <div className="min-w-0">
            <div className="text-[14px] font-bold text-[var(--gsc-ink-primary)] truncate group-hover:text-[var(--cf-orange)] transition-colors">
              {preset.name}
            </div>
            <div className="text-[12.5px] text-[var(--gsc-ink-muted)] truncate mt-0.5">
              {preset.description}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleAddPreset(preset)}
          className={`shrink-0 h-8 rounded-full px-4 text-[12.5px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
            installed
              ? 'border border-[var(--gsc-border)] bg-[var(--gsc-surface)] text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border-strong)] hover:text-[var(--gsc-ink-primary)]'
              : 'border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/60 text-[var(--gsc-ink-primary)] hover:border-[var(--cf-orange)]/60 hover:bg-[var(--cf-orange-soft)]'
          }`}
        >
          {installed
            ? installed.enabled
              ? L({ 'zh-CN': '已启用 · 管理', 'zh-TW': '已啟用 · 管理', 'en-US': 'Active · Manage' })
              : L({ 'zh-CN': '已暂停 · 管理', 'zh-TW': '已暫停 · 管理', 'en-US': 'Paused · Manage' })
            : L({ 'zh-CN': '添加', 'zh-TW': '新增', 'en-US': 'Add' })}
        </button>
      </div>
    );
  };

  const combinedTitle = useMemo(() => {
    if (store.automations.length === 0) {
      return L({
        'zh-CN': '尚未添加自动化任务',
        'zh-TW': '尚未新增自動化任務',
        'en-US': 'No automations configured yet',
      });
    }
    return store.automations
      .slice(0, 3)
      .map((a) => a.name)
      .join(' · ');
  }, [store.automations, language]);

  return (
    <div className="gsc-page-enter max-w-[1040px] mx-auto space-y-6 pb-12">
      {/* 1. Top Header + Search */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-[28px] font-bold tracking-tight text-[var(--gsc-ink-primary)]">
            {L({ 'zh-CN': '自动化', 'zh-TW': '自動化', 'en-US': 'Automations' })}
          </h1>
          <p className="text-[13px] text-[var(--gsc-ink-muted)]">
            {L({
              'zh-CN': '利用常驻代理自动巡检多源上下文与研究动态，所有结果以待裁决提案回流工作台。',
              'zh-TW': '利用常駐代理自動巡檢多源上下文與研究動態，所有結果以待裁決提案回流工作台。',
              'en-US': 'Background agents continuously scan sources and research streams, returning findings as proposals for your verdict.',
            })}
          </p>
        </div>

        <div className="relative w-full sm:w-[290px]">
          <Search
            className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-[var(--gsc-ink-muted)]"
            strokeWidth={2}
          />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder={L({ 'zh-CN': '搜索自动化', 'zh-TW': '搜尋自動化', 'en-US': 'Search automations' })}
            aria-label={L({ 'zh-CN': '搜索自动化', 'zh-TW': '搜尋自動化', 'en-US': 'Search automations' })}
            className="cf-input-well h-9 w-full rounded-full border border-[var(--gsc-border)] bg-[var(--gsc-surface)] pl-10 pr-8 text-[13px] text-[var(--gsc-ink-primary)] placeholder:text-[var(--gsc-ink-muted)] focus:outline-none focus:border-[var(--gsc-border-strong)]"
          />
          {searchText && (
            <button
              type="button"
              onClick={() => setSearchText('')}
              className="absolute right-2.5 top-2 rounded-full p-1 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
              aria-label={L({ 'zh-CN': '清空搜索', 'zh-TW': '清空搜尋', 'en-US': 'Clear search' })}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </header>

      {/* 2. Split Architectural Overview Banner */}
      {!bannerCollapsed ? (
        <section
          aria-label={L({
            'zh-CN': '常驻代理工作机制概览',
            'zh-TW': '常駐代理工作機制概覽',
            'en-US': 'Background agent overview',
          })}
          className="relative grid grid-cols-1 md:grid-cols-12 overflow-hidden rounded-[16px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] shadow-[var(--shadow-card)]"
        >
          {/* Left Schematic Visual Canvas */}
          <div
            className="md:col-span-6 relative flex flex-col justify-end p-6 sm:p-7 min-h-[210px] overflow-hidden"
            style={{
              background:
                'linear-gradient(155deg, #275176 0%, #4b7091 55%, #7b9bb6 100%)',
            }}
          >
            <div className="relative rounded-t-[12px] border border-white/25 bg-white/12 backdrop-blur-md p-4 space-y-3 translate-y-2 shadow-lg">
              {[
                {
                  icon: Zap,
                  label: L({
                    'zh-CN': '常驻代理 · 持续监听上下文',
                    'zh-TW': '常駐代理 · 持續監聽上下文',
                    'en-US': 'Resident Agent · Continuous context watch',
                  }),
                  width: 'w-[68%]',
                },
                {
                  icon: Clock,
                  label: L({
                    'zh-CN': '定时调度 · 早报与周度复盘',
                    'zh-TW': '定時排程 · 早報與週度複盤',
                    'en-US': 'Scheduled · Briefs & weekly reviews',
                  }),
                  width: 'w-[84%]',
                },
                {
                  icon: GitBranch,
                  label: L({
                    'zh-CN': '事件钩子 · 冲突检测与 PR 同步',
                    'zh-TW': '事件鉤子 · 衝突檢測與 PR 同步',
                    'en-US': 'Event Hooks · Conflict detection & PR sync',
                  }),
                  width: 'w-[56%]',
                },
              ].map((row, idx) => {
                const RowIcon = row.icon;
                return (
                  <div
                    key={idx}
                    className="flex items-center gap-3"
                    title={row.label}
                  >
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] border border-white/30 bg-white/15 text-white">
                      <RowIcon className="h-3.5 w-3.5" strokeWidth={2.1} />
                    </div>
                    <div className="flex-1 space-y-1">
                      <div
                        className={`h-2 rounded-full bg-white/75 ${row.width}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Engine Explanation & CTAs */}
          <div className="md:col-span-6 flex flex-col justify-center p-6 sm:p-8 space-y-4 bg-[var(--gsc-surface)]">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-[20px] font-bold tracking-tight text-[var(--gsc-ink-primary)] [text-wrap:balance]">
                {L({
                  'zh-CN': '用常驻代理守护共享上下文',
                  'zh-TW': '用常駐代理守護共享上下文',
                  'en-US': 'Guard shared context with resident agents',
                })}
              </h2>
              <button
                type="button"
                onClick={() => setBannerCollapsed(true)}
                className="rounded-[6px] p-1 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer shrink-0"
                title={L({ 'zh-CN': '收起概览横幅', 'zh-TW': '收起概覽橫幅', 'en-US': 'Collapse banner' })}
                aria-label={L({ 'zh-CN': '收起概览横幅', 'zh-TW': '收起概覽橫幅', 'en-US': 'Collapse banner' })}
              >
                <ChevronUp className="h-4 w-4" />
              </button>
            </div>

            <ul className="space-y-2.5 text-[13px] text-[var(--gsc-ink-secondary)] leading-relaxed">
              <li className="flex items-start gap-2.5">
                <Check
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--gsc-emerald)]"
                  strokeWidth={2.4}
                />
                <span>
                  {L({
                    'zh-CN': '定时巡检新入库材料与对话矛盾，自动沉淀研究早报或跨项目偏好线索',
                    'zh-TW': '定時巡檢新入庫材料與對話矛盾，自動沉澱研究早報或跨項目偏好線索',
                    'en-US': 'Periodically audit new materials and contradictions into concise briefs or model signals',
                  })}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--gsc-emerald)]"
                  strokeWidth={2.4}
                />
                <span>
                  {L({
                    'zh-CN': '所有产出统一生成「待裁决提案」，支持随时一键试跑与完整日志溯源',
                    'zh-TW': '所有產出統一生成「待裁決提案」，支援隨時一鍵試跑與完整日誌溯源',
                    'en-US': 'Every output arrives as a verifiable proposal with one-click test runs and execution logs',
                  })}
                </span>
              </li>
            </ul>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <ActionButton
                variant="cf-primary"
                size="md"
                onClick={() => openCustomBuilder(null)}
              >
                <Plus className="h-4 w-4" strokeWidth={2.2} />
                <span>
                  {L({
                    'zh-CN': '新建自定义自动化',
                    'zh-TW': '新增自訂自動化',
                    'en-US': 'New Custom Automation',
                  })}
                </span>
              </ActionButton>
              <ActionButton
                variant="outline"
                size="md"
                onClick={() => {
                  setManageTab('logs');
                  setManageOpen(true);
                }}
              >
                <span>
                  {L({
                    'zh-CN': `查看运行日志 (${store.automationRuns.length})`,
                    'zh-TW': `查看執行日誌 (${store.automationRuns.length})`,
                    'en-US': `Run Logs (${store.automationRuns.length})`,
                  })}
                </span>
              </ActionButton>
            </div>
          </div>
        </section>
      ) : (
        <div className="flex items-center justify-between rounded-[12px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-4 py-2.5 text-[12.5px] text-[var(--gsc-ink-secondary)]">
          <span>
            {L({
              'zh-CN': 'GSC 常驻自动化引擎 · 所有触发结果遵循「待裁决提案」写回护栏',
              'zh-TW': 'GSC 常駐自動化引擎 · 所有觸發結果遵循「待裁決提案」寫回護欄',
              'en-US': 'GSC Resident Automation Engine · All triggers route through verdict guardrails',
            })}
          </span>
          <button
            type="button"
            onClick={() => setBannerCollapsed(false)}
            className="inline-flex items-center gap-1 font-semibold text-[var(--gsc-ink-primary)] hover:text-[var(--cf-orange)] cursor-pointer"
          >
            <span>{L({ 'zh-CN': '展开引擎说明', 'zh-TW': '展開引擎說明', 'en-US': 'Show Overview' })}</span>
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 3. Category Filter Tabs */}
      <nav
        aria-label={L({ 'zh-CN': '自动化分类筛选', 'zh-TW': '自動化分類篩選', 'en-US': 'Automation categories' })}
        className="flex flex-wrap items-center gap-1.5"
      >
        {categoryTabs.map((tab) => {
          const active = activeCategory === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveCategory(tab.id)}
              className={`rounded-full px-3.5 h-8 text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-primary)] border border-[var(--gsc-border-strong)]'
                  : 'border border-transparent text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] hover:bg-[var(--gsc-surface-muted)]/45'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* 4. 「您的自动化」Active Summary Bar */}
      <section aria-label={L({ 'zh-CN': '您的自动化', 'zh-TW': '您的自動化', 'en-US': 'Your Automations' })} className="space-y-2.5">
        <h2 className="text-[13.5px] font-semibold text-[var(--gsc-ink-muted)]">
          {L({ 'zh-CN': '您的自动化', 'zh-TW': '您的自動化', 'en-US': 'Your Automations' })}
        </h2>
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-5 py-3.5 shadow-[var(--shadow-card)]">
          <div className="flex items-center gap-3.5 min-w-0 flex-1">
            <div className="flex items-center gap-1.5 shrink-0 text-[var(--gsc-ink-secondary)]">
              {store.automations.length === 0 ? (
                <Zap className="h-4 w-4 text-[var(--gsc-ink-muted)]" />
              ) : (
                store.automations.slice(0, 4).map((a) => (
                  <span
                    key={a.id}
                    title={a.name}
                    className={`flex h-7 w-7 items-center justify-center rounded-[7px] ${
                      a.enabled
                        ? AUTOMATION_ACCENT_BG_MAP[a.accentColor]
                        : 'bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-muted)]'
                    }`}
                  >
                    {renderAutomationGlyph(a.icon, 'h-3.5 w-3.5')}
                  </span>
                ))
              )}
            </div>
            <div className="min-w-0">
              <div className="text-[14.5px] font-bold text-[var(--gsc-ink-primary)] truncate">
                {combinedTitle}
              </div>
              <div className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums font-mono-tabular mt-0.5">
                {L({
                  'zh-CN': `${store.automations.length} 个自动化 · ${activeCount} 已启用 · ${pausedCount} 已暂停 · 累计执行 ${store.automationRuns.length} 次`,
                  'zh-TW': `${store.automations.length} 個自動化 · ${activeCount} 已啟用 · ${pausedCount} 已暫停 · 累計執行 ${store.automationRuns.length} 次`,
                  'en-US': `${store.automations.length} total · ${activeCount} active · ${pausedCount} paused · ${store.automationRuns.length} runs`,
                })}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {store.automations[0] && (
              <button
                type="button"
                disabled={runningRuleId === store.automations[0].id}
                onClick={() => handleRunNow(store.automations[0])}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/60 px-3.5 h-8 text-[12px] font-bold text-[var(--gsc-ink-primary)] hover:border-[var(--cf-orange)]/60 hover:bg-[var(--cf-orange-soft)] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                <Play className="h-3 w-3 text-[var(--cf-orange)]" strokeWidth={2.4} />
                <span>
                  {runningRuleId === store.automations[0].id
                    ? L({ 'zh-CN': '试跑中…', 'zh-TW': '試跑中…', 'en-US': 'Running…' })
                    : L({ 'zh-CN': '试跑首条', 'zh-TW': '試跑首條', 'en-US': 'Run First' })}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setManageTab('rules');
                setManageOpen(true);
              }}
              className="rounded-full border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-4 h-8 text-[12.5px] font-bold text-[var(--gsc-ink-primary)] hover:border-[var(--gsc-border-strong)] hover:bg-[var(--gsc-surface-muted)] transition-colors cursor-pointer whitespace-nowrap"
            >
              {L({ 'zh-CN': '管理', 'zh-TW': '管理', 'en-US': 'Manage' })}
            </button>
          </div>
        </div>
      </section>

      {/* 5. Featured Grid (when viewing 'all') */}
      {activeCategory === 'all' && (
        <section aria-label={L({ 'zh-CN': '精选自动化', 'zh-TW': '精選自動化', 'en-US': 'Featured Automations' })} className="space-y-3 pt-1">
          <h2 className="text-[13.5px] font-semibold text-[var(--gsc-ink-muted)]">
            {L({ 'zh-CN': '精选', 'zh-TW': '精選', 'en-US': 'Featured' })}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-2">
            {/* Custom Creator Entry */}
            {matchesSearch(
              L({ 'zh-CN': '自定义', 'zh-TW': '自訂', 'en-US': 'Custom' }),
              L({
                'zh-CN': '从头开始创建您自己的自动化',
                'zh-TW': '從頭開始建立您自己的自動化',
                'en-US': 'Create your own automation from scratch',
              })
            ) && (
              <div className="group flex items-center justify-between gap-4 rounded-[12px] px-2 py-2.5 -mx-2 hover:bg-[var(--gsc-surface-muted)]/45 transition-colors">
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-[var(--gsc-border-strong)] bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-primary)]">
                    <Plus className="h-4.5 w-4.5" strokeWidth={2.2} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[14px] font-bold text-[var(--gsc-ink-primary)] truncate">
                      {L({ 'zh-CN': '自定义', 'zh-TW': '自訂', 'en-US': 'Custom' })}
                    </div>
                    <div className="text-[12.5px] text-[var(--gsc-ink-muted)] truncate mt-0.5">
                      {L({
                        'zh-CN': '从头开始创建您自己的自动化',
                        'zh-TW': '從頭開始建立您自己的自動化',
                        'en-US': 'Create your own automation from scratch',
                      })}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openCustomBuilder(null)}
                  className="shrink-0 h-8 rounded-full border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/60 px-4 text-[12.5px] font-bold text-[var(--gsc-ink-primary)] hover:border-[var(--cf-orange)]/60 hover:bg-[var(--cf-orange-soft)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {L({ 'zh-CN': '创建', 'zh-TW': '建立', 'en-US': 'Create' })}
                </button>
              </div>
            )}

            {featuredPresets.map(renderPresetRow)}
          </div>
        </section>
      )}

      {/* 6. Categorized Directory Sections */}
      {categorizedSections.length === 0 ? (
        <div className="rounded-[14px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-8 text-center space-y-3">
          <p className="text-[13.5px] text-[var(--gsc-ink-muted)]">
            {L({
              'zh-CN': `没有找到匹配「${searchText}」的自动化模板。`,
              'zh-TW': `沒有找到符合「${searchText}」的自動化範本。`,
              'en-US': `No automation templates matching "${searchText}".`,
            })}
          </p>
          <ActionButton
            size="sm"
            variant="outline"
            onClick={() => {
              setSearchText('');
              setActiveCategory('all');
            }}
          >
            {L({ 'zh-CN': '重置筛选条件', 'zh-TW': '重設篩選條件', 'en-US': 'Reset Filters' })}
          </ActionButton>
        </div>
      ) : (
        categorizedSections.map((sec) => (
          <section key={sec.category} className="space-y-3 pt-2">
            <h2 className="text-[13.5px] font-semibold text-[var(--gsc-ink-muted)]">
              {sec.label}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-2">
              {sec.items.map(renderPresetRow)}
            </div>
          </section>
        ))
      )}

      {/* 7. Slide-Over Management & Run Logs Drawer */}
      {manageOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px]"
          onClick={() => setManageOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={L({
            'zh-CN': '管理自动化与运行日志',
            'zh-TW': '管理自動化與執行日誌',
            'en-US': 'Manage Automations & Run Logs',
          })}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-[520px] flex-col border-l border-[var(--gsc-border)] bg-[var(--gsc-surface)] dark:bg-[var(--gsc-canvas)] shadow-[var(--shadow-overlay)]"
          >
            <header className="flex items-center justify-between gap-3 border-b border-[var(--gsc-border)] px-5 py-4">
              <div className="space-y-0.5">
                <h2 className="text-[16px] font-bold text-[var(--gsc-ink-primary)]">
                  {L({
                    'zh-CN': '自动化管理与试跑日志',
                    'zh-TW': '自動化管理與試跑日誌',
                    'en-US': 'Automations & Run Logs',
                  })}
                </h2>
                <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                  {L({
                    'zh-CN': '配置触发频率与目标 Cluster，每次试跑均会生成可裁决提案。',
                    'zh-TW': '設定觸發頻率與目標 Cluster，每次試跑均會產生可裁決提案。',
                    'en-US': 'Configure cadence and target Cluster. Every test run generates a reviewable proposal.',
                  })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManageOpen(false)}
                className="rounded-[8px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                aria-label={L({ 'zh-CN': '关闭管理抽屉', 'zh-TW': '關閉管理抽屜', 'en-US': 'Close drawer' })}
              >
                <X className="h-4 w-4" strokeWidth={2.2} />
              </button>
            </header>

            <div className="flex items-center justify-between gap-3 border-b border-[var(--gsc-border-subtle)] px-5 py-2.5">
              <div className="inline-flex rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5">
                <button
                  type="button"
                  onClick={() => setManageTab('rules')}
                  className={`rounded-[6px] px-3 h-7 text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    manageTab === 'rules'
                      ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                      : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                  }`}
                >
                  {L({
                    'zh-CN': `我的自动化 (${store.automations.length})`,
                    'zh-TW': `我的自動化 (${store.automations.length})`,
                    'en-US': `Rules (${store.automations.length})`,
                  })}
                </button>
                <button
                  type="button"
                  onClick={() => setManageTab('logs')}
                  className={`rounded-[6px] px-3 h-7 text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    manageTab === 'logs'
                      ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                      : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                  }`}
                >
                  {L({
                    'zh-CN': `运行日志 (${store.automationRuns.length})`,
                    'zh-TW': `執行日誌 (${store.automationRuns.length})`,
                    'en-US': `Run Logs (${store.automationRuns.length})`,
                  })}
                </button>
              </div>

              <ActionButton
                size="sm"
                variant="outline"
                onClick={() => openCustomBuilder(null)}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{L({ 'zh-CN': '新建', 'zh-TW': '新建', 'en-US': 'New' })}</span>
              </ActionButton>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3.5">
              {manageTab === 'rules' ? (
                store.automations.length === 0 ? (
                  <div className="py-12 text-center space-y-3">
                    <p className="text-[13px] text-[var(--gsc-ink-muted)]">
                      {L({
                        'zh-CN': '还没有添加任何自动化任务。',
                        'zh-TW': '還沒有新增任何自動化任務。',
                        'en-US': 'No automation rules added yet.',
                      })}
                    </p>
                    <ActionButton
                      size="sm"
                      variant="cf-primary"
                      onClick={() => openCustomBuilder(null)}
                    >
                      {L({
                        'zh-CN': '立即新建一条',
                        'zh-TW': '立即建立一條',
                        'en-US': 'Create First Rule',
                      })}
                    </ActionButton>
                  </div>
                ) : (
                  store.automations.map((rule) => {
                    const isFocused = focusedRuleId === rule.id;
                    const isRunning = runningRuleId === rule.id;
                    const isEditingPrompt = editingPromptRuleId === rule.id;
                    return (
                      <div
                        key={rule.id}
                        className={`rounded-[14px] border p-4 space-y-3 transition-colors ${
                          isFocused
                            ? 'border-[var(--cf-orange)]/60 bg-[var(--gsc-surface-muted)]/35'
                            : 'border-[var(--gsc-border)] bg-[var(--gsc-surface)]/80'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <div
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] ${
                                rule.enabled
                                  ? AUTOMATION_ACCENT_BG_MAP[rule.accentColor]
                                  : 'bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-muted)]'
                              }`}
                            >
                              {renderAutomationGlyph(rule.icon, 'h-4 w-4')}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <h3 className="text-[14px] font-bold text-[var(--gsc-ink-primary)] truncate">
                                  {rule.name}
                                </h3>
                              </div>
                              <div className="text-[11.5px] text-[var(--gsc-ink-muted)] font-mono-tabular mt-0.5">
                                {rule.enabled
                                  ? L({ 'zh-CN': '已启用', 'zh-TW': '已啟用', 'en-US': 'Active' })
                                  : L({ 'zh-CN': '已暂停', 'zh-TW': '已暫停', 'en-US': 'Paused' })}{' '}
                                · {rule.scheduleLabel} ·{' '}
                                {L({
                                  'zh-CN': `执行 ${rule.runCount} 次`,
                                  'zh-TW': `執行 ${rule.runCount} 次`,
                                  'en-US': `${rule.runCount} runs`,
                                })}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                gscActions.toggleAutomation(rule.id);
                                emitTactileToast(
                                  rule.enabled
                                    ? L({
                                        'zh-CN': `已暂停「${rule.name}」`,
                                        'zh-TW': `已暫停「${rule.name}」`,
                                        'en-US': `Paused "${rule.name}"`,
                                      })
                                    : L({
                                        'zh-CN': `已启用「${rule.name}」`,
                                        'zh-TW': `已啟用「${rule.name}」`,
                                        'en-US': `Enabled "${rule.name}"`,
                                      }),
                                  'info'
                                );
                              }}
                              className={`inline-flex items-center gap-1 rounded-[7px] border px-2.5 h-7 text-[11.5px] font-semibold cursor-pointer whitespace-nowrap ${
                                rule.enabled
                                  ? 'border-[var(--gsc-emerald)]/35 bg-[var(--gsc-emerald-soft)] text-[var(--gsc-emerald)]'
                                  : 'border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-secondary)]'
                              }`}
                            >
                              {rule.enabled ? (
                                <>
                                  <Pause className="h-3 w-3" />
                                  <span>{L({ 'zh-CN': '暂停', 'zh-TW': '暫停', 'en-US': 'Pause' })}</span>
                                </>
                              ) : (
                                <>
                                  <Play className="h-3 w-3" />
                                  <span>{L({ 'zh-CN': '启用', 'zh-TW': '啟用', 'en-US': 'Enable' })}</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                gscActions.deleteAutomation(rule.id);
                                emitTactileToast(
                                  L({
                                    'zh-CN': `已移除「${rule.name}」`,
                                    'zh-TW': `已移除「${rule.name}」`,
                                    'en-US': `Removed "${rule.name}"`,
                                  }),
                                  'info'
                                );
                              }}
                              className="rounded-[7px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-crimson-soft)] hover:text-[var(--gsc-crimson)] cursor-pointer"
                              aria-label={L({
                                'zh-CN': `删除自动化 ${rule.name}`,
                                'zh-TW': `刪除自動化 ${rule.name}`,
                                'en-US': `Delete automation ${rule.name}`,
                              })}
                              title={L({ 'zh-CN': '移除自动化', 'zh-TW': '移除自動化', 'en-US': 'Remove automation' })}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Cluster Binding & Trigger Config */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[12px]">
                          <label className="space-y-1">
                            <span className="text-[11px] font-semibold text-[var(--gsc-ink-muted)]">
                              {L({
                                'zh-CN': '作用 Cluster 边界',
                                'zh-TW': '作用 Cluster 邊界',
                                'en-US': 'Target Cluster Scope',
                              })}
                            </span>
                            <select
                              value={rule.targetClusterId ?? ''}
                              onChange={(e) =>
                                gscActions.updateAutomation(rule.id, {
                                  targetClusterId: e.target.value || undefined,
                                })
                              }
                              className="w-full h-8 rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-canvas)] px-2.5 text-[12px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
                            >
                              <option value="">
                                {L({
                                  'zh-CN': '全局工作台上下文',
                                  'zh-TW': '全域工作台上下文',
                                  'en-US': 'Global Workspace Context',
                                })}
                              </option>
                              {store.clusters.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                          </label>

                          <label className="space-y-1">
                            <span className="text-[11px] font-semibold text-[var(--gsc-ink-muted)]">
                              {L({ 'zh-CN': '触发节奏', 'zh-TW': '觸發節奏', 'en-US': 'Cadence' })}
                            </span>
                            <input
                              type="text"
                              value={rule.scheduleLabel}
                              onChange={(e) =>
                                gscActions.updateAutomation(rule.id, {
                                  scheduleLabel: e.target.value,
                                })
                              }
                              className="w-full h-8 rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-canvas)] px-2.5 text-[12px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
                            />
                          </label>
                        </div>

                        {/* Editable Instruction */}
                        {isEditingPrompt ? (
                          <div className="space-y-2">
                            <textarea
                              rows={3}
                              value={promptDraft}
                              onChange={(e) => setPromptDraft(e.target.value)}
                              className="w-full rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-canvas)] p-2.5 text-[12.5px] leading-relaxed text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
                            />
                            <div className="flex items-center gap-2">
                              <ActionButton
                                size="sm"
                                variant="cf-primary"
                                onClick={() => {
                                  gscActions.updateAutomation(rule.id, {
                                    promptInstruction: promptDraft.trim(),
                                  });
                                  setEditingPromptRuleId(null);
                                  emitTactileToast(
                                    L({
                                      'zh-CN': '已更新代理指令',
                                      'zh-TW': '已更新代理指令',
                                      'en-US': 'Agent instruction updated',
                                    }),
                                    'success'
                                  );
                                }}
                              >
                                {L({ 'zh-CN': '保存指令', 'zh-TW': '儲存指令', 'en-US': 'Save Prompt' })}
                              </ActionButton>
                              <ActionButton
                                size="sm"
                                variant="ghost"
                                onClick={() => setEditingPromptRuleId(null)}
                              >
                                {L({ 'zh-CN': '取消', 'zh-TW': '取消', 'en-US': 'Cancel' })}
                              </ActionButton>
                            </div>
                          </div>
                        ) : (
                          <div className="rounded-[8px] bg-[var(--gsc-surface-muted)]/45 px-3 py-2.5 space-y-1.5">
                            <div className="flex items-center justify-between text-[11px] text-[var(--gsc-ink-muted)]">
                              <span>
                                {L({
                                  'zh-CN': '代理执行指令',
                                  'zh-TW': '代理執行指令',
                                  'en-US': 'Agent Execution Prompt',
                                })}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setPromptDraft(rule.promptInstruction);
                                  setEditingPromptRuleId(rule.id);
                                }}
                                className="inline-flex items-center gap-1 font-semibold text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                              >
                                <SlidersHorizontal className="h-3 w-3" />
                                <span>{L({ 'zh-CN': '微调', 'zh-TW': '微調', 'en-US': 'Edit' })}</span>
                              </button>
                            </div>
                            <p className="text-[12px] leading-relaxed text-[var(--gsc-ink-secondary)]">
                              {rule.promptInstruction}
                            </p>
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span className="text-[11.5px] text-[var(--gsc-ink-muted)] font-mono-tabular">
                            {rule.lastRunAt
                              ? L({
                                  'zh-CN': `最近执行 ${formatRelativeTime(rule.lastRunAt, language)}`,
                                  'zh-TW': `最近執行 ${formatRelativeTime(rule.lastRunAt, language)}`,
                                  'en-US': `Last run ${formatRelativeTime(rule.lastRunAt, language)}`,
                                })
                              : L({
                                  'zh-CN': '尚未执行过',
                                  'zh-TW': '尚未執行過',
                                  'en-US': 'Never run yet',
                                })}
                          </span>
                          <ActionButton
                            size="sm"
                            variant="cf-primary"
                            disabled={isRunning}
                            onClick={() => handleRunNow(rule)}
                          >
                            <Play className="h-3.5 w-3.5" strokeWidth={2.2} />
                            <span>
                              {isRunning
                                ? L({ 'zh-CN': '执行中…', 'zh-TW': '執行中…', 'en-US': 'Running…' })
                                : L({ 'zh-CN': '立即试跑', 'zh-TW': '立即試跑', 'en-US': 'Run Now' })}
                            </span>
                          </ActionButton>
                        </div>
                      </div>
                    );
                  })
                )
              ) : store.automationRuns.length === 0 ? (
                <div className="py-12 text-center text-[13px] text-[var(--gsc-ink-muted)]">
                  {L({
                    'zh-CN': '暂无运行历史，点击任意自动化卡片上的「立即试跑」即可观测流水线输出。',
                    'zh-TW': '暫無執行歷史，點擊任意自動化卡片上的「立即試跑」即可觀測流水線輸出。',
                    'en-US': 'No run history yet. Click "Run Now" on any automation rule to observe its pipeline output.',
                  })}
                </div>
              ) : (
                store.automationRuns.map((log) => {
                  const targetProposal = log.generatedProposalId
                    ? store.proposals.find((p) => p.id === log.generatedProposalId)
                    : undefined;
                  return (
                    <div
                      key={log.id}
                      className="rounded-[12px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/80 p-4 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[13.5px] font-bold text-[var(--gsc-ink-primary)]">
                            {log.automationName}
                          </div>
                          <div className="text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)] mt-0.5">
                            {formatRelativeTime(log.startedAt, language)} ·{' '}
                            {log.triggerMode === 'manual'
                              ? L({ 'zh-CN': '手动试跑', 'zh-TW': '手動試跑', 'en-US': 'Manual Run' })
                              : log.triggerMode === 'event'
                              ? L({ 'zh-CN': '事件触发', 'zh-TW': '事件觸發', 'en-US': 'Event Trigger' })
                              : L({ 'zh-CN': '定时巡检', 'zh-TW': '定時巡檢', 'en-US': 'Scheduled' })}
                            {log.durationMs
                              ? ` · ${(log.durationMs / 1000).toFixed(2)}s`
                              : ''}
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[var(--gsc-emerald)]">
                          <Check className="h-3.5 w-3.5" strokeWidth={2.4} />
                          <span>{L({ 'zh-CN': '已完成', 'zh-TW': '已完成', 'en-US': 'Completed' })}</span>
                        </span>
                      </div>

                      <p className="text-[12.5px] leading-relaxed text-[var(--gsc-ink-secondary)]">
                        {log.summary}
                      </p>

                      {log.steps.length > 0 && (
                        <ul className="space-y-1 border-t border-[var(--gsc-border-subtle)] pt-2 text-[11.5px] text-[var(--gsc-ink-muted)] font-mono-tabular">
                          {log.steps.map((st, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <span className="text-[var(--cf-blue)]">
                                0{idx + 1}
                              </span>
                              <span>{st}</span>
                            </li>
                          ))}
                        </ul>
                      )}

                      {log.generatedProposalTitle && (
                        <div className="flex items-center justify-between gap-2 rounded-[8px] bg-[var(--gsc-tau-soft)]/50 px-3 py-2 text-[12px]">
                          <span className="truncate font-semibold text-[var(--gsc-ink-primary)]">
                            {L({
                              'zh-CN': `产出提案：${log.generatedProposalTitle}`,
                              'zh-TW': `產出提案：${log.generatedProposalTitle}`,
                              'en-US': `Proposal: ${log.generatedProposalTitle}`,
                            })}
                            {targetProposal
                              ? L({
                                  'zh-CN': `（${
                                    targetProposal.status === 'pending'
                                      ? '待裁决'
                                      : targetProposal.status === 'accepted'
                                      ? '已采用'
                                      : '已不用'
                                  }）`,
                                  'zh-TW': `（${
                                    targetProposal.status === 'pending'
                                      ? '待裁決'
                                      : targetProposal.status === 'accepted'
                                      ? '已採用'
                                      : '已不用'
                                  }）`,
                                  'en-US': ` (${
                                    targetProposal.status === 'pending'
                                      ? 'Pending'
                                      : targetProposal.status === 'accepted'
                                      ? 'Accepted'
                                      : 'Dismissed'
                                  })`,
                                })
                              : ''}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setManageOpen(false);
                              navigate(
                                log.targetClusterId
                                  ? `/clusters/${log.targetClusterId}`
                                  : '/overview'
                              );
                            }}
                            className="inline-flex items-center gap-1 font-bold text-[var(--gsc-tau)] hover:underline shrink-0 cursor-pointer"
                          >
                            <span>{L({ 'zh-CN': '去裁决', 'zh-TW': '去裁決', 'en-US': 'Review' })}</span>
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        </div>
      )}

      {/* 8. Guided 3-Step Automation Creation Studio */}
      <AutomationBuilderModal
        open={builderOpen}
        onClose={() => setBuilderOpen(false)}
        initialPreset={builderPreset}
        onCreated={handleCreatedFromStudio}
      />
    </div>
  );
};
