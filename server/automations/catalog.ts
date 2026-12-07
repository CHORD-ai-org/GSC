/**
 * B1 — curated automation templates. Defined server-side so a host cannot
 * inject arbitrary agent instructions by posting a template_id. The client
 * only picks an id; defaults are copied here.
 */
export type AutomationCategory = 'gsc_pipeline' | 'news' | 'research' | 'productivity';
export type AutomationTrigger = 'schedule' | 'on_material' | 'on_conflict' | 'manual';

export type AutomationTemplate = {
  id: string;
  name: string;
  description: string;
  category: AutomationCategory;
  default_trigger: AutomationTrigger;
  schedule_label: string;
  instruction: string;
  icon: string;
  tint: string;
};

export const AUTOMATION_TEMPLATES: AutomationTemplate[] = [
  { id: 'conflict-sentinel', name: 'Cluster 冲突哨兵', description: '巡检已确认事实之间是否矛盾', category: 'gsc_pipeline', default_trigger: 'on_conflict', schedule_label: '冲突检测触发', instruction: '检查关联 cluster 内已确认条目，若出现互相矛盾的事实，产出一条待裁决提案。', icon: 'shield', tint: '#c15f3c' },
  { id: 'daily-context', name: '每日情境简报', description: '每天早上汇总项目状态与未决问题', category: 'gsc_pipeline', default_trigger: 'schedule', schedule_label: '每日 08:00', instruction: '汇总关联 cluster 的当日变化、未决提案与能力问题，产出一条情境简报提案。', icon: 'sun', tint: '#c15f3c' },
  { id: 'model-drift', name: '个人模型演化探测', description: '检测用户立场是否随材料变化', category: 'gsc_pipeline', default_trigger: 'schedule', schedule_label: '每周一 08:00', instruction: '比较近期confirmed立场与更早版本，若发现显著演化，产出一条待裁决提案。', icon: 'orbit', tint: '#c15f3c' },
  { id: 'auto-classify', name: '新材料自动归类', description: '新素材入库后建议归类', category: 'gsc_pipeline', default_trigger: 'on_material', schedule_label: '材料入库触发', instruction: '为新入库材料建议所属 cluster 与标签，产出一条归类提案。', icon: 'layers', tint: '#c15f3c' },
  { id: 'ai-news-digest', name: 'AI News Digest', description: '汇总今日 AI 领域要闻', category: 'news', default_trigger: 'schedule', schedule_label: '每日 08:00', instruction: '从已接入的新闻源提取当日 AI 要闻，产出一条摘要提案。', icon: 'newspaper', tint: '#2f6fb5' },
  { id: 'x-trends', name: 'X Trends Digest', description: '追踪 X 上的话题趋势', category: 'news', default_trigger: 'schedule', schedule_label: '每日 12:00', instruction: '汇总 X 来源的高相关讨论，产出一条趋势提案。', icon: 'trend', tint: '#2f6fb5' },
  { id: 'deep-research', name: 'Deep Research Digest', description: '把研究材料提炼成结构化摘要', category: 'research', default_trigger: 'manual', schedule_label: '手动触发', instruction: '从关联 cluster 的研究材料提炼三层摘要，产出一条研究简报提案。', icon: 'search', tint: '#7a5ea8' },
  { id: 'weekly-review', name: 'Weekly Review', description: '每周复盘项目推进与阻塞', category: 'research', default_trigger: 'schedule', schedule_label: '每周五 18:00', instruction: '复盘本周新增材料、已裁决提案与遗留问题，产出一条周报提案。', icon: 'calendar', tint: '#7a5ea8' },
  { id: 'morning-brief', name: 'Morning Brief', description: '晨间个人日程与重点提示', category: 'productivity', default_trigger: 'schedule', schedule_label: '每日 07:30', instruction: '结合日程与未决事项，产出一条晨间提示提案。', icon: 'coffee', tint: '#2e8b6b' },
  { id: 'task-extractor', name: 'Task Extractor', description: '从材料中抽取可执行任务', category: 'productivity', default_trigger: 'manual', schedule_label: '手动触发', instruction: '从关联材料中抽取明确可执行项，产出一条任务提案。', icon: 'check', tint: '#2e8b6b' },
  { id: 'schedule-audit', name: 'Schedule Audit', description: '检查日程冲突与空档', category: 'productivity', default_trigger: 'schedule', schedule_label: '每周一 08:00', instruction: '检查已接入日程中的冲突与空档，产出一条调整提案。', icon: 'clock', tint: '#2e8b6b' },
  { id: 'proposal-triage', name: 'Proposal Triage', description: '按紧急度排序待裁决提案', category: 'productivity', default_trigger: 'manual', schedule_label: '手动触发', instruction: '对待裁决提案按影响面与时效性排序，产出一条优先级提案。', icon: 'filter', tint: '#2e8b6b' },
];

export function templateById(id: string): AutomationTemplate | undefined {
  return AUTOMATION_TEMPLATES.find((t) => t.id === id);
}
