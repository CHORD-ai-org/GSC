import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  GitBranch,
  Inbox,
  Play,
  ShieldAlert,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { pickLang, useI18n } from '../../i18n/locale';
import { gscActions, useGscStore } from '../../store/store';
import type {
  AppLanguage,
  AutomationAccentColor,
  AutomationCatalogPreset,
  AutomationCategory,
  AutomationIconKey,
  AutomationRule,
  AutomationTriggerType,
  ProposalType,
} from '../../types/gsc';
import { ActionButton } from '../ui/Primitives';
import { ClusterSymbol } from '../ui/TypeIcon';
import {
  AUTOMATION_ACCENT_BG_MAP,
  getAutomationCategoryLabels,
  getAutomationIconChoices,
  getProposalOutputOptions,
  renderAutomationGlyph,
} from './automationVisuals';

interface ArchetypeBlueprint {
  id: string;
  title: string;
  subtitle: string;
  category: AutomationCategory;
  icon: AutomationIconKey;
  accentColor: AutomationAccentColor;
  triggerType: AutomationTriggerType;
  scheduleLabel: string;
  proposalKind: ProposalType;
  promptInstruction: string;
  description: string;
}

function getArchetypeBlueprints(language: AppLanguage): ArchetypeBlueprint[] {
  const L = (map: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, map);
  return [
    {
      id: 'arch_conflict',
      title: L({ 'zh-CN': '冲突与证据哨兵', 'zh-TW': '衝突與證據哨兵', 'en-US': 'Conflict & Evidence Sentinel' }),
      subtitle: L({ 'zh-CN': '监听观点互斥与指标偏差', 'zh-TW': '監聽觀點互斥與指標偏差', 'en-US': 'Monitor claim conflicts and metric drift' }),
      category: 'gsc_pipeline',
      icon: 'shield',
      accentColor: 'blue',
      triggerType: 'on_conflict',
      scheduleLabel: L({ 'zh-CN': '材料矛盾触发 · 实时巡检', 'zh-TW': '材料矛盾觸發 · 即時巡檢', 'en-US': 'On conflict · Real-time scan' }),
      proposalKind: 'definition',
      description: L({
        'zh-CN': '自动扫描多份材料间的立论矛盾，唤起 Gamma 对照视角并提交待裁决提案。',
        'zh-TW': '自動掃描多份材料間的立論矛盾，喚起 Gamma 對照視角並提交待裁決提案。',
        'en-US': 'Scan across materials for contradicting claims, summon @Gamma contrast view, and submit a reviewable proposal.',
      }),
      promptInstruction: L({
        'zh-CN': '每当目标 Cluster 出现观点相反或关键数据冲突的材料时，提取双侧原话与数值口径差异，禁止自动合并，并生成一条待裁决的边界对照提案。',
        'zh-TW': '每當目標 Cluster 出現觀點相反或關鍵數據衝突的材料時，擷取雙側原話與數值口徑差異，禁止自動合併，並產生一條待裁決的邊界對照提案。',
        'en-US': 'Whenever conflicting viewpoints or metrics enter the target Cluster, extract side-by-side quotes and metric differences without auto-merging, and emit a contrast proposal for review.',
      }),
    },
    {
      id: 'arch_brief',
      title: L({ 'zh-CN': '定时简报与复盘', 'zh-TW': '定時簡報與覆盤', 'en-US': 'Scheduled Brief & Review' }),
      subtitle: L({ 'zh-CN': '每日或每周定时汇总上下文', 'zh-TW': '每日或每週定時彙總上下文', 'en-US': 'Daily or weekly context digest' }),
      category: 'productivity',
      icon: 'sun',
      accentColor: 'orange',
      triggerType: 'schedule',
      scheduleLabel: L({ 'zh-CN': '每天 08:30', 'zh-TW': '每天 08:30', 'en-US': 'Daily 08:30' }),
      proposalKind: 'tag',
      description: L({
        'zh-CN': '按固定节奏汇总近期材料增量、待裁决队列与未答能力问题，输出速览简报。',
        'zh-TW': '按固定節奏彙總近期材料增量、待裁決佇列與未答能力問題，輸出速覽簡報。',
        'en-US': 'Summarize recent material additions, pending verdict queue, and open questions on a fixed cadence.',
      }),
      promptInstruction: L({
        'zh-CN': '汇总近 24 小时目标范围内的材料增量、已采纳决策与悬而未决阻塞项，提炼 3 条今日最高优先级行动项，以待裁决提案挂载到工作台。',
        'zh-TW': '彙總近 24 小時目標範圍內的材料增量、已採納決策與懸而未決阻塞項，提煉 3 條今日最高優先級行動項，以待裁決提案掛載到工作台。',
        'en-US': 'Summarize new materials, accepted decisions, and open blockers in the last 24h within scope, extract top 3 priority actions, and attach as a pending proposal.',
      }),
    },
    {
      id: 'arch_triage',
      title: L({ 'zh-CN': '新材料自动分流', 'zh-TW': '新材料自動分流', 'en-US': 'Auto-Triage New Materials' }),
      subtitle: L({ 'zh-CN': '新入库内容自动匹配 Cluster', 'zh-TW': '新入庫內容自動匹配 Cluster', 'en-US': 'Match new captures to Clusters' }),
      category: 'gsc_pipeline',
      icon: 'inbox',
      accentColor: 'emerald',
      triggerType: 'on_material',
      scheduleLabel: L({ 'zh-CN': '新材料入库触发', 'zh-TW': '新材料入庫觸發', 'en-US': 'On new material' }),
      proposalKind: 'group',
      description: L({
        'zh-CN': '当浏览器扩展或本地文件夹投递新片段时，推荐匹配的 Cluster 并排队裁决。',
        'zh-TW': '當瀏覽器擴充或本機資料夾投遞新片段時，推薦匹配的 Cluster 並排隊裁決。',
        'en-US': 'When browser extension or local sync delivers new clips, recommend matching Clusters for confirmation.',
      }),
      promptInstruction: L({
        'zh-CN': '解析新入库材料的核心实体与关键词，匹配最相近的活跃 Cluster 与能力问题轴，生成一条自动归类提案供人工确认。',
        'zh-TW': '解析新入庫材料的核心實體與關鍵詞，匹配最相近的活躍 Cluster 與能力問題軸，產生一條自動歸類提案供人工確認。',
        'en-US': 'Parse key entities and terms in newly added materials, match to the closest active Cluster and axis, and emit an assignment proposal.',
      }),
    },
    {
      id: 'arch_portrait',
      title: L({ 'zh-CN': '个人模型演化侦察', 'zh-TW': '個人模型演化偵察', 'en-US': 'Personal Model Evolution' }),
      subtitle: L({ 'zh-CN': '捕捉跨项目稳定工作偏好', 'zh-TW': '捕捉跨專案穩定工作偏好', 'en-US': 'Capture cross-project preferences' }),
      category: 'gsc_pipeline',
      icon: 'sparkles',
      accentColor: 'tau',
      triggerType: 'schedule',
      scheduleLabel: L({ 'zh-CN': '每周五 18:00', 'zh-TW': '每週五 18:00', 'en-US': 'Fridays 18:00' }),
      proposalKind: 'portrait',
      description: L({
        'zh-CN': '交叉比对跨项目对话与批注，发现稳定重复的判断习惯并提出画像更新。',
        'zh-TW': '交叉比對跨專案對話與批註，發現穩定重複的判斷習慣並提出畫像更新。',
        'en-US': 'Cross-compare chats and annotations across projects to surface recurring judgment habits as portrait updates.',
      }),
      promptInstruction: L({
        'zh-CN': '检索近 7 天已确认的讨论与笔记，识别至少跨 2 个 Cluster 出现的工程/产品取舍原则，附带出处 ID 生成候选 Personal Model 提案。',
        'zh-TW': '檢索近 7 天已確認的討論與筆記，識別至少跨 2 個 Cluster 出現的工程/產品取捨原則，附帶出處 ID 產生候選 Personal Model 提案。',
        'en-US': 'Scan confirmed discussions and notes over the past 7 days, identify trade-off principles appearing across 2+ Clusters, and emit a Personal Model proposal with source IDs.',
      }),
    },
  ];
}

