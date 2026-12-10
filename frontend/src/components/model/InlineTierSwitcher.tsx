import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Check,
  ChevronDown,
  Crown,
  Layers,
  Lock,
  SlidersHorizontal,
} from 'lucide-react';
import {
  getLocalizedModelTiers,
  getModelTierMeta,
  getPlanSpec,
} from '../../data/plans';
import { pickLang, useI18n } from '../../i18n/locale';
import { navigate } from '../../router';
import { gscActions, useGscStore } from '../../store/store';
import type { ModelProviderId, ModelTierId } from '../../types/gsc';
import { formatLocalizedNumber } from '../../utils/time';
import { getProviderCatalog, ProviderLogo } from '../brand/ProviderLogos';
import { emitTactileToast } from '../ui/Primitives';

interface InlineTierSwitcherProps {
  compact?: boolean;
}

export const InlineTierSwitcher: React.FC<InlineTierSwitcherProps> = ({
  compact = false,
}) => {
  const store = useGscStore();
  const { language, t, fmt } = useI18n();
  const s = store.settings;
  const sub = store.subscription;
  const planSpec = getPlanSpec(sub.plan, language);
  const canCustomApi = planSpec.allowCustomApi;
  const isCustomMode = s.modelSourceMode === 'custom_api' && canCustomApi;
  const activeTier: ModelTierId = s.modelTier ?? 'heavy';
  const modelTiers = getLocalizedModelTiers(language);
  const activeTierMeta = getModelTierMeta(activeTier, language);
  const providerCatalog = useMemo(() => getProviderCatalog(language), [language]);

  const [popoverOpen, setPopoverOpen] = useState(false);
  const [inspectProviderId, setInspectProviderId] = useState<ModelProviderId>(
    s.providerId || 'gemini'
  );
  const wrapRef = useRef<HTMLDivElement>(null);

  // Sliding thumb measurement for Fast / Heavy / MAX segmented switch
  const trackRef = useRef<HTMLDivElement>(null);
  const tierBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [thumbRect, setThumbRect] = useState<{
    left: number;
    width: number;
    ready: boolean;
  }>({ left: 0, width: 0, ready: false });

  const measureThumb = useCallback(() => {
    const activeBtn = tierBtnRefs.current[activeTier];
    if (!activeBtn) return;
    setThumbRect({
      left: activeBtn.offsetLeft,
      width: activeBtn.offsetWidth,
      ready: true,
    });
  }, [activeTier]);

  useLayoutEffect(() => {
    measureThumb();
  }, [measureThumb, compact, isCustomMode]);

  useEffect(() => {
    const el = trackRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measureThumb());
    ro.observe(el);
    return () => ro.disconnect();
  }, [measureThumb]);

  useEffect(() => {
    if (!popoverOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setPopoverOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPopoverOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [popoverOpen]);

  const inspectedProvider = useMemo(
    () =>
      providerCatalog.find((p) => p.id === inspectProviderId) ??
      providerCatalog[0],
    [inspectProviderId, providerCatalog]
  );

  const handleSelectTier = (tier: ModelTierId) => {
    gscActions.selectModelTier(tier);
  };

  const handleTrackKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const delta = e.key === 'ArrowRight' ? 1 : -1;
    const nextIdx = (idx + delta + modelTiers.length) % modelTiers.length;
    const nextTier = modelTiers[nextIdx];
    handleSelectTier(nextTier.id);
    tierBtnRefs.current[nextTier.id]?.focus();
  };

  const handlePickCustomModel = (
    providerId: ModelProviderId,
    modelName: string
  ) => {
    if (!canCustomApi) {
      setPopoverOpen(false);
      emitTactileToast(t.model.plusRequiredToast, 'info');
      navigate('/billing?plan=plus');
      return;
    }
    const meta =
      providerCatalog.find((p) => p.id === providerId) ?? providerCatalog[0];
    const ok = gscActions.selectStartModel({
      providerId: meta.id,
      provider: meta.label,
      modelName,
      baseUrl: meta.defaultUrl,
    });
    if (ok) {
      emitTactileToast(
        fmt(t.model.switchedModelToast, { label: `${meta.label} · ${modelName}` }),
        'info'
      );
      setPopoverOpen(false);
    }
  };

  const remainingQuota = Math.max(
    0,
    sub.tierUsage[activeTier].limit - sub.tierUsage[activeTier].used
  );
  const totalQuota = sub.tierUsage[activeTier].limit;

  return (
    <div
      ref={wrapRef}
      className="relative inline-flex items-center gap-2 font-['Manrope','PingFang_SC','Noto_Sans_SC',sans-serif]"
    >
      {/* 1. Machined Model Picker Trigger (Default shows NO DeepSeek logo) */}
      <button
        type="button"
        onClick={() => setPopoverOpen((v) => !v)}
        aria-expanded={popoverOpen}
        aria-haspopup="dialog"
        title={
          isCustomMode
            ? `${s.provider} · ${s.modelName}`
            : `Default (${activeTierMeta.label} · ${activeTierMeta.shortTag})`
        }
        className={`gsc-machined-keycap inline-flex items-center gap-2 rounded-[10px] font-semibold tracking-[-0.01em] text-[var(--gsc-ink-primary)] cursor-pointer whitespace-nowrap select-none ${
          compact ? 'h-8 px-2.5 text-[12px]' : 'h-[34px] px-3 text-[12.5px]'
        } ${
          popoverOpen
            ? '!border-[var(--cf-orange)]/65 ring-2 ring-[var(--cf-orange-soft)]'
            : ''
        }`}
      >
        {isCustomMode ? (
          <>
            <ProviderLogo id={s.providerId} size={14} />
            <span className="max-w-[116px] truncate">{s.modelName}</span>
          </>
        ) : (
          <>
            <Layers
              className="h-[14px] w-[14px] text-[var(--cf-orange)] shrink-0"
              strokeWidth={2.2}
            />
            <span>{t.model.defaultLabel}</span>
          </>
        )}
        <ChevronDown
          className={`h-3.5 w-3.5 text-[var(--gsc-ink-muted)] transition-transform duration-200 [transition-timing-function:var(--ease-detent)] ${
            popoverOpen ? 'rotate-180 text-[var(--cf-orange)]' : ''
          }`}
          strokeWidth={2.1}
        />
      </button>

      {/* 2. Precision Sliding Segmented Tier Switcher (Fast / Heavy / MAX) */}
      <div
        ref={trackRef}
        role="radiogroup"
        aria-label={pickLang(language, {
          'zh-CN': '默认挡位快速切换',
          'zh-TW': '預設檔位快速切換',
          'en-US': 'Default tier quick switch',
        })}
        className={`gsc-tier-well relative inline-flex items-center rounded-[10px] p-[3px] select-none ${
          compact ? 'h-8' : 'h-[34px]'
        }`}
      >
        {thumbRect.ready && !isCustomMode && (
          <>
            {/* Damped lag ghost trail */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-[3px] bottom-[3px] left-0 rounded-[7px] bg-[var(--cf-orange)]/14 transition-[transform,width] duration-[560ms] [transition-timing-function:var(--ease-glide-lag)] will-change-transform"
              style={{
                width: `${thumbRect.width}px`,
                transform: `translate3d(${thumbRect.left}px, 0, 0)`,
              }}
            />
            {/* Primary machined sliding keycap */}
            <span
              aria-hidden="true"
              data-tier={activeTier}
              className="gsc-tier-thumb pointer-events-none absolute top-[3px] bottom-[3px] left-0 rounded-[7px] transition-[transform,width] duration-[340ms] [transition-timing-function:var(--ease-detent)] will-change-transform"
              style={{
                width: `${thumbRect.width}px`,
                transform: `translate3d(${thumbRect.left}px, 0, 0)`,
              }}
            />
          </>
        )}

        {modelTiers.map((tier, idx) => {
          const active = !isCustomMode && activeTier === tier.id;
          return (
            <button
              key={tier.id}
              ref={(node) => {
                tierBtnRefs.current[tier.id] = node;
              }}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => handleSelectTier(tier.id)}
              onKeyDown={(e) => handleTrackKeyDown(e, idx)}
              title={`Default · ${tier.label} (${tier.shortTag} · ${tier.latencyHint})`}
              className={`relative z-10 inline-flex items-center justify-center rounded-[7px] font-semibold tracking-[0.01em] whitespace-nowrap cursor-pointer transition-[color,transform] duration-150 active:scale-[0.96] active:translate-y-[0.5px] ${
                compact
                  ? 'h-[24px] px-2.5 text-[11.5px]'
                  : 'h-[26px] px-3 text-[12px]'
              } ${
                active
                  ? tier.id === 'max'
                    ? 'text-[var(--cf-orange)] dark:text-[#7ec0ff]'
                    : 'text-[var(--gsc-ink-primary)]'
                  : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-secondary)]'
              }`}
            >
              <span>{tier.label}</span>
            </button>
          );
        })}
      </div>

      {/* Quota Readout (unclipped tabular numerals) */}
      {!compact && !isCustomMode && (
        <span
          title={fmt(t.model.quotaRemainingTitle, {
            tier: activeTierMeta.label,
            remaining: formatLocalizedNumber(remainingQuota, language),
            limit: formatLocalizedNumber(totalQuota, language),
          })}
          className="hidden md:inline-flex items-center font-mono-tabular tabular-nums text-[11.5px] font-medium text-[var(--gsc-ink-muted)] pl-0.5 shrink-0 select-none"
        >
          {formatLocalizedNumber(remainingQuota, language)}/{formatLocalizedNumber(totalQuota, language)}
        </span>
      )}

      {/* Model Picker Dialog (Logoless Default + Custom Provider Catalog) */}
      {popoverOpen && (
        <div
          role="dialog"
          aria-label={pickLang(language, {
            'zh-CN': '选择推理模型与挡位',
            'zh-TW': '選擇推理模型與檔位',
            'en-US': 'Select model tier or custom provider',
          })}
          className="cf-card gsc-row-drop-in absolute left-0 bottom-full mb-2.5 z-50 w-[min(452px,calc(100vw-32px))] overflow-hidden"
          style={{ boxShadow: 'var(--shadow-overlay)' }}
        >
          {/* Section 1: Logoless Default Option + Tier Selector */}
          <div className="border-b border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/35 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-[var(--cf-orange-soft)] text-[var(--cf-orange)] shrink-0">
                  <Layers className="h-3.5 w-3.5" strokeWidth={2.2} />
                </span>
                <div className="min-w-0">
                  <div className="text-[12.5px] font-bold text-[var(--gsc-ink-primary)]">
                    {t.model.defaultSubtitle}
                  </div>
                  <div className="text-[11px] text-[var(--gsc-ink-muted)]">
                    {t.model.defaultDesc}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPopoverOpen(false);
                  navigate('/billing');
                }}
                className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[var(--cf-orange)] hover:underline cursor-pointer shrink-0"
              >
                <Crown className="h-3 w-3" />
                <span>
                  {canCustomApi
                    ? fmt(t.model.upgradeOrQuota, { plan: planSpec.name })
                    : t.model.upgradePlan}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {modelTiers.map((tier) => {
                const active = !isCustomMode && activeTier === tier.id;
                const usage = sub.tierUsage[tier.id];
                const pct = Math.min(
                  100,
                  Math.round((usage.used / Math.max(1, usage.limit)) * 100)
                );
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => {
                      handleSelectTier(tier.id);
                      setPopoverOpen(false);
                    }}
                    className={`cf-keycap rounded-[10px] border px-2.5 py-2 text-left cursor-pointer ${
                      active
                        ? 'border-[var(--cf-orange)] bg-[var(--gsc-surface)] shadow-[var(--shadow-btn-secondary)] ring-1 ring-[var(--cf-orange)]/25'
                        : 'border-[var(--gsc-border)] bg-[var(--gsc-surface)]/65 hover:border-[var(--gsc-border-strong)] hover:bg-[var(--gsc-surface)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[12px] font-bold text-[var(--gsc-ink-primary)]">
                        {tier.label}
                      </span>
                      {active && (
                        <Check
                          className="h-3.5 w-3.5 text-[var(--cf-orange)] shrink-0"
                          strokeWidth={2.4}
                        />
                      )}
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-[var(--gsc-ink-muted)] truncate">
                      {tier.shortTag} · {tier.latencyHint}
                    </div>
                    <div className="mt-2 h-1 w-full rounded-full bg-[var(--gsc-border)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--cf-orange)] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-1 font-mono-tabular tabular-nums text-[10px] text-[var(--gsc-ink-muted)]">
                      {formatLocalizedNumber(usage.used, language)}/
                      {formatLocalizedNumber(usage.limit, language)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 2: External Providers & Models Catalog */}
          <div className="p-3.5 space-y-2.5">
            <div className="flex items-center justify-between px-0.5">
              <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--gsc-ink-secondary)]">
                {canCustomApi ? (
                  <span>{t.model.customProvidersTitle}</span>
                ) : (
                  <>
                    <Lock className="h-3 w-3 text-[var(--gsc-ink-muted)]" />
                    <span>{t.model.customProvidersLockedTitle}</span>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setPopoverOpen(false);
                  navigate(canCustomApi ? '/settings/model' : '/billing?plan=plus');
                }}
                className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[var(--cf-orange)] hover:underline cursor-pointer"
              >
                <SlidersHorizontal className="h-3 w-3" />
                <span>{canCustomApi ? t.model.apiSettingsBtn : t.model.upgradePlusBtn}</span>
              </button>
            </div>

            <div className="grid grid-cols-12 gap-2.5">
              {/* Left Provider List */}
              <div className="col-span-5 max-h-[196px] overflow-y-auto space-y-0.5 pr-1.5 border-r border-[var(--gsc-border-subtle)]">
                {providerCatalog.map((p) => {
                  const inspecting = inspectProviderId === p.id;
                  const activeProvider = isCustomMode && s.providerId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setInspectProviderId(p.id)}
                      className={`flex w-full items-center justify-between gap-2 rounded-[8px] px-2 py-1.5 text-left text-[12px] cursor-pointer transition-colors ${
                        inspecting
                          ? 'bg-[var(--gsc-surface-muted)] font-semibold text-[var(--gsc-ink-primary)]'
                          : 'text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)]/60'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <ProviderLogo id={p.id} size={15} />
                        <span className="truncate">
                          {p.label
                            .replace('Google ', '')
                            .replace('Anthropic ', '')
                            .replace('（纯前端演示）', '')}
                        </span>
                      </span>
                      {activeProvider && (
                        <Check
                          className="h-3 w-3 text-[var(--cf-orange)] shrink-0"
                          strokeWidth={2.4}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Right Models for Inspected Provider */}
              <div className="col-span-7 max-h-[196px] overflow-y-auto space-y-1">
                <div className="px-1.5 pb-1 text-[10.5px] font-medium text-[var(--gsc-ink-muted)] truncate">
                  {inspectedProvider.label} · {inspectedProvider.tag}
                </div>
                {inspectedProvider.models.map((model) => {
                  const selected =
                    isCustomMode &&
                    s.providerId === inspectedProvider.id &&
                    s.modelName === model;
                  return (
                    <button
                      key={model}
                      type="button"
                      onClick={() =>
                        handlePickCustomModel(inspectedProvider.id, model)
                      }
                      className={`flex w-full items-center justify-between gap-2 rounded-[8px] border px-2.5 py-1.5 text-left text-[12px] font-mono-tabular transition-colors cursor-pointer ${
                        selected
                          ? 'border-[var(--cf-orange)] bg-[var(--cf-orange-soft)] text-[var(--gsc-ink-primary)] font-semibold'
                          : canCustomApi
                          ? 'border-transparent hover:bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)]'
                          : 'border-transparent opacity-70 hover:bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-muted)]'
                      }`}
                    >
                      <span className="truncate">{model}</span>
                      {selected ? (
                        <Check
                          className="h-3.5 w-3.5 text-[var(--cf-orange)] shrink-0"
                          strokeWidth={2.2}
                        />
                      ) : !canCustomApi ? (
                        <Lock className="h-3 w-3 shrink-0 opacity-65" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
