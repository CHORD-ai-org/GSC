import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ExternalLink,
  Link2,
  Moon,
  Pause,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sun,
  Trash2,
  Unlink,
  UserCheck,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { GSCLogo } from '../brand/BrandAssets';
import { ActionButton, emitTactileToast, SegmentedControl } from '../ui/Primitives';
import { pickLang, useI18n, type AppLanguage } from '../../i18n/locale';
import { navigate } from '../../router';
import { gscActions, useGscStore } from '../../store/store';
import type { ExtensionBoundAccount, ExtensionCaptureMode } from '../../types/gsc';
import { formatLocalizedNumber, formatRelativeTime } from '../../utils/time';

interface ExtensionSettingsViewProps {
  /** 当嵌入 /extension 模拟浏览器页签中时提供返回当前网页的能力 */
  embeddedInBrowser?: boolean;
  /** 当嵌入 /sync 同步与接入中心页签中时隐藏独立外链头栏 */
  embeddedInSync?: boolean;
  onBackToWebPage?: () => void;
  onCaptureModeChanged?: (mode: ExtensionCaptureMode) => void;
}

function getProviderLabels(
  language: AppLanguage
): Record<ExtensionBoundAccount['authProvider'], string> {
  return {
    google: pickLang(language, {
      'zh-CN': 'Google 账户',
      'zh-TW': 'Google 帳戶',
      'en-US': 'Google Account',
    }),
    github: pickLang(language, {
      'zh-CN': 'GitHub 账户',
      'zh-TW': 'GitHub 帳戶',
      'en-US': 'GitHub Account',
    }),
    email: pickLang(language, {
      'zh-CN': '邮箱直连',
      'zh-TW': '電子郵件直連',
      'en-US': 'Email Direct',
    }),
    gsc_local: pickLang(language, {
      'zh-CN': '本地工作台',
      'zh-TW': '本地工作台',
      'en-US': 'Local Workspace',
    }),
  };
}