function getTriggerOptions(language: AppLanguage): Array<{
  id: AutomationTriggerType;
  label: string;
  hint: string;
  defaultSchedule: string;
  icon: React.FC<{ className?: string; strokeWidth?: number }>;
}> {
  const L = (map: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, map);
  return [
    {
      id: 'schedule',
      label: L({ 'zh-CN': '定时调度', 'zh-TW': '定時調度', 'en-US': 'Scheduled' }),
      hint: L({ 'zh-CN': '按每日、工作日或每周固定时间巡检', 'zh-TW': '按每日、工作日或每週固定時間巡檢', 'en-US': 'Run daily, weekdays, or weekly on a fixed schedule' }),
      defaultSchedule: L({ 'zh-CN': '每天 09:00', 'zh-TW': '每天 09:00', 'en-US': 'Daily 09:00' }),
      icon: Clock,
    },
    {
      id: 'on_material',
      label: L({ 'zh-CN': '新材料入库', 'zh-TW': '新材料入庫', 'en-US': 'New Material' }),
      hint: L({ 'zh-CN': '当扩展捕获或文件同步导入时自动执行', 'zh-TW': '當擴充捕獲或檔案同步匯入時自動執行', 'en-US': 'Run automatically when extension capture or sync imports files' }),
      defaultSchedule: L({ 'zh-CN': '新材料入库触发', 'zh-TW': '新材料入庫觸發', 'en-US': 'On new material' }),
      icon: Inbox,
    },
    {
      id: 'on_conflict',
      label: L({ 'zh-CN': '观点或口径冲突', 'zh-TW': '觀點或口徑衝突', 'en-US': 'Claim Conflict' }),
      hint: L({ 'zh-CN': '检测到数据偏差或互斥结论时立刻警觉', 'zh-TW': '偵測到數據偏差或互斥結論時立刻警覺', 'en-US': 'Alert immediately when metric drift or conflicting claims appear' }),
      defaultSchedule: L({ 'zh-CN': '材料矛盾触发 · 实时巡检', 'zh-TW': '材料矛盾觸發 · 即時巡檢', 'en-US': 'On conflict · Real-time scan' }),
      icon: ShieldAlert,
    },
    {
      id: 'webhook',
      label: L({ 'zh-CN': '外部 Webhook', 'zh-TW': '外部 Webhook', 'en-US': 'External Webhook' }),
      hint: L({ 'zh-CN': '由 GitHub PR、CI 或外部工作流触发', 'zh-TW': '由 GitHub PR、CI 或外部工作流觸發', 'en-US': 'Triggered by GitHub PR, CI, or external workflows' }),
      defaultSchedule: L({ 'zh-CN': 'GitHub Webhook 触发', 'zh-TW': 'GitHub Webhook 觸發', 'en-US': 'On GitHub Webhook' }),
      icon: GitBranch,
    },
  ];
}

function getSchedulePresets(language: AppLanguage): Record<AutomationTriggerType, string[]> {
  const L = (map: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, map);
  return {
    schedule: [
      L({ 'zh-CN': '每天 08:30', 'zh-TW': '每天 08:30', 'en-US': 'Daily 08:30' }),
      L({ 'zh-CN': '工作日 09:00', 'zh-TW': '工作日 09:00', 'en-US': 'Weekdays 09:00' }),
      L({ 'zh-CN': '每周五 18:00', 'zh-TW': '每週五 18:00', 'en-US': 'Fridays 18:00' }),
      L({ 'zh-CN': '每周日 20:30', 'zh-TW': '每週日 20:30', 'en-US': 'Sundays 20:30' }),
      L({ 'zh-CN': '每 4 小时', 'zh-TW': '每 4 小時', 'en-US': 'Every 4 hours' }),
    ],
    on_material: [
      L({ 'zh-CN': '新材料入库触发', 'zh-TW': '新材料入庫觸發', 'en-US': 'On new material' }),
      L({ 'zh-CN': '仅浏览器扩展捕获触发', 'zh-TW': '僅瀏覽器擴充捕獲觸發', 'en-US': 'Browser extension captures only' }),
      L({ 'zh-CN': '表格 / BOM 更新触发', 'zh-TW': '表格 / BOM 更新觸發', 'en-US': 'On table / BOM update' }),
      L({ 'zh-CN': '会议纪要入库触发', 'zh-TW': '會議紀要入庫觸發', 'en-US': 'On meeting notes added' }),
    ],
    on_conflict: [
      L({ 'zh-CN': '材料矛盾触发 · 实时巡检', 'zh-TW': '材料矛盾觸發 · 即時巡檢', 'en-US': 'On conflict · Real-time scan' }),
      L({ 'zh-CN': '关键数值偏差 > 10% 时触发', 'zh-TW': '關鍵數值偏差 > 10% 時觸發', 'en-US': 'Key metric delta > 10%' }),
      L({ 'zh-CN': '存在反证材料未标注时触发', 'zh-TW': '存在反證材料未標註時觸發', 'en-US': 'Unmarked counter-evidence detected' }),
    ],
    webhook: [
      L({ 'zh-CN': 'GitHub Webhook 触发', 'zh-TW': 'GitHub Webhook 觸發', 'en-US': 'On GitHub Webhook' }),
      L({ 'zh-CN': 'PR 合并完成时触发', 'zh-TW': 'PR 合併完成時觸發', 'en-US': 'On PR merged' }),
      L({ 'zh-CN': 'REST API 事件推送触发', 'zh-TW': 'REST API 事件推送觸發', 'en-US': 'On REST API event' }),
    ],
  };
}

