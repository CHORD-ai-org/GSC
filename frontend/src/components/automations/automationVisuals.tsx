import React from 'react';
import {
  BookOpen,
  Calendar,
  Flame,
  Inbox,
  ListChecks,
  Newspaper,
  Radar,
  ShieldAlert,
  Sparkles,
  Sun,
  Zap,
} from 'lucide-react';
import type {
  AppLanguage,
  AutomationAccentColor,
  AutomationCategory,
  AutomationIconKey,
  ProposalType,
} from '../../types/gsc';

export function getAutomationCategoryLabels(
  language: AppLanguage = 'zh-CN'
): Record<AutomationCategory, string> {
  if (language === 'en-US') {
    return {
      gsc_pipeline: 'GSC Pipelines',
      news: 'News',
      research: 'Research',
      productivity: 'Productivity',
    };
  }
  if (language === 'zh-TW') {
    return {
      gsc_pipeline: 'GSC 知識管線',
      news: '新聞',
      research: '研究',
      productivity: '生產力',
    };
  }
  return {
    gsc_pipeline: 'GSC 知识管线',
    news: '新闻',
    research: '研究',
    productivity: '生产力',
  };
}

export const AUTOMATION_CATEGORY_LABELS: Record<AutomationCategory, string> =
  getAutomationCategoryLabels('zh-CN');

export const AUTOMATION_ACCENT_BG_MAP: Record<AutomationAccentColor, string> = {
  orange: 'bg-[#0285FF] text-white',
  blue: 'bg-[#0284C7] text-white',
  tau: 'bg-[#E35D94] text-white',
  emerald: 'bg-[#059669] text-white',
  amber: 'bg-[#4F46E5] text-white',
  rose: 'bg-[#EC2678] text-white',
};

export function getAutomationIconChoices(
  language: AppLanguage = 'zh-CN'
): Array<{ key: AutomationIconKey; label: string }> {
  if (language === 'en-US') {
    return [
      { key: 'radar', label: 'Sentinel Scan' },
      { key: 'shield', label: 'Conflict Guard' },
      { key: 'sparkles', label: 'Model Evolution' },
      { key: 'inbox', label: 'Inbox Triage' },
      { key: 'sun', label: 'Morning Brief' },
      { key: 'newspaper', label: 'News Digest' },
      { key: 'book', label: 'Paper Alignment' },
      { key: 'calendar', label: 'Schedule Cadence' },
    ];
  }
  if (language === 'zh-TW') {
    return [
      { key: 'radar', label: '哨兵掃描' },
      { key: 'shield', label: '衝突守護' },
      { key: 'sparkles', label: '畫像演化' },
      { key: 'inbox', label: '入庫分流' },
      { key: 'sun', label: '每日早報' },
      { key: 'newspaper', label: '資訊提煉' },
      { key: 'book', label: '文獻對齊' },
      { key: 'calendar', label: '日程節奏' },
    ];
  }
  return [
    { key: 'radar', label: '哨兵扫描' },
    { key: 'shield', label: '冲突守护' },
    { key: 'sparkles', label: '画像演化' },
    { key: 'inbox', label: '入库分流' },
    { key: 'sun', label: '每日早报' },
    { key: 'newspaper', label: '资讯提炼' },
    { key: 'book', label: '文献对齐' },
    { key: 'calendar', label: '日程节奏' },
  ];
}

export const AUTOMATION_ICON_CHOICES = getAutomationIconChoices('zh-CN');

export function getProposalOutputOptions(
  language: AppLanguage = 'zh-CN'
): Array<{ kind: ProposalType; label: string; hint: string }> {
  if (language === 'en-US') {
    return [
      {
        kind: 'tag',
        label: 'Summary & Tag Audit Proposal',
        hint: 'Attach inspection tags & takeaways without altering source text',
      },
      {
        kind: 'definition',
        label: 'Cluster Definition Calibration',
        hint: 'Suggest updating target Cluster scope when new risks or drift appear',
      },
      {
        kind: 'group',
        label: 'Auto-Triage Assignment Proposal',
        hint: 'Recommend a matching Cluster for newly captured raw fragments',
      },
      {
        kind: 'portrait',
        label: 'Personal Model Portrait Proposal',
        hint: 'Submit newly observed collaboration habits or preferences to your model',
      },
    ];
  }
  if (language === 'zh-TW') {
    return [
      {
        kind: 'tag',
        label: '摘要與標籤核驗提案',
        hint: '為相關材料追加巡檢標籤與要點結論，不改動原文件正文',
      },
      {
        kind: 'definition',
        label: 'Cluster 定義校準提案',
        hint: '發現新風險或路線偏離時，建議修訂目標項目的核心定位定義',
      },
      {
        kind: 'group',
        label: '自動歸類歸屬提案',
        hint: '為新捕獲的零散材料推薦歸屬 Cluster，待你一鍵採用',
      },
      {
        kind: 'portrait',
        label: 'Personal Model 畫像提案',
        hint: '向你的個人模型提交新觀測到的協作習慣或認知偏好節點',
      },
    ];
  }
  return [
    {
      kind: 'tag',
      label: '摘要与标签核验提案',
      hint: '为相关材料追加巡检标签与要点结论，不改动原文档正文',
    },
    {
      kind: 'definition',
      label: 'Cluster 定义校准提案',
      hint: '发现新风险或路线偏离时，建议修订目标项目的核心定位定义',
    },
    {
      kind: 'group',
      label: '自动归类归属提案',
      hint: '为新捕获的零散材料推荐归属 Cluster，待你一键采用',
    },
    {
      kind: 'portrait',
      label: 'Personal Model 画像提案',
      hint: '向你的个人模型提交新观测到的协作习惯或认知偏好节点',
    },
  ];
}

export const PROPOSAL_OUTPUT_OPTIONS = getProposalOutputOptions('zh-CN');

export function renderAutomationGlyph(
  icon: AutomationIconKey,
  className = 'h-4 w-4'
) {
  switch (icon) {
    case 'shield':
      return <ShieldAlert className={className} strokeWidth={2.2} />;
    case 'sparkles':
      return <Sparkles className={className} strokeWidth={2.2} />;
    case 'sun':
      return <Sun className={className} strokeWidth={2.2} />;
    case 'flame':
      return <Flame className={className} strokeWidth={2.2} />;
    case 'newspaper':
      return <Newspaper className={className} strokeWidth={2.2} />;
    case 'calendar':
      return <Calendar className={className} strokeWidth={2.2} />;
    case 'inbox':
      return <Inbox className={className} strokeWidth={2.2} />;
    case 'checklist':
      return <ListChecks className={className} strokeWidth={2.2} />;
    case 'book':
      return <BookOpen className={className} strokeWidth={2.2} />;
    case 'radar':
      return <Radar className={className} strokeWidth={2.2} />;
    default:
      return <Zap className={className} strokeWidth={2.2} />;
  }
}
