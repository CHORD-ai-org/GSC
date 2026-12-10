import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  AudioLines,
  Check,
  ChevronDown,
  Copy,
  Lightbulb,
  Mic,
  Moon,
  Plus,
  Sun,
  X,
} from 'lucide-react';
import {
  GSCLogo,
  GammaSpirit,
  TauSpirit,
  ThinkingOrbs,
} from '../components/brand/BrandAssets';
import { LanguageQuickSwitch } from '../components/i18n/LanguageQuickSwitch';
import { DraggableTauCompanion } from '../components/onboarding/DraggableTauCompanion';
import {
  MinimalistProfileStream,
  type ConnectedOriginEntry,
  type ProfileTraitLine,
} from '../components/onboarding/MinimalistProfileStream';
import { OnboardingBrandMark } from '../components/onboarding/OnboardingBrandMark';
import {
  getCalibrationQuestions,
  getOnboardingPlatforms,
  getOnboardingStages,
  getQuickCoordinatePresets,
  type OnboardingPlatformId,
  type OnboardingPlatformMeta,
  type OnboardingStageId,
} from '../components/onboarding/onboardingConfig';
import {
  speakCompanionLine,
  stopCompanionSpeech,
} from '../components/onboarding/onboardingVoice';
import { ActionButton, emitTactileToast } from '../components/ui/Primitives';
import { pickLang, useI18n } from '../i18n/locale';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import { buildContextPassport } from '../utils/passport';