export const ExtensionSettingsView: React.FC<ExtensionSettingsViewProps> = ({
  embeddedInBrowser = false,
  embeddedInSync = false,
  onBackToWebPage,
  onCaptureModeChanged,
}) => {
  const { language } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, m);
  const providerLabels = getProviderLabels(language);

  const store = useGscStore();
  const ext = store.extensionGateway;
  const bound = ext.boundAccount;

  const [accountName, setAccountName] = useState(bound.accountName);
  const [email, setEmail] = useState(bound.email);
  const [workspaceName, setWorkspaceName] = useState(bound.workspaceName);
  const [authProvider, setAuthProvider] =
    useState<ExtensionBoundAccount['authProvider']>(bound.authProvider);
  const [syncEndpoint, setSyncEndpoint] = useState(bound.syncEndpoint);
  const [editingAccountForm, setEditingAccountForm] = useState(!bound.isBound);

  const [newRulePattern, setNewRulePattern] = useState('');
  const [newRuleLabel, setNewRuleLabel] = useState('');
  const [newExcludedDomain, setNewExcludedDomain] = useState('');
  const [pingResult, setPingResult] = useState<string | null>(null);

  useEffect(() => {
    setAccountName(bound.accountName);
    setEmail(bound.email);
    setWorkspaceName(bound.workspaceName);
    setAuthProvider(bound.authProvider);
    setSyncEndpoint(bound.syncEndpoint);
    if (!bound.isBound) {
      setEditingAccountForm(true);
    }
  }, [
    bound.accountName,
    bound.authProvider,
    bound.email,
    bound.isBound,
    bound.syncEndpoint,
    bound.workspaceName,
  ]);

  const queuedCount = ext.recentCaptures.filter(
    (r) => r.status === 'queued_offline'
  ).length;
  const isPaused = Boolean(
    ext.autoPausedUntilMs && ext.autoPausedUntilMs > Date.now()
  );

  const handleBindSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountName.trim() || !email.trim()) {
      emitTactileToast(
        L({
          'zh-CN': '请填写账户名称与绑定邮箱',
          'zh-TW': '請填寫帳戶名稱與綁定郵箱',
          'en-US': 'Please enter an account name and email',
        }),
        'info'
      );
      return;
    }
    gscActions.bindExtensionAccount({
      accountName,
      email,
      workspaceName,
      authProvider,
      syncEndpoint,
    });
    setEditingAccountForm(false);
    emitTactileToast(
      L({
        'zh-CN': `已绑定账户 ${accountName.trim()} 并同步上下文网关`,
        'zh-TW': `已綁定帳戶 ${accountName.trim()} 並同步上下文閘道`,
        'en-US': `Bound ${accountName.trim()} and synced context gateway`,
      }),
      'success'
    );
  };

  const handleSwitchLocalUser = (userId: string) => {
    const target = store.users.find((u) => u.id === userId);
    if (!target) return;
    const derivedEmail =
      target.id === 'user_ceaser'
        ? 'zhaoceaser@gmail.com'
        : `${target.id.replace('user_', '')}@gsc.workspace`;
    gscActions.bindExtensionAccount({
      userId: target.id,
      accountName: target.name,
      email: derivedEmail,
      workspaceName: L({
        'zh-CN': `${target.name} 的上下文工作台`,
        'zh-TW': `${target.name} 的上下文工作台`,
        'en-US': `${target.name}'s Context Workspace`,
      }),
      authProvider: 'gsc_local',
      syncEndpoint,
    });
    setEditingAccountForm(false);
    emitTactileToast(
      L({
        'zh-CN': `已切换并绑定本地账户：${target.name}`,
        'zh-TW': `已切換並綁定本地帳戶：${target.name}`,
        'en-US': `Switched and bound local account: ${target.name}`,
      }),
      'success'
    );
  };

  const handleUnbind = () => {
    gscActions.unbindExtensionAccount();
    setEditingAccountForm(true);
    emitTactileToast(
      L({
        'zh-CN': '已解绑账户，拓展已切换为本地离线暂存模式',
        'zh-TW': '已解除綁定帳戶，擴充功能已切換為本地離線暫存模式',
        'en-US': 'Account unbound; extension switched to local offline staging mode',
      }),
      'info'
    );
  };

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRulePattern.trim()) return;
    gscActions.addExtensionAutoRule(newRulePattern, newRuleLabel || newRulePattern);
    setNewRulePattern('');
    setNewRuleLabel('');
    emitTactileToast(
      L({
        'zh-CN': '已新增自动采集规则',
        'zh-TW': '已新增自動採集規則',
        'en-US': 'Added auto-capture rule',
      }),
      'success'
    );
  };

  const handleAddExcluded = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExcludedDomain.trim()) return;
    gscActions.excludeExtensionDomain(newExcludedDomain);
    setNewExcludedDomain('');
    emitTactileToast(
      L({
        'zh-CN': '已加入排除站点名单',
        'zh-TW': '已加入排除網站名單',
        'en-US': 'Added to excluded sites',
      }),
      'info'
    );
  };

  const handleTestEndpoint = () => {
    const latency = 18 + Math.floor(Math.random() * 24);
    setPingResult(
      L({
        'zh-CN': `连通正常 · ${latency} ms`,
        'zh-TW': `連線正常 · ${latency} ms`,
        'en-US': `Reachable · ${latency} ms`,
      })
    );
    emitTactileToast(
      L({
        'zh-CN': `网关节点连通正常 (${latency} ms)`,
        'zh-TW': `閘道節點連線正常 (${latency} ms)`,
        'en-US': `Gateway endpoint reachable (${latency} ms)`,
      }),
      'success'
    );
  };

  const handleSyncConnection = () => {
    if (ext.connectionStatus === 'connected') {
      gscActions.setExtensionConnection('offline');
      emitTactileToast(
        L({
          'zh-CN': '已切换为离线队列模式',
          'zh-TW': '已切換為離線佇列模式',
          'en-US': 'Switched to offline queue mode',
        }),
        'info'
      );
      return;
    }
    const { flushedCount } = gscActions.setExtensionConnection('connected');
    if (flushedCount > 0) {
      emitTactileToast(
        L({
          'zh-CN': `已重新连线并同步 ${formatLocalizedNumber(flushedCount, language)} 条离线捕获`,
          'zh-TW': `已重新連線並同步 ${formatLocalizedNumber(flushedCount, language)} 條離線捕獲`,
          'en-US': `Reconnected and synced ${formatLocalizedNumber(flushedCount, language)} queued captures`,
        }),
        'success'
      );
    } else {
      emitTactileToast(
        L({
          'zh-CN': '已连接到 GSC 工作台',
          'zh-TW': '已連線到 GSC 工作台',
          'en-US': 'Connected to GSC workspace',
        }),
        'success'
      );
    }
  };

  return (
    <div
      className={
        embeddedInSync
          ? 'w-full space-y-5 pb-4'
          : 'mx-auto w-full max-w-[820px] space-y-5 pb-10'
      }
    >
      {/* 顶部标题行 */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--gsc-border-subtle)] pb-4">
        <div className="space-y-1">
          {!embeddedInSync && (
            <div className="flex items-center gap-2.5">
              {embeddedInBrowser && onBackToWebPage ? (
                <button
                  type="button"
                  onClick={onBackToWebPage}
                  className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>
                    {L({ 'zh-CN': '返回网页', 'zh-TW': '返回網頁', 'en-US': 'Back to Page' })}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate('/extension')}
                  className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>
                    {L({
                      'zh-CN': '返回浏览器拓展',
                      'zh-TW': '返回瀏覽器擴充功能',
                      'en-US': 'Back to Extension',
                    })}
                  </span>
                </button>
              )}
              <span aria-hidden="true" className="text-[var(--gsc-border-strong)]">
                /
              </span>
              <span className="text-[12.5px] font-medium text-[var(--gsc-ink-muted)]">
                Gateway Options
              </span>
            </div>
          )}
          <h2 className="text-[18px] font-semibold tracking-tight text-[var(--gsc-ink-primary)] [text-wrap:balance]">
            {L({
              'zh-CN': 'Chrome 浏览器拓展与采集网关',
              'zh-TW': 'Chrome 瀏覽器擴充功能與採集閘道',
              'en-US': 'Chrome Browser Extension & Capture Gateway',
            })}
          </h2>
          <p className="text-[13px] text-[var(--gsc-ink-secondary)]">
            {L({
              'zh-CN': '管理绑定的 GSC 工作台账户、同步端点、默认采集方式与自动收录规则。',
              'zh-TW': '管理綁定的 GSC 工作台帳戶、同步端點、預設採集方式與自動收錄規則。',
              'en-US':
                'Manage bound GSC workspace accounts, sync endpoints, default capture modes, and auto-capture rules.',
            })}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {embeddedInSync ? (
            <ActionButton
              variant="cf-primary"
              size="sm"
              className="whitespace-nowrap shrink-0"
              onClick={() => navigate('/extension')}
            >
              <span>
                {L({
                  'zh-CN': '打开 Side Panel 交互原型',
                  'zh-TW': '開啟 Side Panel 互動原型',
                  'en-US': 'Open Side Panel Prototype',
                })}
              </span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </ActionButton>
          ) : (
            <>
              {embeddedInBrowser && (
                <ActionButton
                  variant="outline"
                  size="sm"
                  className="whitespace-nowrap shrink-0"
                  onClick={() => navigate('/extension/settings')}
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>
                    {L({
                      'zh-CN': '独立页面打开',
                      'zh-TW': '獨立頁面開啟',
                      'en-US': 'Open Standalone',
                    })}
                  </span>
                </ActionButton>
              )}
              <ActionButton
                variant="outline"
                size="sm"
                className="whitespace-nowrap shrink-0"
                onClick={() => navigate('/settings')}
              >
                <span>
                  {L({
                    'zh-CN': '主应用设置',
                    'zh-TW': '主應用設定',
                    'en-US': 'Workspace Settings',
                  })}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </ActionButton>
            </>
          )}
        </div>
      </div>

      {/* 色块 1：账户绑定与工作区同步（Cobalt Azure Glass） */}
      <section
        aria-label={L({
          'zh-CN': '账户绑定与工作区同步',
          'zh-TW': '帳戶綁定與工作區同步',
          'en-US': 'Account Binding & Workspace Sync',
        })}
        className="gsc-color-block gsc-block-context p-5 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="text-[15px] font-semibold text-[var(--gsc-ink-primary)]">
                {L({
                  'zh-CN': '账户绑定与工作区同步',
                  'zh-TW': '帳戶綁定與工作區同步',
                  'en-US': 'Account Binding & Workspace Sync',
                })}
              </span>
              <span
                className={`inline-flex items-center gap-1 text-[12px] font-medium ${
                  bound.isBound
                    ? 'text-[var(--gsc-emerald)]'
                    : 'text-[var(--gsc-amber)]'
                }`}
              >
                {bound.isBound ? (
                  <>
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>
                      {L({ 'zh-CN': '已绑定', 'zh-TW': '已綁定', 'en-US': 'Bound' })}
                    </span>
                  </>
                ) : (
                  <>
                    <Unlink className="h-3.5 w-3.5" />
                    <span>
                      {L({
                        'zh-CN': '未绑定（本地访客模式）',
                        'zh-TW': '未綁定（本地訪客模式）',
                        'en-US': 'Unbound (Local Guest Mode)',
                      })}
                    </span>
                  </>
                )}
              </span>
            </div>
            <p className="text-[12.5px] text-[var(--gsc-ink-secondary)]">
              {L({
                'zh-CN': '将浏览器捕捉到的网页与划词摘录实时写入所选账户的 GSC 工作台与 Context。',
                'zh-TW': '將瀏覽器捕捉到的網頁與劃詞摘錄即時寫入所選帳戶的 GSC 工作台與 Context。',
                'en-US':
                  'Stream captured pages and excerpts directly into the selected GSC workspace and Context.',
              })}
            </p>
          </div>

          {bound.isBound && (
            <div className="flex items-center gap-2">
              <ActionButton
                variant="outline"
                size="sm"
                className="whitespace-nowrap shrink-0"
                onClick={() => setEditingAccountForm((prev) => !prev)}
              >
                {editingAccountForm
                  ? L({ 'zh-CN': '收起表单', 'zh-TW': '收合表單', 'en-US': 'Collapse Form' })
                  : L({ 'zh-CN': '更换绑定', 'zh-TW': '更換綁定', 'en-US': 'Change Binding' })}
              </ActionButton>
              <ActionButton
                variant="outline"
                size="sm"
                className="whitespace-nowrap shrink-0"
                onClick={handleUnbind}
              >
                <Unlink className="h-3.5 w-3.5" />
                <span>{L({ 'zh-CN': '解绑', 'zh-TW': '解除綁定', 'en-US': 'Unbind' })}</span>
              </ActionButton>
            </div>
          )}
        </div>

        {/* 当前已绑定身份展示 */}
        {bound.isBound && (
          <div className="gsc-inner-well rounded-[10px] p-3.5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[14px] font-semibold text-white shadow-sm"
                style={{
                  backgroundColor:
                    store.users.find((u) => u.id === store.loggedInUserId)?.color ??
                    '#0051c3',
                }}
              >
                {bound.accountName.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2 text-[14px] font-semibold text-[var(--gsc-ink-primary)]">
                  <span>{bound.accountName}</span>
                  <span aria-hidden="true" className="text-[var(--gsc-ink-muted)] font-normal">
                    ·
                  </span>
                  <span className="font-mono-tabular text-[12.5px] font-normal text-[var(--gsc-ink-secondary)]">
                    {bound.email}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-[var(--gsc-ink-muted)]">
                  <span>{bound.workspaceName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{providerLabels[bound.authProvider]}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">
                    {L({
                      'zh-CN': `绑定于 ${formatRelativeTime(bound.boundAt, language)}`,
                      'zh-TW': `綁定於 ${formatRelativeTime(bound.boundAt, language)}`,
                      'en-US': `Bound ${formatRelativeTime(bound.boundAt, language)}`,
                    })}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('/login')}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--cf-blue)] hover:underline shrink-0 cursor-pointer whitespace-nowrap"
            >
              <span>
                {L({
                  'zh-CN': '管理 GSC 主账户',
                  'zh-TW': '管理 GSC 主帳戶',
                  'en-US': 'Manage Primary GSC Account',
                })}
              </span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* 快速切换本地已登录工作台身份 */}
        <div className="space-y-2">
          <div className="text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
            {L({
              'zh-CN': '快速切换并绑定本机工作台身份',
              'zh-TW': '快速切換並綁定本機工作台身分',
              'en-US': 'Quick-switch & bind local workspace profile',
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {store.users.map((u) => {
              const isCurrent =
                bound.isBound &&
                store.loggedInUserId === u.id &&
                bound.accountName === u.name;
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => handleSwitchLocalUser(u.id)}
                  className={`cf-keycap inline-flex items-center gap-2 rounded-[8px] px-3 py-1.5 text-[12.5px] font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    isCurrent
                      ? 'bg-[var(--cf-blue)] text-white shadow-sm'
                      : 'gsc-inner-well text-[var(--gsc-ink-primary)] hover:border-[var(--cf-blue)]/40'
                  }`}
                >
                  <span
                    className="flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold text-white shrink-0"
                    style={{ backgroundColor: u.color }}
                  >
                    {u.initial}
                  </span>
                  <span>{u.name}</span>
                  <span
                    className={`text-[11px] ${
                      isCurrent ? 'text-white/80' : 'text-[var(--gsc-ink-muted)]'
                    }`}
                  >
                    {u.roleLabel}
                  </span>
                  {isCurrent && <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
                </button>
              );
            })}
          </div>
        </div>

        {/* 绑定或更改外部 / 云端账号表单 */}
        {editingAccountForm && (
          <form
            onSubmit={handleBindSubmit}
            className="gsc-inner-well rounded-[10px] p-4 space-y-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-[var(--gsc-ink-primary)]">
                {L({
                  'zh-CN': '绑定外部账号或指定同步工作区',
                  'zh-TW': '綁定外部帳號或指定同步工作區',
                  'en-US': 'Bind External Account or Sync Workspace',
                })}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'google', label: 'Google' },
                    { id: 'github', label: 'GitHub' },
                    {
                      id: 'email',
                      label: L({
                        'zh-CN': '邮箱直连',
                        'zh-TW': '郵箱直連',
                        'en-US': 'Email Direct',
                      }),
                    },
                    {
                      id: 'gsc_local',
                      label: L({
                        'zh-CN': '本地节点',
                        'zh-TW': '本地節點',
                        'en-US': 'Local Node',
                      }),
                    },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setAuthProvider(p.id)}
                    className={`rounded-[6px] px-2.5 py-1 text-[11.5px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      authProvider === p.id
                        ? 'bg-[var(--cf-blue)] text-white'
                        : 'bg-[var(--gsc-surface-muted)]/70 text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="ext-bind-name"
                  className="text-[11.5px] font-medium text-[var(--gsc-ink-secondary)]"
                >
                  {L({ 'zh-CN': '显示名称', 'zh-TW': '顯示名稱', 'en-US': 'Display Name' })}
                </label>
                <input
                  id="ext-bind-name"
                  type="text"
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  placeholder={L({
                    'zh-CN': '例如 Ceaser',
                    'zh-TW': '例如 Ceaser',
                    'en-US': 'e.g. Ceaser',
                  })}
                  className="h-8 w-full rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/85 px-2.5 text-[12.5px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-blue)]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="ext-bind-email"
                  className="text-[11.5px] font-medium text-[var(--gsc-ink-secondary)]"
                >
                  {L({ 'zh-CN': '绑定邮箱', 'zh-TW': '綁定郵箱', 'en-US': 'Email' })}
                </label>
                <input
                  id="ext-bind-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="h-8 w-full rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/85 px-2.5 text-[12.5px] font-mono-tabular text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-blue)]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="ext-bind-workspace"
                  className="text-[11.5px] font-medium text-[var(--gsc-ink-secondary)]"
                >
                  {L({
                    'zh-CN': '目标工作区名称',
                    'zh-TW': '目標工作區名稱',
                    'en-US': 'Target Workspace Name',
                  })}
                </label>
                <input
                  id="ext-bind-workspace"
                  type="text"
                  value={workspaceName}
                  onChange={(e) => setWorkspaceName(e.target.value)}
                  placeholder={L({
                    'zh-CN': '例如 Ceaser 的全局上下文工作台',
                    'zh-TW': '例如 Ceaser 的全域上下文工作台',
                    'en-US': "e.g. Ceaser's Global Context Workspace",
                  })}
                  className="h-8 w-full rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/85 px-2.5 text-[12.5px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-blue)]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="ext-bind-endpoint"
                  className="text-[11.5px] font-medium text-[var(--gsc-ink-secondary)]"
                >
                  {L({
                    'zh-CN': '网关同步地址',
                    'zh-TW': '閘道同步位址',
                    'en-US': 'Gateway Sync Endpoint',
                  })}
                </label>
                <input
                  id="ext-bind-endpoint"
                  type="text"
                  value={syncEndpoint}
                  onChange={(e) => setSyncEndpoint(e.target.value)}
                  placeholder="https://gateway.gsc.local/v1"
                  className="h-8 w-full rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/85 px-2.5 text-[12px] font-mono-tabular text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-blue)]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--cf-blue)] hover:underline cursor-pointer whitespace-nowrap"
              >
                <UserCheck className="h-3.5 w-3.5" />
                <span>
                  {L({
                    'zh-CN': '使用登录/注册页创建新身份 ↗',
                    'zh-TW': '使用登入/註冊頁建立新身分 ↗',
                    'en-US': 'Create a new profile via Sign In / Sign Up ↗',
                  })}
                </span>
              </button>

              <ActionButton
                type="submit"
                variant="cf-primary"
                size="sm"
                className="whitespace-nowrap shrink-0"
              >
                <Link2 className="h-3.5 w-3.5" />
                <span>
                  {bound.isBound
                    ? L({
                        'zh-CN': '更新账户绑定',
                        'zh-TW': '更新帳戶綁定',
                        'en-US': 'Update Account Binding',
                      })
                    : L({
                        'zh-CN': '立即绑定并同步',
                        'zh-TW': '立即綁定並同步',
                        'en-US': 'Bind & Sync Now',
                      })}
                </span>
              </ActionButton>
            </div>
          </form>
        )}
      </section>

      {/* 双列色块行：采集默认设置（暖琥珀橙） + 外观与网关连接（鼠尾草绿） */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
        {/* 色块 2：采集默认行为与快捷键（Amber Optical Glass） */}
        <section
          aria-label={L({
            'zh-CN': '采集默认行为',
            'zh-TW': '採集預設行為',
            'en-US': 'Default Capture Behavior',
          })}
          className="gsc-color-block gsc-block-capture p-5 space-y-4 flex flex-col justify-between"
        >
          <div className="space-y-4">
            <div className="space-y-0.5">
              <h2 className="text-[15px] font-semibold text-[var(--gsc-ink-primary)]">
                {L({
                  'zh-CN': '采集默认行为',
                  'zh-TW': '採集預設行為',
                  'en-US': 'Default Capture Behavior',
                })}
              </h2>
              <p className="text-[12px] text-[var(--gsc-ink-secondary)]">
                {L({
                  'zh-CN': '设定打开 Side Panel 时的默认采集形式与网页划词交互。',
                  'zh-TW': '設定開啟 Side Panel 時的預設採集形式與網頁劃詞互動。',
                  'en-US':
                    'Configure the default capture format and in-page selection popover.',
                })}
              </p>
            </div>

            <div className="gsc-inner-well rounded-[10px] p-3 flex items-center justify-between gap-3">
              <span className="text-[12.5px] font-medium text-[var(--gsc-ink-primary)]">
                {L({
                  'zh-CN': '默认捕获模式',
                  'zh-TW': '預設捕獲模式',
                  'en-US': 'Default Capture Mode',
                })}
              </span>
              <SegmentedControl<ExtensionCaptureMode>
                size="xs"
                tone="orange"
                ariaLabel={L({
                  'zh-CN': '默认捕获模式',
                  'zh-TW': '預設捕獲模式',
                  'en-US': 'Default capture mode',
                })}
                value={ext.defaultCaptureMode}
                onChange={(next) => {
                  gscActions.updateExtensionPreferences({ defaultCaptureMode: next });
                  onCaptureModeChanged?.(next);
                }}
                options={[
                  { id: 'page', label: 'Page' },
                  { id: 'selection', label: 'Selection' },
                  { id: 'link', label: 'Link' },
                ]}
              />
            </div>

            <div className="gsc-inner-well rounded-[10px] divide-y divide-[var(--gsc-border-subtle)] px-3">
              <label className="flex items-center justify-between gap-3 py-2.5 cursor-pointer">
                <div className="space-y-0.5">
                  <div className="text-[12.5px] font-medium text-[var(--gsc-ink-primary)]">
                    {L({
                      'zh-CN': '记住上次选择的 Context',
                      'zh-TW': '記住上次選擇的 Context',
                      'en-US': 'Remember last selected Context',
                    })}
                  </div>
                  <div className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                    {L({
                      'zh-CN': '下次捕获自动沿用最近归属上下文',
                      'zh-TW': '下次捕獲自動沿用最近歸屬上下文',
                      'en-US': 'Reuse the most recent Context assignment on next capture',
                    })}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={ext.rememberLastContext}
                  onChange={() =>
                    gscActions.updateExtensionPreferences({
                      rememberLastContext: !ext.rememberLastContext,
                    })
                  }
                  className="h-4 w-4 accent-[var(--cf-orange)] cursor-pointer shrink-0"
                />
              </label>

              <label className="flex items-center justify-between gap-3 py-2.5 cursor-pointer">
                <div className="space-y-0.5">
                  <div className="text-[12.5px] font-medium text-[var(--gsc-ink-primary)]">
                    {L({
                      'zh-CN': '网页正文划词浮窗',
                      'zh-TW': '網頁正文劃詞浮窗',
                      'en-US': 'In-page selection floating popover',
                    })}
                  </div>
                  <div className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                    {L({
                      'zh-CN': '选中段落文本时原地弹出玻璃快捷条',
                      'zh-TW': '選取段落文字時原地彈出玻璃快捷條',
                      'en-US': 'Show an inline quick-clip bar when highlighting page text',
                    })}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={ext.floatingPopoverEnabled}
                  onChange={() =>
                    gscActions.updateExtensionPreferences({
                      floatingPopoverEnabled: !ext.floatingPopoverEnabled,
                    })
                  }
                  className="h-4 w-4 accent-[var(--cf-orange)] cursor-pointer shrink-0"
                />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1 text-[11.5px] text-[var(--gsc-ink-secondary)]">
            <div className="flex items-center justify-between">
              <span>
                {L({ 'zh-CN': '切换模式', 'zh-TW': '切換模式', 'en-US': 'Switch mode' })}
              </span>
              <span className="flex items-center gap-0.5">
                <kbd className="gsc-kbd">1</kbd>
                <kbd className="gsc-kbd">2</kbd>
                <kbd className="gsc-kbd">3</kbd>
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>
                {L({ 'zh-CN': '执行捕获', 'zh-TW': '執行捕獲', 'en-US': 'Capture' })}
              </span>
              <kbd className="gsc-kbd">⌘ ⏎</kbd>
            </div>
            <div className="flex items-center justify-between">
              <span>
                {L({
                  'zh-CN': '搜索 Context',
                  'zh-TW': '搜尋 Context',
                  'en-US': 'Search Context',
                })}
              </span>
              <kbd className="gsc-kbd">⌘ K</kbd>
            </div>
            <div className="flex items-center justify-between">
              <span>
                {L({ 'zh-CN': '开关面板', 'zh-TW': '開關面板', 'en-US': 'Toggle panel' })}
              </span>
              <kbd className="gsc-kbd">⌘ .</kbd>
            </div>
          </div>
        </section>

        {/* 色块 3：网关连接与外观主题（Jade Mint Optical Glass） */}
        <section
          aria-label={L({
            'zh-CN': '网关连接与外观',
            'zh-TW': '閘道連線與外觀',
            'en-US': 'Gateway Connection & Appearance',
          })}
          className="gsc-color-block gsc-block-recent p-5 space-y-4 flex flex-col justify-between"
        >
          <div className="space-y-4">
            <div className="space-y-0.5">
              <h2 className="text-[15px] font-semibold text-[var(--gsc-ink-primary)]">
                {L({
                  'zh-CN': '网关连接与外观',
                  'zh-TW': '閘道連線與外觀',
                  'en-US': 'Gateway Connection & Appearance',
                })}
              </h2>
              <p className="text-[12px] text-[var(--gsc-ink-secondary)]">
                {L({
                  'zh-CN': '控制离线队列策略、同步延迟探测与昼夜主题外观。',
                  'zh-TW': '控制離線佇列策略、同步延遲探測與晝夜主題外觀。',
                  'en-US': 'Control offline queue policy, endpoint latency checks, and theme.',
                })}
              </p>
            </div>

            <div className="gsc-inner-well rounded-[10px] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[12.5px] font-medium text-[var(--gsc-ink-primary)] min-w-0">
                  {ext.connectionStatus === 'connected' ? (
                    <>
                      <Wifi className="h-4 w-4 text-[var(--gsc-emerald)] shrink-0" />
                      <span className="truncate">
                        {L({
                          'zh-CN': '已连接 GSC 主工作台',
                          'zh-TW': '已連線 GSC 主工作台',
                          'en-US': 'Connected to GSC Workspace',
                        })}
                      </span>
                    </>
                  ) : (
                    <>
                      <WifiOff className="h-4 w-4 text-[var(--gsc-amber)] shrink-0" />
                      <span className="truncate">
                        {L({
                          'zh-CN': `离线队列模式（待同步 ${formatLocalizedNumber(queuedCount, language)} 条）`,
                          'zh-TW': `離線佇列模式（待同步 ${formatLocalizedNumber(queuedCount, language)} 條）`,
                          'en-US': `Offline queue (${formatLocalizedNumber(queuedCount, language)} pending)`,
                        })}
                      </span>
                    </>
                  )}
                </div>

                <ActionButton
                  variant="outline"
                  size="sm"
                  className="whitespace-nowrap shrink-0"
                  onClick={handleSyncConnection}
                >
                  {ext.connectionStatus === 'connected'
                    ? L({ 'zh-CN': '模拟离线', 'zh-TW': '模擬離線', 'en-US': 'Go Offline' })
                    : L({
                        'zh-CN': '立即重连同步',
                        'zh-TW': '立即重連同步',
                        'en-US': 'Reconnect & Sync',
                      })}
                </ActionButton>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-[var(--gsc-border-subtle)] pt-2.5 text-[12px]">
                <span className="font-mono-tabular text-[var(--gsc-ink-muted)] truncate">
                  {pingResult ?? bound.syncEndpoint}
                </span>
                <button
                  type="button"
                  onClick={handleTestEndpoint}
                  className="inline-flex items-center gap-1 font-medium text-[var(--cf-blue)] hover:underline shrink-0 cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>{L({ 'zh-CN': '测速', 'zh-TW': '測速', 'en-US': 'Ping' })}</span>
                </button>
              </div>
            </div>

            <div className="gsc-inner-well rounded-[10px] p-3 flex items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-[12.5px] font-medium text-[var(--gsc-ink-primary)]">
                  {L({ 'zh-CN': '外观模式', 'zh-TW': '外觀模式', 'en-US': 'Appearance' })}
                </div>
                <div className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                  {L({
                    'zh-CN': '与主工作台实时同步 Liquid Glass 昼夜质感',
                    'zh-TW': '與主工作台即時同步 Liquid Glass 晝夜質感',
                    'en-US': 'Syncs light & dark Liquid Glass surface with workspace',
                  })}
                </div>
              </div>

              <ActionButton
                variant="outline"
                size="sm"
                className="whitespace-nowrap shrink-0"
                onClick={() => gscActions.toggleTheme()}
              >
                {store.settings.theme === 'light' ? (
                  <>
                    <Moon className="h-3.5 w-3.5" />
                    <span>
                      {L({ 'zh-CN': '切至深色', 'zh-TW': '切至深色', 'en-US': 'Dark Mode' })}
                    </span>
                  </>
                ) : (
                  <>
                    <Sun className="h-3.5 w-3.5" />
                    <span>
                      {L({ 'zh-CN': '切至浅色', 'zh-TW': '切至淺色', 'en-US': 'Light Mode' })}
                    </span>
                  </>
                )}
              </ActionButton>
            </div>

            <div className="gsc-inner-well rounded-[10px] p-3 flex items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-[12.5px] font-medium text-[var(--gsc-ink-primary)]">
                  {L({
                    'zh-CN': '界面语言 / Language',
                    'zh-TW': '介面語言 / Language',
                    'en-US': 'Interface Language',
                  })}
                </div>
                <div className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                  {L({
                    'zh-CN': '同步切换主工作台导航与时间戳语言',
                    'zh-TW': '同步切換主工作台導覽與時間戳語言',
                    'en-US': 'Syncs navigation, UI copy, and timestamp locale',
                  })}
                </div>
              </div>

              <div className="flex items-center gap-1 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/80 p-0.5 shrink-0">
                {(
                  [
                    { id: 'zh-CN', label: '简中' },
                    { id: 'zh-TW', label: '繁中' },
                    { id: 'en-US', label: 'EN' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      gscActions.updateSettings({ language: opt.id });
                      emitTactileToast(
                        opt.id === 'en-US'
                          ? 'Switched to English'
                          : opt.id === 'zh-TW'
                          ? '已切換為繁體中文'
                          : '已切换为简体中文',
                        'success'
                      );
                    }}
                    className={`rounded-[5px] px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      store.settings.language === opt.id
                        ? 'bg-[var(--cf-orange)] text-white'
                        : 'text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-[12px] text-[var(--gsc-ink-secondary)] pt-1">
            <span>
              {L({
                'zh-CN': `累计扩展采集记录：${formatLocalizedNumber(ext.recentCaptures.length, language)} 条`,
                'zh-TW': `累計擴充採集記錄：${formatLocalizedNumber(ext.recentCaptures.length, language)} 條`,
                'en-US': `Total captured items: ${formatLocalizedNumber(ext.recentCaptures.length, language)}`,
              })}
            </span>
            <button
              type="button"
              onClick={() => navigate('/raw')}
              className="inline-flex items-center gap-1 font-medium text-[var(--cf-blue)] hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>
                {L({
                  'zh-CN': '管理全部材料',
                  'zh-TW': '管理全部材料',
                  'en-US': 'Manage All Materials',
                })}
              </span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      </div>

      {/* 色块 4：Auto Mode 自动采集规则与排除名单（Tau Rose Optical Glass） */}
      <section
        aria-label={L({
          'zh-CN': '自动规则与排除网站',
          'zh-TW': '自動規則與排除網站',
          'en-US': 'Auto Rules & Excluded Sites',
        })}
        className={`gsc-color-block p-5 space-y-4 ${
          ext.autoModeEnabled ? 'gsc-block-auto' : 'gsc-block-auto-off'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-semibold text-[var(--gsc-ink-primary)]">
                {L({
                  'zh-CN': 'Auto Mode 自动采集规则与排除名单',
                  'zh-TW': 'Auto Mode 自動採集規則與排除名單',
                  'en-US': 'Auto Mode Capture Rules & Exclusions',
                })}
              </h2>
              <span className="text-[12px] font-medium text-[#be366f] dark:text-[#f28db6]">
                {!ext.autoModeEnabled
                  ? L({ 'zh-CN': '已关闭', 'zh-TW': '已關閉', 'en-US': 'Off' })
                  : isPaused
                  ? L({
                      'zh-CN': '已暂停 30 分钟',
                      'zh-TW': '已暫停 30 分鐘',
                      'en-US': 'Paused 30m',
                    })
                  : L({
                      'zh-CN': `${formatLocalizedNumber(ext.autoRules.filter((r) => r.enabled).length, language)} 条规则监听中`,
                      'zh-TW': `${formatLocalizedNumber(ext.autoRules.filter((r) => r.enabled).length, language)} 條規則監聽中`,
                      'en-US': `${formatLocalizedNumber(ext.autoRules.filter((r) => r.enabled).length, language)} active rules`,
                    })}
              </span>
            </div>
            <p className="text-[12.5px] text-[var(--gsc-ink-secondary)]">
              {L({
                'zh-CN':
                  '访问命中通配符规则的网站时自动入库草稿；排除名单中的域名绝不会被自动捕获。',
                'zh-TW':
                  '造訪命中萬用字元規則的網站時自動入庫草稿；排除名單中的網域絕不會被自動捕獲。',
                'en-US':
                  'Automatically stage pages matching wildcard rules into Inbox Drafts; excluded domains are never auto-captured.',
              })}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {ext.autoModeEnabled && (
              <ActionButton
                variant="outline"
                size="sm"
                className="whitespace-nowrap shrink-0"
                onClick={() =>
                  gscActions.pauseExtensionAutoMode(isPaused ? null : 30)
                }
              >
                {isPaused ? (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    <span>
                      {L({
                        'zh-CN': '立即恢复',
                        'zh-TW': '立即恢復',
                        'en-US': 'Resume Now',
                      })}
                    </span>
                  </>
                ) : (
                  <>
                    <Pause className="h-3.5 w-3.5" />
                    <span>
                      {L({
                        'zh-CN': '暂停 30 分钟',
                        'zh-TW': '暫停 30 分鐘',
                        'en-US': 'Pause 30m',
                      })}
                    </span>
                  </>
                )}
              </ActionButton>
            )}

            <button
              type="button"
              role="switch"
              aria-checked={ext.autoModeEnabled}
              aria-label={L({
                'zh-CN': '切换全局 Auto Mode',
                'zh-TW': '切換全域 Auto Mode',
                'en-US': 'Toggle global Auto Mode',
              })}
              onClick={() => gscActions.toggleExtensionAutoMode()}
              className={`relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                ext.autoModeEnabled
                  ? 'bg-[var(--gsc-tau)] border-[var(--gsc-tau)]'
                  : 'bg-[var(--gsc-surface-muted)] border-[var(--gsc-border-strong)]'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                  ext.autoModeEnabled ? 'translate-x-[18px]' : 'translate-x-[2px]'
                }`}
              />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* 左侧：网站通配规则 */}
          <div className="gsc-inner-well rounded-[10px] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-[12.5px] font-medium text-[var(--gsc-ink-primary)]">
              <span>
                {L({
                  'zh-CN': '自动收录规则',
                  'zh-TW': '自動收錄規則',
                  'en-US': 'Auto-Capture Rules',
                })}
              </span>
              <span className="font-mono-tabular text-[11.5px] text-[var(--gsc-ink-muted)]">
                {L({
                  'zh-CN': `${formatLocalizedNumber(ext.autoRules.length, language)} 条`,
                  'zh-TW': `${formatLocalizedNumber(ext.autoRules.length, language)} 條`,
                  'en-US': `${formatLocalizedNumber(ext.autoRules.length, language)} rules`,
                })}
              </span>
            </div>

            <ul className="space-y-1.5 max-h-[180px] overflow-y-auto pr-0.5">
              {ext.autoRules.map((rule) => (
                <li
                  key={rule.id}
                  className="flex items-center justify-between gap-2 rounded-[7px] bg-[var(--gsc-surface)]/75 px-2.5 py-1.5"
                >
                  <button
                    type="button"
                    onClick={() => gscActions.toggleExtensionAutoRule(rule.id)}
                    className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
                  >
                    <span
                      className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px] border transition-colors ${
                        rule.enabled
                          ? 'bg-[var(--gsc-tau)] border-[var(--gsc-tau)] text-white'
                          : 'border-[var(--gsc-border-strong)] bg-transparent'
                      }`}
                    >
                      {rule.enabled && <Check className="h-2.5 w-2.5" strokeWidth={2.5} />}
                    </span>
                    <span className="min-w-0">
                      <span className="block font-mono-tabular text-[12px] text-[var(--gsc-ink-primary)] truncate">
                        {rule.pattern}
                      </span>
                      <span className="block text-[11px] text-[var(--gsc-ink-muted)] truncate">
                        {rule.label}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => gscActions.removeExtensionAutoRule(rule.id)}
                    aria-label={L({
                      'zh-CN': `删除规则 ${rule.pattern}`,
                      'zh-TW': `刪除規則 ${rule.pattern}`,
                      'en-US': `Delete rule ${rule.pattern}`,
                    })}
                    className="text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-crimson)] shrink-0 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>

            <form onSubmit={handleAddRule} className="space-y-1.5 pt-1">
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newRulePattern}
                  onChange={(e) => setNewRulePattern(e.target.value)}
                  placeholder={L({
                    'zh-CN': '域名规则，如 *.arxiv.org',
                    'zh-TW': '網域規則，如 *.arxiv.org',
                    'en-US': 'Domain pattern, e.g. *.arxiv.org',
                  })}
                  className="h-8 flex-1 min-w-0 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/85 px-2.5 text-[12px] font-mono-tabular text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--gsc-tau)]"
                />
                <input
                  type="text"
                  value={newRuleLabel}
                  onChange={(e) => setNewRuleLabel(e.target.value)}
                  placeholder={L({
                    'zh-CN': '备注名称（可选）',
                    'zh-TW': '備註名稱（可選）',
                    'en-US': 'Label (optional)',
                  })}
                  className="h-8 w-28 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/85 px-2 text-[12px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--gsc-tau)]"
                />
                <ActionButton
                  type="submit"
                  variant="outline"
                  size="sm"
                  className="whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{L({ 'zh-CN': '添加', 'zh-TW': '新增', 'en-US': 'Add' })}</span>
                </ActionButton>
              </div>
            </form>
          </div>

          {/* 右侧：排除名单 */}
          <div className="gsc-inner-well rounded-[10px] p-3.5 space-y-2.5 flex flex-col justify-between">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-[12.5px] font-medium text-[var(--gsc-ink-primary)]">
                <span>
                  {L({
                    'zh-CN': '排除网站名单',
                    'zh-TW': '排除網站名單',
                    'en-US': 'Excluded Domains',
                  })}
                </span>
                <span className="font-mono-tabular text-[11.5px] text-[var(--gsc-ink-muted)]">
                  {L({
                    'zh-CN': `${formatLocalizedNumber(ext.excludedDomains.length, language)} 个域名`,
                    'zh-TW': `${formatLocalizedNumber(ext.excludedDomains.length, language)} 個網域`,
                    'en-US': `${formatLocalizedNumber(ext.excludedDomains.length, language)} domains`,
                  })}
                </span>
              </div>

              {ext.excludedDomains.length === 0 ? (
                <p className="text-[12px] text-[var(--gsc-ink-muted)] py-3">
                  {L({
                    'zh-CN': '暂未排除任何域名。',
                    'zh-TW': '暫未排除任何網域。',
                    'en-US': 'No excluded domains yet.',
                  })}
                </p>
              ) : (
                <ul className="divide-y divide-[var(--gsc-border-subtle)] max-h-[180px] overflow-y-auto">
                  {ext.excludedDomains.map((dom) => (
                    <li
                      key={dom}
                      className="flex items-center justify-between gap-2 py-1.5 text-[12px]"
                    >
                      <span className="font-mono-tabular text-[var(--gsc-ink-primary)] truncate">
                        {dom}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          gscActions.removeExcludedExtensionDomain(dom);
                          emitTactileToast(
                            L({
                              'zh-CN': `已取消排除 ${dom}`,
                              'zh-TW': `已取消排除 ${dom}`,
                              'en-US': `Removed exclusion for ${dom}`,
                            }),
                            'info'
                          );
                        }}
                        aria-label={L({
                          'zh-CN': `移除排除 ${dom}`,
                          'zh-TW': `移除排除 ${dom}`,
                          'en-US': `Remove exclusion ${dom}`,
                        })}
                        className="text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-crimson)] shrink-0 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <form onSubmit={handleAddExcluded} className="flex items-center gap-1.5 pt-1">
              <input
                type="text"
                value={newExcludedDomain}
                onChange={(e) => setNewExcludedDomain(e.target.value)}
                placeholder={L({
                  'zh-CN': '输入需排除域名，如 notion.so',
                  'zh-TW': '輸入需排除網域，如 notion.so',
                  'en-US': 'Domain to exclude, e.g. notion.so',
                })}
                className="h-8 flex-1 min-w-0 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/85 px-2.5 text-[12px] font-mono-tabular text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--gsc-tau)]"
              />
              <ActionButton
                type="submit"
                variant="outline"
                size="sm"
                className="whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{L({ 'zh-CN': '排除', 'zh-TW': '排除', 'en-US': 'Exclude' })}</span>
              </ActionButton>
            </form>
          </div>
        </div>
      </section>

      <div className="flex items-center justify-center gap-4 pt-1 text-[12px] text-[var(--gsc-ink-muted)]">
        <GSCLogo height={16} className="text-[var(--gsc-ink-muted)]" />
        <span>·</span>
        <span>
          {L({
            'zh-CN': 'Web 与 GSC 之间的轻量上下文网关',
            'zh-TW': 'Web 與 GSC 之間的輕量上下文閘道',
            'en-US': 'Lightweight context gateway between Web & GSC',
          })}
        </span>
      </div>
    </div>
  );
};
