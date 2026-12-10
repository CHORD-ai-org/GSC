import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Crown,
  Download,
  Eye,
  EyeOff,
  Globe,
  Languages,
  Layers,
  Lock,
  PanelRight,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Unlink,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { GammaSpirit, TauSpirit, ThinkingOrbs } from '../components/brand/BrandAssets';
import { getProviderCatalog, ProviderLogo } from '../components/brand/ProviderLogos';
import {
  ActionButton,
  EmptyState,
  PendingMarker,
  SegmentedControl,
  emitTactileToast,
} from '../components/ui/Primitives';
import { MODEL_TIERS, getPlanSpec } from '../data/plans';
import { formatMessage, getLocaleStrings, pickLang } from '../i18n/locale';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type {
  AppLanguageMode,
  CurrencyPreference,
  ExtensionCaptureMode,
  HourCyclePreference,
  ModelProviderId,
  TaskRouteConfig,
  TimezonePreference,
} from '../types/gsc';
import {
  TIMEZONE_OPTIONS,
  formatLocalizedCurrency,
  formatLocalizedNumber,
  formatRelativeTime,
  formatShortDate,
  resolveEffectiveCurrency,
  resolveEffectiveTimezone,
} from '../utils/time';
import { DocsPage } from './DocsPage';

export type SettingsSectionId =
  | 'general'
  | 'model'
  | 'preferences'
  | 'tags'
  | 'account'
  | 'integrations'
  | 'storage'
  | 'docs'
  | 'danger';

interface SettingsPageProps {
  initialSection?: SettingsSectionId;
}

function findProviderByModel(modelName: string): ModelProviderId {
  const found = getProviderCatalog('zh-CN').find((p) => p.models.includes(modelName));
  return found?.id ?? 'gemini';
}

const STANCE_OPTIONS: TaskRouteConfig['stance'][] = [
  '保守归纳',
  '均衡推理',
  '多视角对比',
];

const ToggleRow: React.FC<{
  title: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}> = ({ title, description, checked, onToggle }) => (
  <div className="flex min-h-[44px] items-center justify-between gap-4 py-2.5">
    <div className="space-y-0.5 min-w-0">
      <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)]">{title}</div>
      <div className="text-[12px] text-[var(--gsc-ink-muted)]">{description}</div>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-all duration-75 cursor-pointer ${
        checked
          ? 'bg-[var(--cf-orange)] border-[var(--cf-orange)] shadow-[var(--shadow-btn-primary)]'
          : 'bg-[var(--gsc-surface-muted)] border-[var(--gsc-border-strong)]'
      }`}
      style={!checked ? { boxShadow: 'var(--gsc-well-inset)' } : undefined}
    >
      <span
        className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-75 ${
          checked ? 'translate-x-6' : 'translate-x-0.5'
        }`}
      />
    </button>
  </div>
);