export const OnboardingPage: React.FC = () => {
  const store = useGscStore();
  const { language } = useI18n();
  const L = useCallback(
    (map: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
      pickLang(language, map),
    [language]
  );

  const currentUser =
    store.users.find((u) => u.id === store.loggedInUserId) ?? store.users[0];
  const displayName =
    currentUser?.name === 'Ceaser'
      ? 'Ceaser'
      : currentUser?.name || 'Ceaser';

  const stages = useMemo(() => getOnboardingStages(language), [language]);
  const platforms = useMemo(() => getOnboardingPlatforms(language), [language]);
  const presets = useMemo(() => getQuickCoordinatePresets(language), [language]);

  // Stage orchestration
  const [stage, setStage] = useState<OnboardingStageId>('connect');
  const [maxStageIdx, setMaxStageIdx] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);

  // Stage 1: Origins & Coordinates
  const [sourcesCustomized, setSourcesCustomized] = useState(false);
  const [connectedMap, setConnectedMap] = useState<
    Partial<Record<OnboardingPlatformId, string>>
  >(() => ({
    x: '@ceaser_build',
  }));
  const [activeAuthId, setActiveAuthId] = useState<OnboardingPlatformId | null>(null);
  const [authDraft, setAuthDraft] = useState('');
  const [showMoreOrigins, setShowMoreOrigins] = useState(false);
  const [coordinates, setCoordinates] = useState('');
  const [deepExtract, setDeepExtract] = useState(true);
  const [showPresetMenu, setShowPresetMenu] = useState(false);
  const [listeningVoice, setListeningVoice] = useState(false);

  // Stage 2: Synthesis Sequence & Tau Naming
  const [synthBeat, setSynthBeat] = useState<0 | 1 | 2 | 3 | 4>(0);
  const [companionName, setCompanionName] = useState(
    store.settings.companionName || 'Tau'
  );

  // Stage 3: Draggable Tau Voice Calibration (3 Beats)
  const [calibrationIdx, setCalibrationIdx] = useState(0);
  const [selectedCalibrations, setSelectedCalibrations] = useState<
    Record<string, string>
  >({});
  const [tauSpeech, setTauSpeech] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  // Stage 4: Homecoming & Scroll Reveal
  const [launchRevealed, setLaunchRevealed] = useState(false);
  const [copiedPassport, setCopiedPassport] = useState(false);

  // Live right-side profile highlight pulse state
  const [lastUpdatedSection, setLastUpdatedSection] = useState<
    'origins' | 'synthesis' | 'calibration' | 'companion' | null
  >(null);
  const [updatePulseKey, setUpdatePulseKey] = useState(0);

  const finishingRef = useRef(false);
  const synthTimersRef = useRef<number[]>([]);
  const advanceTimerRef = useRef<number | null>(null);

  const triggerDossierPulse = useCallback(
    (section: 'origins' | 'synthesis' | 'calibration' | 'companion') => {
      setLastUpdatedSection(section);
      setUpdatePulseKey((k) => k + 1);
    },
    []
  );

  // Keep default handles localized on language switch unless edited by user
  useEffect(() => {
    if (sourcesCustomized) return;
    const xMeta = platforms.find((p) => p.id === 'x');
    if (xMeta) {
      setConnectedMap({ x: xMeta.defaultHandle });
    }
  }, [language, platforms, sourcesCustomized]);

  const calibrationQuestions = useMemo(
    () => getCalibrationQuestions(language, companionName),
    [language, companionName]
  );

  const connectedOrigins: ConnectedOriginEntry[] = useMemo(
    () =>
      platforms
        .filter((p) => Boolean(connectedMap[p.id]))
        .map((p) => ({
          id: p.id,
          label: p.name,
          handle: connectedMap[p.id]!,
        })),
    [platforms, connectedMap]
  );

  // Derived Meta User Profile lines & Meta Tags for minimalist right dossier
  const { profileLines, metaTags, calibrationCount } = useMemo(() => {
    const lines: ProfileTraitLine[] = [];
    const tags: string[] = [];

    if (stage !== 'connect') {
      platforms.forEach((p) => {
        if (connectedMap[p.id]) {
          lines.push({
            id: `origin-${p.id}`,
            text: p.inferredTrait,
            sourceLabel: `${p.name} · ${connectedMap[p.id]}`,
          });
          tags.push(p.inferredTag);
        }
      });

      const cleanCoord = coordinates.trim();
      if (cleanCoord) {
        lines.push({
          id: 'origin-coord',
          text: L({
            'zh-CN': `已将「${cleanCoord}」纳入个人起点坐标，作为长期上下文入口。`,
            'zh-TW': `已將「${cleanCoord}」納入個人起點座標，作為長期上下文入口。`,
            'en-US': `Anchored "${cleanCoord}" as a personal home coordinate for ongoing context.`,
          }),
          sourceLabel: L({
            'zh-CN': '自定义坐标 · 用户直连',
            'zh-TW': '自訂座標 · 用戶直連',
            'en-US': 'Custom coordinate · Direct link',
          }),
        });
        tags.push(
          L({
            'zh-CN': '秘密基地坐标',
            'zh-TW': '秘密基地座標',
            'en-US': 'Home Base URL',
          })
        );
      }

      if (lines.length === 0) {
        lines.push({
          id: 'origin-clean-start',
          text: L({
            'zh-CN': '以干净的空白上下文起步，保留绝对纯净的个人记忆起点。',
            'zh-TW': '以乾淨的空白上下文起步，保留絕對純淨的個人記憶起點。',
            'en-US': 'Starting with a clean-slate workspace boundary tailored to future captures.',
          }),
          sourceLabel: L({
            'zh-CN': '零前置污染 · GSC 初始档案',
            'zh-TW': '零前置污染 · GSC 初始檔案',
            'en-US': 'Clean Start · GSC Initial Profile',
          }),
        });
      }
    }

    let completedCount = 0;
    calibrationQuestions.forEach((q) => {
      const pickedId = selectedCalibrations[q.id];
      if (!pickedId) return;
      const opt = q.options.find((o) => o.id === pickedId);
      if (opt) {
        completedCount += 1;
        lines.push({
          id: `cal-${q.id}-${opt.id}`,
          text: opt.profileLine,
          sourceLabel: `${companionName.trim() || 'Tau'} · 0${q.index}`,
        });
        if (!tags.includes(opt.metaTag)) {
          tags.push(opt.metaTag);
        }
      }
    });

    return {
      profileLines: lines,
      metaTags: tags,
      calibrationCount: completedCount,
    };
  }, [
    stage,
    platforms,
    connectedMap,
    coordinates,
    calibrationQuestions,
    selectedCalibrations,
    companionName,
    L,
  ]);

  const clearSynthTimers = useCallback(() => {
    synthTimersRef.current.forEach((t) => window.clearTimeout(t));
    synthTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearSynthTimers();
      if (advanceTimerRef.current !== null) {
        window.clearTimeout(advanceTimerRef.current);
      }
      stopCompanionSpeech();
    };
  }, [clearSynthTimers]);

  const speakLine = useCallback(
    (line: string, forceUnmuted = false) => {
      setTauSpeech(line);
      void speakCompanionLine({
        text: line,
        language,
        muted: forceUnmuted ? false : isMuted,
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      });
    },
    [language, isMuted]
  );

  // Run sequential beat animation when entering Stage 2
  const runSynthesisSequence = useCallback(() => {
    clearSynthTimers();
    setSynthBeat(1);
    triggerDossierPulse('synthesis');

    synthTimersRef.current.push(
      window.setTimeout(() => {
        setSynthBeat(2);
        triggerDossierPulse('synthesis');
      }, 620),
      window.setTimeout(() => {
        setSynthBeat(3);
      }, 1250),
      window.setTimeout(() => {
        setSynthBeat(4);
      }, 1780)
    );
  }, [clearSynthTimers, triggerDossierPulse]);

  const stageIndex = stages.findIndex((s) => s.id === stage);

  const goToStage = useCallback(
    (target: OnboardingStageId) => {
      const nextIdx = stages.findIndex((s) => s.id === target);
      if (nextIdx !== 2 && nextIdx !== 3) {
        stopCompanionSpeech();
        setIsSpeaking(false);
      }
      setStage(target);
      setMaxStageIdx((prev) => Math.max(prev, nextIdx));
    },
    [stages]
  );

  // Stage 1: Brand click & authorization popover
  const handleBrandClick = (plat: OnboardingPlatformMeta) => {
    setShowPresetMenu(false);
    if (activeAuthId === plat.id) {
      setActiveAuthId(null);
      return;
    }
    setActiveAuthId(plat.id);
    setAuthDraft(connectedMap[plat.id] ?? plat.defaultHandle);
  };

  const handleConfirmBrandAuth = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAuthId) return;
    const plat = platforms.find((p) => p.id === activeAuthId);
    const val = authDraft.trim() || plat?.defaultHandle || '';
    setSourcesCustomized(true);
    setConnectedMap((prev) => ({
      ...prev,
      [activeAuthId]: val,
    }));
    setActiveAuthId(null);
    triggerDossierPulse('origins');
  };

  const handleDisconnectBrand = (id: OnboardingPlatformId) => {
    setSourcesCustomized(true);
    setConnectedMap((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    if (activeAuthId === id) {
      setActiveAuthId(null);
    }
    triggerDossierPulse('origins');
  };

  const handleSimulateVoiceInput = () => {
    if (listeningVoice) return;
    setListeningVoice(true);
    window.setTimeout(() => {
      setCoordinates((prev) =>
        prev.trim() ? prev : 'https://notes.ceaser.studio/now'
      );
      setListeningVoice(false);
      triggerDossierPulse('origins');
    }, 520);
  };

  // Stage 1 -> Stage 2 kinetic transition
  const handleStartSynthesis = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isTransitioning) return;
    setShowPresetMenu(false);
    setActiveAuthId(null);
    setIsTransitioning(true);
    window.setTimeout(() => {
      setIsTransitioning(false);
      goToStage('synthesize');
      runSynthesisSequence();
    }, 360);
  };

  // Stage 2 -> Stage 3 (wake up draggable Tau + start speech)
  const handleBeginCalibration = () => {
    setCalibrationIdx(0);
    goToStage('calibrate');
    const openingLine = L({
      'zh-CN': `太令人激动了... 等等，先告诉我第 1 个小问题！`,
      'zh-TW': `太令人激動了... 等等，先告訴我第 1 個小問題！`,
      'en-US': `This is so exciting... hold on! Let's start with our first quick note.`,
    });
    window.setTimeout(() => {
      speakLine(openingLine);
    }, 180);
  };

  // Stage 3 option selection
  const handlePickCalibrationOption = (questionId: string, optionId: string) => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }

    const q = calibrationQuestions.find((item) => item.id === questionId);
    const opt = q?.options.find((o) => o.id === optionId);
    if (!q || !opt) return;

    setSelectedCalibrations((prev) => ({
      ...prev,
      [questionId]: optionId,
    }));
    triggerDossierPulse('calibration');
    speakLine(opt.tauReaction);

    const nextIdx = calibrationIdx + 1;
    advanceTimerRef.current = window.setTimeout(() => {
      if (nextIdx < calibrationQuestions.length) {
        setCalibrationIdx(nextIdx);
      } else {
        setLaunchRevealed(false);
        goToStage('homecoming');
        const finaleLine = L({
          'zh-CN': '无论走到哪里，连接上 GSC，我们都会在熟悉的主场等你。',
          'zh-TW': '無論走到哪裡，連接上 GSC，我們都會在熟悉的主場等你。',
          'en-US': 'Wherever you go, connect to GSC and feel right at home.',
        });
        speakLine(finaleLine);
      }
    }, 920);
  };

  // Stage 4 scroll-down reveal listeners
  useEffect(() => {
    if (stage !== 'homecoming' || launchRevealed) return;
    const onWheel = (e: WheelEvent) => {
      if (e.deltaY > 14) {
        setLaunchRevealed(true);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') {
        setLaunchRevealed(true);
      }
    };
    let touchStartY = 0;
    const onTouchStart = (e: TouchEvent) => {
      touchStartY = e.touches[0]?.clientY ?? 0;
    };
    const onTouchMove = (e: TouchEvent) => {
      const currentY = e.touches[0]?.clientY ?? touchStartY;
      if (touchStartY - currentY > 24) {
        setLaunchRevealed(true);
      }
    };
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
    };
  }, [stage, launchRevealed]);

  const handleCopyInitialPassport = async () => {
    const base = buildContextPassport(store, {
      scopeClusterId: 'all',
      format: 'prompt',
    });
    const cleanPartner = companionName.trim() || 'Tau';
    const supplement = [
      `\n\n[GSC Onboarding · Partner: ${cleanPartner}]`,
      metaTags.length > 0 ? `Meta Tags: ${metaTags.join(' · ')}` : null,
      ...profileLines.map((line) => `- ${line.text}`),
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(`${base.content}${supplement}`);
      setCopiedPassport(true);
      emitTactileToast(
        L({
          'zh-CN': '已复制 Context Passport',
          'zh-TW': '已複製 Context Passport',
          'en-US': 'Copied Context Passport',
        }),
        'success'
      );
      window.setTimeout(() => setCopiedPassport(false), 1800);
    } catch {
      // Ignore clipboard restriction
    }
  };

  // Finish Onboarding cleanly — roles, model tiers, and guardrails stay managed in Settings
  const finishAndEnterWorkspace = () => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    stopCompanionSpeech();

    const acceptedInferences = profileLines.map((line) => ({
      id: line.id,
      text: line.text,
      source: line.sourceLabel,
    }));

    gscActions.completeOnboardingWithProfile({
      companionName: companionName.trim() || 'Tau',
      connectedPlatforms: connectedOrigins,
      coordinatesInput: coordinates,
      acceptedInferences,
      selectedMetaTags: metaTags,
    });
    navigate('/');
  };

  const handleSkipOnboarding = () => {
    stopCompanionSpeech();
    gscActions.completeOnboarding();
    navigate('/');
  };

  const primaryPlatforms = platforms.filter((p) => p.primaryGrid);
  const secondaryPlatforms = platforms.filter((p) => !p.primaryGrid);
  const activeAuthMeta = platforms.find((p) => p.id === activeAuthId) ?? null;

  const activeCalibrationQuestion = calibrationQuestions[calibrationIdx];
  const remainingSteps = Math.max(
    1,
    calibrationQuestions.length - calibrationIdx
  );

  const showFloatingTau = stage === 'calibrate' || stage === 'homecoming';

  return (
    <div className="gsc-page-enter gsc-onb-ambient relative min-h-screen flex flex-col justify-between bg-[var(--gsc-canvas)] text-[var(--gsc-ink-primary)] px-5 py-5 sm:px-8 lg:px-10 font-['Manrope','PingFang_SC','Noto_Sans_SC',sans-serif]">
      {/* Top 3-Zone Navigation Bar */}
      <header className="w-full max-w-[1160px] mx-auto flex items-center justify-between gap-6 pb-4 border-b border-[var(--gsc-border-subtle)]">
        <div className="shrink-0 flex items-center">
          <GSCLogo height={22} />
        </div>

        {/* Center Editorial Step Breadcrumbs */}
        <nav
          aria-label={L({
            'zh-CN': '引导阶段',
            'zh-TW': '引導階段',
            'en-US': 'Onboarding steps',
          })}
          className="hidden md:flex items-center gap-5 text-[12.5px]"
        >
          {stages.map((item, idx) => {
            const unlocked = idx <= maxStageIdx;
            const current = item.id === stage;
            return (
              <button
                key={item.id}
                type="button"
                disabled={!unlocked}
                onClick={() => unlocked && goToStage(item.id)}
                className={`whitespace-nowrap shrink-0 inline-flex items-baseline gap-1.5 py-1 transition-colors ${
                  current
                    ? 'text-[var(--gsc-ink-primary)] font-semibold'
                    : unlocked
                    ? 'text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer'
                    : 'text-[var(--gsc-ink-muted)]/55 cursor-default'
                }`}
              >
                <span className="font-mono-tabular text-[11px]">{item.code}</span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Utility Controls */}
        <div className="flex items-center gap-2.5 shrink-0">
          <LanguageQuickSwitch compact />

          <button
            type="button"
            onClick={() =>
              gscActions.updateSettings({
                theme: store.settings.theme === 'dark' ? 'light' : 'dark',
              })
            }
            aria-label={L({
              'zh-CN': '切换浅色或深色主题',
              'zh-TW': '切換淺色或深色主題',
              'en-US': 'Toggle color theme',
            })}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--gsc-border)] bg-[var(--gsc-surface)] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] transition-colors"
          >
            {store.settings.theme === 'dark' ? (
              <Sun className="h-3.5 w-3.5" />
            ) : (
              <Moon className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={handleSkipOnboarding}
            className="whitespace-nowrap shrink-0 px-2.5 py-1.5 text-[12.5px] font-medium text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors"
          >
            {L({
              'zh-CN': '跳过',
              'zh-TW': '跳過',
              'en-US': 'Skip',
            })}
          </button>
        </div>
      </header>

      {/* Main Split Canvas: Minimalist Left Interactive Stage + Unified NotebookLM Note Canvas */}
      <main className="w-full max-w-[1160px] mx-auto flex-1 flex items-center py-8 sm:py-10">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start lg:items-center">
          {/* Left / Center Stage (7 columns) */}
          <section className="lg:col-span-7 relative min-h-[460px] flex flex-col justify-center">
            {/* STAGE 1: CONNECT ORIGINS & SECRET BASE COORDINATES */}
            {stage === 'connect' && (
              <div
                className={`gsc-stage-fade-up transition-all duration-300 ${
                  isTransitioning ? 'opacity-0 translate-y-2 scale-[0.99]' : 'opacity-100'
                }`}
              >
                <div className="max-w-[540px] mx-auto lg:mx-0">
                  <h1 className="text-[28px] sm:text-[34px] font-semibold tracking-tight leading-[1.2] text-[var(--gsc-ink-primary)] text-balance">
                    {displayName},
                    <br />
                    {L({
                      'zh-CN': '我们从哪里开始认识你？',
                      'zh-TW': '我們從哪裡開始認識你？',
                      'en-US': 'where should we start knowing you?',
                    })}
                  </h1>

                  {/* Minimalist 2x2 Brand Logo Matrix (+ optional Notion/Obsidian) */}
                  <div className="mt-8">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 max-w-[440px]">
                      {primaryPlatforms.map((plat) => {
                        const isConnected = Boolean(connectedMap[plat.id]);
                        const isFocused = activeAuthId === plat.id;
                        return (
                          <button
                            key={plat.id}
                            type="button"
                            onClick={() => handleBrandClick(plat)}
                            aria-pressed={isConnected}
                            title={plat.shortHint}
                            className={`cf-keycap group relative flex flex-col items-center justify-center gap-2 h-[88px] rounded-2xl border transition-all ${
                              isFocused
                                ? 'border-[var(--cf-orange)] bg-[var(--gsc-surface)] ring-2 ring-[var(--cf-orange)]/15'
                                : isConnected
                                ? 'border-[var(--gsc-border-strong)] bg-[var(--gsc-surface)] shadow-[var(--shadow-card)]'
                                : 'border-[var(--gsc-border)] bg-[var(--gsc-surface)]/75 hover:bg-[var(--gsc-surface)] hover:border-[var(--gsc-border-strong)]'
                            }`}
                          >
                            <OnboardingBrandMark
                              id={plat.id}
                              size={28}
                              className="transition-transform duration-200 group-hover:scale-105"
                            />
                            <span className="text-[11.5px] font-medium text-[var(--gsc-ink-secondary)] whitespace-nowrap">
                              {plat.name.replace(' (Twitter)', '')}
                            </span>

                            {/* Green Verification Mark when Added */}
                            {isConnected && (
                              <span
                                aria-label={L({
                                  'zh-CN': '已添加',
                                  'zh-TW': '已新增',
                                  'en-US': 'Connected',
                                })}
                                className="gsc-profile-line-enter absolute -top-1.5 -right-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--gsc-emerald)] text-white shadow-sm ring-2 ring-[var(--gsc-canvas)]"
                              >
                                <Check className="h-3 w-3" strokeWidth={2.8} />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Secondary Optional Origins Toggle */}
                    <div className="mt-3 flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setShowMoreOrigins((v) => !v)}
                        className="text-[12px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors whitespace-nowrap"
                      >
                        {showMoreOrigins
                          ? L({
                              'zh-CN': '收起更多笔记来源',
                              'zh-TW': '收起更多筆記來源',
                              'en-US': 'Hide extra sources',
                            })
                          : L({
                              'zh-CN': '+ 还可以连接 Notion / Obsidian',
                              'zh-TW': '+ 還可以連接 Notion / Obsidian',
                              'en-US': '+ Also link Notion / Obsidian',
                            })}
                      </button>

                      {showMoreOrigins &&
                        secondaryPlatforms.map((plat) => {
                          const isConnected = Boolean(connectedMap[plat.id]);
                          return (
                            <button
                              key={plat.id}
                              type="button"
                              onClick={() => handleBrandClick(plat)}
                              className={`gsc-profile-line-enter inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[12px] transition-colors whitespace-nowrap shrink-0 ${
                                isConnected
                                  ? 'border-[var(--gsc-emerald)]/45 bg-[var(--gsc-emerald-soft)] text-[var(--gsc-ink-primary)]'
                                  : 'border-[var(--gsc-border)] bg-[var(--gsc-surface)] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)]'
                              }`}
                            >
                              <OnboardingBrandMark id={plat.id} size={15} />
                              <span>{plat.name}</span>
                              {isConnected && (
                                <Check className="h-3 w-3 text-[var(--gsc-emerald)]" />
                              )}
                            </button>
                          );
                        })}
                    </div>

                    {/* Inline Lightweight Authorization Bar */}
                    {activeAuthMeta && (
                      <form
                        onSubmit={handleConfirmBrandAuth}
                        className="gsc-stage-fade-up mt-4 max-w-[440px] rounded-xl border border-[var(--gsc-border-strong)] bg-[var(--gsc-surface)] p-3 shadow-[var(--shadow-card)]"
                      >
                        <div className="flex items-center justify-between gap-2 pb-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <OnboardingBrandMark id={activeAuthMeta.id} size={16} />
                            <span className="text-[12.5px] font-semibold truncate">
                              {activeAuthMeta.name}
                            </span>
                            <span className="text-[11.5px] text-[var(--gsc-ink-muted)] truncate">
                              · {activeAuthMeta.shortHint}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setActiveAuthId(null)}
                            className="p-1 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]"
                            aria-label="Close"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={authDraft}
                            onChange={(e) => setAuthDraft(e.target.value)}
                            placeholder={activeAuthMeta.placeholder}
                            autoFocus
                            className="cf-input-well flex-1 min-w-0 rounded-lg border border-[var(--gsc-border)] bg-[var(--gsc-canvas)] px-3 py-1.5 text-[12.5px] font-mono-tabular text-[var(--gsc-ink-primary)] outline-none"
                          />
                          <button
                            type="submit"
                            className="cf-keycap cf-keycap-primary whitespace-nowrap shrink-0 rounded-lg bg-[var(--cf-orange)] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[var(--cf-orange-hover)]"
                          >
                            {connectedMap[activeAuthMeta.id]
                              ? L({
                                  'zh-CN': '更新',
                                  'zh-TW': '更新',
                                  'en-US': 'Update',
                                })
                              : L({
                                  'zh-CN': '授权添加',
                                  'zh-TW': '授權新增',
                                  'en-US': 'Connect',
                                })}
                          </button>
                          {connectedMap[activeAuthMeta.id] && (
                            <button
                              type="button"
                              onClick={() => handleDisconnectBrand(activeAuthMeta.id)}
                              className="whitespace-nowrap shrink-0 rounded-lg border border-[var(--gsc-border)] px-2.5 py-1.5 text-[12px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-crimson)] transition-colors"
                            >
                              {L({
                                'zh-CN': '移除',
                                'zh-TW': '移除',
                                'en-US': 'Remove',
                              })}
                            </button>
                          )}
                        </div>
                      </form>
                    )}
                  </div>

                  {/* Minimalist Prompt & Coordinates Input Composer */}
                  <form onSubmit={handleStartSynthesis} className="mt-7 relative max-w-[500px]">
                    <div className="cf-input-well rounded-2xl border border-[var(--gsc-border-strong)] bg-[var(--gsc-surface)] px-4 pt-3 pb-2.5 shadow-[var(--shadow-card)]">
                      <input
                        type="text"
                        value={coordinates}
                        onChange={(e) => {
                          setCoordinates(e.target.value);
                          triggerDossierPulse('origins');
                        }}
                        placeholder={L({
                          'zh-CN': '输入任何网址，或是你的秘密基地 coordinates',
                          'zh-TW': '輸入任何網址，或是你的秘密基地 coordinates',
                          'en-US': 'Enter any URL, or your secret base coordinates',
                        })}
                        className="w-full bg-transparent text-[14px] text-[var(--gsc-ink-primary)] placeholder:text-[var(--gsc-ink-muted)] outline-none py-1"
                      />

                      <div className="mt-3 flex items-center justify-between gap-2 pt-1.5 border-t border-[var(--gsc-border-subtle)]">
                        <div className="flex items-center gap-2">
                          <div className="relative">
                            <button
                              type="button"
                              onClick={() => setShowPresetMenu((v) => !v)}
                              aria-label={L({
                                'zh-CN': '选择预设坐标',
                                'zh-TW': '選擇預設座標',
                                'en-US': 'Attach preset coordinate',
                              })}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] hover:bg-[var(--gsc-surface-muted)] transition-colors"
                            >
                              <Plus className="h-4 w-4" />
                            </button>

                            {showPresetMenu && (
                              <div className="gsc-stage-fade-up absolute left-0 bottom-10 z-30 w-[290px] rounded-xl border border-[var(--gsc-border-strong)] bg-[var(--gsc-surface)] p-1.5 shadow-[var(--shadow-overlay)]">
                                <div className="px-2.5 py-1 text-[11px] font-medium text-[var(--gsc-ink-muted)]">
                                  {L({
                                    'zh-CN': '快速填入示例坐标',
                                    'zh-TW': '快速填入範例座標',
                                    'en-US': 'Quick coordinate presets',
                                  })}
                                </div>
                                {presets.map((preset) => (
                                  <button
                                    key={preset.value}
                                    type="button"
                                    onClick={() => {
                                      setCoordinates(preset.value);
                                      setShowPresetMenu(false);
                                      triggerDossierPulse('origins');
                                    }}
                                    className="w-full text-left rounded-lg px-2.5 py-2 text-[12.5px] text-[var(--gsc-ink-primary)] hover:bg-[var(--gsc-surface-muted)] transition-colors"
                                  >
                                    <div className="font-medium truncate">{preset.label}</div>
                                    <div className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)] truncate">
                                      {preset.value}
                                    </div>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>

                          <span
                            aria-hidden="true"
                            className="h-4 w-[1px] bg-[var(--gsc-border)]"
                          />

                          <button
                            type="button"
                            onClick={() => {
                              setDeepExtract((v) => !v);
                              triggerDossierPulse('origins');
                            }}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                              deepExtract
                                ? 'bg-[var(--cf-blue-soft)] text-[var(--cf-blue)]'
                                : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] hover:bg-[var(--gsc-surface-muted)]'
                            }`}
                          >
                            <Lightbulb className="h-3.5 w-3.5" />
                            <span>
                              {L({
                                'zh-CN': '思考一下',
                                'zh-TW': '思考一下',
                                'en-US': 'Think deep',
                              })}
                            </span>
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={handleSimulateVoiceInput}
                            aria-label={L({
                              'zh-CN': '语音输入坐标',
                              'zh-TW': '語音輸入座標',
                              'en-US': 'Voice input coordinate',
                            })}
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                              listeningVoice
                                ? 'text-[var(--gsc-tau)] bg-[var(--gsc-tau-soft)]'
                                : 'text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] hover:bg-[var(--gsc-surface-muted)]'
                            }`}
                          >
                            <Mic className="h-4 w-4" />
                          </button>

                          {/* Cobalt-Blue Acoustic Orb Primary Submit */}
                          <button
                            type="submit"
                            aria-label={L({
                              'zh-CN': '开始生成初始画像',
                              'zh-TW': '開始生成初始畫像',
                              'en-US': 'Begin initial profile synthesis',
                            })}
                            className="cf-keycap cf-keycap-primary inline-flex h-9 w-9 items-center justify-center rounded-full bg-[var(--cf-orange)] text-white hover:bg-[var(--cf-orange-hover)] transition-colors"
                          >
                            <AudioLines className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>

                    <p className="mt-2.5 text-[12px] text-[var(--gsc-ink-muted)]">
                      {L({
                        'zh-CN': '点击平台图标完成授权（绿标代表已添入），也可以直接按右侧蓝色按钮继续。',
                        'zh-TW': '點擊平台圖示完成授權（綠標代表已加入），也可以直接按右側藍色按鈕繼續。',
                        'en-US': 'Click any logo to authorize (green check means linked), or press the blue button to continue.',
                      })}
                    </p>
                  </form>
                </div>
              </div>
            )}

            {/* STAGE 2: SEQUENTIAL PROFILE BUILD & INTRODUCING TAU */}
            {stage === 'synthesize' && (
              <div className="gsc-stage-fade-up max-w-[520px] mx-auto lg:mx-0">
                <div className="flex items-center justify-between gap-4 pb-5">
                  <span className="text-[12.5px] font-medium text-[var(--gsc-ink-muted)]">
                    {L({
                      'zh-CN': '生成初始画像的步骤',
                      'zh-TW': '生成初始畫像的步驟',
                      'en-US': 'Building your initial profile',
                    })}
                  </span>
                  <button
                    type="button"
                    onClick={() => goToStage('connect')}
                    className="inline-flex items-center gap-1 text-[12px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors whitespace-nowrap"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    {L({
                      'zh-CN': '返回起点',
                      'zh-TW': '返回起點',
                      'en-US': 'Back to origins',
                    })}
                  </button>
                </div>

                {/* Sequential Reveal Lines ("依次展示") */}
                <div className="space-y-4">
                  {/* Beat 1: Building -> Completed */}
                  {synthBeat >= 1 && (
                    <div className="gsc-profile-line-enter flex items-center gap-3 text-[14px]">
                      {synthBeat === 1 ? (
                        <ThinkingOrbs
                          label={L({
                            'zh-CN': '正在构建你的初始用户画像…',
                            'zh-TW': '正在建構你的初始用戶畫像…',
                            'en-US': 'Synthesizing your Meta User Profile…',
                          })}
                        />
                      ) : (
                        <div className="inline-flex items-center gap-2 text-[var(--gsc-emerald)] font-medium">
                          <Check className="h-4 w-4" strokeWidth={2.5} />
                          <span>
                            {L({
                              'zh-CN': 'Meta User Profile 已构建完成',
                              'zh-TW': 'Meta User Profile 已建構完成',
                              'en-US': 'Meta User Profile completed',
                            })}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Beat 2: Meta Tag Pipeline */}
                  {synthBeat >= 2 && (
                    <div className="gsc-profile-line-enter flex items-center gap-2 text-[13px] text-[var(--gsc-ink-secondary)]">
                      <Check
                        className="h-3.5 w-3.5 text-[var(--cf-orange)] shrink-0"
                        strokeWidth={2.4}
                      />
                      <span>
                        {L({
                          'zh-CN': `Meta Tag 分配管线已就绪（已识别 ${metaTags.length || 1} 项初步标签）`,
                          'zh-TW': `Meta Tag 分配管線已就緒（已識別 ${metaTags.length || 1} 項初步標籤）`,
                          'en-US': `Meta Tag Pipeline complete (${metaTags.length || 1} initial dimensions assigned)`,
                        })}
                      </span>
                    </div>
                  )}

                  {/* Beat 3: Introducing Tau + Inline Custom Naming */}
                  {synthBeat >= 3 && (
                    <div className="gsc-stage-fade-up pt-4 border-t border-[var(--gsc-border-subtle)]">
                      <p className="text-[14.5px] font-medium text-[var(--gsc-ink-secondary)]">
                        {L({
                          'zh-CN': '容我向你介绍你的新伙伴——',
                          'zh-TW': '容我向你介紹你的新夥伴——',
                          'en-US': 'Allow me to introduce your new partner —',
                        })}
                      </p>

                      <div className="mt-5 flex flex-col sm:flex-row sm:items-center gap-6">
                        <div className="shrink-0 flex items-center justify-center">
                          <TauSpirit
                            size={88}
                            className="drop-shadow-[0_12px_26px_rgba(227,93,148,0.2)]"
                          />
                        </div>

                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="text-[24px] font-semibold tracking-tight text-[var(--gsc-tau)]">
                            {companionName.trim() || 'Tau'}
                          </div>

                          <label className="flex flex-wrap items-baseline gap-2 text-[14px] text-[var(--gsc-ink-secondary)]">
                            <span className="whitespace-nowrap">
                              {L({
                                'zh-CN': '或者你想叫他',
                                'zh-TW': '或者你想叫他',
                                'en-US': 'Or call them',
                              })}
                            </span>
                            <input
                              type="text"
                              value={companionName}
                              maxLength={24}
                              onChange={(e) => {
                                setCompanionName(e.target.value);
                                triggerDossierPulse('companion');
                              }}
                              placeholder="Tau"
                              className="w-36 border-b border-[var(--gsc-border-strong)] focus:border-[var(--gsc-tau)] bg-transparent pb-0.5 text-[14.5px] font-semibold text-[var(--gsc-ink-primary)] outline-none transition-colors"
                            />
                          </label>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Beat 4: Continue Initialization : 3 */}
                  {synthBeat >= 4 && (
                    <div className="gsc-stage-fade-up pt-5 flex items-center gap-3">
                      <ActionButton
                        variant="cf-primary"
                        size="md"
                        onClick={handleBeginCalibration}
                        className="h-10 px-5"
                      >
                        <span>
                          {L({
                            'zh-CN': '继续画像的初始化 : 3',
                            'zh-TW': '繼續畫像的初始化 : 3',
                            'en-US': 'Continue profile setup : 3',
                          })}
                        </span>
                        <ArrowRight className="h-4 w-4" />
                      </ActionButton>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* STAGE 3: DRAGGABLE TAU VOICE-GUIDED CALIBRATION (3 BEATS) */}
            {stage === 'calibrate' && activeCalibrationQuestion && (
              <div
                key={activeCalibrationQuestion.id}
                className="gsc-stage-fade-up max-w-[540px] mx-auto lg:mx-0"
              >
                <div className="flex items-center justify-between gap-4 pb-4">
                  <div className="flex items-center gap-2 text-[12px] text-[var(--gsc-ink-muted)] font-mono-tabular">
                    <span>
                      {L({
                        'zh-CN': `初始校准 · 剩余 : ${remainingSteps}`,
                        'zh-TW': `初始校準 · 剩餘 : ${remainingSteps}`,
                        'en-US': `Calibration · Remaining : ${remainingSteps}`,
                      })}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    {calibrationIdx > 0 && (
                      <button
                        type="button"
                        onClick={() => setCalibrationIdx((i) => Math.max(0, i - 1))}
                        className="inline-flex items-center gap-1 text-[12px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors whitespace-nowrap"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        {L({
                          'zh-CN': '上一题',
                          'zh-TW': '上一題',
                          'en-US': 'Previous',
                        })}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setLaunchRevealed(false);
                        goToStage('homecoming');
                      }}
                      className="text-[12px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors whitespace-nowrap"
                    >
                      {L({
                        'zh-CN': '直接收尾',
                        'zh-TW': '直接收尾',
                        'en-US': 'Finish setup',
                      })}
                    </button>
                  </div>
                </div>

                <h2 className="text-[22px] sm:text-[26px] font-semibold tracking-tight leading-[1.3] text-[var(--gsc-ink-primary)] text-balance">
                  {activeCalibrationQuestion.prompt}
                </h2>

                <div className="mt-6 space-y-2.5">
                  {activeCalibrationQuestion.options.map((opt) => {
                    const isPicked =
                      selectedCalibrations[activeCalibrationQuestion.id] === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          handlePickCalibrationOption(
                            activeCalibrationQuestion.id,
                            opt.id
                          )
                        }
                        className={`cf-keycap w-full text-left rounded-xl border px-4 py-3.5 transition-all flex items-start justify-between gap-4 ${
                          isPicked
                            ? 'border-[var(--cf-orange)] bg-[var(--gsc-surface)] ring-1 ring-[var(--cf-orange)]/25'
                            : 'border-[var(--gsc-border)] bg-[var(--gsc-surface)]/80 hover:bg-[var(--gsc-surface)] hover:border-[var(--gsc-border-strong)]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-[14px] font-semibold text-[var(--gsc-ink-primary)]">
                            {opt.label}
                          </div>
                          <div className="mt-0.5 text-[12.5px] text-[var(--gsc-ink-secondary)] leading-relaxed">
                            {opt.detail}
                          </div>
                        </div>

                        <span className="mt-0.5 shrink-0 text-[11.5px] font-medium text-[var(--gsc-ink-muted)] whitespace-nowrap">
                          {isPicked ? (
                            <Check className="h-4 w-4 text-[var(--cf-orange)]" />
                          ) : (
                            opt.metaTag
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <p className="mt-4 text-[12px] text-[var(--gsc-ink-muted)]">
                  {L({
                    'zh-CN': `提示：你可以随时拖动屏幕上的 ${companionName.trim() || 'Tau'}，右侧文本档案会随选择实时生长。`,
                    'zh-TW': `提示：你可以隨時拖動螢幕上的 ${companionName.trim() || 'Tau'}，右側文本檔案會隨選擇即時生長。`,
                    'en-US': `Tip: Drag ${companionName.trim() || 'Tau'} anywhere on screen — your profile dossier updates live on each choice.`,
                  })}
                </p>
              </div>
            )}

            {/* STAGE 4: HOMECOMING FINALE + GAMMA PEEK + SCROLL DOWN REVEAL */}
            {stage === 'homecoming' && (
              <div className="gsc-stage-fade-up relative min-h-[380px] flex flex-col justify-between max-w-[540px] mx-auto lg:mx-0 pb-6">
                <div className="pt-4">
                  <div className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">
                    {L({
                      'zh-CN': '准备就绪',
                      'zh-TW': '準備就緒',
                      'en-US': 'Ready to travel',
                    })}
                  </div>

                  <h1 className="mt-3 text-[26px] sm:text-[32px] font-semibold tracking-tight leading-[1.32] text-[var(--gsc-ink-primary)] text-balance">
                    {L({
                      'zh-CN': '无论您走到哪里，连接上 GSC，就会瞬间感到宾至如归。',
                      'zh-TW': '無論您走到哪裡，連接上 GSC，就會瞬間感到賓至如歸。',
                      'en-US':
                        'Wherever you go, connect to GSC and feel right at home.',
                    })}
                  </h1>

                  <p className="mt-4 text-[13.5px] leading-relaxed text-[var(--gsc-ink-secondary)] max-w-[440px]">
                    {L({
                      'zh-CN': `已为你整理 ${connectedOrigins.length + (coordinates.trim() ? 1 : 0)} 处起始来源、${profileLines.length} 条初始画像脉络与 ${metaTags.length} 项 Meta Tags。模型挡位与角色偏好可在工作台设置中随时调整。`,
                      'zh-TW': `已為你整理 ${connectedOrigins.length + (coordinates.trim() ? 1 : 0)} 處起始來源、${profileLines.length} 條初始畫像脈絡與 ${metaTags.length} 項 Meta Tags。模型檔位與角色偏好可在工作台設定中隨時調整。`,
                      'en-US': `Packed ${connectedOrigins.length + (coordinates.trim() ? 1 : 0)} origin links, ${profileLines.length} profile traits, and ${metaTags.length} Meta Tags. Roles and model tiers can be configured anytime in Settings.`,
                    })}
                  </p>
                </div>

                {/* Scroll Down Hint -> Revealed Workspace Launch Controls */}
                <div className="mt-10">
                  {!launchRevealed ? (
                    <button
                      type="button"
                      onClick={() => setLaunchRevealed(true)}
                      className="group inline-flex flex-col items-start gap-1.5 text-left text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors"
                    >
                      <span className="text-[12px] font-medium tracking-wide">
                        {L({
                          'zh-CN': '向下滚动或点击，进入 GSC 工作台',
                          'zh-TW': '向下滾動或點擊，進入 GSC 工作台',
                          'en-US': 'Scroll down or click to enter workspace',
                        })}
                      </span>
                      <span className="gsc-scroll-cue inline-flex items-center gap-1.5 text-[12px] font-mono-tabular text-[var(--cf-orange)]">
                        <ChevronDown className="h-4 w-4" />
                        <span>Scroll down</span>
                      </span>
                    </button>
                  ) : (
                    <div className="gsc-stage-fade-up flex flex-wrap items-center gap-3">
                      <ActionButton
                        variant="cf-primary"
                        size="md"
                        onClick={finishAndEnterWorkspace}
                        className="h-10 px-5"
                      >
                        <span>
                          {L({
                            'zh-CN': '进入 GSC 工作台',
                            'zh-TW': '進入 GSC 工作台',
                            'en-US': 'Enter GSC Workspace',
                          })}
                        </span>
                        <ArrowRight className="h-4 w-4" />
                      </ActionButton>

                      <ActionButton
                        variant="secondary"
                        size="md"
                        onClick={handleCopyInitialPassport}
                        className="h-10 px-4"
                      >
                        {copiedPassport ? (
                          <Check className="h-3.5 w-3.5 text-[var(--gsc-emerald)]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {copiedPassport
                            ? L({
                                'zh-CN': '已复制 Passport',
                                'zh-TW': '已複製 Passport',
                                'en-US': 'Passport Copied',
                              })
                            : L({
                                'zh-CN': '复制 Context Passport',
                                'zh-TW': '複製 Context Passport',
                                'en-US': 'Copy Context Passport',
                              })}
                        </span>
                      </ActionButton>
                    </div>
                  )}
                </div>

                {/* Gamma Spirit Peeking at Bottom-Right (matches PDF Page 4) */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none hidden sm:block absolute -bottom-2 right-4 opacity-95"
                >
                  <GammaSpirit
                    size={58}
                    className="drop-shadow-[0_10px_22px_rgba(79,70,229,0.16)]"
                  />
                </div>
              </div>
            )}
          </section>

          {/* Right Column: Minimalist Text-Only Live Profile Dossier (5 columns) */}
          <div className="lg:col-span-5">
            <MinimalistProfileStream
              userName={displayName}
              companionName={companionName}
              stage={stage}
              stageStepNumber={stageIndex + 1}
              deepExtract={deepExtract}
              connectedOrigins={connectedOrigins}
              coordinates={coordinates}
              profileLines={profileLines}
              metaTags={metaTags}
              calibrationCount={calibrationCount}
              lastUpdatedSection={lastUpdatedSection}
              updatePulseKey={updatePulseKey}
            />
          </div>
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="w-full max-w-[1160px] mx-auto pt-4 border-t border-[var(--gsc-border-subtle)] flex items-center justify-between gap-4 text-[11.5px] text-[var(--gsc-ink-muted)]">
        <span>Global Shared Context</span>
        <span>
          {L({
            'zh-CN': '个人与协作上下文底座',
            'zh-TW': '個人與協作上下文底座',
            'en-US': 'Personal & Shared Context',
          })}
        </span>
      </footer>

      {/* Freely Draggable Floating Tau Companion (Stages 3 & 4) */}
      <DraggableTauCompanion
        visible={showFloatingTau}
        companionName={companionName}
        speechText={tauSpeech}
        isSpeaking={isSpeaking}
        isMuted={isMuted}
        onToggleMute={() => {
          const nextMuted = !isMuted;
          setIsMuted(nextMuted);
          if (nextMuted) {
            stopCompanionSpeech();
            setIsSpeaking(false);
          } else if (tauSpeech) {
            speakLine(tauSpeech, true);
          }
        }}
        onReplaySpeech={() => {
          if (tauSpeech) {
            speakLine(tauSpeech, true);
          }
        }}
      />
    </div>
  );
};
