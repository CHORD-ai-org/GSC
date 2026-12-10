import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Check, RotateCcw, Sparkles, X } from 'lucide-react';
import { pickLang, useI18n } from '../../i18n/locale';
import type {
  Cluster,
  Item,
  ProjectHomeAccent,
  ProjectHomeDensity,
  ProjectHomePreset,
  ProjectHomeSectionId,
  ProjectHomeStyle,
} from '../../types/gsc';
import {
  DEFAULT_HOME_STYLE,
  generateAgentHomeStyle,
  getAccentMeta,
  getPresetMeta,
  getSectionLabels,
} from '../../utils/projectHomeStyle';
import { ActionButton } from '../ui/Primitives';

interface ProjectStyleDrawerProps {
  open: boolean;
  cluster: Cluster;
  clusterItems: Item[];
  clusterObjects: Item[];
  pendingCount: number;
  companionName: string;
  draftStyle: ProjectHomeStyle;
  isDirty: boolean;
  isDark: boolean;
  onDraftChange: (next: ProjectHomeStyle) => void;
  onApply: () => void;
  onResetDefault: () => void;
  onClose: () => void;
}

export const ProjectStyleDrawer: React.FC<ProjectStyleDrawerProps> = ({
  open,
  cluster,
  clusterItems,
  clusterObjects,
  pendingCount,
  companionName,
  draftStyle,
  isDirty,
  isDark,
  onDraftChange,
  onApply,
  onResetDefault,
  onClose,
}) => {
  const { language } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) => pickLang(language, m);
  const [promptText, setPromptText] = useState('');

  if (!open) return null;

  const presetMetaMap = getPresetMeta(language);
  const accentMetaMap = getAccentMeta(language);
  const sectionLabelsMap = getSectionLabels(language);

  const handleAgentGenerate = (e?: React.FormEvent) => {
    e?.preventDefault();
    const generated = generateAgentHomeStyle(
      cluster,
      clusterItems,
      clusterObjects,
      pendingCount,
      promptText,
      companionName
    );
    onDraftChange(generated);
  };

  const moveSection = (idx: number, delta: -1 | 1) => {
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= draftStyle.sectionOrder.length) return;
    const nextOrder = [...draftStyle.sectionOrder];
    const [moved] = nextOrder.splice(idx, 1);
    nextOrder.splice(targetIdx, 0, moved);
    onDraftChange({ ...draftStyle, sectionOrder: nextOrder });
  };

  return (
    <div
      role="region"
      aria-label={L({
        'zh-CN': '伴灵定制 Cluster 主页视觉风格',
        'zh-TW': '伴靈客製 Cluster 主頁視覺風格',
        'en-US': 'Customize Cluster Home Visual Style',
      })}
      className="shrink-0 border-b border-[var(--gsc-border)] bg-[var(--gsc-surface)] shadow-[var(--shadow-card)] px-5 lg:px-7 py-4 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-semibold text-[var(--gsc-ink-primary)]">
              {L({
                'zh-CN': `定制「${cluster.name}」主页视觉风格`,
                'zh-TW': `客製「${cluster.name}」主頁視覺風格`,
                'en-US': `Customize "${cluster.name}" Overview Style`,
              })}
            </span>
            {isDirty && (
              <span className="text-[11px] font-medium text-[var(--cf-orange)]">
                {L({ 'zh-CN': '实时预览中', 'zh-TW': '即時預覽中', 'en-US': 'Live preview' })}
              </span>
            )}
          </div>
          <p className="text-[12px] text-[var(--gsc-ink-muted)]">
            {L({
              'zh-CN': `你可以直接用自然语言让 ${companionName} 重新编排主页，或在下方实时微调并确认应用。`,
              'zh-TW': `你可以直接用自然語言讓 ${companionName} 重新編排主頁，或在下方即時微調並確認套用。`,
              'en-US': `Ask ${companionName} in natural language to rearrange the overview, or fine-tune below and apply.`,
            })}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <ActionButton size="sm" variant="ghost" onClick={onResetDefault}>
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>{L({ 'zh-CN': '恢复默认', 'zh-TW': '恢復預設', 'en-US': 'Reset Default' })}</span>
          </ActionButton>
          <ActionButton
            size="sm"
            variant="cf-primary"
            disabled={!isDirty}
            onClick={onApply}
          >
            <Check className="h-3.5 w-3.5" strokeWidth={1.6} />
            <span>{L({ 'zh-CN': '应用到此 Cluster', 'zh-TW': '套用至此 Cluster', 'en-US': 'Apply to Cluster' })}</span>
          </ActionButton>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-[6px] text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-colors duration-75"
            aria-label={L({ 'zh-CN': '关闭视觉风格面板', 'zh-TW': '關閉視覺風格面板', 'en-US': 'Close style customizer' })}
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {/* 自然语言让 Agent 生成 */}
      <form onSubmit={handleAgentGenerate} className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={promptText}
          onChange={(e) => setPromptText(e.target.value)}
          placeholder={L({
            'zh-CN': `告诉 ${companionName} 你想要的主页气质（如：改成工程蓝图风，把已拍板共识置顶，用深海蓝点缀）…`,
            'zh-TW': `告訴 ${companionName} 你想要的主頁氣質（如：改成工程藍圖風，把已拍板共識置頂，用深海藍點綴）…`,
            'en-US': `Describe the style you want for ${companionName} (e.g. Blueprint style, pin decisions on top, Cobalt accent)…`,
          })}
          className="cf-input-well flex-1 min-w-[240px] h-9 px-3 rounded-[6px] bg-[var(--gsc-surface-muted)] text-[12px] border border-[var(--gsc-border)] focus:outline-none"
        />
        <ActionButton
          type="submit"
          size="sm"
          variant="tau"
          disabled={!promptText.trim()}
        >
          <Sparkles className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>{L({ 'zh-CN': '按指令生成', 'zh-TW': '按指令生成', 'en-US': 'Generate' })}</span>
        </ActionButton>
        <ActionButton
          size="sm"
          variant="outline"
          onClick={() => {
            setPromptText('');
            const auto = generateAgentHomeStyle(
              cluster,
              clusterItems,
              clusterObjects,
              pendingCount,
              '',
              companionName
            );
            onDraftChange(auto);
          }}
        >
          <span>
            {L({
              'zh-CN': `由 ${companionName} 自动推荐`,
              'zh-TW': `由 ${companionName} 自動推薦`,
              'en-US': `Auto-suggest by ${companionName}`,
            })}
          </span>
        </ActionButton>
      </form>

      {/* 手动四维实时微调 */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-1">
        {/* 气质模板 */}
        <div className="md:col-span-5 space-y-1.5">
          <div className="text-[11px] font-medium text-[var(--gsc-ink-muted)]">
            {L({ 'zh-CN': '气质模板', 'zh-TW': '氣質範本', 'en-US': 'Aesthetic Preset' })}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(Object.keys(presetMetaMap) as ProjectHomePreset[]).map((pid) => {
              const meta = presetMetaMap[pid];
              const active = draftStyle.preset === pid;
              return (
                <button
                  key={pid}
                  type="button"
                  onClick={() => onDraftChange({ ...draftStyle, preset: pid })}
                  className={`rounded-[6px] border px-2.5 py-2 text-left cursor-pointer transition-all duration-75 ${
                    active
                      ? 'bg-[var(--gsc-surface)] border-[var(--cf-orange)] shadow-[var(--shadow-card-hover)]'
                      : 'bg-[var(--gsc-surface-muted)]/75 border-[var(--gsc-border)] hover:bg-[var(--gsc-surface)] hover:border-[var(--gsc-border-strong)]'
                  }`}
                >
                  <div className="text-[12px] font-medium text-[var(--gsc-ink-primary)]">
                    {meta.label}
                  </div>
                  <div className="text-[11px] text-[var(--gsc-ink-muted)] line-clamp-1">
                    {meta.subtitle}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 密度 & 强调色 */}
        <div className="md:col-span-3 space-y-3">
          <div className="space-y-1.5">
            <div className="text-[11px] font-medium text-[var(--gsc-ink-muted)]">
              {L({ 'zh-CN': '阅读密度', 'zh-TW': '閱讀密度', 'en-US': 'Reading Density' })}
            </div>
            <div
              className="grid grid-cols-2 gap-1 rounded-[6px] bg-[var(--gsc-surface-muted)] p-1 border border-[var(--gsc-border)]"
              style={{ boxShadow: 'var(--gsc-well-inset)' }}
            >
              {(
                [
                  { id: 'airy', label: L({ 'zh-CN': '舒展阅读', 'zh-TW': '舒展閱讀', 'en-US': 'Airy' }) },
                  { id: 'compact', label: L({ 'zh-CN': '紧凑作业', 'zh-TW': '緊湊作業', 'en-US': 'Compact' }) },
                ] as Array<{ id: ProjectHomeDensity; label: string }>
              ).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onDraftChange({ ...draftStyle, density: d.id })}
                  className={`h-7 rounded-[4px] text-[12px] cursor-pointer transition-all duration-75 ${
                    draftStyle.density === d.id
                      ? 'bg-[var(--cf-orange)] text-white font-medium shadow-[var(--shadow-btn-primary)]'
                      : 'text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)]'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-medium text-[var(--gsc-ink-muted)]">
              {L({ 'zh-CN': '克制强调色', 'zh-TW': '克制強調色', 'en-US': 'Accent Tone' })}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(Object.keys(accentMetaMap) as ProjectHomeAccent[]).map((aid) => {
                const a = accentMetaMap[aid];
                const hex = isDark ? a.darkColor : a.lightColor;
                const active = draftStyle.accent === aid;
                return (
                  <button
                    key={aid}
                    type="button"
                    onClick={() => onDraftChange({ ...draftStyle, accent: aid })}
                    title={a.label}
                    aria-label={L({ 'zh-CN': `强调色 ${a.label}`, 'zh-TW': `強調色 ${a.label}`, 'en-US': `Accent ${a.label}` })}
                    className={`inline-flex items-center gap-1.5 px-2 h-7 rounded-[6px] border text-[11px] cursor-pointer transition-all duration-75 ${
                      active
                        ? 'bg-[var(--gsc-surface)] border-[var(--cf-orange)] shadow-[var(--shadow-btn-secondary)] font-medium text-[var(--gsc-ink-primary)]'
                        : 'bg-[var(--gsc-surface-muted)]/75 border-[var(--gsc-border)] text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)] hover:border-[var(--gsc-border-strong)]'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: hex }}
                    />
                    <span>{a.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 板块优先级顺序 */}
        <div className="md:col-span-4 space-y-1.5">
          <div className="text-[11px] font-medium text-[var(--gsc-ink-muted)]">
            {L({ 'zh-CN': '主页板块展示顺序', 'zh-TW': '主頁板塊展示順序', 'en-US': 'Section Order' })}
          </div>
          <ul className="space-y-1">
            {(draftStyle.sectionOrder.length === 4
              ? draftStyle.sectionOrder
              : DEFAULT_HOME_STYLE.sectionOrder
            ).map((secId: ProjectHomeSectionId, idx) => (
              <li
                key={secId}
                className="flex items-center justify-between gap-2 rounded-[6px] bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border)] px-2.5 py-1 text-[12px]"
              >
                <span className="text-[var(--gsc-ink-primary)]">
                  <span className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)] mr-1.5">
                    0{idx + 1}
                  </span>
                  {sectionLabelsMap[secId]}
                </span>
                <span className="flex items-center gap-0.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveSection(idx, -1)}
                    className="p-1 rounded-[4px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] disabled:opacity-30 cursor-pointer"
                    aria-label={L({ 'zh-CN': `上移 ${sectionLabelsMap[secId]}`, 'zh-TW': `上移 ${sectionLabelsMap[secId]}`, 'en-US': `Move ${sectionLabelsMap[secId]} up` })}
                  >
                    <ArrowUp className="h-3 w-3" strokeWidth={1.5} />
                  </button>
                  <button
                    type="button"
                    disabled={idx === 3}
                    onClick={() => moveSection(idx, 1)}
                    className="p-1 rounded-[4px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] disabled:opacity-30 cursor-pointer"
                    aria-label={L({ 'zh-CN': `下移 ${sectionLabelsMap[secId]}`, 'zh-TW': `下移 ${sectionLabelsMap[secId]}`, 'en-US': `Move ${sectionLabelsMap[secId]} down` })}
                  >
                    <ArrowDown className="h-3 w-3" strokeWidth={1.5} />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