function getPromptSnippets(language: AppLanguage): Array<{ label: string; snippet: string }> {
  const L = (map: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, map);
  return [
    {
      label: L({ 'zh-CN': '+ 唤起 @Gamma 对照', 'zh-TW': '+ 喚起 @Gamma 對照', 'en-US': '+ Invoke @Gamma contrast' }),
      snippet: L({
        'zh-CN': '如出现单侧论据过早收敛，强制唤起 @Gamma 补充反方视角对照。',
        'zh-TW': '如出現單側論據過早收斂，強制喚起 @Gamma 補充反方視角對照。',
        'en-US': 'If arguments converge prematurely on one side, invoke @Gamma to provide a counter-perspective.',
      }),
    },
    {
      label: L({ 'zh-CN': '+ 强制附带原始出处 ID', 'zh-TW': '+ 強制附帶原始出處 ID', 'en-US': '+ Require source IDs' }),
      snippet: L({
        'zh-CN': '每条结论必须显式标注引用的材料标题或条目 ID。',
        'zh-TW': '每條結論必須顯式標註引用的材料標題或條目 ID。',
        'en-US': 'Every conclusion must explicitly cite the referenced material title or item ID.',
      }),
    },
    {
      label: L({ 'zh-CN': '+ 核查数值口径偏差', 'zh-TW': '+ 核查數值口徑偏差', 'en-US': '+ Check metric variance' }),
      snippet: L({
        'zh-CN': '优先比对单价、延迟、毛利率等量化指标相较历史定稿的变化幅度。',
        'zh-TW': '優先比對單價、延遲、毛利率等量化指標相較歷史定稿的變化幅度。',
        'en-US': 'Prioritize comparing unit cost, latency, margin, and other quantitative metrics against prior baselines.',
      }),
    },
    {
      label: L({ 'zh-CN': '+ 输出 3 条可验证行动项', 'zh-TW': '+ 輸出 3 條可驗證行動項', 'en-US': '+ Emit 3 verifiable actions' }),
      snippet: L({
        'zh-CN': '在提案理由末尾提炼 3 条可直接验证的下一步行动建议。',
        'zh-TW': '在提案理由末尾提煉 3 條可直接驗證的下一步行動建議。',
        'en-US': 'Distill 3 directly verifiable next action items at the end of the proposal rationale.',
      }),
    },
  ];
}

type StudioStep = 1 | 2 | 3;

export interface AutomationBuilderModalProps {
  open: boolean;
  onClose: () => void;
  initialPreset?: AutomationCatalogPreset | null;
  onCreated: (rule: AutomationRule, runImmediately: boolean) => void;
}

