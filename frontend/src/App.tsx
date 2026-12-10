import React, { useEffect } from 'react';
import { AppShell } from './components/shell/AppShell';
import { DataStatusBanner } from './components/shell/DataStatusBanner';
import { ActionButton } from './components/ui/Primitives';
import { AutomationsPage } from './pages/AutomationsPage';
import { BillingPage } from './pages/BillingPage';
import { ChatPage } from './pages/ChatPage';
import { ChatsDirectoryPage } from './pages/ChatsDirectoryPage';
import { ClusterDetailPage } from './pages/ClusterDetailPage';
import { ClustersPage } from './pages/ClustersPage';
import { ExtensionPrototypePage } from './pages/ExtensionPrototypePage';
import { ExtensionSettingsPage } from './pages/ExtensionSettingsPage';
import {
  KnowledgeWorkspacePage,
  type KnowledgeViewId,
} from './pages/KnowledgeWorkspacePage';
import { LoginPage } from './pages/LoginPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { OverviewPage } from './pages/OverviewPage';
import { RawPage } from './pages/RawPage';
import { SettingsPage, type SettingsSectionId } from './pages/SettingsPage';
import { StartPage } from './pages/StartPage';
import { SyncPage, type SyncTabId } from './pages/SyncPage';
import { UserCanvasPage } from './pages/UserCanvasPage';
import { navigate, useRouter } from './router';
import { gscActions, useGscStore } from './store/store';
import { getLocaleStrings, pickLang } from './i18n/locale';