export const SettingsPage: React.FC<SettingsPageProps> = ({
  initialSection = 'general',
}) => {
  const store = useGscStore();
  const s = store.settings;
  const ext = store.extensionGateway;
  const t = getLocaleStrings(s.language);
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(s.language, m);
  const providerCatalog = useMemo(() => getProviderCatalog(s.language), [s.language]);
  const stanceLabel = (st: TaskRouteConfig['stance']) =>
    st === '保守归纳'
      ? L({ 'zh-CN': '保守归纳', 'zh-TW': '保守歸納', 'en-US': 'Conservative' })
      : st === '均衡推理'
      ? L({ 'zh-CN': '均衡推理', 'zh-TW': '均衡推理', 'en-US': 'Balanced' })
      : L({ 'zh-CN': '多视角对比', 'zh-TW': '多視角對比', 'en-US': 'Multi-Perspective' });

  const [activeSection, setActiveSection] = useState<SettingsSectionId>(initialSection);

  useEffect(() => {
    setActiveSection(initialSection);
  }, [initialSection]);

  // Model section local form state
  const [draftProviderId, setDraftProviderId] = useState<ModelProviderId>(s.providerId);
  const [draftModelName, setDraftModelName] = useState(s.modelName);
  const [draftBaseUrl, setDraftBaseUrl] = useState(s.baseUrl);
  const [draftRawKey, setDraftRawKey] = useState('');
  const [showKeyText, setShowKeyText] = useState(false);
  const [editingCredentials, setEditingCredentials] = useState(false);

  useEffect(() => {
    setDraftProviderId(s.providerId);
    setDraftModelName(s.modelName);
    setDraftBaseUrl(s.baseUrl);
  }, [s.providerId, s.modelName, s.baseUrl]);

  // Tags section local state
  const [newTagInputs, setNewTagInputs] = useState<Record<string, string>>({});

  // Danger zone & backup state
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [snapshotNotice, setSnapshotNotice] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const flashSaved = (msg?: string) => {
    setSavedNotice(msg ?? t.settings.savedToast);
  };

  useEffect(() => {
    if (!savedNotice) return;
    const timer = window.setTimeout(() => setSavedNotice(null), 2400);
    return () => window.clearTimeout(timer);
  }, [savedNotice]);

  const sub = store.subscription;
  const planSpec = getPlanSpec(sub.plan);
  const canCustomApi = planSpec.allowCustomApi;
  const activeTier = s.modelTier ?? 'heavy';
  const isCustomApiMode = s.modelSourceMode === 'custom_api' && canCustomApi;

  const activeProviderMeta =
    providerCatalog.find((p) => p.id === draftProviderId) ?? providerCatalog[0];

  const savedProviderMeta =
    providerCatalog.find((p) => p.id === s.providerId) ?? providerCatalog[0];

  const handleSelectProvider = (pid: ModelProviderId) => {
    if (!canCustomApi) {
      emitTactileToast(t.model.plusRequiredToast, 'info');
      navigate('/billing?plan=plus');
      return;
    }
    const meta = providerCatalog.find((p) => p.id === pid) ?? providerCatalog[0];
    setDraftProviderId(pid);
    setDraftModelName(meta.models[0]);
    setDraftBaseUrl(meta.defaultUrl);
    gscActions.saveModelConfig({
      providerId: pid,
      provider: meta.label,
      modelName: meta.models[0],
      baseUrl: meta.defaultUrl,
    });
    flashSaved(formatMessage(t.model.switchedModelToast, { provider: meta.label, model: meta.models[0] }));
  };

  const handleSaveCredentials = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCustomApi) {
      emitTactileToast(t.model.plusRequiredToast, 'info');
      navigate('/billing?plan=plus');
      return;
    }
    gscActions.saveModelConfig({
      providerId: draftProviderId,
      provider: activeProviderMeta.label,
      modelName: draftModelName,
      baseUrl: draftBaseUrl,
      rawKey: draftRawKey.trim() || undefined,
    });
    setDraftRawKey('');
    setEditingCredentials(false);
    flashSaved(t.settings.savedToast);
  };

  const storageSizeKb = useMemo(() => {
    try {
      const raw = window.localStorage.getItem('gsc_workspace_demo_v1') ?? '';
      return Math.max(1, Math.round((raw.length * 2) / 1024));
    } catch {
      return 18;
    }
  }, [store]);

  const handleExportSettingsSnapshot = () => {
    const safeSettings = { ...s, apiKeyMasked: s.keyConfigured ? '[REDACTED]' : '' };
    const blob = new Blob([JSON.stringify(safeSettings, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gsc-settings-snapshot.json';
    a.click();
    URL.revokeObjectURL(url);
    setSnapshotNotice(t.settings.storage.settingsSnapshotDone);
  };

  const handleExportFullWorkspace = () => {
    const safeStore = {
      exportedAt: new Date().toISOString(),
      users: store.users,
      items: store.items,
      clusters: store.clusters,
      proposals: store.proposals,
      events: store.events,
      settings: { ...s, apiKeyMasked: s.keyConfigured ? '[REDACTED]' : '' },
      extensionGateway: store.extensionGateway,
    };
    const blob = new Blob([JSON.stringify(safeStore, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gsc-workspace-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    setSnapshotNotice(t.settings.storage.workspaceSnapshotDone);
  };

  const navItems: Array<{ id: SettingsSectionId; label: string }> = [
    { id: 'general', label: t.settings.sections.general },
    { id: 'model', label: t.settings.sections.model },
    { id: 'preferences', label: t.settings.sections.preferences },
    { id: 'tags', label: t.settings.sections.tags },
    { id: 'account', label: t.settings.sections.account },
    { id: 'integrations', label: t.settings.sections.integrations },
    { id: 'storage', label: t.settings.sections.storage },
    { id: 'docs', label: t.settings.sections.docs },
    { id: 'danger', label: t.settings.sections.danger },
  ];

  const needsKey = savedProviderMeta.needsKey;
  const showEmptyModelState = needsKey && !s.keyConfigured && !editingCredentials;

  return (
    <div className="gsc-page-enter max-w-[1040px] space-y-6 pb-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight">{t.settings.pageTitle}</h1>
          <p className="mt-1 text-[13px] text-[var(--gsc-ink-muted)]">
            {t.settings.pageSubtitle}
          </p>
        </div>
        {savedNotice && (
          <div className="cf-card inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-[var(--gsc-ink-primary)]">
            <Check className="h-3.5 w-3.5 text-[var(--cf-orange)]" strokeWidth={1.75} />
            <span>{savedNotice}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[206px_1fr] gap-8">
        {/* 左侧分区导航 */}
        <nav aria-label={t.settings.pageTitle} className="space-y-1">
          {navItems.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => {
                setActiveSection(sec.id);
                navigate(`/settings/${sec.id}`);
              }}
              className={`block w-full text-left px-3 h-9 rounded-[6px] border text-[13px] transition-all duration-75 cursor-pointer ${
                activeSection === sec.id
                  ? 'bg-[var(--gsc-surface)] border-[var(--cf-orange)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                  : 'border-transparent text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)]/70'
              }`}
            >
              {sec.label}
            </button>
          ))}
        </nav>

        {/* 右侧主体内容 */}
        <div className="space-y-6 min-w-0">
          {/* ============================================================== */}
          {/* 0. 语言与外观（语言切换、时间格式、昼夜主题、字体与字号密度） */}
          {/* ============================================================== */}
          {activeSection === 'general' && (
            <div className="space-y-6">
              <section className="cf-card p-6 space-y-5">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-2 text-[var(--cf-blue)]">
                    <Languages className="h-4 w-4" strokeWidth={1.7} />
                  </div>
                  <div className="space-y-0.5">
                    <h2 className="text-[16px] font-semibold">
                      {t.settings.general.languageHeading}
                    </h2>
                    <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                      {t.settings.general.languageDesc}
                    </p>
                  </div>
                </div>

                <div className="divide-y divide-[var(--gsc-border)]">
                  {/* 界面语言切换（含跟随浏览器） */}
                  <div className="flex flex-wrap items-center justify-between gap-4 py-3">
                    <div className="space-y-0.5 min-w-0 max-w-[460px]">
                      <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)]">
                        {t.settings.general.interfaceLanguage}
                      </div>
                      <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {t.settings.general.interfaceLanguageHint}
                        {(s.languageMode ?? 'auto') === 'auto' && (
                          <span className="ml-1.5 text-[var(--gsc-ink-secondary)] font-medium">
                            ·{' '}
                            {formatMessage(t.lang.resolvedPrefix, {
                              lang:
                                s.language === 'en-US'
                                  ? t.lang.enUS
                                  : s.language === 'zh-TW'
                                  ? t.lang.zhTW
                                  : t.lang.zhCN,
                            })}
                          </span>
                        )}
                      </div>
                    </div>

                    <div
                      className="inline-flex flex-wrap rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5 shrink-0"
                      style={{ boxShadow: 'var(--gsc-well-inset)' }}
                      role="radiogroup"
                      aria-label={t.settings.general.interfaceLanguage}
                    >
                      {(
                        [
                          { id: 'auto', label: t.lang.autoOption },
                          { id: 'zh-CN', label: t.lang.zhCN },
                          { id: 'zh-TW', label: t.lang.zhTW },
                          { id: 'en-US', label: t.lang.enUS },
                        ] as const
                      ).map((langOpt) => {
                        const active = (s.languageMode ?? s.language) === langOpt.id;
                        return (
                          <button
                            key={langOpt.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => {
                              gscActions.updateSettings({
                                languageMode: langOpt.id as AppLanguageMode,
                              });
                              flashSaved(
                                langOpt.id === 'en-US'
                                  ? 'Language switched to English'
                                  : langOpt.id === 'zh-TW'
                                  ? '已切換為繁體中文'
                                  : langOpt.id === 'zh-CN'
                                  ? '已切换为简体中文'
                                  : t.settings.savedToast
                              );
                            }}
                            className={`px-3 h-7 rounded-[4px] text-[12px] whitespace-nowrap shrink-0 cursor-pointer transition-all duration-75 ${
                              active
                                ? 'bg-[var(--cf-orange)] text-white font-medium shadow-[var(--shadow-btn-primary)]'
                                : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                            }`}
                          >
                            {langOpt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 时区选择 */}
                  <div className="flex flex-wrap items-center justify-between gap-4 py-3">
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)]">
                        {t.lang.timezoneLabel}
                      </div>
                      <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {t.lang.timezoneHint} · {resolveEffectiveTimezone(s.timezone)}
                      </div>
                    </div>

                    <select
                      aria-label={t.lang.timezoneLabel}
                      value={s.timezone ?? 'auto'}
                      onChange={(e) => {
                        gscActions.updateSettings({
                          timezone: e.target.value as TimezonePreference,
                        });
                        flashSaved();
                      }}
                      className="cf-input-well h-8 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
                    >
                      {TIMEZONE_OPTIONS.map((tz) => {
                        const tzLabel =
                          s.language === 'en-US'
                            ? tz.labelEnUS
                            : s.language === 'zh-TW'
                            ? tz.labelZhTW
                            : tz.labelZhCN;
                        return (
                          <option key={tz.id} value={tz.id}>
                            {tzLabel} ({tz.offsetTag})
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  {/* 时间格式 */}
                  <div className="flex flex-wrap items-center justify-between gap-4 py-3">
                    <div className="space-y-0.5">
                      <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)]">
                        {t.settings.general.dateFormat}
                      </div>
                      <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {t.settings.general.dateFormatHint}
                      </div>
                    </div>

                    <select
                      aria-label={t.settings.general.dateFormat}
                      value={s.dateFormat}
                      onChange={(e) => {
                        gscActions.updateSettings({
                          dateFormat: e.target.value as 'relative' | 'absolute',
                        });
                        flashSaved();
                      }}
                      className="cf-input-well h-8 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
                    >
                      <option value="relative">{t.settings.general.dateRelative}</option>
                      <option value="absolute">{t.settings.general.dateAbsolute}</option>
                    </select>
                  </div>

                  {/* 时钟制式 (24h / 12h) */}
                  <div className="flex flex-wrap items-center justify-between gap-4 py-3">
                    <div className="space-y-0.5">
                      <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)]">
                        {t.lang.hourCycleLabel}
                      </div>
                      <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {t.lang.hourCycleHint}
                      </div>
                    </div>

                    <div
                      className="inline-flex rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5 shrink-0"
                      style={{ boxShadow: 'var(--gsc-well-inset)' }}
                      role="radiogroup"
                      aria-label={t.lang.hourCycleLabel}
                    >
                      {(
                        [
                          { id: '24h', label: t.lang.hour24 },
                          { id: '12h', label: t.lang.hour12 },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          role="radio"
                          aria-checked={(s.hourCycle ?? '24h') === opt.id}
                          onClick={() => {
                            gscActions.updateSettings({
                              hourCycle: opt.id as HourCyclePreference,
                            });
                            flashSaved();
                          }}
                          className={`px-3 h-7 rounded-[4px] text-[12px] whitespace-nowrap shrink-0 cursor-pointer transition-all duration-75 ${
                            (s.hourCycle ?? '24h') === opt.id
                              ? 'bg-[var(--cf-orange)] text-white font-medium shadow-[var(--shadow-btn-primary)]'
                              : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 货币格式 */}
                  <div className="flex flex-wrap items-center justify-between gap-4 py-3">
                    <div className="space-y-0.5">
                      <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)]">
                        {t.lang.currencyLabel}
                      </div>
                      <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {t.lang.currencyHint}
                      </div>
                    </div>

                    <div
                      className="inline-flex rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5 shrink-0"
                      style={{ boxShadow: 'var(--gsc-well-inset)' }}
                      role="radiogroup"
                      aria-label={t.lang.currencyLabel}
                    >
                      {(
                        [
                          { id: 'auto', label: t.lang.currencyAuto },
                          { id: 'CNY', label: t.lang.currencyCny },
                          { id: 'USD', label: t.lang.currencyUsd },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          role="radio"
                          aria-checked={(s.currencyPreference ?? 'auto') === opt.id}
                          onClick={() => {
                            gscActions.updateSettings({
                              currencyPreference: opt.id as CurrencyPreference,
                            });
                            flashSaved();
                          }}
                          className={`px-3 h-7 rounded-[4px] text-[12px] whitespace-nowrap shrink-0 cursor-pointer transition-all duration-75 ${
                            (s.currencyPreference ?? 'auto') === opt.id
                              ? 'bg-[var(--cf-orange)] text-white font-medium shadow-[var(--shadow-btn-primary)]'
                              : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 实时区域格式预览条（单层无边框嵌套） */}
                <div className="rounded-[10px] bg-[var(--gsc-surface-muted)]/60 px-4 py-3 space-y-2">
                  <div className="text-[11.5px] font-medium text-[var(--gsc-ink-muted)]">
                    {t.lang.previewHeading}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[12px]">
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-[11px] text-[var(--gsc-ink-muted)]">
                        {t.lang.previewRelative}
                      </div>
                      <div className="font-mono-tabular tabular-nums font-medium text-[var(--gsc-ink-primary)] truncate">
                        {formatRelativeTime('2026-11-30T09:15:00.000Z', s.language)}
                      </div>
                    </div>
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-[11px] text-[var(--gsc-ink-muted)]">
                        {t.lang.previewAbsolute}
                      </div>
                      <div className="font-mono-tabular tabular-nums font-medium text-[var(--gsc-ink-primary)] truncate">
                        {formatShortDate('2026-11-30T09:15:00.000Z', {
                          language: s.language,
                          timezone: s.timezone,
                          hourCycle: s.hourCycle,
                        })}
                      </div>
                    </div>
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-[11px] text-[var(--gsc-ink-muted)]">
                        {t.lang.previewNumber}
                      </div>
                      <div className="font-mono-tabular tabular-nums font-medium text-[var(--gsc-ink-primary)] truncate">
                        {formatLocalizedNumber(12340, s.language)}
                      </div>
                    </div>
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-[11px] text-[var(--gsc-ink-muted)]">
                        {t.lang.previewCurrency}
                      </div>
                      <div className="font-mono-tabular tabular-nums font-medium text-[var(--gsc-ink-primary)] truncate">
                        {(() => {
                          const curr = resolveEffectiveCurrency(
                            s.currencyPreference,
                            s.language
                          );
                          return `${formatLocalizedCurrency(
                            curr === 'CNY' ? 68 : 9.9,
                            curr,
                            s.language
                          )} ${t.system.billingPerMonth}`;
                        })()}
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              <section className="cf-card p-6 space-y-5">
                <div className="space-y-0.5">
                  <h2 className="text-[16px] font-semibold">
                    {t.settings.general.appearanceHeading}
                  </h2>
                  <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                    {t.settings.general.appearanceDesc}
                  </p>
                </div>

                <div className="divide-y divide-[var(--gsc-border)]">
                  {/* 昼夜主题（含跟随系统） */}
                  <div className="flex flex-wrap items-center justify-between gap-4 py-3">
                    <div className="space-y-0.5">
                      <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)]">
                        {t.settings.general.themeLabel}
                      </div>
                      <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {t.settings.general.themeHint}
                      </div>
                    </div>

                    <div
                      className="inline-flex rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5 shrink-0"
                      style={{ boxShadow: 'var(--gsc-well-inset)' }}
                    >
                      {(
                        [
                          { id: 'light', label: t.settings.general.themeLight },
                          { id: 'dark', label: t.settings.general.themeDark },
                          { id: 'system', label: t.settings.general.themeSystem },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            gscActions.updateSettings({ themeMode: opt.id });
                            flashSaved();
                          }}
                          className={`px-3 h-7 rounded-[4px] text-[12px] whitespace-nowrap cursor-pointer transition-all duration-75 ${
                            s.themeMode === opt.id
                              ? 'bg-[var(--cf-orange)] text-white font-medium shadow-[var(--shadow-btn-primary)]'
                              : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 英文排版字体 */}
                  <div className="flex flex-wrap items-center justify-between gap-4 py-3">
                    <div className="space-y-0.5">
                      <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)]">
                        {t.settings.general.englishFontLabel}
                      </div>
                      <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {t.settings.general.englishFontHint}
                      </div>
                    </div>

                    <div
                      className="inline-flex rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5 shrink-0"
                      style={{ boxShadow: 'var(--gsc-well-inset)' }}
                    >
                      {(
                        [
                          { id: 'sans', label: t.settings.general.fontSans },
                          { id: 'manrope', label: t.settings.general.fontManrope },
                          { id: 'system', label: t.settings.general.fontSystem },
                          { id: 'serif', label: t.settings.general.fontSerif },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            gscActions.updateSettings({ englishFontStyle: opt.id });
                            flashSaved();
                          }}
                          className={`px-3 h-7 rounded-[4px] text-[12px] whitespace-nowrap cursor-pointer transition-all duration-75 ${
                            s.englishFontStyle === opt.id
                              ? 'bg-[var(--cf-orange)] text-white font-medium shadow-[var(--shadow-btn-primary)]'
                              : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 阅读字号密度 */}
                  <div className="flex flex-wrap items-center justify-between gap-4 py-3">
                    <div className="space-y-0.5">
                      <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)]">
                        {t.settings.general.densityLabel}
                      </div>
                      <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {t.settings.general.densityHint}
                      </div>
                    </div>

                    <div
                      className="inline-flex rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5 shrink-0"
                      style={{ boxShadow: 'var(--gsc-well-inset)' }}
                    >
                      {(
                        [
                          { id: 'compact', label: t.settings.general.densityCompact },
                          { id: 'comfortable', label: t.settings.general.densityComfortable },
                          { id: 'spacious', label: t.settings.general.densitySpacious },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            gscActions.updateSettings({ fontDensity: opt.id });
                            flashSaved();
                          }}
                          className={`px-3 h-7 rounded-[4px] text-[12px] whitespace-nowrap cursor-pointer transition-all duration-75 ${
                            s.fontDensity === opt.id
                              ? 'bg-[var(--cf-orange)] text-white font-medium shadow-[var(--shadow-btn-primary)]'
                              : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* ============================================================== */}
          {/* 1. 模型与路由 */}
          {/* ============================================================== */}
          {activeSection === 'model' && (
            <div className="space-y-6">
              {/* ① 默认托管 DeepSeek 挡位与额度 */}
              <section className="cf-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    {isCustomApiMode ? (
                      <ProviderLogo id={savedProviderMeta.id} size={36} />
                    ) : (
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[var(--gsc-border)] bg-[var(--cf-orange-soft)] text-[var(--cf-orange)]">
                        <Layers className="h-4.5 w-4.5" strokeWidth={2.2} />
                      </div>
                    )}
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {isCustomApiMode
                          ? t.settings.model.customApiMode
                          : t.settings.model.builtInTierMode}
                      </div>
                      <div className="text-[15px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                        {isCustomApiMode
                          ? `${savedProviderMeta.label} · ${s.modelName}`
                          : `Default · ${
                              activeTier === 'fast'
                                ? 'Fast'
                                : activeTier === 'max'
                                ? 'MAX'
                                : 'Heavy'
                            }`}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono-tabular text-[12px] font-semibold text-[var(--gsc-ink-secondary)]">
                      {planSpec.name}
                    </span>
                    <ActionButton
                      size="sm"
                      variant={canCustomApi ? 'outline' : 'cf-primary'}
                      onClick={() => navigate('/billing')}
                    >
                      <Crown className="h-3.5 w-3.5" />
                      <span>
                        {canCustomApi
                          ? t.settings.model.billingShortcutBtn
                          : t.model.upgradePlusBtn}
                      </span>
                    </ActionButton>
                  </div>
                </div>

                {/* Fast / Heavy / MAX 直接切换卡片 */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {MODEL_TIERS.map((tier) => {
                    const usage = sub.tierUsage[tier.id];
                    const active = !isCustomApiMode && activeTier === tier.id;
                    const pct = Math.min(
                      100,
                      Math.round((usage.used / Math.max(1, usage.limit)) * 100)
                    );
                    const tierDesc =
                      tier.id === 'fast'
                        ? t.model.tierFastDesc
                        : tier.id === 'max'
                        ? t.model.tierMaxDesc
                        : t.model.tierHeavyDesc;
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => {
                          gscActions.selectModelTier(tier.id);
                          flashSaved(`Default · ${tier.label}`);
                        }}
                        className={`rounded-[10px] border p-3.5 text-left transition-all cursor-pointer ${
                          active
                            ? 'border-[var(--cf-orange)] bg-[var(--gsc-surface-muted)]/60 ring-1 ring-[var(--cf-orange)]/25'
                            : 'border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/25 hover:border-[var(--gsc-border-strong)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13.5px] font-bold text-[var(--gsc-ink-primary)]">
                            {tier.label}
                          </span>
                          <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)]">
                            {tier.engineLabel}
                          </span>
                        </div>
                        <div className="mt-1 text-[11.5px] text-[var(--gsc-ink-muted)] line-clamp-1">
                          {tierDesc}
                        </div>
                        <div className="mt-2.5 h-1.5 w-full rounded-full bg-[var(--gsc-border)] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[var(--cf-orange)]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                          <span>
                            {formatLocalizedNumber(usage.used, s.language)} /{' '}
                            {formatLocalizedNumber(usage.limit, s.language)}
                          </span>
                          {active && (
                            <span className="font-sans font-semibold text-[var(--cf-orange)]">
                              {t.common.enabled}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* ② 第三方服务商与自定义 API 凭证区（仅 Plus 及以上解锁） */}
              <section className="space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h2 className="text-[16px] font-semibold">{t.settings.model.heading}</h2>
                    {!canCustomApi && (
                      <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[var(--cf-orange)]">
                        <Lock className="h-3 w-3" />
                        <span>{t.model.customProvidersLockedTitle}</span>
                      </span>
                    )}
                  </div>
                </div>

                {!canCustomApi ? (
                  <div className="cf-card p-6 space-y-4 border-[var(--gsc-border-strong)]">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1.5 max-w-[560px]">
                        <div className="flex items-center gap-2 text-[15px] font-bold text-[var(--gsc-ink-primary)]">
                          <Lock className="h-4 w-4 text-[var(--cf-orange)]" />
                          <span>{t.model.customProvidersLockedTitle}</span>
                        </div>
                        <p className="text-[12.5px] text-[var(--gsc-ink-secondary)] leading-relaxed">
                          {t.settings.model.desc}
                        </p>
                      </div>
                      <ActionButton
                        size="md"
                        variant="cf-primary"
                        onClick={() => navigate('/billing?plan=plus')}
                      >
                        <Crown className="h-4 w-4" />
                        <span>{t.model.upgradePlusBtn}</span>
                      </ActionButton>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 opacity-60">
                      {providerCatalog.slice(0, 8).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => navigate('/billing?plan=plus')}
                          className="flex items-center gap-2 rounded-[9px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/40 px-3 py-2 text-left cursor-pointer hover:opacity-90 transition-opacity"
                        >
                          <ProviderLogo id={p.id} size={18} />
                          <span className="text-[12px] font-medium text-[var(--gsc-ink-secondary)] truncate">
                            {p.label}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="cf-card px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3 text-[12px]">
                        <span className="text-[var(--gsc-ink-secondary)]">
                          {L({
                            'zh-CN': `自有密钥：${s.keyConfigured ? '已配置' : '未配置'}`,
                            'zh-TW': `自有金鑰：${s.keyConfigured ? '已配置' : '未配置'}`,
                            'en-US': `BYOK Key: ${s.keyConfigured ? 'Configured' : 'Not Configured'}`,
                          })}
                        </span>
                        <span className="text-[var(--gsc-border)]" aria-hidden="true">|</span>
                        {s.probeStatus === 'probing' ? (
                          <span className="font-medium text-[var(--gsc-tau)]">
                            {L({ 'zh-CN': '探测中', 'zh-TW': '探測中', 'en-US': 'Probing' })}
                          </span>
                        ) : s.keyVerified ? (
                          <span
                            className="inline-flex items-center gap-1.5 font-medium"
                            style={{ color: 'var(--gsc-emerald)' }}
                          >
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: 'var(--gsc-emerald)' }}
                              aria-hidden="true"
                            />
                            <span>
                              {L({ 'zh-CN': '已验证', 'zh-TW': '已驗證', 'en-US': 'Verified' })}
                            </span>
                          </span>
                        ) : s.keyConfigured ? (
                          <span
                            className="inline-flex items-center gap-1.5 font-medium"
                            style={{ color: 'var(--gsc-amber)' }}
                          >
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: 'var(--gsc-amber)' }}
                              aria-hidden="true"
                            />
                            <span>
                              {L({
                                'zh-CN': '已配置，未验证',
                                'zh-TW': '已配置，未驗證',
                                'en-US': 'Configured, unverified',
                              })}
                            </span>
                          </span>
                        ) : (
                          <span
                            className="inline-flex items-center gap-1.5 font-medium"
                            style={{ color: 'var(--gsc-crimson)' }}
                          >
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: 'var(--gsc-crimson)' }}
                              aria-hidden="true"
                            />
                            <span>
                              {L({
                                'zh-CN': '未连接',
                                'zh-TW': '未連線',
                                'en-US': 'Not connected',
                              })}
                            </span>
                          </span>
                        )}
                      </div>
                      <ActionButton
                        size="sm"
                        variant="cf-primary"
                        className="whitespace-nowrap shrink-0"
                        disabled={s.probeStatus === 'probing'}
                        onClick={() => gscActions.probeModelConnection(true)}
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${s.probeStatus === 'probing' ? 'animate-spin' : ''}`}
                          strokeWidth={1.5}
                        />
                        <span>
                          {L({
                            'zh-CN': '探测连接',
                            'zh-TW': '探測連線',
                            'en-US': 'Test Connection',
                          })}
                        </span>
                      </ActionButton>
                    </div>

                    <div
                      className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5"
                      role="radiogroup"
                      aria-label={L({
                        'zh-CN': '第三方模型服务商列表',
                        'zh-TW': '第三方模型服務商列表',
                        'en-US': 'Third-party model providers',
                      })}
                    >
                  {providerCatalog.map((p) => {
                    const active = savedProviderMeta.id === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => handleSelectProvider(p.id)}
                        className={`cf-card-interactive group flex flex-col justify-between p-3.5 text-left cursor-pointer ${
                          active
                            ? 'border-[var(--cf-orange)] ring-1 ring-[var(--cf-orange)]/25'
                            : 'hover:border-[var(--gsc-border-strong)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-2.5">
                          <ProviderLogo id={p.id} size={30} />
                          {active && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--cf-orange)] whitespace-nowrap shrink-0">
                              <span
                                className="h-1.5 w-1.5 rounded-full bg-[var(--cf-orange)]"
                                aria-hidden="true"
                              />
                              <span>
                                {L({ 'zh-CN': '当前', 'zh-TW': '目前', 'en-US': 'Active' })}
                              </span>
                            </span>
                          )}
                        </div>
                        <div className="space-y-0.5 min-w-0">
                          <div className="text-[13px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                            {p.label}
                          </div>
                          <div className="text-[11px] text-[var(--gsc-ink-muted)] truncate">
                            {p.tag}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {showEmptyModelState ? (
                  <EmptyState
                    description={L({
                      'zh-CN': '当前未配置任何外部模型密钥，对话操作流将停留在本地规则推演模式。',
                      'zh-TW': '目前未配置任何外部模型金鑰，對話操作流將停留在本地規則推演模式。',
                      'en-US':
                        'No external API key configured. Conversations currently run on the local deterministic engine.',
                    })}
                    actionLabel={L({
                      'zh-CN': '填入密钥',
                      'zh-TW': '填入金鑰',
                      'en-US': 'Enter API Key',
                    })}
                    onAction={() => setEditingCredentials(true)}
                    secondaryLabel={L({
                      'zh-CN': '启用纯本地演示引擎',
                      'zh-TW': '啟用純本地示範引擎',
                      'en-US': 'Use Local Demo Engine',
                    })}
                    onSecondaryAction={() => handleSelectProvider('local_demo')}
                  />
                ) : (
                  <div className="cf-card p-5 space-y-4">
                    <form onSubmit={handleSaveCredentials} className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label
                            htmlFor="model-select"
                            className="block text-[12px] text-[var(--gsc-ink-muted)]"
                          >
                            {L({
                              'zh-CN': '默认主模型',
                              'zh-TW': '預設主模型',
                              'en-US': 'Default Primary Model',
                            })}
                          </label>
                          <select
                            id="model-select"
                            value={draftModelName}
                            onChange={(e) => setDraftModelName(e.target.value)}
                            className="cf-input-well w-full h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[13px] font-mono-tabular focus:outline-none focus:border-[var(--cf-orange)]"
                          >
                            {activeProviderMeta.models.map((m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="model-baseurl"
                            className="block text-[12px] text-[var(--gsc-ink-muted)]"
                          >
                            {L({
                              'zh-CN': '服务端点（Base URL）',
                              'zh-TW': '服務端點（Base URL）',
                              'en-US': 'Service Endpoint (Base URL)',
                            })}
                          </label>
                          <input
                            id="model-baseurl"
                            type="text"
                            value={draftBaseUrl}
                            onChange={(e) => setDraftBaseUrl(e.target.value)}
                            className="cf-input-well w-full h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] font-mono-tabular focus:outline-none focus:border-[var(--cf-orange)]"
                          />
                        </div>
                      </div>

                      {needsKey && (
                        <div className="space-y-1.5">
                          <label
                            htmlFor="model-apikey"
                            className="block text-[12px] text-[var(--gsc-ink-muted)]"
                          >
                            {L({
                              'zh-CN': '访问密钥（仅存本地演示存储，修改后将重设为未验证）',
                              'zh-TW': '存取金鑰（僅存本地示範儲存，修改後將重設為未驗證）',
                              'en-US':
                                'API Key (stored locally in browser; editing resets verification status)',
                            })}
                          </label>
                          <div className="flex items-center gap-2">
                            <div className="relative flex-1">
                              <input
                                id="model-apikey"
                                type={showKeyText ? 'text' : 'password'}
                                value={draftRawKey}
                                onChange={(e) => setDraftRawKey(e.target.value)}
                                placeholder={
                                  s.apiKeyMasked
                                    ? L({
                                        'zh-CN': `当前已保存：${s.apiKeyMasked}（留空保持不变）`,
                                        'zh-TW': `目前已儲存：${s.apiKeyMasked}（留空保持不變）`,
                                        'en-US': `Saved: ${s.apiKeyMasked} (leave blank to keep)`,
                                      })
                                    : L({
                                        'zh-CN': '输入新的服务商密钥…',
                                        'zh-TW': '輸入新的服務商金鑰…',
                                        'en-US': 'Enter provider API key…',
                                      })
                                }
                                className="cf-input-well w-full h-9 pl-3 pr-9 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[13px] font-mono-tabular focus:outline-none focus:border-[var(--cf-orange)]"
                              />
                              <button
                                type="button"
                                onClick={() => setShowKeyText((v) => !v)}
                                className="absolute right-2.5 top-2.5 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                                aria-label={
                                  showKeyText
                                    ? L({
                                        'zh-CN': '隐藏密钥',
                                        'zh-TW': '隱藏金鑰',
                                        'en-US': 'Hide key',
                                      })
                                    : L({
                                        'zh-CN': '显示密钥',
                                        'zh-TW': '顯示金鑰',
                                        'en-US': 'Show key',
                                      })
                                }
                              >
                                {showKeyText ? (
                                  <EyeOff className="h-4 w-4" strokeWidth={1.5} />
                                ) : (
                                  <Eye className="h-4 w-4" strokeWidth={1.5} />
                                )}
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <ActionButton
                            type="submit"
                            size="sm"
                            variant="cf-primary"
                            className="whitespace-nowrap shrink-0"
                          >
                            {L({
                              'zh-CN': '保存配置',
                              'zh-TW': '儲存設定',
                              'en-US': 'Save Config',
                            })}
                          </ActionButton>
                          <ActionButton
                            size="sm"
                            variant="outline"
                            className="whitespace-nowrap shrink-0"
                            disabled={s.probeStatus === 'probing'}
                            onClick={() => gscActions.probeModelConnection(false)}
                          >
                            {L({
                              'zh-CN': '模拟探测失败',
                              'zh-TW': '模擬探測失敗',
                              'en-US': 'Simulate Failure',
                            })}
                          </ActionButton>
                        </div>

                        {needsKey && s.keyConfigured && (
                          <ActionButton
                            size="sm"
                            variant="ghost"
                            className="whitespace-nowrap shrink-0"
                            onClick={() => gscActions.removeModelKey()}
                          >
                            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                            <span>
                              {L({
                                'zh-CN': '移除密钥',
                                'zh-TW': '移除金鑰',
                                'en-US': 'Remove Key',
                              })}
                            </span>
                          </ActionButton>
                        )}
                      </div>
                    </form>

                    <div className="pt-3 border-t border-[var(--gsc-border)]">
                      {s.probeStatus === 'probing' ? (
                        <ThinkingOrbs
                          label={L({
                            'zh-CN': '正在向模型端点发送健康探测…',
                            'zh-TW': '正在向模型端點發送健康探測…',
                            'en-US': 'Probing model endpoint health…',
                          })}
                        />
                      ) : (
                        <p
                          className="text-[12px]"
                          style={{
                            color: s.keyVerified
                              ? 'var(--gsc-emerald)'
                              : s.probeStatus === 'failed'
                              ? 'var(--gsc-crimson)'
                              : 'var(--gsc-amber)',
                          }}
                        >
                          {s.probeMessage}
                        </p>
                      )}
                    </div>
                  </div>
                )}
                  </>
                )}
              </section>

              {/* ③ GSC 任务路由矩阵 */}
              <section className="space-y-3">
                <div className="flex items-baseline justify-between gap-4">
                  <h2 className="text-[16px] font-semibold">{t.settings.model.routingHeading}</h2>
                  <span className="text-[12px] text-[var(--gsc-ink-muted)]">
                    {t.settings.model.routingDesc}
                  </span>
                </div>

                <div className="cf-card overflow-x-auto overflow-hidden">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] text-[var(--gsc-ink-muted)]">
                        <th className="py-2.5 px-4 font-medium">{t.settings.model.routingHeading}</th>
                        <th className="py-2.5 px-3 font-medium">{t.settings.model.modelLabel}</th>
                        <th className="py-2.5 px-4 font-medium text-right">{t.common.apply}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--gsc-border)] text-[13px]">
                      {(
                        [
                          {
                            key: 'drafting',
                            label: t.settings.model.routeDrafting,
                            hint: t.model.tierFastDesc,
                          },
                          {
                            key: 'chat',
                            label: t.settings.model.routeChat,
                            hint: t.model.tierHeavyDesc,
                          },
                          {
                            key: 'contrast',
                            label: t.settings.model.routeContrast,
                            hint: t.model.tierMaxDesc,
                          },
                        ] as const
                      ).map((row) => {
                        const cfg = s.taskRoutes[row.key];
                        return (
                          <tr key={row.key} className="h-[44px]">
                            <td className="py-2.5 pl-4 pr-4">
                              <div className="font-medium text-[var(--gsc-ink-primary)]">
                                {row.label}
                              </div>
                              <div className="text-[11px] text-[var(--gsc-ink-muted)]">
                                {row.hint}
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="inline-flex items-center gap-2">
                                <ProviderLogo id={findProviderByModel(cfg.model)} size={22} />
                                <select
                                  aria-label={L({
                                    'zh-CN': `${row.label}绑定模型`,
                                    'zh-TW': `${row.label}綁定模型`,
                                    'en-US': `${row.label} bound model`,
                                  })}
                                  disabled={!canCustomApi}
                                  value={cfg.model}
                                  onChange={(e) =>
                                    gscActions.updateTaskRoute(row.key, {
                                      model: e.target.value,
                                    })
                                  }
                                  className="cf-input-well h-8 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] font-mono-tabular focus:outline-none focus:border-[var(--cf-orange)] disabled:opacity-60 disabled:cursor-not-allowed"
                                >
                                  {providerCatalog.map((provider) => (
                                    <optgroup key={provider.id} label={provider.label}>
                                      {provider.models.map((model) => (
                                        <option key={model} value={model}>
                                          {model}
                                        </option>
                                      ))}
                                    </optgroup>
                                  ))}
                                </select>
                              </div>
                            </td>
                            <td className="py-2.5 pr-4 text-right">
                              <select
                                aria-label={L({
                                  'zh-CN': `${row.label}推演策略`,
                                  'zh-TW': `${row.label}推演策略`,
                                  'en-US': `${row.label} stance`,
                                })}
                                value={cfg.stance}
                                onChange={(e) =>
                                  gscActions.updateTaskRoute(row.key, {
                                    stance: e.target.value as TaskRouteConfig['stance'],
                                  })
                                }
                                className="cf-input-well h-8 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
                              >
                                {STANCE_OPTIONS.map((st) => (
                                  <option key={st} value={st}>
                                    {stanceLabel(st)}
                                  </option>
                                ))}
                              </select>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                  {L({
                    'zh-CN':
                      '边界约束：无论路由到哪一模型，所有产出均受提案状态锁约束，未经你裁决不会直接改写 Cluster 事实。',
                    'zh-TW':
                      '邊界約束：無論路由到哪一模型，所有產出均受提案狀態鎖約束，未經你裁決不會直接改寫 Cluster 事實。',
                    'en-US':
                      'Guardrail: Regardless of routed model, all outputs respect the proposal lock and never overwrite Cluster facts without your verdict.',
                  })}
                </p>
              </section>

              {/* ④ 模型切换提案 */}
              {s.modelSuggestion.status === 'pending' && (
                <section className="cf-card border-[var(--gsc-tau)]/55 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">
                      {t.auth.sandboxCandidateProposal}
                    </span>
                    <PendingMarker />
                  </div>
                  <div className="text-[14px] font-semibold text-[var(--gsc-ink-primary)]">
                    {s.modelSuggestion.title}
                  </div>
                  <p className="text-[12px] text-[var(--gsc-ink-secondary)]">
                    {s.modelSuggestion.reason}
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    <ActionButton
                      size="sm"
                      variant="tau"
                      onClick={() => gscActions.adjudicateModelSuggestion('accepted')}
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>{t.common.accept}</span>
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      variant="outline"
                      onClick={() => gscActions.adjudicateModelSuggestion('rejected')}
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>{t.common.reject}</span>
                    </ActionButton>
                  </div>
                </section>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* 2. 工作流与通知偏好 */}
          {/* ============================================================== */}
          {activeSection === 'preferences' && (
            <div className="space-y-6">
              <section className="cf-card p-6 space-y-3">
                <h2 className="text-[16px] font-semibold">
                  {t.settings.preferences.motionAndLandingHeading}
                </h2>

                <div className="divide-y divide-[var(--gsc-border)]">
                  <ToggleRow
                    title={t.settings.preferences.reduceMotion}
                    description={t.settings.preferences.reduceMotionHint}
                    checked={s.reduceMotion}
                    onToggle={() => {
                      gscActions.updateSettings({ reduceMotion: !s.reduceMotion });
                      flashSaved();
                    }}
                  />
                  <ToggleRow
                    title={t.settings.preferences.toastLabel}
                    description={t.settings.preferences.toastHint}
                    checked={s.toastNotifications}
                    onToggle={() => {
                      gscActions.updateSettings({
                        toastNotifications: !s.toastNotifications,
                      });
                      flashSaved();
                    }}
                  />
                  <ToggleRow
                    title={t.settings.preferences.sidebarBadgeLabel}
                    description={t.settings.preferences.sidebarBadgeHint}
                    checked={s.sidebarPendingBadge}
                    onToggle={() => {
                      gscActions.updateSettings({
                        sidebarPendingBadge: !s.sidebarPendingBadge,
                      });
                      flashSaved();
                    }}
                  />
                  <div className="flex min-h-[44px] items-center justify-between gap-4 py-2.5">
                    <div>
                      <div className="text-[14px] font-medium">
                        {t.settings.preferences.defaultLanding}
                      </div>
                      <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {t.settings.preferences.defaultLandingHint}
                      </div>
                    </div>
                    <select
                      aria-label={t.settings.preferences.defaultLanding}
                      value={s.defaultLanding}
                      onChange={(e) => {
                        gscActions.updateSettings({
                          defaultLanding: e.target.value as typeof s.defaultLanding,
                        });
                        flashSaved();
                      }}
                      className="cf-input-well h-8 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
                    >
                      <option value="/">{t.settings.preferences.landingStart}</option>
                      <option value="/overview">
                        {t.settings.preferences.landingOverview}
                      </option>
                      <option value="/clusters/cluster_001">
                        {t.settings.preferences.landingCluster}
                      </option>
                    </select>
                  </div>
                </div>
              </section>

              <section className="cf-card p-6 space-y-2">
                <h2 className="text-[16px] font-semibold pb-2">
                  {t.settings.preferences.governanceHeading}
                </h2>
                <div className="divide-y divide-[var(--gsc-border)]">
                  <div className="flex flex-wrap min-h-[44px] items-center justify-between gap-4 py-3">
                    <div className="space-y-0.5 min-w-0 max-w-[460px]">
                      <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)]">
                        {t.settings.preferences.governanceMode}
                      </div>
                      <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {t.settings.preferences.governanceModeHint}
                      </div>
                    </div>
                    <div
                      className="inline-flex rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5 shrink-0"
                      style={{ boxShadow: 'var(--gsc-well-inset)' }}
                    >
                      {(
                        [
                          { id: 'tiered', label: t.settings.preferences.governanceTiered },
                          { id: 'strict', label: t.settings.preferences.governanceStrict },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            gscActions.updateSettings({ governanceMode: opt.id });
                            flashSaved();
                          }}
                          className={`px-3 h-7 rounded-[4px] text-[12px] whitespace-nowrap shrink-0 cursor-pointer transition-all duration-75 ${
                            s.governanceMode === opt.id
                              ? 'bg-[var(--cf-orange)] text-white font-medium shadow-[var(--shadow-btn-primary)]'
                              : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap min-h-[44px] items-center justify-between gap-4 py-3">
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)]">
                        {t.settings.preferences.undoWindow}
                      </div>
                      <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {t.settings.preferences.undoWindowHint}
                      </div>
                    </div>
                    <div
                      className="inline-flex rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5 shrink-0"
                      style={{ boxShadow: 'var(--gsc-well-inset)' }}
                    >
                      {([5, 10, 30] as const).map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => {
                            gscActions.updateSettings({ undoWindowSeconds: sec });
                            flashSaved();
                          }}
                          className={`px-3 h-7 rounded-[4px] font-mono-tabular text-[12px] cursor-pointer transition-all duration-75 ${
                            s.undoWindowSeconds === sec
                              ? 'bg-[var(--cf-orange)] text-white font-medium shadow-[var(--shadow-btn-primary)]'
                              : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                          }`}
                        >
                          {sec}s
                        </button>
                      ))}
                    </div>
                  </div>

                  <ToggleRow
                    title={t.settings.preferences.lowConfidence}
                    description={t.settings.preferences.lowConfidenceHint}
                    checked={s.lowConfidenceGuard}
                    onToggle={() => {
                      gscActions.updateSettings({
                        lowConfidenceGuard: !s.lowConfidenceGuard,
                      });
                      flashSaved();
                    }}
                  />
                  <ToggleRow
                    title={t.settings.preferences.expandPlan}
                    description={t.settings.preferences.expandPlanHint}
                    checked={s.expandPlanByDefault}
                    onToggle={() => {
                      gscActions.updateSettings({
                        expandPlanByDefault: !s.expandPlanByDefault,
                      });
                      flashSaved();
                    }}
                  />
                  <ToggleRow
                    title={t.settings.preferences.narrowCollapse}
                    description={t.settings.preferences.narrowCollapseHint}
                    checked={s.rememberLeftCollapsed}
                    onToggle={() => {
                      gscActions.updateSettings({
                        rememberLeftCollapsed: !s.rememberLeftCollapsed,
                      });
                      flashSaved();
                    }}
                  />
                </div>
              </section>

              <section className="cf-card p-6 space-y-2">
                <h2 className="text-[16px] font-semibold pb-2">
                  {t.settings.preferences.checkInHeading}
                </h2>
                <div className="divide-y divide-[var(--gsc-border)]">
                  <ToggleRow
                    title={t.settings.preferences.checkInEnabled}
                    description={t.settings.preferences.checkInEnabledHint}
                    checked={Boolean(s.checkInEnabled)}
                    onToggle={() => {
                      gscActions.updateSettings({
                        checkInEnabled: !s.checkInEnabled,
                      });
                      flashSaved();
                    }}
                  />

                  <div className="flex flex-wrap min-h-[44px] items-center justify-between gap-4 py-3">
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)]">
                        {t.settings.preferences.checkInInterval}
                      </div>
                      <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {t.settings.preferences.checkInIntervalHint}
                      </div>
                    </div>
                    <div
                      className={`inline-flex rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5 shrink-0 ${
                        !s.checkInEnabled ? 'opacity-50' : ''
                      }`}
                      style={{ boxShadow: 'var(--gsc-well-inset)' }}
                    >
                      {([15, 30, 60] as const).map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          disabled={!s.checkInEnabled}
                          onClick={() => {
                            gscActions.updateSettings({ checkInIntervalMinutes: mins });
                            flashSaved();
                          }}
                          className={`px-3 h-7 rounded-[4px] font-mono-tabular text-[12px] cursor-pointer disabled:cursor-not-allowed transition-all duration-75 ${
                            (s.checkInIntervalMinutes ?? 30) === mins
                              ? 'bg-[var(--cf-orange)] text-white font-medium shadow-[var(--shadow-btn-primary)]'
                              : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                          }`}
                        >
                          {mins} {t.settings.preferences.checkInMinutes}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* ============================================================== */}
          {/* 3. 标签体系 */}
          {/* ============================================================== */}
          {activeSection === 'tags' && (
            <div className="space-y-6">
              <section className="cf-card p-6 space-y-5">
                <div className="space-y-1">
                  <h2 className="text-[16px] font-semibold">{t.settings.tags.heading}</h2>
                  <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                    {t.settings.tags.desc}
                  </p>
                </div>

                <dl className="divide-y divide-[var(--gsc-border)]">
                  {s.tags.map((group) => (
                    <div key={group.key} className="py-4 space-y-2.5">
                      <dt className="text-[13px] font-semibold text-[var(--gsc-ink-primary)]">
                        {group.key}
                      </dt>
                      <dd className="space-y-2.5">
                        <div className="flex flex-wrap gap-2">
                          {group.values.map((val) => (
                            <span
                              key={val}
                              className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-2.5 py-1 text-[12px] text-[var(--gsc-ink-primary)]"
                            >
                              <span>{val}</span>
                              {group.key !== '四轴维度' && (
                                <button
                                  type="button"
                                  onClick={() => gscActions.removeTagValue(group.key, val)}
                                  className="text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                                  aria-label={`${t.common.remove} ${val}`}
                                >
                                  <X className="h-3 w-3" strokeWidth={1.5} />
                                </button>
                              )}
                            </span>
                          ))}
                        </div>

                        {group.key !== '四轴维度' && (
                          <div className="flex items-center gap-2 max-w-[320px]">
                            <input
                              type="text"
                              value={newTagInputs[group.key] ?? ''}
                              onChange={(e) =>
                                setNewTagInputs((prev) => ({
                                  ...prev,
                                  [group.key]: e.target.value,
                                }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && (newTagInputs[group.key] ?? '').trim()) {
                                  e.preventDefault();
                                  gscActions.addTagValue(
                                    group.key,
                                    newTagInputs[group.key] ?? ''
                                  );
                                  setNewTagInputs((prev) => ({ ...prev, [group.key]: '' }));
                                }
                              }}
                              placeholder={t.settings.tags.addValuePlaceholder}
                              className="cf-input-well flex-1 h-8 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
                            />
                            <ActionButton
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                gscActions.addTagValue(
                                  group.key,
                                  newTagInputs[group.key] ?? ''
                                );
                                setNewTagInputs((prev) => ({ ...prev, [group.key]: '' }));
                              }}
                            >
                              <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                              <span>{t.settings.tags.addBtn}</span>
                            </ActionButton>
                          </div>
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>

              <section className="cf-card px-6 py-4">
                <ToggleRow
                  title={
                    s.language === 'en-US'
                      ? 'Auto-draft tag suggestions on material import'
                      : s.language === 'zh-TW'
                      ? '匯入材料時自動起草標籤建議'
                      : '导入材料时自动起草标签建议'
                  }
                  description={
                    s.language === 'en-US'
                      ? 'New imports generate pending tag proposals that still require your approval.'
                      : s.language === 'zh-TW'
                      ? '開啟後新匯入的材料會產生「待確認」標籤提案，依然需要你點擊採用。'
                      : '开启后新导入的材料会生成“待确认”标签提案，依然需要你点击采用。'
                  }
                  checked={s.autoTagProposals}
                  onToggle={() => {
                    gscActions.updateSettings({ autoTagProposals: !s.autoTagProposals });
                    flashSaved();
                  }}
                />
              </section>
            </div>
          )}

          {/* ============================================================== */}
          {/* 4. 账户与伴灵 */}
          {/* ============================================================== */}
          {activeSection === 'account' && (
            <div className="space-y-6">
              {/* 当前订阅方案与额度摘要 */}
              <section className="cf-card p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <Crown
                    className={`h-5 w-5 shrink-0 ${
                      canCustomApi ? 'text-[var(--gsc-emerald)]' : 'text-[var(--cf-orange)]'
                    }`}
                  />
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-[14.5px] font-bold text-[var(--gsc-ink-primary)]">
                      {planSpec.name}
                    </div>
                    <div className="text-[12px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                      Fast {sub.tierUsage.fast.used}/{sub.tierUsage.fast.limit} · Heavy{' '}
                      {sub.tierUsage.heavy.used}/{sub.tierUsage.heavy.limit} · MAX{' '}
                      {sub.tierUsage.max.used}/{sub.tierUsage.max.limit}
                    </div>
                  </div>
                </div>
                <ActionButton
                  size="sm"
                  variant={canCustomApi ? 'outline' : 'cf-primary'}
                  onClick={() => navigate('/billing')}
                >
                  <span>
                    {canCustomApi ? t.settings.model.billingShortcutBtn : t.model.upgradePlusBtn}
                  </span>
                </ActionButton>
              </section>

              <section className="cf-card p-6 space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h2 className="text-[16px] font-semibold">{t.settings.account.heading}</h2>
                    <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                      {t.settings.account.desc}
                    </p>
                  </div>
                  <ActionButton
                    size="sm"
                    variant="outline"
                    onClick={() => navigate('/login')}
                  >
                    {t.settings.account.switchOrRegister}
                  </ActionButton>
                </div>

                {/* 快速切换本地成员身份 */}
                <div className="space-y-2">
                  <div className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">
                    {t.settings.account.quickSwitchUser}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {store.users.map((u) => {
                      const isCurrent = store.loggedInUserId === u.id;
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => {
                            gscActions.loginLocal(u.id);
                            flashSaved(
                              L({
                                'zh-CN': `已切换至 ${u.name}`,
                                'zh-TW': `已切換至 ${u.name}`,
                                'en-US': `Switched to ${u.name}`,
                              })
                            );
                          }}
                          className={`cf-card-interactive flex items-center gap-2.5 p-3 text-left cursor-pointer ${
                            isCurrent
                              ? 'border-[var(--cf-orange)] ring-1 ring-[var(--cf-orange)]/25'
                              : ''
                          }`}
                        >
                          <span
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold text-white"
                            style={{ backgroundColor: u.color }}
                          >
                            {u.initial}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="text-[13px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                              {u.name}
                            </div>
                            <div className="text-[11px] text-[var(--gsc-ink-muted)] truncate">
                              {u.roleLabel}
                            </div>
                          </div>
                          {isCurrent && (
                            <Check className="h-3.5 w-3.5 text-[var(--cf-orange)] shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[var(--gsc-border)]">
                  <div className="space-y-1.5">
                    <label
                      className="text-[12px] text-[var(--gsc-ink-muted)]"
                      htmlFor="acct-name"
                    >
                      {t.settings.account.localAccountName}
                    </label>
                    <input
                      id="acct-name"
                      type="text"
                      value={s.localAccountName}
                      onChange={(e) =>
                        gscActions.updateSettings({ localAccountName: e.target.value })
                      }
                      className="cf-input-well w-full h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[13px] focus:outline-none focus:border-[var(--cf-orange)]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      className="text-[12px] text-[var(--gsc-ink-muted)]"
                      htmlFor="comp-name"
                    >
                      {t.settings.account.companionName}
                    </label>
                    <input
                      id="comp-name"
                      type="text"
                      value={s.companionName}
                      onChange={(e) =>
                        gscActions.updateSettings({ companionName: e.target.value })
                      }
                      className="cf-input-well w-full h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[13px] focus:outline-none focus:border-[var(--cf-orange)]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[var(--gsc-border)]">
                  <div className="cf-panel p-4 flex items-start gap-3">
                    <TauSpirit size={40} className="shrink-0" />
                    <div className="space-y-1">
                      <div className="text-[13px] font-semibold">
                        {s.companionName}
                      </div>
                      <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {t.settings.account.tauRole}
                      </p>
                    </div>
                  </div>
                  <div className="cf-panel p-4 flex items-start gap-3">
                    <GammaSpirit size={40} className="shrink-0" />
                    <div className="space-y-1">
                      <div className="text-[13px] font-semibold">Gamma</div>
                      <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {t.settings.account.gammaRole}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="border-t border-[var(--gsc-border)] pt-2">
                  <ToggleRow
                    title={t.settings.account.gammaToggle}
                    description={t.settings.account.gammaToggleHint}
                    checked={s.gammaContrastAlert}
                    onToggle={() => {
                      gscActions.updateSettings({
                        gammaContrastAlert: !s.gammaContrastAlert,
                      });
                      flashSaved();
                    }}
                  />
                </div>
              </section>

              {/* 浏览器拓展账号绑定摘要卡片 */}
              <section className="cf-card p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-semibold text-[var(--gsc-ink-primary)]">
                      {t.settings.account.extBoundHeading}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-[11.5px] font-medium ${
                        ext.boundAccount.isBound
                          ? 'text-[var(--gsc-emerald)]'
                          : 'text-[var(--gsc-amber)]'
                      }`}
                    >
                      {ext.boundAccount.isBound ? (
                        <>
                          <ShieldCheck className="h-3.5 w-3.5" />
                          <span>{t.settings.account.extBound}</span>
                        </>
                      ) : (
                        <>
                          <Unlink className="h-3.5 w-3.5" />
                          <span>{t.settings.account.extUnbound}</span>
                        </>
                      )}
                    </span>
                  </div>
                  <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                    {ext.boundAccount.isBound
                      ? `${ext.boundAccount.accountName} · ${ext.boundAccount.email} · ${ext.boundAccount.workspaceName}`
                      : t.settings.account.extBoundDesc}
                  </p>
                </div>

                <ActionButton
                  size="sm"
                  variant="outline"
                  onClick={() => navigate('/sync/extension')}
                >
                  {t.settings.account.extManageBtn}
                </ActionButton>
              </section>
            </div>
          )}

          {/* ============================================================== */}
          {/* 5. 拓展与同步 */}
          {/* ============================================================== */}
          {activeSection === 'integrations' && (
            <div className="space-y-6">
              <section className="cf-card p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-2 text-[var(--cf-orange)]">
                      <PanelRight className="h-4 w-4" strokeWidth={1.7} />
                    </div>
                    <div className="space-y-0.5">
                      <h2 className="text-[16px] font-semibold">
                        {t.settings.integrations.extHeading}
                      </h2>
                      <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {t.settings.integrations.extDesc}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <ActionButton
                      size="sm"
                      variant="outline"
                      onClick={() => navigate('/sync/extension')}
                    >
                      <span>{t.settings.integrations.openExtSettings}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      variant="cf-primary"
                      onClick={() => navigate('/extension')}
                    >
                      {t.settings.integrations.openExtPrototype}
                    </ActionButton>
                  </div>
                </div>

                <div className="divide-y divide-[var(--gsc-border)]">
                  <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--gsc-ink-primary)]">
                      {ext.connectionStatus === 'connected' ? (
                        <>
                          <Wifi className="h-4 w-4 text-[var(--gsc-emerald)]" />
                          <span>{t.settings.integrations.extStatusOnline}</span>
                        </>
                      ) : (
                        <>
                          <WifiOff className="h-4 w-4 text-[var(--gsc-amber)]" />
                          <span>{t.settings.integrations.extStatusOffline}</span>
                        </>
                      )}
                    </div>
                    <ActionButton
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        gscActions.setExtensionConnection(
                          ext.connectionStatus === 'connected' ? 'offline' : 'connected'
                        );
                        flashSaved();
                      }}
                    >
                      {ext.connectionStatus === 'connected'
                        ? s.language === 'en-US'
                          ? 'Simulate Offline'
                          : s.language === 'zh-TW'
                          ? '切換離線示範'
                          : '切换离线演示'
                        : s.language === 'en-US'
                        ? 'Reconnect'
                        : s.language === 'zh-TW'
                        ? '恢復連線'
                        : '恢复连接'}
                    </ActionButton>
                  </div>

                  <ToggleRow
                    title={t.settings.integrations.extAutoMode}
                    description={t.settings.integrations.extAutoModeHint}
                    checked={ext.autoModeEnabled}
                    onToggle={() => {
                      gscActions.toggleExtensionAutoMode();
                      flashSaved();
                    }}
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <span className="text-[13.5px] font-medium text-[var(--gsc-ink-primary)]">
                      {t.settings.integrations.extDefaultMode}
                    </span>
                    <SegmentedControl<ExtensionCaptureMode>
                      size="xs"
                      tone="orange"
                      ariaLabel={t.settings.integrations.extDefaultMode}
                      value={ext.defaultCaptureMode}
                      onChange={(mode) => {
                        gscActions.updateExtensionPreferences({ defaultCaptureMode: mode });
                        flashSaved();
                      }}
                      options={[
                        { id: 'page', label: 'Page' },
                        { id: 'selection', label: 'Selection' },
                        { id: 'link', label: 'Link' },
                      ]}
                    />
                  </div>
                </div>
              </section>

              <section className="cf-card p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <h2 className="text-[16px] font-semibold">
                      {t.settings.integrations.syncHeading}
                    </h2>
                    <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                      {t.settings.integrations.syncDesc}
                    </p>
                  </div>
                  <ActionButton size="sm" variant="outline" onClick={() => navigate('/sync')}>
                    <span>{t.settings.integrations.openSyncCenter}</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </ActionButton>
                </div>

                <ul className="divide-y divide-[var(--gsc-border)]">
                  {store.syncSources.map((src) => (
                    <li
                      key={src.id}
                      className="flex items-center justify-between gap-3 py-2.5 text-[13px]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Globe className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)] shrink-0" />
                        <span className="font-medium text-[var(--gsc-ink-primary)] truncate">
                          {src.name}
                        </span>
                        <span className="text-[11.5px] text-[var(--gsc-ink-muted)] shrink-0">
                          · {src.type}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-[12px] font-mono-tabular text-[var(--gsc-ink-muted)] shrink-0">
                        <span>{formatMessage(t.common.itemsCount, { count: src.itemCount })}</span>
                        <span>{formatRelativeTime(src.lastSyncedAt, s.language)}</span>
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--gsc-border)]">
                  <span className="text-[12px] text-[var(--gsc-ink-muted)] mr-1">
                    {t.system.syncSubtitle}:
                  </span>
                  <ActionButton size="sm" variant="outline" onClick={() => navigate('/sync/mcp')}>
                    {t.system.tabMcp}
                  </ActionButton>
                  <ActionButton size="sm" variant="outline" onClick={() => navigate('/sync/cli')}>
                    {t.system.tabCli}
                  </ActionButton>
                  <ActionButton size="sm" variant="outline" onClick={() => navigate('/sync/apis')}>
                    {t.system.tabApis}
                  </ActionButton>
                </div>
              </section>
            </div>
          )}

          {/* ============================================================== */}
          {/* 6. 快捷键与数据备份 */}
          {/* ============================================================== */}
          {activeSection === 'storage' && (
            <div className="space-y-6">
              <section className="cf-card p-6 space-y-4">
                <div className="space-y-1">
                  <h2 className="text-[16px] font-semibold">{t.settings.storage.shortcutsHeading}</h2>
                  <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                    {t.settings.storage.shortcutsDesc}
                  </p>
                </div>
                <dl className="divide-y divide-[var(--gsc-border)] text-[13px]">
                  {(s.language === 'en-US'
                    ? [
                        { key: 'Esc', desc: 'Close active verdict modal, cluster dialog, or mention popover' },
                        { key: '← / →', desc: 'Switch focus Cluster in Overview or horizontal cards' },
                        { key: '@', desc: 'Open material, Cluster, or proposal reference picker in chat' },
                        { key: '⌘ K / ⌘ ⏎', desc: 'Search Context or capture inside Extension Side Panel' },
                        { key: 'Wheel', desc: 'Smooth zoom L0–L3 layers inside User Portrait canvas' },
                      ]
                    : s.language === 'zh-TW'
                    ? [
                        { key: 'Esc', desc: '關閉目前開啟的裁決浮層、新增 Cluster 彈層或引用面板' },
                        { key: '← / →', desc: '於「概覽」Cluster 檢視或橫滑區切換焦點 Cluster' },
                        { key: '@', desc: '於對話輸入框中呼出條目 / Cluster / 提案引用選擇器' },
                        { key: '⌘ K / ⌘ ⏎', desc: '於瀏覽器擴充 Side Panel 中快速搜尋 Context 或執行擷取' },
                        { key: '滾輪', desc: '於「使用者畫像」畫布中平滑縮放 L0–L3 四個層級' },
                      ]
                    : [
                        { key: 'Esc', desc: '关闭当前打开的裁决浮层、新建 Cluster 弹层或引用面板' },
                        { key: '← / →', desc: '在「概览」Cluster 视图或横滑区切换焦点 Cluster' },
                        { key: '@', desc: '在对话输入框中呼出条目 / Cluster / 提案引用选择器' },
                        { key: '⌘ K / ⌘ ⏎', desc: '在浏览器拓展 Side Panel 中快速搜索 Context 或执行捕获' },
                        { key: '鼠标滚轮', desc: '在「用户画像」画布中平滑缩放 L0–L3 四个层级' },
                      ]
                  ).map((item) => (
                    <div key={item.key} className="flex items-center justify-between gap-4 py-2.5">
                      <dt className="font-mono-tabular text-[12px] font-medium px-2 py-0.5 rounded-[4px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] shadow-[var(--shadow-btn-secondary)] shrink-0">
                        {item.key}
                      </dt>
                      <dd className="text-[var(--gsc-ink-secondary)] text-right">
                        {item.desc}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>

              <section className="cf-card p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-[16px] font-semibold">{t.settings.storage.backupHeading}</h2>
                    <p className="mt-0.5 text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                      localStorage · {formatLocalizedNumber(storageSizeKb, s.language)} KB ·{' '}
                      {formatLocalizedNumber(store.items.length, s.language)} ·{' '}
                      {formatLocalizedNumber(store.clusters.length, s.language)} Clusters ·{' '}
                      {formatLocalizedNumber(store.chats.length, s.language)} ·{' '}
                      {formatLocalizedNumber(store.proposals.length, s.language)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <ActionButton size="sm" variant="outline" onClick={handleExportSettingsSnapshot}>
                      <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>{t.settings.storage.exportSettings}</span>
                    </ActionButton>
                    <ActionButton size="sm" variant="cf-primary" onClick={handleExportFullWorkspace}>
                      <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>{t.settings.storage.exportWorkspace}</span>
                    </ActionButton>
                  </div>
                </div>
                {snapshotNotice && (
                  <p className="text-[12px] text-[var(--gsc-emerald)]">{snapshotNotice}</p>
                )}
              </section>
            </div>
          )}

          {/* ============================================================== */}
          {/* 7. 产品自述 */}
          {/* ============================================================== */}
          {activeSection === 'docs' && <DocsPage embedded />}

          {/* ============================================================== */}
          {/* 8. 危险区 */}
          {/* ============================================================== */}
          {activeSection === 'danger' && (
            <section className="rounded-[8px] border border-[var(--gsc-crimson)]/40 bg-[var(--gsc-crimson-soft)] p-6 space-y-4 shadow-[var(--shadow-card)]">
              <div className="flex items-center gap-2 text-[var(--gsc-crimson)]">
                <AlertTriangle className="h-4 w-4" strokeWidth={1.5} />
                <h2 className="text-[16px] font-semibold">{t.settings.danger.heading}</h2>
              </div>
              <p className="text-[13px] text-[var(--gsc-ink-secondary)]">
                {t.settings.danger.desc}
              </p>

              <div className="flex flex-wrap gap-2">
                <ActionButton
                  variant="danger"
                  size="sm"
                  onClick={() => setConfirmClearOpen(true)}
                >
                  {t.settings.danger.clearBtn}
                </ActionButton>
                <ActionButton
                  variant="outline"
                  size="sm"
                  onClick={() => gscActions.resetDemoData()}
                >
                  {t.settings.danger.resetBtn}
                </ActionButton>
              </div>

              {confirmClearOpen && (
                <div className="cf-card p-4 space-y-3 border-[var(--gsc-crimson)]/50">
                  <div className="text-[13px] font-medium">
                    {s.language === 'en-US' ? (
                      <>
                        Confirm by typing <span className="font-mono-tabular font-semibold">GSC</span>{' '}
                        to clear all local data
                      </>
                    ) : s.language === 'zh-TW' ? (
                      <>
                        二次確認：請輸入 <span className="font-mono-tabular font-semibold">GSC</span>{' '}
                        以清空全部本機資料
                      </>
                    ) : (
                      <>
                        二次确认：请输入 <span className="font-mono-tabular font-semibold">GSC</span>{' '}
                        以清空全部本地数据
                      </>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={confirmText}
                      onChange={(e) => setConfirmText(e.target.value)}
                      placeholder="GSC"
                      className="cf-input-well h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[13px] focus:outline-none focus:border-[var(--gsc-crimson)]"
                    />
                    <ActionButton
                      variant="danger"
                      size="sm"
                      disabled={confirmText.trim() !== 'GSC'}
                      onClick={() => {
                        gscActions.clearAllData();
                        setConfirmClearOpen(false);
                        setConfirmText('');
                        emitTactileToast(t.settings.danger.clearConfirmToast, 'info');
                      }}
                    >
                      {t.common.confirm}
                    </ActionButton>
                    <ActionButton
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setConfirmClearOpen(false);
                        setConfirmText('');
                      }}
                    >
                      {t.common.cancel}
                    </ActionButton>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