export const AutomationBuilderModal: React.FC<AutomationBuilderModalProps> = ({
  open,
  onClose,
  initialPreset = null,
  onCreated,
}) => {
  const store = useGscStore();
  const { language } = useI18n();
  const L = (map: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, map);

  const archetypeBlueprints = useMemo(() => getArchetypeBlueprints(language), [language]);
  const triggerOptions = useMemo(() => getTriggerOptions(language), [language]);
  const schedulePresets = useMemo(() => getSchedulePresets(language), [language]);
  const promptSnippets = useMemo(() => getPromptSnippets(language), [language]);
  const categoryLabels = useMemo(() => getAutomationCategoryLabels(language), [language]);
  const iconChoices = useMemo(() => getAutomationIconChoices(language), [language]);
  const proposalOptions = useMemo(() => getProposalOutputOptions(language), [language]);

  const [step, setStep] = useState<StudioStep>(1);
  const [selectedArchetypeId, setSelectedArchetypeId] = useState<string>('arch_conflict');
  const [intentDraft, setIntentDraft] = useState('');

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<AutomationCategory>('gsc_pipeline');
  const [icon, setIcon] = useState<AutomationIconKey>('radar');
  const [accentColor, setAccentColor] = useState<AutomationAccentColor>('blue');
  const [triggerType, setTriggerType] = useState<AutomationTriggerType>('on_conflict');
  const [scheduleLabel, setScheduleLabel] = useState(
    L({ 'zh-CN': '材料矛盾触发 · 实时巡检', 'zh-TW': '材料矛盾觸發 · 即時巡檢', 'en-US': 'On conflict · Real-time scan' })
  );
  const [targetClusterId, setTargetClusterId] = useState<string>(
    store.clusters[0]?.id ?? ''
  );
  const [proposalKind, setProposalKind] = useState<ProposalType>('definition');
  const [promptInstruction, setPromptInstruction] = useState('');

  // Reset / hydrate whenever modal opens or initialPreset changes
  useEffect(() => {
    if (!open) return;
    if (initialPreset) {
      setStep(2);
      setSelectedArchetypeId('custom_template');
      setIntentDraft('');
      setName(initialPreset.name);
      setDescription(initialPreset.description);
      setCategory(initialPreset.category);
      setIcon(initialPreset.icon);
      setAccentColor(initialPreset.accentColor);
      setTriggerType(initialPreset.triggerType);
      setScheduleLabel(initialPreset.scheduleLabel);
      setTargetClusterId(
        initialPreset.defaultClusterId ?? store.clusters[0]?.id ?? ''
      );
      setProposalKind(initialPreset.proposalKind);
      setPromptInstruction(initialPreset.promptInstruction);
    } else {
      const firstArch = archetypeBlueprints[0];
      setStep(1);
      setSelectedArchetypeId(firstArch.id);
      setIntentDraft('');
      setName(firstArch.title);
      setDescription(firstArch.description);
      setCategory(firstArch.category);
      setIcon(firstArch.icon);
      setAccentColor(firstArch.accentColor);
      setTriggerType(firstArch.triggerType);
      setScheduleLabel(firstArch.scheduleLabel);
      setTargetClusterId(store.clusters[0]?.id ?? '');
      setProposalKind(firstArch.proposalKind);
      setPromptInstruction(firstArch.promptInstruction);
    }
  }, [open, initialPreset, store.clusters, archetypeBlueprints]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const applyArchetype = (arch: ArchetypeBlueprint) => {
    setSelectedArchetypeId(arch.id);
    setName(arch.title);
    setDescription(arch.description);
    setCategory(arch.category);
    setIcon(arch.icon);
    setAccentColor(arch.accentColor);
    setTriggerType(arch.triggerType);
    setScheduleLabel(arch.scheduleLabel);
    setProposalKind(arch.proposalKind);
    setPromptInstruction(arch.promptInstruction);
  };

  const handleSmartParseIntent = () => {
    const raw = intentDraft.trim();
    if (!raw) return;

    const matchedCluster =
      store.clusters.find(
        (c) =>
          raw.includes(c.name) ||
          (c.id === 'cluster_001' && /(床垫|BOM|硬件|渠道|试销|mattress|hardware)/i.test(raw)) ||
          (c.id === 'cluster_002' && /(Agent|架构|状态锁|幻觉|论文|architecture)/i.test(raw)) ||
          (c.id === 'cluster_004' && /Novbee/i.test(raw))
      ) ?? store.clusters[0];

    const isPortrait = /(画像|偏好|Personal Model|习惯|风格|portrait|preference|habit)/i.test(raw);
    const isConflict = /(冲突|矛盾|反证|核对|偏差|BOM|异动|conflict|drift|audit)/i.test(raw);
    const isTriage = /(归类|分流|入库|扩展|自动整理|triage|sort|classify)/i.test(raw);
    const isBrief = /(早报|日报|周报|复盘|每天|每周|简报|brief|daily|weekly|digest)/i.test(raw);

    if (isPortrait) {
      setCategory('gsc_pipeline');
      setIcon('sparkles');
      setAccentColor('tau');
      setTriggerType('schedule');
      setScheduleLabel(L({ 'zh-CN': '每周五 18:00', 'zh-TW': '每週五 18:00', 'en-US': 'Fridays 18:00' }));
      setProposalKind('portrait');
    } else if (isConflict) {
      setCategory('gsc_pipeline');
      setIcon('shield');
      setAccentColor('blue');
      setTriggerType('on_conflict');
      setScheduleLabel(L({ 'zh-CN': '材料矛盾触发 · 实时巡检', 'zh-TW': '材料矛盾觸發 · 即時巡檢', 'en-US': 'On conflict · Real-time scan' }));
      setProposalKind('definition');
    } else if (isTriage) {
      setCategory('gsc_pipeline');
      setIcon('inbox');
      setAccentColor('emerald');
      setTriggerType('on_material');
      setScheduleLabel(L({ 'zh-CN': '新材料入库触发', 'zh-TW': '新材料入庫觸發', 'en-US': 'On new material' }));
      setProposalKind('group');
    } else if (isBrief) {
      setCategory('productivity');
      setIcon('sun');
      setAccentColor('orange');
      setTriggerType('schedule');
      setScheduleLabel(
        /每周|周五|weekly|friday/i.test(raw)
          ? L({ 'zh-CN': '每周五 18:00', 'zh-TW': '每週五 18:00', 'en-US': 'Fridays 18:00' })
          : /每晚|晚上|evening|night/i.test(raw)
          ? L({ 'zh-CN': '每天 20:00', 'zh-TW': '每天 20:00', 'en-US': 'Daily 20:00' })
          : L({ 'zh-CN': '每天 08:30', 'zh-TW': '每天 08:30', 'en-US': 'Daily 08:30' })
      );
      setProposalKind('tag');
    }

    if (matchedCluster) setTargetClusterId(matchedCluster.id);
    setName(raw.length > 24 ? `${raw.slice(0, 24)}…` : raw);
    setDescription(raw);
    const workspaceScopeName = matchedCluster?.name ?? L({ 'zh-CN': '当前工作台', 'zh-TW': '目前工作台', 'en-US': 'Current Workspace' });
    setPromptInstruction(
      L({
        'zh-CN': `围绕「${workspaceScopeName}」执行目标：${raw}。执行时核对已有材料证据 ID，并将结论保存为待确认提案写回工作台。`,
        'zh-TW': `圍繞「${workspaceScopeName}」執行目標：${raw}。執行時核對已有材料證據 ID，並將結論儲存為待確認提案寫回工作台。`,
        'en-US': `Execute goal for "${workspaceScopeName}": ${raw}. Verify existing material evidence IDs and return findings as a reviewable proposal.`,
      })
    );
    setSelectedArchetypeId('smart_parsed');
    setStep(2);
  };

  const targetCluster = useMemo(
    () => store.clusters.find((c) => c.id === targetClusterId),
    [store.clusters, targetClusterId]
  );

  const clusterItemCount = useMemo(() => {
    if (!targetCluster) return store.items.length;
    return store.items.filter((i) => i.clusterIds.includes(targetCluster.id))
      .length;
  }, [store.items, targetCluster]);

  const selectedProposalOption =
    proposalOptions.find((o) => o.kind === proposalKind) ??
    proposalOptions[0];

  const canFinish =
    name.trim().length > 0 && promptInstruction.trim().length > 0;

  const submitAutomation = (runImmediately: boolean) => {
    if (!canFinish) return;
    const created = gscActions.createCustomAutomation({
      name: name.trim(),
      description: description.trim() || promptInstruction.trim().slice(0, 64),
      category,
      icon,
      accentColor,
      triggerType,
      scheduleLabel: scheduleLabel.trim() || L({ 'zh-CN': '每天 09:00', 'zh-TW': '每天 09:00', 'en-US': 'Daily 09:00' }),
      promptInstruction: promptInstruction.trim(),
      targetClusterId: targetClusterId || undefined,
      proposalKind,
      enabled: true,
      templateId: initialPreset?.templateId,
    });
    onCreated(created, runImmediately);
    onClose();
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={L({ 'zh-CN': '创建自动化向导', 'zh-TW': '建立自動化精靈', 'en-US': 'Create Automation Wizard' })}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-[920px] flex-col overflow-hidden rounded-[18px] border border-[var(--gsc-border-strong)] bg-[var(--gsc-surface)] dark:bg-[var(--gsc-canvas)] shadow-[var(--shadow-overlay)]"
      >
        {/* Top Header + Interactive Stepper */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--gsc-border)] px-6 py-4">
          <div className="min-w-0">
            <h2 className="text-[17px] font-bold text-[var(--gsc-ink-primary)] truncate">
              {initialPreset
                ? L({
                    'zh-CN': `定制自动化：${initialPreset.name}`,
                    'zh-TW': `客製自動化：${initialPreset.name}`,
                    'en-US': `Customize Automation: ${initialPreset.name}`,
                  })
                : L({
                    'zh-CN': '创建自动化工作流',
                    'zh-TW': '建立自動化工作流',
                    'en-US': 'Create Automation Workflow',
                  })}
            </h2>
            <p className="text-[12px] text-[var(--gsc-ink-muted)] mt-0.5">
              {L({
                'zh-CN': '三步装配触发条件、作用域边界与待裁决写回规则，支持创建后直接试跑验证。',
                'zh-TW': '三步裝配觸發條件、作用域邊界與待裁決寫回規則，支援建立後直接試跑驗證。',
                'en-US': 'Configure trigger, Cluster scope, and verdict writeback rules in 3 steps.',
              })}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <nav
              aria-label={L({ 'zh-CN': '创建步骤', 'zh-TW': '建立步驟', 'en-US': 'Creation Steps' })}
              className="hidden sm:inline-flex items-center rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5"
            >
              {[
                { id: 1 as StudioStep, label: L({ 'zh-CN': '01. 目标与原型', 'zh-TW': '01. 目標與原型', 'en-US': '01. Goal & Archetype' }) },
                { id: 2 as StudioStep, label: L({ 'zh-CN': '02. 触发与边界', 'zh-TW': '02. 觸發與邊界', 'en-US': '02. Trigger & Scope' }) },
                { id: 3 as StudioStep, label: L({ 'zh-CN': '03. 指令与写回', 'zh-TW': '03. 指令與寫回', 'en-US': '03. Prompt & Output' }) },
              ].map((st) => {
                const active = step === st.id;
                const passed = step > st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStep(st.id)}
                    className={`rounded-[8px] px-3 h-7 text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                        : passed
                        ? 'text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)]'
                        : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-secondary)]'
                    }`}
                  >
                    {st.label}
                  </button>
                );
              })}
            </nav>

            <button
              type="button"
              onClick={onClose}
              className="rounded-[8px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
              aria-label={L({ 'zh-CN': '关闭创建向导', 'zh-TW': '關閉建立精靈', 'en-US': 'Close wizard' })}
            >
              <X className="h-4 w-4" strokeWidth={2.2} />
            </button>
          </div>
        </header>

        {/* Main Split Workspace: Step Form (7/12) + Live Pipeline Preview (5/12) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-0 overflow-y-auto">
          {/* Left Form Stage */}
          <div className="lg:col-span-7 p-6 space-y-5 overflow-y-auto">
            {step === 1 && (
              <div className="space-y-5">
                {/* Natural Language Quick Assembly Bar */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-semibold text-[var(--gsc-ink-primary)]">
                      {L({
                        'zh-CN': '用一句话描述目标（可选）',
                        'zh-TW': '用一句話描述目標（可選）',
                        'en-US': 'Describe your goal in one sentence (optional)',
                      })}
                    </span>
                    <span className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                      {L({
                        'zh-CN': '自动推荐触发器、范围与指令草案',
                        'zh-TW': '自動推薦觸發器、範圍與指令草案',
                        'en-US': 'Auto-suggests trigger, scope & prompt draft',
                      })}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={intentDraft}
                      onChange={(e) => setIntentDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSmartParseIntent();
                        }
                      }}
                      placeholder={L({
                        'zh-CN': '例如：每周五对比智能床垫 BOM 偏差并提交校准提案',
                        'zh-TW': '例如：每週五對比智慧床墊 BOM 偏差並提交校準提案',
                        'en-US': 'e.g., Every Friday compare smart mattress BOM drift and emit a calibration proposal',
                      })}
                      className="h-9 flex-1 rounded-[9px] border border-[var(--gsc-border)] bg-[var(--gsc-canvas)] px-3 text-[13px] text-[var(--gsc-ink-primary)] placeholder:text-[var(--gsc-ink-muted)] focus:outline-none focus:border-[var(--cf-orange)]"
                    />
                    <ActionButton
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={!intentDraft.trim()}
                      onClick={handleSmartParseIntent}
                    >
                      <Wand2 className="h-3.5 w-3.5 text-[var(--cf-orange)]" />
                      <span>{L({ 'zh-CN': '智能装配', 'zh-TW': '智能裝配', 'en-US': 'Auto-Assemble' })}</span>
                    </ActionButton>
                  </div>
                </div>

                {/* Archetype Visual Selector */}
                <div className="space-y-2">
                  <span className="block text-[12px] font-semibold text-[var(--gsc-ink-secondary)]">
                    {L({
                      'zh-CN': '选择自动化原型起点',
                      'zh-TW': '選擇自動化原型起點',
                      'en-US': 'Choose an Automation Archetype',
                    })}
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {archetypeBlueprints.map((arch) => {
                      const active = selectedArchetypeId === arch.id;
                      return (
                        <button
                          key={arch.id}
                          type="button"
                          onClick={() => applyArchetype(arch)}
                          className={`flex items-start gap-3 rounded-[12px] border p-3 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--cf-orange)]/75 bg-[var(--cf-orange-soft)]/50'
                              : 'border-[var(--gsc-border)] bg-[var(--gsc-surface)] hover:border-[var(--gsc-border-strong)] hover:bg-[var(--gsc-surface-muted)]/40'
                          }`}
                        >
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] ${
                              AUTOMATION_ACCENT_BG_MAP[arch.accentColor]
                            }`}
                          >
                            {renderAutomationGlyph(arch.icon, 'h-4 w-4')}
                          </span>
                          <div className="min-w-0">
                            <div className="text-[13px] font-bold text-[var(--gsc-ink-primary)] truncate">
                              {arch.title}
                            </div>
                            <div className="text-[11.5px] text-[var(--gsc-ink-muted)] truncate mt-0.5">
                              {arch.subtitle}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Name, Category, Glyph & Color */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <label className="space-y-1">
                    <span className="text-[12px] font-semibold text-[var(--gsc-ink-secondary)]">
                      {L({ 'zh-CN': '自动化名称 *', 'zh-TW': '自動化名稱 *', 'en-US': 'Automation Name *' })}
                    </span>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={L({
                        'zh-CN': '例如：每日架构冲突哨兵',
                        'zh-TW': '例如：每日架構衝突哨兵',
                        'en-US': 'e.g., Daily Architecture Conflict Sentinel',
                      })}
                      className="h-9 w-full rounded-[9px] border border-[var(--gsc-border)] bg-[var(--gsc-canvas)] px-3 text-[13px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="text-[12px] font-semibold text-[var(--gsc-ink-secondary)]">
                      {L({ 'zh-CN': '目录分类', 'zh-TW': '目錄分類', 'en-US': 'Directory Category' })}
                    </span>
                    <select
                      value={category}
                      onChange={(e) =>
                        setCategory(e.target.value as AutomationCategory)
                      }
                      className="h-9 w-full rounded-[9px] border border-[var(--gsc-border)] bg-[var(--gsc-canvas)] px-3 text-[13px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
                    >
                      <option value="gsc_pipeline">{categoryLabels.gsc_pipeline}</option>
                      <option value="news">{categoryLabels.news}</option>
                      <option value="research">{categoryLabels.research}</option>
                      <option value="productivity">{categoryLabels.productivity}</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                  <div className="space-y-1.5">
                    <span className="block text-[12px] font-semibold text-[var(--gsc-ink-secondary)]">
                      {L({ 'zh-CN': '图标徽章', 'zh-TW': '圖示徽章', 'en-US': 'Icon Badge' })}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {iconChoices.map((opt) => {
                        const active = icon === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => setIcon(opt.key)}
                            title={opt.label}
                            aria-label={opt.label}
                            className={`flex h-8 w-8 items-center justify-center rounded-[8px] border cursor-pointer transition-colors ${
                              active
                                ? 'border-[var(--cf-orange)] bg-[var(--cf-orange-soft)] text-[var(--gsc-ink-primary)]'
                                : 'border-[var(--gsc-border)] bg-[var(--gsc-canvas)] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                            }`}
                          >
                            {renderAutomationGlyph(opt.key, 'h-3.5 w-3.5')}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-[12px] font-semibold text-[var(--gsc-ink-secondary)]">
                      {L({ 'zh-CN': '主题色彩', 'zh-TW': '主題色彩', 'en-US': 'Accent Color' })}
                    </span>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {(
                        [
                          'orange',
                          'blue',
                          'tau',
                          'emerald',
                          'amber',
                          'rose',
                        ] as AutomationAccentColor[]
                      ).map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setAccentColor(c)}
                          className={`flex h-7 w-7 items-center justify-center rounded-[7px] ${
                            AUTOMATION_ACCENT_BG_MAP[c]
                          } cursor-pointer transition-transform ${
                            accentColor === c
                              ? 'ring-2 ring-[var(--gsc-ink-primary)] ring-offset-2 ring-offset-[var(--gsc-surface)] scale-105'
                              : 'opacity-70 hover:opacity-100'
                          }`}
                          aria-label={L({
                            'zh-CN': `选择主题色 ${c}`,
                            'zh-TW': `選擇主題色 ${c}`,
                            'en-US': `Select accent color ${c}`,
                          })}
                        >
                          {accentColor === c && (
                            <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                {/* Trigger Mechanism Cards */}
                <div className="space-y-2">
                  <span className="block text-[12px] font-semibold text-[var(--gsc-ink-secondary)]">
                    {L({ 'zh-CN': '何时触发执行', 'zh-TW': '何時觸發執行', 'en-US': 'When to Trigger' })}
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {triggerOptions.map((opt) => {
                      const active = triggerType === opt.id;
                      const TrigIcon = opt.icon;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setTriggerType(opt.id);
                            setScheduleLabel(opt.defaultSchedule);
                          }}
                          className={`flex items-start gap-3 rounded-[12px] border p-3 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--cf-orange)]/75 bg-[var(--cf-orange-soft)]/50'
                              : 'border-[var(--gsc-border)] bg-[var(--gsc-surface)] hover:border-[var(--gsc-border-strong)]'
                          }`}
                        >
                          <div
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border ${
                              active
                                ? 'border-[var(--cf-orange)]/50 bg-[var(--gsc-surface)] text-[var(--cf-orange)]'
                                : 'border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-secondary)]'
                            }`}
                          >
                            <TrigIcon className="h-4 w-4" strokeWidth={2.1} />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[13px] font-bold text-[var(--gsc-ink-primary)]">
                              {opt.label}
                            </div>
                            <div className="text-[11.5px] text-[var(--gsc-ink-muted)] mt-0.5 leading-snug">
                              {opt.hint}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Contextual Schedule / Trigger Cadence Presets */}
                <div className="space-y-2">
                  <span className="block text-[12px] font-semibold text-[var(--gsc-ink-secondary)]">
                    {L({
                      'zh-CN': '具体触发频率或条件',
                      'zh-TW': '具體觸發頻率或條件',
                      'en-US': 'Specific Cadence or Condition',
                    })}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {schedulePresets[triggerType].map((presetLabel) => {
                      const selected = scheduleLabel === presetLabel;
                      return (
                        <button
                          key={presetLabel}
                          type="button"
                          onClick={() => setScheduleLabel(presetLabel)}
                          className={`h-7 rounded-[7px] border px-2.5 text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                            selected
                              ? 'border-[var(--cf-orange)] bg-[var(--cf-orange-soft)] text-[var(--gsc-ink-primary)]'
                              : 'border-[var(--gsc-border)] bg-[var(--gsc-canvas)] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)]'
                          }`}
                        >
                          {presetLabel}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    value={scheduleLabel}
                    onChange={(e) => setScheduleLabel(e.target.value)}
                    placeholder={L({
                      'zh-CN': '或直接输入自定义节律说明…',
                      'zh-TW': '或直接輸入自訂節律說明…',
                      'en-US': 'Or enter custom cadence description…',
                    })}
                    className="h-9 w-full rounded-[9px] border border-[var(--gsc-border)] bg-[var(--gsc-canvas)] px-3 text-[13px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
                  />
                </div>

                {/* Target Cluster Visual Scope Picker */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-semibold text-[var(--gsc-ink-secondary)]">
                      {L({
                        'zh-CN': '限定作用 Cluster 边界',
                        'zh-TW': '限定作用 Cluster 邊界',
                        'en-US': 'Target Cluster Scope',
                      })}
                    </span>
                    <span className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                      {L({
                        'zh-CN': '提案将定向投递到所选项目队列',
                        'zh-TW': '提案將定向投遞到所選專案佇列',
                        'en-US': 'Proposals route into the selected Cluster queue',
                      })}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[190px] overflow-y-auto pr-0.5">
                    <button
                      type="button"
                      onClick={() => setTargetClusterId('')}
                      className={`flex items-center justify-between gap-2 rounded-[10px] border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                        targetClusterId === ''
                          ? 'border-[var(--cf-orange)]/75 bg-[var(--cf-orange-soft)]/50'
                          : 'border-[var(--gsc-border)] bg-[var(--gsc-canvas)] hover:border-[var(--gsc-border-strong)]'
                      }`}
                    >
                      <span className="text-[12.5px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                        {L({
                          'zh-CN': '全局工作台上下文',
                          'zh-TW': '全域工作台上下文',
                          'en-US': 'Global Workspace Context',
                        })}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)] shrink-0">
                        {L({
                          'zh-CN': `${store.items.length} 项`,
                          'zh-TW': `${store.items.length} 項`,
                          'en-US': `${store.items.length} items`,
                        })}
                      </span>
                    </button>

                    {store.clusters.map((c) => {
                      const active = targetClusterId === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setTargetClusterId(c.id)}
                          className={`flex items-center justify-between gap-2 rounded-[10px] border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--cf-orange)]/75 bg-[var(--cf-orange-soft)]/50'
                              : 'border-[var(--gsc-border)] bg-[var(--gsc-canvas)] hover:border-[var(--gsc-border-strong)]'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <ClusterSymbol symbol={c.symbol} size={14} />
                            <span className="text-[12.5px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                              {c.name}
                            </span>
                          </span>
                          <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)] shrink-0">
                            {L({
                              'zh-CN': `${c.itemIds.length} 份`,
                              'zh-TW': `${c.itemIds.length} 份`,
                              'en-US': `${c.itemIds.length} docs`,
                            })}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5">
                {/* Editable Agent Prompt + Clickable Instruction Snippets */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-[var(--gsc-ink-secondary)]">
                      {L({
                        'zh-CN': '伴灵巡检指令（Prompt） *',
                        'zh-TW': '伴靈巡檢指令（Prompt） *',
                        'en-US': 'Companion Inspection Prompt *',
                      })}
                    </span>
                    <span className="text-[11px] text-[var(--gsc-ink-muted)]">
                      {L({
                        'zh-CN': '点击下方能力芯片可快速追加约束',
                        'zh-TW': '點擊下方能力晶片可快速追加約束',
                        'en-US': 'Click chips below to append guardrails',
                      })}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {promptSnippets.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() =>
                          setPromptInstruction((prev) =>
                            prev.trim()
                              ? `${prev.trim()} ${item.snippet}`
                              : item.snippet
                          )
                        }
                        className="h-7 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/60 px-2.5 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)] hover:border-[var(--cf-orange)]/60 hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-colors whitespace-nowrap"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={4}
                    value={promptInstruction}
                    onChange={(e) => setPromptInstruction(e.target.value)}
                    placeholder={L({
                      'zh-CN': '描述触发后伴灵应如何扫描材料、提取冲突或构造提案…',
                      'zh-TW': '描述觸發後伴靈應如何掃描材料、擷取衝突或建構提案…',
                      'en-US': 'Describe how the companion should scan materials, detect conflicts, or build proposals…',
                    })}
                    className="w-full rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-canvas)] p-3 text-[13px] leading-relaxed text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
                  />
                </div>

                {/* Proposal Output Guardrail */}
                <div className="space-y-2">
                  <span className="block text-[12px] font-semibold text-[var(--gsc-ink-secondary)]">
                    {L({
                      'zh-CN': '产出写回形态（遵循防静默篡改护栏）',
                      'zh-TW': '產出寫回形態（遵循防靜默竄改護欄）',
                      'en-US': 'Output Writeback Format (Review Guardrails Enforced)',
                    })}
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {proposalOptions.map((opt) => {
                      const active = proposalKind === opt.kind;
                      return (
                        <button
                          key={opt.kind}
                          type="button"
                          onClick={() => setProposalKind(opt.kind)}
                          className={`rounded-[11px] border p-3 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--cf-orange)]/75 bg-[var(--cf-orange-soft)]/50'
                              : 'border-[var(--gsc-border)] bg-[var(--gsc-canvas)] hover:border-[var(--gsc-border-strong)]'
                          }`}
                        >
                          <div className="text-[12.5px] font-bold text-[var(--gsc-ink-primary)]">
                            {opt.label}
                          </div>
                          <div className="text-[11.5px] text-[var(--gsc-ink-muted)] mt-1 leading-snug">
                            {opt.hint}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Live Pipeline Flow & Simulated Proposal Preview */}
          <aside className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/35 p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="text-[11.5px] font-semibold text-[var(--gsc-ink-muted)]">
                {L({
                  'zh-CN': '实时流水线预览',
                  'zh-TW': '即時流水線預覽',
                  'en-US': 'Live Pipeline Preview',
                })}
              </div>

              {/* Identity Header Preview */}
              <div className="flex items-center gap-3.5">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[11px] shadow-xs ${
                    AUTOMATION_ACCENT_BG_MAP[accentColor]
                  }`}
                >
                  {renderAutomationGlyph(icon, 'h-5 w-5')}
                </div>
                <div className="min-w-0">
                  <div className="text-[15px] font-bold text-[var(--gsc-ink-primary)] truncate">
                    {name.trim() ||
                      L({
                        'zh-CN': '未命名自动化任务',
                        'zh-TW': '未命名自動化任務',
                        'en-US': 'Untitled Automation',
                      })}
                  </div>
                  <div className="text-[12px] text-[var(--gsc-ink-muted)] truncate">
                    {categoryLabels[category]} ·{' '}
                    {scheduleLabel ||
                      L({ 'zh-CN': '未指定节奏', 'zh-TW': '未指定節奏', 'en-US': 'Unscheduled' })}
                  </div>
                </div>
              </div>

              {/* 3-Node Schematic Chain */}
              <div className="space-y-2.5 pt-2 border-t border-[var(--gsc-border-subtle)] text-[12px]">
                <div className="rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-3.5 py-2.5">
                  <div className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                    {L({ 'zh-CN': '01 · 触发条件', 'zh-TW': '01 · 觸發條件', 'en-US': '01 · Trigger Condition' })}
                  </div>
                  <div className="font-semibold text-[var(--gsc-ink-primary)] mt-0.5">
                    {triggerOptions.find((t) => t.id === triggerType)?.label} ·{' '}
                    {scheduleLabel || L({ 'zh-CN': '即时', 'zh-TW': '即時', 'en-US': 'Instant' })}
                  </div>
                </div>

                <div className="rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-3.5 py-2.5">
                  <div className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                    {L({ 'zh-CN': '02 · 检索作用域', 'zh-TW': '02 · 檢索作用域', 'en-US': '02 · Retrieval Scope' })}
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <span className="font-semibold text-[var(--gsc-ink-primary)] truncate">
                      {targetCluster
                        ? targetCluster.name
                        : L({
                            'zh-CN': '全局工作台上下文',
                            'zh-TW': '全域工作台上下文',
                            'en-US': 'Global Workspace Context',
                          })}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)] shrink-0">
                      {L({
                        'zh-CN': `${clusterItemCount} 份已入库`,
                        'zh-TW': `${clusterItemCount} 份已入庫`,
                        'en-US': `${clusterItemCount} indexed`,
                      })}
                    </span>
                  </div>
                </div>

                <div className="rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-3.5 py-2.5 space-y-1">
                  <div className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                    {L({
                      'zh-CN': '03 · 预期写入产物（待裁决队列）',
                      'zh-TW': '03 · 預期寫入產物（待裁決佇列）',
                      'en-US': '03 · Expected Output (Verdict Queue)',
                    })}
                  </div>
                  <div className="font-semibold text-[var(--gsc-tau)]">
                    {selectedProposalOption.label}
                  </div>
                  <p className="text-[11.5px] text-[var(--gsc-ink-secondary)] line-clamp-3 leading-relaxed">
                    {promptInstruction.trim() ||
                      L({
                        'zh-CN': '暂未填写指令，将在第三步配置扫描逻辑与引用依据要求。',
                        'zh-TW': '暫未填寫指令，將在第三步設定掃描邏輯與引用依據要求。',
                        'en-US': 'No prompt yet. Configure scan logic and citation rules in step 3.',
                      })}
                  </p>
                </div>
              </div>
            </div>

            <div className="border-t border-[var(--gsc-border-subtle)] pt-3 text-[11.5px] leading-relaxed text-[var(--gsc-ink-muted)]">
              {L({
                'zh-CN': '任何自动化触发后均只提交「待裁决提案」，需经你人工点选「采用」才会正式写回规范事实或个人画像。',
                'zh-TW': '任何自動化觸發後均只提交「待裁決提案」，需經你人工點選「採用」才會正式寫回規範事實或個人畫像。',
                'en-US': 'Every automation run emits a pending proposal only—nothing becomes canonical truth or updates your portrait until you click Accept.',
              })}
            </div>
          </aside>
        </div>

        {/* Footer Controls */}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--gsc-border)] px-6 py-3.5 bg-[var(--gsc-surface)]">
          <div className="flex items-center gap-2">
            <span className="font-mono-tabular text-[12px] text-[var(--gsc-ink-muted)]">
              {L({
                'zh-CN': `步骤 ${step} / 3`,
                'zh-TW': `步驟 ${step} / 3`,
                'en-US': `Step ${step} / 3`,
              })}
            </span>
            {step > 1 && (
              <ActionButton
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{L({ 'zh-CN': '上一步', 'zh-TW': '上一步', 'en-US': 'Back' })}</span>
              </ActionButton>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ActionButton type="button" size="sm" variant="ghost" onClick={onClose}>
              {L({ 'zh-CN': '取消', 'zh-TW': '取消', 'en-US': 'Cancel' })}
            </ActionButton>

            {step < 3 ? (
              <>
                {canFinish && (
                  <ActionButton
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => submitAutomation(false)}
                  >
                    {L({
                      'zh-CN': '直接创建并启用',
                      'zh-TW': '直接建立並啟用',
                      'en-US': 'Create & Enable',
                    })}
                  </ActionButton>
                )}
                <ActionButton
                  type="button"
                  size="sm"
                  variant="cf-primary"
                  disabled={step === 1 && !name.trim()}
                  onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
                >
                  <span>{L({ 'zh-CN': '下一步', 'zh-TW': '下一步', 'en-US': 'Next' })}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </ActionButton>
              </>
            ) : (
              <>
                <ActionButton
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!canFinish}
                  onClick={() => submitAutomation(false)}
                >
                  {L({
                    'zh-CN': '创建并启用',
                    'zh-TW': '建立並啟用',
                    'en-US': 'Create & Enable',
                  })}
                </ActionButton>
                <ActionButton
                  type="button"
                  size="sm"
                  variant="cf-primary"
                  disabled={!canFinish}
                  onClick={() => submitAutomation(true)}
                >
                  <Play className="h-3.5 w-3.5" strokeWidth={2.2} />
                  <span>
                    {L({
                      'zh-CN': '创建并立即试跑',
                      'zh-TW': '建立並立即試跑',
                      'en-US': 'Create & Run Now',
                    })}
                  </span>
                </ActionButton>
              </>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
};