export default function App() {
  const { route } = useRouter();
  const store = useGscStore();
  const lang = store.settings.language ?? 'zh-CN';
  const t = getLocaleStrings(lang);

  // FI-2d：首屏从数据源（后端 / 仅 DEV 的本地种子）水合实体。
  useEffect(() => {
    void gscActions.hydrateWorkspace();
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    let title = t.common.appName;
    if (route.base === '/login') {
      title = `${t.auth.loginTitle} · ${t.common.appName}`;
    } else if (route.base === '/register') {
      title = `${t.auth.registerTitle} · ${t.common.appName}`;
    } else if (route.base === '/onboarding') {
      title = `${pickLang(lang, {
        'zh-CN': '工作台校准引导',
        'zh-TW': '工作台校準引導',
        'en-US': 'Workspace Setup',
      })} · ${t.common.appName}`;
    } else if (route.base === '/extension') {
      title = `${t.nav.extension} · ${t.common.appName}`;
    } else if (route.base === '/overview') {
      title = `${t.crumbs.overview} · ${t.common.appName}`;
    } else if (route.base === '/automations') {
      title = `${t.crumbs.automations} · ${t.common.appName}`;
    } else if (route.base === '/chat' && route.paramId) {
      title = `${t.crumbs.chat} · ${t.common.appName}`;
    } else if (route.base === '/chat' || route.base === '/chats') {
      title = `${t.crumbs.allChats} · ${t.common.appName}`;
    } else if (route.base === '/billing' || route.base === '/pricing') {
      title = `${t.crumbs.billing} · ${t.common.appName}`;
    } else if (route.base === '/clusters') {
      title = `${t.crumbs.clusters} · ${t.common.appName}`;
    } else if (route.base === '/raw') {
      title = `${t.crumbs.raw} · ${t.common.appName}`;
    } else if (
      route.base === '/knowledge' ||
      route.base === '/objects' ||
      route.base === '/contexts' ||
      route.base === '/lightup'
    ) {
      title = `${t.crumbs.knowledge} · ${t.common.appName}`;
    } else if (route.base === '/user') {
      title = `${t.crumbs.profile} · ${t.common.appName}`;
    } else if (route.base === '/sync') {
      title = `${t.crumbs.sync} · ${t.common.appName}`;
    } else if (route.base === '/settings' || route.base === '/models' || route.base === '/docs') {
      title = `${t.crumbs.settings} · ${t.common.appName}`;
    } else {
      title = `${t.crumbs.start} · ${t.common.appName}`;
    }
    document.title = title;
  }, [lang, route.base, route.paramId, t]);

  // Onboarding 与 Login / Register 使用独立舞台（无干扰）
  if (route.base === '/onboarding') {
    return <OnboardingPage />;
  }
  if (route.base === '/login') {
    return <LoginPage initialMode="login" />;
  }
  if (route.base === '/register') {
    return <LoginPage initialMode="register" />;
  }
  if (route.base === '/extension') {
    if (route.paramId === 'settings') {
      return <ExtensionSettingsPage />;
    }
    return <ExtensionPrototypePage />;
  }

  let breadcrumb: string[] = [t.crumbs.start];
  let fullBleed = false;
  let hideHeader = false;
  let headerRight: React.ReactNode = null;
  let content: React.ReactNode = <StartPage />;

  switch (route.base) {
    case '/':
      breadcrumb = ['GSC', t.crumbs.start];
      hideHeader = true;
      content = <StartPage />;
      break;

    case '/overview':
      breadcrumb = [t.crumbs.workspace, t.crumbs.overview];
      headerRight = (
        <ActionButton size="sm" variant="outline" onClick={() => navigate('/clusters')}>
          {t.crumbs.viewAllClusters}
        </ActionButton>
      );
      content = <OverviewPage />;
      break;

    case '/automations':
      breadcrumb = [t.crumbs.workspace, t.crumbs.automations];
      content = (
        <AutomationsPage initialOpenCreate={route.query.get('new') === '1'} />
      );
      break;

    case '/recent':
      breadcrumb = ['GSC', t.crumbs.start];
      hideHeader = true;
      content = <StartPage initialRecentOpen />;
      break;

    case '/chat':
      if (route.paramId) {
        breadcrumb = [t.crumbs.workspace, t.crumbs.chat];
        fullBleed = true;
        content = <ChatPage chatId={route.paramId} />;
      } else {
        breadcrumb = [t.crumbs.workspace, t.crumbs.allChats];
        fullBleed = false;
        content = <ChatsDirectoryPage />;
      }
      break;

    case '/chats':
      breadcrumb = [t.crumbs.workspace, t.crumbs.allChats];
      fullBleed = false;
      content = <ChatsDirectoryPage />;
      break;

    case '/billing':
    case '/pricing':
      breadcrumb = [t.crumbs.system, t.crumbs.billing];
      fullBleed = false;
      content = <BillingPage initialPlan={route.query.get('plan')} />;
      break;

    case '/raw':
      breadcrumb = [t.crumbs.library, t.crumbs.raw];
      fullBleed = true;
      headerRight = (
        <div className="flex items-center gap-2">
          <ActionButton
            size="sm"
            variant="outline"
            onClick={() => navigate('/knowledge/lightup')}
          >
            {t.crumbs.manualLightup}
          </ActionButton>
          <ActionButton
            size="sm"
            variant="cf-primary"
            onClick={() => gscActions.openAddMaterialModal()}
          >
            {t.nav.addMaterial}
          </ActionButton>
        </div>
      );
      content = <RawPage selectedId={route.paramId} />;
      break;

    case '/knowledge': {
      const validViews: KnowledgeViewId[] = ['objects', 'contexts', 'lightup'];
      const view: KnowledgeViewId = validViews.includes(
        route.paramId as KnowledgeViewId
      )
        ? (route.paramId as KnowledgeViewId)
        : 'objects';
      const viewLabel =
        view === 'objects'
          ? t.crumbs.objects
          : view === 'contexts'
          ? t.crumbs.contexts
          : t.crumbs.lightup;
      breadcrumb = [t.crumbs.library, t.crumbs.knowledge, viewLabel];
      fullBleed = true;
      content = (
        <KnowledgeWorkspacePage
          initialView={view}
          selectedObjectId={view === 'objects' ? route.subId : undefined}
          initialQuery={route.query.get('q') ?? ''}
        />
      );
      break;
    }

    // 向后兼容旧路由，直接映射到「知识台」对应视角
    case '/objects':
      breadcrumb = [t.crumbs.library, t.crumbs.knowledge, t.crumbs.objects];
      fullBleed = true;
      content = (
        <KnowledgeWorkspacePage
          initialView="objects"
          selectedObjectId={route.paramId}
        />
      );
      break;

    case '/contexts':
      breadcrumb = [t.crumbs.library, t.crumbs.knowledge, t.crumbs.contexts];
      fullBleed = true;
      content = (
        <KnowledgeWorkspacePage
          initialView="contexts"
          initialQuery={route.query.get('q') ?? ''}
        />
      );
      break;

    case '/lightup':
      breadcrumb = [t.crumbs.library, t.crumbs.knowledge, t.crumbs.lightup];
      fullBleed = true;
      content = <KnowledgeWorkspacePage initialView="lightup" />;
      break;

    case '/clusters':
      if (route.paramId) {
        const target = store.clusters.find((c) => c.id === route.paramId);
        breadcrumb = [t.crumbs.library, t.crumbs.clusters, target?.name ?? route.paramId];
        fullBleed = true;
        headerRight = (
          <ActionButton size="sm" variant="outline" onClick={() => navigate('/clusters')}>
            {t.crumbs.backToClusters}
          </ActionButton>
        );
        content = <ClusterDetailPage clusterId={route.paramId} />;
      } else {
        breadcrumb = [t.crumbs.library, t.crumbs.clusters];
        content = <ClustersPage />;
      }
      break;

    case '/user':
      breadcrumb = [t.crumbs.system, t.crumbs.profile];
      fullBleed = true;
      content = <UserCanvasPage />;
      break;

    case '/sync': {
      const validTabs: SyncTabId[] = ['sources', 'extension', 'mcp', 'cli', 'apis'];
      const tabParam = (route.paramId ?? route.query.get('tab')) as SyncTabId;
      const syncTab: SyncTabId = validTabs.includes(tabParam) ? tabParam : 'cli';
      breadcrumb = [t.crumbs.system, t.crumbs.sync];
      content = <SyncPage initialTab={syncTab} />;
      break;
    }

    case '/models':
      breadcrumb = [t.crumbs.system, t.crumbs.settings, t.crumbs.modelRouting];
      content = <SettingsPage initialSection="model" />;
      break;

    case '/settings': {
      const validSections: SettingsSectionId[] = [
        'general',
        'model',
        'preferences',
        'tags',
        'account',
        'integrations',
        'storage',
        'docs',
        'danger',
      ];
      const section = validSections.includes(route.paramId as SettingsSectionId)
        ? (route.paramId as SettingsSectionId)
        : 'general';
      breadcrumb =
        section === 'docs'
          ? [t.crumbs.system, t.crumbs.settings, t.crumbs.docs]
          : [t.crumbs.system, t.crumbs.settings];
      content = <SettingsPage initialSection={section} />;
      break;
    }

    case '/docs':
      breadcrumb = [t.crumbs.system, t.crumbs.settings, t.crumbs.docs];
      content = <SettingsPage initialSection="docs" />;
      break;

    default:
      breadcrumb = ['GSC', t.crumbs.start];
      hideHeader = true;
      content = <StartPage />;
      break;
  }

  return (
    <AppShell
      currentPath={route.path}
      currentBase={route.base}
      currentParamId={route.paramId}
      breadcrumb={breadcrumb}
      headerRight={headerRight}
      fullBleed={fullBleed}
      hideHeader={hideHeader}
    >
      <DataStatusBanner />
      {content}
    </AppShell>
  );
}
