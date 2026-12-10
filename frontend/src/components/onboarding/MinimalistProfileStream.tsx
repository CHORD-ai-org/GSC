import React from 'react';
import { pickLang, useI18n } from '../../i18n/locale';
import type { OnboardingPlatformId, OnboardingStageId } from './onboardingConfig';

export interface ConnectedOriginEntry {
  id: OnboardingPlatformId;
  label: string;
  handle: string;
}

export interface ProfileTraitLine {
  id: string;
  text: string;
  sourceLabel: string;
}

interface MinimalistProfileStreamProps {
  userName: string;
  companionName: string;
  stage: OnboardingStageId;
  stageStepNumber: number;
  deepExtract: boolean;
  connectedOrigins: ConnectedOriginEntry[];
  coordinates: string;
  profileLines: ProfileTraitLine[];
  metaTags: string[];
  calibrationCount: number;
  lastUpdatedSection: 'origins' | 'synthesis' | 'calibration' | 'companion' | null;
  updatePulseKey: number;
}

export const MinimalistProfileStream: React.FC<MinimalistProfileStreamProps> = ({
  userName,
  companionName,
  stage,
  stageStepNumber: _stageStepNumber,
  deepExtract,
  connectedOrigins,
  coordinates,
  profileLines,
  metaTags,
  calibrationCount,
  lastUpdatedSection,
  updatePulseKey,
}) => {
  const { language } = useI18n();
  const L = (map: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, map);

  const cleanPartner = companionName.trim() || 'Tau';
  const cleanCoords = coordinates.trim();
  const hasOrigins = connectedOrigins.length > 0 || cleanCoords.length > 0;

  const noteTitle = L({
    'zh-CN': `${userName} 的上下文笔记`,
    'zh-TW': `${userName} 的上下文筆記`,
    'en-US': `${userName}'s Context Note`,
  });

  const noteWhisper = (() => {
    if (stage === 'connect') {
      return hasOrigins
        ? L({
            'zh-CN': '已记下起始线索',
            'zh-TW': '已記下起始線索',
            'en-US': 'Starting notes captured',
          })
        : L({
            'zh-CN': '空白草稿',
            'zh-TW': '空白草稿',
            'en-US': 'Blank note',
          });
    }
    if (stage === 'synthesize') {
      return L({
        'zh-CN': '已为你梳理出初稿',
        'zh-TW': '已為你梳理出初稿',
        'en-US': 'Initial draft ready',
      });
    }
    if (stage === 'calibrate') {
      return L({
        'zh-CN': '正随你的回答补充细节',
        'zh-TW': '正隨你的回答補充細節',
        'en-US': 'Refining from your answers',
      });
    }
    return L({
      'zh-CN': '工作台底座已备好',
      'zh-TW': '工作台底座已備好',
      'en-US': 'Ready for your workspace',
    });
  })();

  const modePhrase = deepExtract
    ? L({
        'zh-CN': '，并以深度思考的方式梳理上下文脉络。',
        'zh-TW': '，並以深度思考的方式梳理上下文脈絡。',
        'en-US': ', reading deeply for underlying context threads.',
      })
    : L({
        'zh-CN': '，先轻快记下最核心的个人坐标。',
        'zh-TW': '，先輕快記下最核心的個人座標。',
        'en-US': ', keeping things light around core coordinates.',
      });

  return (
    <aside
      aria-label={L({
        'zh-CN': '实时个人上下文笔记',
        'zh-TW': '即時個人上下文筆記',
        'en-US': 'Live Personal Context Note',
      })}
      className="gsc-nlm-sheet w-full min-h-[430px] sm:min-h-[480px] p-7 sm:p-9 lg:p-10 flex flex-col justify-between text-[var(--gsc-ink-primary)] select-text"
    >
      {/* Subtle luminous writing sweep across the unified color slab on each step */}
      {updatePulseKey > 0 && (
        <span key={updatePulseKey} aria-hidden="true" className="gsc-nlm-write-sweep" />
      )}

      {/* Single continuous unpartitioned writing flow */}
      <div className="relative z-10">
        {/* Quiet NotebookLM-style document heading */}
        <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="text-[20px] sm:text-[22px] font-semibold tracking-tight text-[var(--gsc-ink-primary)]">
            {noteTitle}
          </h2>
          <span
            key={`${stage}-${hasOrigins}-${updatePulseKey}`}
            className="gsc-profile-line-enter inline-flex items-center gap-1.5 text-[12px] text-[var(--gsc-ink-muted)]"
          >
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-[var(--cf-orange)]/75"
            />
            <span>{noteWhisper}</span>
          </span>
        </header>

        {/* Continuous written prose directly on the color block */}
        <div className="mt-6 space-y-5 text-[14.5px] leading-[1.8] text-[var(--gsc-ink-primary)]">
          {/* Opening prose: Starting origins & coordinates */}
          {!hasOrigins ? (
            <p className="text-[var(--gsc-ink-secondary)]">
              {L({
                'zh-CN':
                  '点亮左边的任意平台图标，或者填入一段个人网址坐标。你每往前走一步，这页笔记就会顺着你的选择慢慢写出来。',
                'zh-TW':
                  '點亮左邊的任意平台圖示，或者填入一段個人網址座標。你每往前走一步，這頁筆記就會順著你的選擇慢慢寫出來。',
                'en-US':
                  'Pick any platform mark on the left or drop in a personal URL. As you move through each step, your note will write itself naturally right here.',
              })}
            </p>
          ) : (
            <p
              className={
                lastUpdatedSection === 'origins' && updatePulseKey > 0
                  ? 'gsc-nlm-ink-highlight'
                  : undefined
              }
            >
              <span>
                {L({
                  'zh-CN': '先从 ',
                  'zh-TW': '先從 ',
                  'en-US': 'Starting from ',
                })}
              </span>

              {connectedOrigins.map((item, idx) => (
                <React.Fragment key={`${item.id}-${item.handle}`}>
                  <span
                    style={{ animationDelay: `${Math.min(idx * 45, 180)}ms` }}
                    className="gsc-profile-line-enter inline font-semibold text-[var(--cf-blue)] underline decoration-[var(--cf-blue)]/30 decoration-1 underline-offset-4"
                  >
                    {item.label}
                    <span className="font-mono-tabular font-medium text-[13px] text-[var(--gsc-ink-secondary)] ml-1">
                      ({item.handle})
                    </span>
                  </span>
                  {idx < connectedOrigins.length - 1 && (
                    <span className="text-[var(--gsc-ink-muted)]">
                      {L({
                        'zh-CN': '、',
                        'zh-TW': '、',
                        'en-US': ', ',
                      })}
                    </span>
                  )}
                </React.Fragment>
              ))}

              {connectedOrigins.length > 0 && cleanCoords && (
                <span>
                  {L({
                    'zh-CN': ' 以及 ',
                    'zh-TW': ' 以及 ',
                    'en-US': ' and ',
                  })}
                </span>
              )}

              {cleanCoords && (
                <span
                  key={`coord-${cleanCoords}`}
                  className="gsc-profile-line-enter inline font-mono-tabular text-[13.5px] font-medium text-[var(--cf-blue)] underline decoration-[var(--cf-blue)]/30 decoration-1 underline-offset-4 break-all"
                >
                  {cleanCoords}
                </span>
              )}

              <span>
                {L({
                  'zh-CN': ' 认识你',
                  'zh-TW': ' 認識你',
                  'en-US': '',
                })}
              </span>
              <span className="text-[var(--gsc-ink-secondary)]">{modePhrase}</span>
            </p>
          )}

          {/* Synthesized profile notes & calibration observations flowing seamlessly in the same note */}
          {profileLines.length > 0 && (
            <ul className="space-y-3.5 pt-1">
              {profileLines.map((line, index) => {
                const isNewlyCalibrated =
                  lastUpdatedSection === 'calibration' &&
                  index === profileLines.length - 1 &&
                  updatePulseKey > 0;
                return (
                  <li
                    key={line.id}
                    style={{ animationDelay: `${Math.min(index * 65, 240)}ms` }}
                    className={`gsc-profile-line-enter relative pl-4 ${
                      isNewlyCalibrated ? 'gsc-nlm-ink-highlight' : ''
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-[10px] h-1.5 w-1.5 rounded-full bg-[var(--cf-orange)]/80"
                    />
                    <span>{line.text}</span>
                    <span className="ml-2 text-[12px] text-[var(--gsc-ink-muted)]">
                      — {line.sourceLabel}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Inline Meta Tags inside the same reading flow */}
          {metaTags.length > 0 && (
            <p
              className={`pt-1 text-[13.5px] leading-[1.85] text-[var(--gsc-ink-secondary)] ${
                lastUpdatedSection === 'synthesis' && updatePulseKey > 0
                  ? 'gsc-nlm-ink-highlight'
                  : ''
              }`}
            >
              <span className="text-[var(--gsc-ink-muted)] mr-2">
                {L({
                  'zh-CN': '关注线索：',
                  'zh-TW': '關注線索：',
                  'en-US': 'Threads: ',
                })}
              </span>
              {metaTags.map((tag, i) => (
                <React.Fragment key={tag}>
                  <span
                    style={{ animationDelay: `${Math.min(i * 45, 220)}ms` }}
                    className="gsc-profile-line-enter inline-block font-medium text-[var(--gsc-ink-primary)] underline decoration-[var(--cf-orange)]/35 decoration-1 underline-offset-4"
                  >
                    {tag}
                  </span>
                  {i < metaTags.length - 1 && (
                    <span aria-hidden="true" className="mx-2 text-[var(--gsc-ink-muted)]">
                      ·
                    </span>
                  )}
                </React.Fragment>
              ))}
            </p>
          )}
        </div>
      </div>

      {/* Quiet unboxed note footer directly on the tinted surface */}
      <footer
        className={`relative z-10 mt-auto pt-8 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-[12.5px] text-[var(--gsc-ink-muted)] ${
          lastUpdatedSection === 'companion' && updatePulseKey > 0
            ? 'gsc-nlm-ink-highlight'
            : ''
        }`}
      >
        <div className="flex items-baseline gap-1.5">
          <span>
            {L({
              'zh-CN': '同行伴灵',
              'zh-TW': '同行伴靈',
              'en-US': 'Companion',
            })}
          </span>
          <span
            key={cleanPartner}
            className="gsc-profile-line-enter font-semibold text-[var(--gsc-tau)]"
          >
            {cleanPartner}
          </span>
        </div>

        <span>
          {calibrationCount > 0
            ? L({
                'zh-CN': `已随回答记下 ${calibrationCount} 条偏好`,
                'zh-TW': `已隨回答記下 ${calibrationCount} 條偏好`,
                'en-US': `${calibrationCount} preferences noted`,
              })
            : L({
                'zh-CN': '角色与模型偏好进入后再调整即可',
                'zh-TW': '角色與模型偏好進入後再調整即可',
                'en-US': 'Roles & model tiers can be set later',
              })}
        </span>
      </footer>
    </aside>
  );
};
