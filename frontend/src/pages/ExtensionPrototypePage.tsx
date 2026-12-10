import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Lock,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  RotateCw,
  Settings,
  X,
} from 'lucide-react';
import {
  ChromeSidePanel,
  type SavedCaptureFeedback,
} from '../components/extension/ChromeSidePanel';
import { ExtensionSettingsView } from '../components/extension/ExtensionSettingsView';
import {
  FloatingSelectionPopover,
  type FloatingSelectionAnchor,
} from '../components/extension/FloatingSelectionPopover';
import { SiteFavicon } from '../components/extension/SiteFavicons';
import { GSCLogo } from '../components/brand/BrandAssets';
import {
  ActionButton,
  emitTactileToast,
  TactileToastHost,
} from '../components/ui/Primitives';
import {
  buildCustomSimulatedPage,
  matchWildcardRule,
  normalizeUrlForDedup,
  SIMULATED_WEB_PAGES,
  type SimulatedWebPage,
} from '../data/extensionPages';
import { pickLang, useI18n } from '../i18n/locale';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type { ExtensionCaptureMode } from '../types/gsc';

export const ExtensionPrototypePage: React.FC = () => {
  const store = useGscStore();
  const { language, t } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, m);
  const ext = store.extensionGateway;

  const [tabs, setTabs] = useState<SimulatedWebPage[]>(() => SIMULATED_WEB_PAGES);
  const [activeTabId, setActiveTabId] = useState<string>(SIMULATED_WEB_PAGES[0].id);
  const [addressInput, setAddressInput] = useState<string>(SIMULATED_WEB_PAGES[0].url);
  const [panelOpen, setPanelOpen] = useState(true);
  const [captureMode, setCaptureMode] = useState<ExtensionCaptureMode>(
    ext.defaultCaptureMode
  );
  const [selectedExcerpt, setSelectedExcerpt] = useState('');
  const [floatingAnchor, setFloatingAnchor] =
    useState<FloatingSelectionAnchor | null>(null);
  const [floatingSaved, setFloatingSaved] = useState(false);

  const [contextPickerOpen, setContextPickerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [autoCheckPhase, setAutoCheckPhase] = useState<'idle' | 'scanning'>('idle');
  const [captureSignalCount, setCaptureSignalCount] = useState(0);
  const [lastSavedFeedback, setLastSavedFeedback] =
    useState<SavedCaptureFeedback | null>(null);

  const articleRef = useRef<HTMLDivElement>(null);
  const viewportScrollRef = useRef<HTMLDivElement>(null);
  const noteInputRef = useRef<HTMLInputElement>(null);
  const contextSearchInputRef = useRef<HTMLInputElement>(null);
  const captureHandlerRef = useRef<(force?: boolean) => void>(() => {});
  const lastAutoTriggeredKeyRef = useRef<string>('');
  const floatingTimerRef = useRef<number | null>(null);
  const savedFeedbackTimerRef = useRef<number | null>(null);

  const activePage = useMemo(
    () => tabs.find((t) => t.id === activeTabId) ?? tabs[0],
    [tabs, activeTabId]
  );

  const activeContextLabel = useMemo(() => {
    if (ext.lastUncategorized || ext.lastContextIds.length === 0) {
      return pickLang(language, {
        'zh-CN': '未归档草稿',
        'zh-TW': '未歸檔草稿',
        'en-US': 'Uncategorized Drafts',
      });
    }
    const first = store.clusters.find((c) => c.id === ext.lastContextIds[0]);
    return first ? first.name : 'GSC';
  }, [ext.lastUncategorized, ext.lastContextIds, store.clusters, language]);

  const notifyCaptureSuccess = useCallback((feedback: SavedCaptureFeedback) => {
    setLastSavedFeedback(feedback);
    setCaptureSignalCount((c) => c + 1);
    if (savedFeedbackTimerRef.current) {
      window.clearTimeout(savedFeedbackTimerRef.current);
    }
    savedFeedbackTimerRef.current = window.setTimeout(() => {
      setLastSavedFeedback(null);
    }, 5500);
  }, []);

  const clearSelectionState = useCallback(() => {
    setSelectedExcerpt('');
    setFloatingAnchor(null);
    setFloatingSaved(false);
    if (window.getSelection) {
      window.getSelection()?.removeAllRanges();
    }
  }, []);

  // 切换标签页时同步地址栏、退出设置页并清理残留选区
  const handleSelectTab = (tab: SimulatedWebPage) => {
    setActiveTabId(tab.id);
    setAddressInput(tab.url);
    setSettingsOpen(false);
    clearSelectionState();
  };

  // 监听正文划词选区并精确测量 Range 坐标定位 Liquid Glass 悬浮条
  const handleArticleMouseUp = () => {
    const sel = window.getSelection();
    const text = sel?.toString().trim() ?? '';
    if (!sel || sel.rangeCount === 0 || text.length < 6) {
      setFloatingAnchor(null);
      return;
    }

    const range = sel.getRangeAt(0);
    if (
      articleRef.current &&
      !articleRef.current.contains(range.commonAncestorContainer)
    ) {
      return;
    }

    setSelectedExcerpt(text);
    setCaptureMode('selection');
    setFloatingSaved(false);

    if (!ext.floatingPopoverEnabled) {
      setFloatingAnchor(null);
      return;
    }

    const rect = range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;

    const maxX = Math.max(200, (panelOpen ? window.innerWidth - 410 : window.innerWidth) - 160);
    const clampedX = Math.max(150, Math.min(rect.left + rect.width / 2, maxX));
    const topY = rect.top > 120 ? rect.top - 48 : rect.bottom + 10;

    setFloatingAnchor({ x: clampedX, y: topY, text });
  };

  const handleRequestSampleExcerpt = () => {
    const sample = activePage.highlightSample;
    setSelectedExcerpt(sample);
    setCaptureMode('selection');
    if (!ext.floatingPopoverEnabled) {
      setFloatingAnchor(null);
      emitTactileToast(
        L({
          'zh-CN': '已将示范摘录送入右侧 Selection 捕获区',
          'zh-TW': '已將示範摘錄送入右側 Selection 捕獲區',
          'en-US': 'Loaded sample excerpt into the Selection capture area',
        }),
        'info'
      );
      return;
    }
    const articleRect = articleRef.current?.getBoundingClientRect();
    if (articleRect) {
      setFloatingSaved(false);
      setFloatingAnchor({
        x: Math.max(180, articleRect.left + articleRect.width * 0.45),
        y: Math.max(150, articleRect.top + 190),
        text: sample,
      });
    }
  };

  // 网页内悬浮条：直接一键摘录（即使 Side Panel 收起也能直接写入）
  const handleFloatingQuickSave = () => {
    if (!floatingAnchor) return;
    const res = gscActions.captureFromExtension({
      title: activePage.title,
      url: activePage.url,
      domain: activePage.domain,
      mode: 'selection',
      content: activePage.paragraphs.join('\n\n'),
      excerpt: floatingAnchor.text,
      contextIds: ext.lastUncategorized ? [] : ext.lastContextIds,
      uncategorized: ext.lastUncategorized,
      isAuto: false,
      forceSaveDuplicate: true,
    });

    setFloatingSaved(true);
    notifyCaptureSuccess({
      recordId: res.record.id,
      itemId: res.item?.id,
      url: activePage.url,
      label:
        res.status === 'queued_offline'
          ? L({
              'zh-CN': '选区已暂存离线队列',
              'zh-TW': '選區已暫存離線佇列',
              'en-US': 'Selection queued offline',
            })
          : L({
              'zh-CN': '划词摘录已写入 GSC',
              'zh-TW': '劃詞摘錄已寫入 GSC',
              'en-US': 'Excerpt clipped to GSC',
            }),
      timestamp: Date.now(),
    });

    if (floatingTimerRef.current) window.clearTimeout(floatingTimerRef.current);
    floatingTimerRef.current = window.setTimeout(() => {
      clearSelectionState();
    }, 1150);
  };

  // 网页内悬浮条：送入 Side Panel 并聚焦备注输入
  const handleFloatingSendToPanel = () => {
    if (!floatingAnchor) return;
    setSelectedExcerpt(floatingAnchor.text);
    setCaptureMode('selection');
    setPanelOpen(true);
    setFloatingAnchor(null);
    window.setTimeout(() => {
      noteInputRef.current?.focus();
    }, 140);
  };

  // Auto Mode 规则匹配自动捕获
  useEffect(() => {
    const isPaused = Boolean(
      ext.autoPausedUntilMs && ext.autoPausedUntilMs > Date.now()
    );
    if (!ext.autoModeEnabled || isPaused || ext.connectionStatus !== 'connected') {
      setAutoCheckPhase('idle');
      return;
    }

    const excluded = ext.excludedDomains.some((d) => {
      const clean = d.toLowerCase();
      return (
        activePage.domain.toLowerCase() === clean ||
        activePage.domain.toLowerCase().endsWith(`.${clean}`)
      );
    });
    if (excluded) {
      setAutoCheckPhase('idle');
      return;
    }

    const matchedRule = ext.autoRules.find(
      (r) =>
        r.enabled &&
        matchWildcardRule(activePage.domain, activePage.url, r.pattern)
    );
    if (!matchedRule) {
      setAutoCheckPhase('idle');
      return;
    }

    const triggerKey = `${activePage.id}:${normalizeUrlForDedup(activePage.url)}`;
    if (lastAutoTriggeredKeyRef.current === triggerKey) {
      return;
    }

    setAutoCheckPhase('scanning');
    const timer = window.setTimeout(() => {
      setAutoCheckPhase('idle');
      lastAutoTriggeredKeyRef.current = triggerKey;

      const res = gscActions.captureFromExtension({
        title: activePage.title,
        url: activePage.url,
        domain: activePage.domain,
        mode: 'page',
        content: activePage.paragraphs.join('\n\n'),
        contextIds: ext.lastUncategorized ? [] : ext.lastContextIds,
        uncategorized: ext.lastUncategorized,
        isAuto: true,
      });

      if (res.status === 'dedup_skipped') {
        emitTactileToast(
          pickLang(language, {
            'zh-CN': 'Auto Mode：主库已存在同源内容，已自动去重跳过',
            'zh-TW': 'Auto Mode：主庫已存在同源內容，已自動去重跳過',
            'en-US': 'Auto Mode: Duplicate source already in library, skipped',
          }),
          'info'
        );
      } else if (res.status === 'saved') {
        notifyCaptureSuccess({
          recordId: res.record.id,
          itemId: res.item?.id,
          url: activePage.url,
          label: pickLang(language, {
            'zh-CN': `Auto Mode 已自动收录 ${activePage.domain}`,
            'zh-TW': `Auto Mode 已自動收錄 ${activePage.domain}`,
            'en-US': `Auto Mode captured ${activePage.domain}`,
          }),
          timestamp: Date.now(),
        });
      }
    }, 450);

    return () => window.clearTimeout(timer);
  }, [
    activePage,
    ext.autoModeEnabled,
    ext.autoPausedUntilMs,
    ext.autoRules,
    ext.connectionStatus,
    ext.excludedDomains,
    ext.lastContextIds,
    ext.lastUncategorized,
    language,
    notifyCaptureSuccess,
  ]);

  // 全局快捷键工作流总线：1/2/3 切模式、⌘K 搜 Context、⌘⏎ 捕获、⌘. 开关面板、Esc 逐层收起
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInputFocused =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key === '.') {
        e.preventDefault();
        setPanelOpen((prev) => !prev);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPanelOpen(true);
        setSettingsOpen(false);
        setShortcutsOpen(false);
        setContextPickerOpen(true);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        if (!panelOpen) setPanelOpen(true);
        captureHandlerRef.current(false);
        return;
      }

      if (e.key === 'Escape') {
        if (shortcutsOpen) {
          setShortcutsOpen(false);
        } else if (settingsOpen) {
          setSettingsOpen(false);
        } else if (contextPickerOpen) {
          setContextPickerOpen(false);
        } else if (floatingAnchor) {
          clearSelectionState();
        }
        return;
      }

      if (!isInputFocused && !e.metaKey && !e.ctrlKey && !e.altKey) {
        if (e.key === '1') {
          setCaptureMode('page');
        } else if (e.key === '2') {
          setCaptureMode('selection');
        } else if (e.key === '3') {
          setCaptureMode('link');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    clearSelectionState,
    contextPickerOpen,
    floatingAnchor,
    panelOpen,
    settingsOpen,
    shortcutsOpen,
  ]);

  // 滚动画布时收起悬浮划词条以免错位
  useEffect(() => {
    const el = viewportScrollRef.current;
    if (!el) return;
    const onScroll = () => {
      if (floatingAnchor && !floatingSaved) {
        setFloatingAnchor(null);
      }
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [floatingAnchor, floatingSaved]);

  const handleNavigateCustomUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = addressInput.trim();
    if (!raw) return;
    const norm = normalizeUrlForDedup(raw);
    const existing = tabs.find((t) => normalizeUrlForDedup(t.url) === norm);
    if (existing) {
      handleSelectTab(existing);
      return;
    }
    const created = buildCustomSimulatedPage(raw);
    setTabs((prev) => [...prev, created]);
    handleSelectTab(created);
  };

  const handleNewBlankTestTab = () => {
    const sampleUrl = `https://github.com/context-lab/rfc-${tabs.length + 1}`;
    const created = buildCustomSimulatedPage(sampleUrl);
    setTabs((prev) => [...prev, created]);
    handleSelectTab(created);
  };

  const handleCloseCustomTab = (e: React.MouseEvent, tabId: string) => {
    e.stopPropagation();
    const nextTabs = tabs.filter((t) => t.id !== tabId);
    setTabs(nextTabs);
    if (activeTabId === tabId && nextTabs[0]) {
      handleSelectTab(nextTabs[0]);
    }
  };

  const handleReloadSimulation = () => {
    lastAutoTriggeredKeyRef.current = '';
    emitTactileToast(
      L({
        'zh-CN': '已刷新当前模拟网页视口',
        'zh-TW': '已重新整理當前模擬網頁視口',
        'en-US': 'Reloaded simulated webpage viewport',
      }),
      'info'
    );
  };

  const tabIndex = tabs.findIndex((t) => t.id === activePage.id);
  const currentNormUrl = normalizeUrlForDedup(activePage.url);
  const isCurrentPageInGsc = store.items.some(
    (item) =>
      (item.sourceUrl && normalizeUrlForDedup(item.sourceUrl) === currentNormUrl) ||
      item.title.trim().toLowerCase() === activePage.title.trim().toLowerCase()
  );

  return (
    <div className="gsc-ext-ambient flex h-screen w-full flex-col overflow-hidden bg-[var(--gsc-canvas)] text-[var(--gsc-ink-primary)]">
      {/* 严格遵守 3-Zone Top Bar Contract */}
      <header className="cf-glass-bar flex h-12 shrink-0 items-center justify-between gap-8 border-b border-[var(--gsc-border)] px-6">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="flex items-center text-[var(--gsc-ink-primary)] whitespace-nowrap shrink-0 cursor-pointer"
          aria-label={L({
            'zh-CN': 'GSC 首页',
            'zh-TW': 'GSC 首頁',
            'en-US': 'GSC Home',
          })}
        >
          <GSCLogo height={20} />
        </button>

        <nav
          aria-label={L({
            'zh-CN': '主应用快捷切换',
            'zh-TW': '主應用快捷切換',
            'en-US': 'Main workspace shortcuts',
          })}
          className="hidden md:flex items-center gap-6 text-[13px] font-medium text-[var(--gsc-ink-secondary)]"
        >
          <button
            type="button"
            onClick={() => navigate('/overview')}
            className="hover:text-[var(--gsc-ink-primary)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.nav.overview}
          </button>
          <button
            type="button"
            onClick={() => navigate('/raw')}
            className="hover:text-[var(--gsc-ink-primary)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.nav.raw}
          </button>
          <button
            type="button"
            onClick={() => navigate('/knowledge')}
            className="hover:text-[var(--gsc-ink-primary)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.nav.knowledge}
          </button>
          <button
            type="button"
            onClick={() => navigate('/clusters')}
            className="hover:text-[var(--gsc-ink-primary)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.nav.clusters}
          </button>
        </nav>

        <div className="shrink-0">
          <ActionButton
            variant="outline"
            size="sm"
            onClick={() => navigate('/overview')}
          >
            {L({
              'zh-CN': '返回 GSC 工作台',
              'zh-TW': '返回 GSC 工作台',
              'en-US': 'Back to GSC Workspace',
            })}
          </ActionButton>
        </div>
      </header>

      {/* 原型主舞台：左侧沉浸模拟浏览器 + 右侧 380px Liquid Glass Side Panel */}
      <div className="flex flex-1 min-h-0 flex-col lg:flex-row overflow-hidden">
        {/* 左侧：模拟浏览器视口 */}
        <div className="flex flex-1 min-w-0 flex-col overflow-hidden">
          {/* 玻璃感 Chrome 标签栏 */}
          <div className="flex items-center gap-2 border-b border-[var(--gsc-border-subtle)] bg-[var(--gsc-surface-muted)]/75 backdrop-blur-md px-3.5 pt-2 overflow-x-auto">
            {/* macOS 窗口微点 */}
            <div className="hidden sm:flex items-center gap-1.5 pr-2 pb-1 shrink-0" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--gsc-border-strong)]/70" />
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--gsc-border-strong)]/70" />
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--gsc-border-strong)]/70" />
            </div>

            <div className="flex items-center gap-1 min-w-0">
              {tabs.map((tab) => {
                const active = !settingsOpen && tab.id === activePage.id;
                const isPreset = SIMULATED_WEB_PAGES.some((p) => p.id === tab.id);
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleSelectTab(tab)}
                    className={`group flex h-8 max-w-[220px] items-center gap-2 rounded-t-[8px] border-t border-x px-3 text-[12px] transition-all duration-150 cursor-pointer shrink-0 ${
                      active
                        ? 'bg-[var(--gsc-surface)]/95 border-[var(--gsc-border)] font-medium text-[var(--gsc-ink-primary)] shadow-[0_-1px_4px_rgba(15,23,42,0.03)]'
                        : 'bg-transparent border-transparent text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)]/50'
                    }`}
                  >
                    <SiteFavicon domain={tab.domain} size={14} />
                    <span className="truncate">{tab.tabLabel}</span>
                    {!isPreset && (
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => handleCloseCustomTab(e, tab.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            handleCloseCustomTab(
                              e as unknown as React.MouseEvent,
                              tab.id
                            );
                          }
                        }}
                        className="rounded-[4px] p-0.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)]"
                        aria-label={L({
                          'zh-CN': `关闭标签 ${tab.tabLabel}`,
                          'zh-TW': `關閉分頁 ${tab.tabLabel}`,
                          'en-US': `Close tab ${tab.tabLabel}`,
                        })}
                      >
                        <X className="h-3 w-3" />
                      </span>
                    )}
                  </button>
                );
              })}

              {settingsOpen && (
                <div
                  className="flex h-8 max-w-[200px] items-center gap-2 rounded-t-[8px] border-t border-x border-[var(--gsc-border)] bg-[var(--gsc-surface)]/95 px-3 text-[12px] font-medium text-[var(--gsc-ink-primary)] shadow-[0_-1px_4px_rgba(15,23,42,0.03)] shrink-0"
                >
                  <Settings className="h-3.5 w-3.5 text-[var(--cf-blue)] shrink-0" />
                  <span className="truncate">
                    {L({
                      'zh-CN': 'GSC 拓展设置',
                      'zh-TW': 'GSC 擴充設定',
                      'en-US': 'GSC Extension Settings',
                    })}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(false)}
                    className="rounded-[4px] p-0.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                    aria-label={L({
                      'zh-CN': '关闭拓展设置标签页',
                      'zh-TW': '關閉擴充設定分頁',
                      'en-US': 'Close extension settings tab',
                    })}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={handleNewBlankTestTab}
                title={L({
                  'zh-CN': '新建 GitHub RFC 测试标签页',
                  'zh-TW': '新增 GitHub RFC 測試分頁',
                  'en-US': 'New GitHub RFC test tab',
                })}
                aria-label={L({
                  'zh-CN': '新建测试标签页',
                  'zh-TW': '新增測試分頁',
                  'en-US': 'New test tab',
                })}
                className="mb-1 ml-1 inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface)]/70 hover:text-[var(--gsc-ink-primary)] cursor-pointer shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* 磨砂导航栏与拓展触发按钮 */}
          <div className="flex items-center gap-2 border-b border-[var(--gsc-border-subtle)] bg-[var(--gsc-surface)]/85 backdrop-blur-md px-3.5 py-2">
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                disabled={tabIndex <= 0}
                onClick={() => tabIndex > 0 && handleSelectTab(tabs[tabIndex - 1])}
                aria-label={L({
                  'zh-CN': '上一个示例网页',
                  'zh-TW': '上一個示例網頁',
                  'en-US': 'Previous sample page',
                })}
                className="rounded-[6px] p-1.5 text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] disabled:opacity-30 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={tabIndex >= tabs.length - 1}
                onClick={() =>
                  tabIndex < tabs.length - 1 && handleSelectTab(tabs[tabIndex + 1])
                }
                aria-label={L({
                  'zh-CN': '下一个示例网页',
                  'zh-TW': '下一個示例網頁',
                  'en-US': 'Next sample page',
                })}
                className="rounded-[6px] p-1.5 text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] disabled:opacity-30 cursor-pointer"
              >
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleReloadSimulation}
                aria-label={L({
                  'zh-CN': '刷新网页',
                  'zh-TW': '重新整理網頁',
                  'en-US': 'Reload page',
                })}
                className="rounded-[6px] p-1.5 text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] cursor-pointer"
              >
                <RotateCw className="h-3.5 w-3.5" />
              </button>
            </div>

            <form onSubmit={handleNavigateCustomUrl} className="flex flex-1 min-w-0">
              <div className="cf-input-well gsc-glass-pill-well flex h-8 w-full items-center gap-2 rounded-[8px] border border-[var(--gsc-border-subtle)] px-3">
                <Lock className="h-3 w-3 shrink-0 text-[var(--gsc-ink-muted)]" />
                <input
                  type="text"
                  value={
                    settingsOpen
                      ? 'chrome-extension://gsc-gateway/options.html'
                      : addressInput
                  }
                  readOnly={settingsOpen}
                  onChange={(e) => setAddressInput(e.target.value)}
                  aria-label={L({
                    'zh-CN': '模拟浏览器地址栏',
                    'zh-TW': '模擬瀏覽器網址列',
                    'en-US': 'Simulated browser address bar',
                  })}
                  className="w-full min-w-0 bg-transparent font-mono-tabular text-[12px] text-[var(--gsc-ink-primary)] focus:outline-none"
                />
              </div>
            </form>

            {/* Chrome 工具栏上的固定 GSC 拓展图标与 Side Panel 开关 */}
            <button
              type="button"
              onClick={() => setPanelOpen((prev) => !prev)}
              aria-pressed={panelOpen}
              title={
                panelOpen
                  ? L({
                      'zh-CN': '收起 GSC Side Panel (⌘.)',
                      'zh-TW': '收起 GSC Side Panel (⌘.)',
                      'en-US': 'Collapse GSC Side Panel (⌘.)',
                    })
                  : L({
                      'zh-CN': '打开 GSC Side Panel (⌘.)',
                      'zh-TW': '打開 GSC Side Panel (⌘.)',
                      'en-US': 'Open GSC Side Panel (⌘.)',
                    })
              }
              className={`cf-keycap relative inline-flex h-8 items-center gap-2 rounded-[8px] border px-2.5 text-[12px] font-medium transition-all duration-200 cursor-pointer shrink-0 ${
                panelOpen
                  ? 'border-[var(--cf-orange)]/45 bg-[var(--cf-orange-soft)] text-[var(--gsc-ink-primary)]'
                  : 'border-[var(--gsc-border)] bg-[var(--gsc-surface)] text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border-strong)]'
              }`}
            >
              <GSCLogo height={20} className="text-[var(--gsc-ink-primary)]" />
              {panelOpen ? (
                <PanelRightClose className="h-3.5 w-3.5 text-[var(--cf-orange)]" />
              ) : (
                <PanelRightOpen className="h-3.5 w-3.5" />
              )}
              {isCurrentPageInGsc && (
                <span
                  className="h-1.5 w-1.5 rounded-full bg-[var(--gsc-emerald)]"
                  title={L({
                    'zh-CN': '当前页面已存在于 GSC',
                    'zh-TW': '當前頁面已存在於 GSC',
                    'en-US': 'Current page is already in GSC',
                  })}
                />
              )}
            </button>
          </div>

          {/* 模拟可交互网页阅读视口 / 或独立拓展设置页签 */}
          <div
            ref={viewportScrollRef}
            className="flex-1 overflow-y-auto px-6 py-8 md:px-12 lg:px-16"
          >
            {settingsOpen ? (
              <ExtensionSettingsView
                embeddedInBrowser
                onBackToWebPage={() => setSettingsOpen(false)}
                onCaptureModeChanged={setCaptureMode}
              />
            ) : (
              <article
                ref={articleRef}
                onMouseUp={handleArticleMouseUp}
                className="mx-auto max-w-[700px] space-y-6 select-text"
              >
                <div className="group/article-head space-y-3 border-b border-[var(--gsc-border-subtle)] pb-5">
                  <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--gsc-ink-muted)]">
                    <SiteFavicon domain={activePage.domain} size={15} />
                    <span className="font-medium text-[var(--gsc-ink-secondary)]">
                      {activePage.categoryLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{activePage.domain}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{activePage.publishedAt}</span>
                  </div>

                  <h1 className="text-[24px] md:text-[28px] font-semibold leading-tight tracking-tight text-[var(--gsc-ink-primary)] [text-wrap:balance]">
                    {activePage.title}
                  </h1>

                  <div className="flex flex-wrap items-center justify-between gap-3 text-[12.5px] text-[var(--gsc-ink-secondary)]">
                    <span>
                      {L({
                        'zh-CN': `作者：${activePage.author}`,
                        'zh-TW': `作者：${activePage.author}`,
                        'en-US': `Author: ${activePage.author}`,
                      })}
                    </span>
                    <button
                      type="button"
                      onClick={handleRequestSampleExcerpt}
                      className="text-[12px] font-medium text-[var(--cf-blue)] hover:underline cursor-pointer opacity-0 group-hover/article-head:opacity-100 group-focus-within/article-head:opacity-100 transition-opacity duration-200"
                    >
                      {L({
                        'zh-CN': '拖选任意正文，或点此预览划词浮窗 →',
                        'zh-TW': '拖選任意正文，或點此預覽劃詞浮窗 →',
                        'en-US': 'Select any text, or click to preview highlight bar →',
                      })}
                    </button>
                  </div>
                </div>

                <div className="rounded-[8px] border border-[var(--gsc-border-subtle)] bg-[var(--gsc-surface)]/80 px-4 py-3 text-[13.5px] leading-relaxed text-[var(--gsc-ink-secondary)]">
                  {activePage.summary}
                </div>

                <div className="space-y-4 text-[15px] leading-[1.78] text-[var(--gsc-ink-primary)]">
                  {activePage.paragraphs.map((para, idx) => (
                    <p key={idx} className="selection:bg-[var(--cf-orange-soft)]">
                      {para}
                    </p>
                  ))}
                </div>
              </article>
            )}
          </div>
        </div>

        {/* 右侧：380px Liquid Glass Chrome Side Panel */}
        {panelOpen && (
          <div className="h-[480px] lg:h-full w-full lg:w-[380px] shrink-0 overflow-hidden border-t lg:border-t-0 border-[var(--gsc-border)]">
            <ChromeSidePanel
              page={activePage}
              selectedExcerpt={selectedExcerpt}
              onClearExcerpt={clearSelectionState}
              onRequestSampleExcerpt={handleRequestSampleExcerpt}
              captureMode={captureMode}
              onChangeCaptureMode={setCaptureMode}
              autoCheckPhase={autoCheckPhase}
              contextPickerOpen={contextPickerOpen}
              onToggleContextPicker={(next) =>
                setContextPickerOpen((prev) => (next !== undefined ? next : !prev))
              }
              settingsOpen={settingsOpen}
              onToggleSettings={(next) => {
                setShortcutsOpen(false);
                setFloatingAnchor(null);
                setSettingsOpen((prev) => (next !== undefined ? next : !prev));
              }}
              shortcutsOpen={shortcutsOpen}
              onToggleShortcuts={(next) => {
                setSettingsOpen(false);
                setShortcutsOpen((prev) => (next !== undefined ? next : !prev));
              }}
              noteInputRef={noteInputRef}
              contextSearchInputRef={contextSearchInputRef}
              captureSignalCount={captureSignalCount}
              lastSavedFeedback={lastSavedFeedback}
              onClearSavedFeedback={() => setLastSavedFeedback(null)}
              onRegisterCaptureHandler={(fn) => {
                captureHandlerRef.current = fn;
              }}
              onNotifyCaptureSuccess={notifyCaptureSuccess}
            />
          </div>
        )}
      </div>

      {/* 网页内 Liquid Glass 划词悬浮动作条 */}
      <FloatingSelectionPopover
        anchor={settingsOpen || !ext.floatingPopoverEnabled ? null : floatingAnchor}
        justSaved={floatingSaved}
        activeContextLabel={activeContextLabel}
        onQuickSave={handleFloatingQuickSave}
        onSendToPanel={handleFloatingSendToPanel}
        onDismiss={clearSelectionState}
      />

      <TactileToastHost />
    </div>
  );
};
