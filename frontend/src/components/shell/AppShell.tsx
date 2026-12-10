import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Compass,
  FilePlus2,
  FileText,
  FolderKanban,
  Layers,
  MessageSquare,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Settings,
  Sparkles,
  Sun,
  Trash2,
  UserCircle2,
  Zap,
} from 'lucide-react';
import { GSCLogo } from '../brand/BrandAssets';
import { GlobalAddMaterialModal } from '../materials/GlobalAddMaterialModal';
import { TactileToastHost, useInertialScroll } from '../ui/Primitives';
import { navigate } from '../../router';
import { gscActions, useGscStore } from '../../store/store';
import { formatMessage, getLocaleStrings, pickLang } from '../../i18n/locale';

interface AppShellProps {
  currentPath: string;
  currentBase: string;
  currentParamId?: string;
  breadcrumb: string[];
  headerRight?: React.ReactNode;
  children: React.ReactNode;
  fullBleed?: boolean;
  hideHeader?: boolean;
}

const KNOWLEDGE_BASES = new Set(['/knowledge', '/objects', '/contexts', '/lightup']);
const SETTINGS_BASES = new Set(['/settings', '/models', '/docs']);

export const AppShell: React.FC<AppShellProps> = ({
  currentBase,
  currentParamId,
  breadcrumb,
  headerRight,
  children,
  fullBleed = false,
  hideHeader = false,
}) => {
  const store = useGscStore();
  const lang = store.settings.language ?? 'zh-CN';
  const t = getLocaleStrings(lang);
  const pendingCount = store.proposals.filter((p) => p.status === 'pending').length;

  const activeAutomationCount = store.automations.filter((a) => a.enabled).length;

  const WORKSPACE_ITEMS = useMemo(
    () => [
      { to: '/', base: '/', label: t.nav.start, icon: Compass },
      { to: '/overview', base: '/overview', label: t.nav.overview, icon: Layers },
      { to: '/automations', base: '/automations', label: t.nav.automations, icon: Zap },
    ],
    [t]
  );

  const LIBRARY_ITEMS = useMemo(
    () => [
      { to: '/clusters', base: '/clusters', label: t.nav.clusters, icon: FolderKanban },
      { to: '/raw', base: '/raw', label: t.nav.raw, icon: FileText },
      { to: '/knowledge', base: '/knowledge', label: t.nav.knowledge, icon: Sparkles },
    ],
    [t]
  );

  const SYSTEM_ITEMS = useMemo(
    () => [
      { to: '/user', base: '/user', label: t.nav.profile, icon: UserCircle2 },
      { to: '/sync', base: '/sync', label: t.nav.sync, icon: RefreshCw },
    ],
    [t]
  );
  const mainRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const navBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [scrolled, setScrolled] = useState(false);
  const [railCollapsed, setRailCollapsed] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<{
    workspace: boolean;
    chat: boolean;
    library: boolean;
    system: boolean;
  }>({
    workspace: false,
    chat: false,
    library: false,
    system: false,
  });
  const toggleGroup = (key: keyof typeof collapsedGroups) => {
    setCollapsedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };
  const [navIndicator, setNavIndicator] = useState<{
    top: number;
    height: number;
    ready: boolean;
  }>({ top: 0, height: 32, ready: false });

  useInertialScroll(mainRef, { axis: 'y', damping: 5.0 });

  // 按最新更新排序展示最近 5 条对话（模仿主流 AI 产品侧边栏）
  const recentChats = useMemo(
    () =>
      [...store.chats]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 5),
    [store.chats]
  );

  // 解析当前活动导航键，保证阻尼滑动高亮座精准追踪
  const activeNavKey = useMemo(() => {
    if (KNOWLEDGE_BASES.has(currentBase)) return '/knowledge';
    if (currentBase === '/chat') {
      if (currentParamId && recentChats.some((c) => c.id === currentParamId)) {
        return `chat:${currentParamId}`;
      }
      return '/chat';
    }
    return currentBase;
  }, [currentBase, currentParamId, recentChats]);

  const measureNavIndicator = useCallback(() => {
    if (railCollapsed) return;
    const navEl = navRef.current;
    const activeBtn = navBtnRefs.current[activeNavKey];
    if (!navEl || !activeBtn) {
      setNavIndicator((prev) => (prev.ready ? { ...prev, ready: false } : prev));
      return;
    }
    const navRect = navEl.getBoundingClientRect();
    const btnRect = activeBtn.getBoundingClientRect();
    if (btnRect.height < 8) {
      setNavIndicator((prev) => (prev.ready ? { ...prev, ready: false } : prev));
      return;
    }
    setNavIndicator({
      top: btnRect.top - navRect.top,
      height: btnRect.height,
      ready: true,
    });
  }, [activeNavKey, railCollapsed]);

  useLayoutEffect(() => {
    measureNavIndicator();
  }, [measureNavIndicator, recentChats.length, collapsedGroups, railCollapsed]);

  useEffect(() => {
    const navEl = navRef.current;
    if (!navEl || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measureNavIndicator());
    ro.observe(navEl);
    return () => ro.disconnect();
  }, [measureNavIndicator]);

  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    const onScroll = () => setScrolled(el.scrollTop > 16);
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  // V3.3 Optional Mixed-Initiative Check-in Inactivity Timer (Default OFF)
  useEffect(() => {
    if (!store.settings.checkInEnabled || currentBase !== '/chat') return;
    const targetChatId =
      currentParamId && store.chats.some((c) => c.id === currentParamId)
        ? currentParamId
        : store.chats[0]?.id;
    if (!targetChatId) return;

    const intervalMs = (store.settings.checkInIntervalMinutes ?? 30) * 60_000;
    let timerId: number | undefined;

    const resetTimer = () => {
      if (timerId !== undefined) window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        gscActions.triggerCheckInBlock(targetChatId);
      }, intervalMs);
    };

    resetTimer();
    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'wheel', 'input'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));

    return () => {
      if (timerId !== undefined) window.clearTimeout(timerId);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [
    store.settings.checkInEnabled,
    store.settings.checkInIntervalMinutes,
    currentBase,
    currentParamId,
    store.chats,
  ]);

  const currentUser =
    store.users.find((u) => u.id === store.loggedInUserId) ?? store.users[0];
  const isInSettings = SETTINGS_BASES.has(currentBase);

  const handleNewChat = () => {
    const newId = gscActions.createBlankChatSession();
    navigate(`/chat/${newId}`);
  };

  const handleDeleteSidebarChat = (e: React.MouseEvent, chatId: string) => {
    e.stopPropagation();
    const isViewing = currentBase === '/chat' && currentParamId === chatId;
    gscActions.deleteChatSession(chatId);
    if (isViewing) {
      const next = store.chats.find((c) => c.id !== chatId);
      navigate(next ? `/chat/${next.id}` : '/chat');
    }
  };

  const renderNavItem = (item: {
    to: string;
    base: string;
    label: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  }) => {
    const Icon = item.icon;
    const active = activeNavKey === item.base;
    return (
      <li key={item.to}>
        <button
          ref={(node) => {
            navBtnRefs.current[item.base] = node;
          }}
          type="button"
          onClick={() => navigate(item.to)}
          className={`cf-keycap relative z-10 flex w-full items-center justify-between rounded-[8px] px-2.5 h-8 text-[13px] cursor-pointer border border-transparent transition-colors duration-200 ${
            active
              ? 'font-bold text-[var(--gsc-ink-primary)]'
              : 'font-semibold text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)]/60 hover:text-[var(--gsc-ink-primary)]'
          }`}
        >
          <span className="flex items-center gap-2.5 truncate">
            <Icon
              className={`h-[15px] w-[15px] shrink-0 transition-colors duration-200 ${
                active ? 'text-[var(--gsc-ink-primary)]' : 'text-[var(--gsc-ink-muted)]'
              }`}
              strokeWidth={2.2}
            />
            <span className="truncate">{item.label}</span>
          </span>
          {item.base === '/overview' && store.settings.sidebarPendingBadge && pendingCount > 0 && (
            <span
              className="text-[11px] font-medium font-mono-tabular text-[var(--gsc-tau)]"
              title={formatMessage(t.nav.pendingCountLabel, { count: pendingCount })}
            >
              {pendingCount}
            </span>
          )}
          {item.base === '/automations' && activeAutomationCount > 0 && (
            <span
              className="text-[11px] font-medium font-mono-tabular text-[var(--gsc-ink-muted)]"
              title={formatMessage(t.automations.activeRulesCount, {
                count: activeAutomationCount,
              })}
            >
              {activeAutomationCount}
            </span>
          )}
        </button>
      </li>
    );
  };

  const currentPlan = store.subscription?.plan ?? 'free';
  const planDisplayLabel =
    currentPlan === 'pro'
      ? 'Pro'
      : currentPlan === 'plus'
      ? 'Plus'
      : t.model.upgradePlusBtn;

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[var(--gsc-rail)] text-[var(--gsc-ink-primary)]">
      {/* 左侧哑光导轨（GPU 丝滑折叠展开，内层定宽防止内容挤压变形） */}
      <aside
        aria-hidden={railCollapsed}
        className={`shrink-0 overflow-hidden bg-[var(--gsc-rail)] transition-[width] duration-[360ms] [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] will-change-[width] ${
          railCollapsed ? 'w-0 pointer-events-none' : 'w-[224px]'
        }`}
      >
        <div
          className={`flex h-full w-[224px] flex-col justify-between px-3 py-3.5 transition-[transform,opacity] duration-[300ms] [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] will-change-[transform,opacity] ${
            railCollapsed
              ? '-translate-x-4 opacity-0'
              : 'translate-x-0 opacity-100 delay-[40ms]'
          }`}
        >
          <div className="gsc-no-scrollbar space-y-3.5 overflow-y-auto">
            <div className="flex items-center justify-between px-2 pb-0.5">
              <button
                type="button"
                onClick={() => navigate('/')}
                className="flex items-center py-1 text-[var(--gsc-ink-primary)] cursor-pointer"
                aria-label={t.nav.start}
              >
                <GSCLogo height={19} />
              </button>
              <button
                type="button"
                onClick={() => setRailCollapsed(true)}
                className="rounded-[6px] p-1 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)]/70 hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer"
                title={t.nav.collapseSidebar}
                aria-label={t.nav.collapseSidebar}
                tabIndex={railCollapsed ? -1 : 0}
              >
                <PanelLeftClose className="h-3.5 w-3.5" strokeWidth={2.2} />
              </button>
            </div>

            <div className="px-0.5">
              <button
                type="button"
                onClick={() => gscActions.openAddMaterialModal()}
                tabIndex={railCollapsed ? -1 : 0}
                className="cf-keycap flex w-full items-center justify-center gap-2 rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/85 px-2.5 h-8 text-[12.5px] font-bold text-[var(--gsc-ink-primary)] hover:border-[var(--gsc-border-strong)] hover:bg-[var(--gsc-surface-muted)] cursor-pointer whitespace-nowrap"
              >
                <FilePlus2 className="h-3.5 w-3.5 text-[var(--cf-orange)] shrink-0" strokeWidth={2.2} />
                <span>{t.nav.addMaterial}</span>
              </button>
            </div>

            <nav
              ref={navRef}
              aria-label={pickLang(lang, {
                'zh-CN': '主导航',
                'zh-TW': '主導航',
                'en-US': 'Main navigation',
              })}
              className="relative space-y-4"
            >
              {navIndicator.ready && (
                <>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-0 right-0 top-0 rounded-[8px] bg-[var(--cf-orange)]/10 transition-[transform,height] duration-[620ms] [transition-timing-function:var(--ease-glide-lag)] will-change-transform"
                    style={{
                      height: `${navIndicator.height}px`,
                      transform: `translate3d(0, ${navIndicator.top}px, 0)`,
                    }}
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-0 right-0 top-0 rounded-[8px] bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border)] transition-[transform,height] duration-[440ms] [transition-timing-function:var(--ease-glide)] will-change-transform"
                    style={{
                      height: `${navIndicator.height}px`,
                      transform: `translate3d(0, ${navIndicator.top}px, 0)`,
                    }}
                  />
                </>
              )}

              {/* 1. 工作台 */}
              <div>
                <button
                  type="button"
                  onClick={() => toggleGroup('workspace')}
                  aria-expanded={!collapsedGroups.workspace}
                  className="flex w-full items-center justify-between px-2 pb-1 text-[11px] font-bold text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer"
                >
                  <span>{t.nav.workspace}</span>
                  <ChevronDown
                    className={`h-3 w-3 shrink-0 transition-transform duration-200 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] ${
                      collapsedGroups.workspace ? '-rotate-90' : 'rotate-0'
                    }`}
                    strokeWidth={2.2}
                  />
                </button>
                <div
                  className="gsc-collapse-wrap"
                  data-collapsed={collapsedGroups.workspace ? 'true' : 'false'}
                >
                  <div className="gsc-collapse-inner">
                    <ul className="space-y-0.5">{WORKSPACE_ITEMS.map(renderNavItem)}</ul>
                  </div>
                </div>
              </div>

              {/* 2. 对话 */}
              <div className="pt-1 border-t border-[var(--gsc-border-subtle)]">
                <div className="flex items-center justify-between px-2 pb-1.5 pt-2">
                  <button
                    type="button"
                    onClick={() => toggleGroup('chat')}
                    aria-expanded={!collapsedGroups.chat}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer"
                  >
                    <span>{t.nav.chat}</span>
                    <ChevronDown
                      className={`h-3 w-3 shrink-0 transition-transform duration-200 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] ${
                        collapsedGroups.chat ? '-rotate-90' : 'rotate-0'
                      }`}
                      strokeWidth={2.2}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/chat')}
                    className={`text-[11px] font-semibold transition-colors duration-150 cursor-pointer ${
                      currentBase === '/chat' && !currentParamId
                        ? 'text-[var(--cf-orange)] font-bold'
                        : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                    }`}
                  >
                    {t.nav.allChats}
                  </button>
                </div>

                <div
                  className="gsc-collapse-wrap"
                  data-collapsed={collapsedGroups.chat ? 'true' : 'false'}
                >
                  <div className="gsc-collapse-inner">
                    <div className="px-0.5 pb-1.5">
                      <button
                        type="button"
                        onClick={handleNewChat}
                        className="cf-keycap flex w-full items-center gap-2 rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/70 px-2.5 h-8 text-[12.5px] font-bold text-[var(--gsc-ink-primary)] hover:border-[var(--gsc-border-strong)] hover:bg-[var(--gsc-surface-muted)] cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="h-3.5 w-3.5 text-[var(--cf-orange)] shrink-0" strokeWidth={2.2} />
                        <span>{t.nav.newChat}</span>
                      </button>
                    </div>

                    {recentChats.length === 0 ? (
                      <div className="px-2.5 py-2 text-[11.5px] text-[var(--gsc-ink-muted)]">
                        {t.nav.noChats}
                      </div>
                    ) : (
                      <ul className="space-y-0.5">
                        {recentChats.map((chat) => {
                          const key = `chat:${chat.id}`;
                          const active = activeNavKey === key;
                          const hasAttention =
                            chat.status === 'awaiting_verdict' ||
                            chat.status === 'streaming' ||
                            chat.status === 'thinking';
                          return (
                            <li key={chat.id} className="group relative">
                              <button
                                ref={(node) => {
                                  navBtnRefs.current[key] = node;
                                }}
                                type="button"
                                onClick={() => navigate(`/chat/${chat.id}`)}
                                title={chat.title}
                                className={`cf-keycap relative z-10 flex w-full items-center justify-between gap-2 rounded-[8px] pl-2.5 pr-7 h-8 text-[12.5px] cursor-pointer border border-transparent transition-colors duration-200 ${
                                  active
                                    ? 'font-bold text-[var(--gsc-ink-primary)]'
                                    : 'font-semibold text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)]/60 hover:text-[var(--gsc-ink-primary)]'
                                }`}
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <MessageSquare
                                    className={`h-3.5 w-3.5 shrink-0 transition-colors duration-200 ${
                                      active ? 'text-[var(--gsc-ink-primary)]' : 'text-[var(--gsc-ink-muted)]'
                                    }`}
                                    strokeWidth={2.2}
                                  />
                                  <span className="truncate">{chat.title}</span>
                                </span>
                                {hasAttention && (
                                  <span
                                    className="h-1.5 w-1.5 rounded-full bg-[var(--gsc-tau)] shrink-0 group-hover:opacity-0 transition-opacity"
                                    title={pickLang(lang, {
                                      'zh-CN': '含待裁决或进行中建议',
                                      'zh-TW': '含待裁決或進行中建議',
                                      'en-US': 'Contains pending proposals or active tasks',
                                    })}
                                    aria-hidden="true"
                                  />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={(e) => handleDeleteSidebarChat(e, chat.id)}
                                className="absolute right-1.5 top-1.5 z-20 rounded-[4px] p-1 text-[var(--gsc-ink-muted)] opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-crimson)] transition-opacity cursor-pointer"
                                aria-label={`${t.chat.deleteChat}: ${chat.title}`}
                                title={t.chat.deleteChat}
                              >
                                <Trash2 className="h-3 w-3" strokeWidth={2.2} />
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </div>
              </div>

              {/* 3. 信息库 */}
              <div className="pt-1 border-t border-[var(--gsc-border-subtle)]">
                <button
                  type="button"
                  onClick={() => toggleGroup('library')}
                  aria-expanded={!collapsedGroups.library}
                  className="flex w-full items-center justify-between px-2 pb-1 pt-2 text-[11px] font-bold text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer"
                >
                  <span>{t.nav.library}</span>
                  <ChevronDown
                    className={`h-3 w-3 shrink-0 transition-transform duration-200 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] ${
                      collapsedGroups.library ? '-rotate-90' : 'rotate-0'
                    }`}
                    strokeWidth={2.2}
                  />
                </button>
                <div
                  className="gsc-collapse-wrap"
                  data-collapsed={collapsedGroups.library ? 'true' : 'false'}
                >
                  <div className="gsc-collapse-inner">
                    <ul className="space-y-0.5">{LIBRARY_ITEMS.map(renderNavItem)}</ul>
                  </div>
                </div>
              </div>

              {/* 4. 系统 */}
              <div className="pt-1 border-t border-[var(--gsc-border-subtle)]">
                <button
                  type="button"
                  onClick={() => toggleGroup('system')}
                  aria-expanded={!collapsedGroups.system}
                  className="flex w-full items-center justify-between px-2 pb-1 pt-2 text-[11px] font-bold text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer"
                >
                  <span>{t.nav.system}</span>
                  <ChevronDown
                    className={`h-3 w-3 shrink-0 transition-transform duration-200 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] ${
                      collapsedGroups.system ? '-rotate-90' : 'rotate-0'
                    }`}
                    strokeWidth={2.2}
                  />
                </button>
                <div
                  className="gsc-collapse-wrap"
                  data-collapsed={collapsedGroups.system ? 'true' : 'false'}
                >
                  <div className="gsc-collapse-inner">
                    <ul className="space-y-0.5">{SYSTEM_ITEMS.map(renderNavItem)}</ul>
                  </div>
                </div>
              </div>
            </nav>
          </div>

          {/* 底部账户 + 订阅入口 + 设置齿轮 + 主题切换 */}
          <div className="pt-3 border-t border-[var(--gsc-border-subtle)] space-y-1.5">
            <div className="flex items-center justify-between gap-1 px-1.5 py-1 rounded-[8px] hover:bg-[var(--gsc-surface-muted)]/60 transition-colors duration-150">
              <button
                type="button"
                onClick={() => navigate('/settings/account')}
                title={t.nav.settings}
                aria-label={t.nav.settings}
                className="flex items-center gap-2 min-w-0 text-[12px] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer truncate"
              >
                <span
                  className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]"
                  style={{ backgroundColor: currentUser?.color ?? '#3b82f6' }}
                >
                  {currentUser?.initial ?? 'C'}
                </span>
                <span className="truncate font-medium text-[var(--gsc-ink-primary)]">
                  {currentUser?.name ?? 'Ceaser'}
                </span>
              </button>
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => navigate('/billing')}
                  className={`rounded-[6px] px-1.5 py-0.5 font-mono-tabular text-[10.5px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    currentBase === '/billing'
                      ? 'bg-[var(--cf-orange-soft)] text-[var(--cf-orange)]'
                      : currentPlan === 'free'
                      ? 'text-[var(--cf-orange)] hover:bg-[var(--cf-orange-soft)]'
                      : 'text-[var(--gsc-emerald)] hover:bg-[var(--gsc-emerald-soft)]'
                  }`}
                  title={
                    currentPlan === 'free'
                      ? pickLang(lang, {
                          'zh-CN': '升级 Plus 解锁自定义 API 与高额 DeepSeek 挡位',
                          'zh-TW': '升級 Plus 解鎖自訂 API 與高額 DeepSeek 檔位',
                          'en-US': 'Upgrade to Plus for custom API endpoints and higher quotas',
                        })
                      : `${t.system.billingCurrentPlan}: ${planDisplayLabel}`
                  }
                >
                  {planDisplayLabel}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/settings')}
                  className={`cf-keycap rounded-[6px] p-1.5 cursor-pointer transition-colors ${
                    isInSettings
                      ? 'bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-primary)]'
                      : 'text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)]'
                  }`}
                  title={t.nav.settings}
                  aria-label={t.nav.settings}
                >
                  <Settings className="h-3.5 w-3.5" strokeWidth={2.2} />
                </button>
                <button
                  type="button"
                  onClick={() => gscActions.toggleTheme()}
                  className="cf-keycap rounded-[6px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                  title={store.settings.theme === 'light' ? t.nav.darkMode : t.nav.lightMode}
                  aria-label={t.nav.darkMode}
                >
                  {store.settings.theme === 'light' ? (
                    <Moon className="h-3.5 w-3.5" strokeWidth={2.2} />
                  ) : (
                    <Sun className="h-3.5 w-3.5" strokeWidth={2.2} />
                  )}
                </button>
              </div>
            </div>
            <div className="flex items-center gap-2.5 px-2 pt-0.5 text-[11px] text-[var(--gsc-ink-muted)]">
              <button
                type="button"
                onClick={() => navigate('/onboarding')}
                className="hover:text-[var(--gsc-ink-primary)] transition-colors duration-150 cursor-pointer"
              >
                {t.nav.replayTour}
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => gscActions.resetDemoData()}
                className="hover:text-[var(--gsc-ink-primary)] transition-colors duration-150 cursor-pointer"
              >
                {t.nav.resetDemo}
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* 右侧内嵌圆角主舞台 */}
      <div
        className={`flex flex-1 min-w-0 py-2 pr-2 transition-[padding] duration-[360ms] [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] ${
          railCollapsed ? 'pl-2' : 'pl-0'
        }`}
      >
        <div className="gsc-stage-shell relative flex flex-1 min-w-0 flex-col overflow-hidden">
          {!hideHeader ? (
            <header
              className={`cf-glass-bar sticky top-0 z-20 flex shrink-0 items-center justify-between gap-8 border-b border-[var(--gsc-border-subtle)] px-6 transition-all duration-[280ms] [transition-timing-function:var(--ease-glide)] ${
                scrolled ? 'h-11' : 'h-12'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => setRailCollapsed(false)}
                  aria-hidden={!railCollapsed}
                  tabIndex={railCollapsed ? 0 : -1}
                  className={`rounded-[6px] text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-[width,opacity,transform,padding] duration-[280ms] [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] overflow-hidden shrink-0 ${
                    railCollapsed
                      ? 'w-7 p-1.5 opacity-100 translate-x-0 cursor-pointer'
                      : 'w-0 p-0 opacity-0 -translate-x-2 pointer-events-none'
                  }`}
                  title={t.nav.expandSidebar}
                  aria-label={t.nav.expandSidebar}
                >
                  <PanelLeftOpen className="h-4 w-4" strokeWidth={2.2} />
                </button>
                <nav
                  aria-label={pickLang(lang, {
                    'zh-CN': '面包屑',
                    'zh-TW': '麵包屑',
                    'en-US': 'Breadcrumb',
                  })}
                  className="flex items-center gap-2 text-[13px] min-w-0"
                >
                  {breadcrumb.map((crumb, idx) => {
                    const isLast = idx === breadcrumb.length - 1;
                    return (
                      <React.Fragment key={`${crumb}-${idx}`}>
                        {idx > 0 && (
                          <span className="text-[var(--gsc-ink-muted)]" aria-hidden="true">
                            /
                          </span>
                        )}
                        <span
                          className={`truncate ${
                            isLast
                              ? 'font-bold text-[var(--gsc-ink-primary)]'
                              : 'font-semibold text-[var(--gsc-ink-muted)]'
                          }`}
                        >
                          {crumb}
                        </span>
                      </React.Fragment>
                    );
                  })}
                </nav>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {headerRight}
              </div>
            </header>
          ) : (
            <button
              type="button"
              onClick={() => setRailCollapsed(false)}
              aria-hidden={!railCollapsed}
              tabIndex={railCollapsed ? 0 : -1}
              className={`absolute left-4 top-4 z-20 rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/85 p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-[opacity,transform] duration-[280ms] [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] ${
                railCollapsed
                  ? 'opacity-100 translate-x-0 scale-100 cursor-pointer'
                  : 'opacity-0 -translate-x-2 scale-95 pointer-events-none'
              }`}
              title={t.nav.expandSidebar}
              aria-label={t.nav.expandSidebar}
            >
              <PanelLeftOpen className="h-4 w-4" strokeWidth={2.2} />
            </button>
          )}

          <main
            ref={mainRef}
            className={`flex-1 min-h-0 bg-[var(--gsc-canvas)] ${fullBleed ? 'overflow-hidden' : 'overflow-y-auto px-6 py-6'}`}
          >
            {children}
          </main>
        </div>
      </div>

      <GlobalAddMaterialModal />
      <TactileToastHost />
    </div>
  );
};
