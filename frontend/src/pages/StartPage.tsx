import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowUp,
  ArrowUpRight,
  Check,
  Clock,
  Cloud,
  Crown,
  FolderPlus,
  Gauge,
  Inbox,
  LayoutTemplate,
  ListChecks,
  PackageCheck,
  Palette,
  Plug,
  Plus,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  User,
  X,
  Zap,
} from 'lucide-react';
import {
  CompassIllustration,
  HandoffTrayIllustration,
  MicroscopeIllustration,
} from '../components/brand/StartIllustrations';
import {
  type ActiveHashMode,
  type HashCommandItem,
  MentionInputBar,
} from '../components/chat/MentionInputBar';
import { InlineTierSwitcher } from '../components/model/InlineTierSwitcher';
import { StartRecentDrawer } from '../components/start/StartRecentDrawer';
import { ActionButton, emitTactileToast } from '../components/ui/Primitives';
import { ClusterSymbol } from '../components/ui/TypeIcon';
import { getModelTierMeta } from '../data/plans';
import { pickLang, useI18n } from '../i18n/locale';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type {
  AppLanguage,
  ChatMentionRef,
  ClusterTemplateId,
  ModelTierId,
} from '../types/gsc';

interface StartCasePreset {
  id: string;
  title: string;
  prompt: string;
  clusterId?: string;
  mentions: ChatMentionRef[];
}

function getExecuteCasePresets(lang: AppLanguage): StartCasePreset[] {
  return [
    {
      id: 'exec_rules',
      title: pickLang(lang, {
        'zh-CN': '为「Agent 架构研究」制定防幻觉写回红线',
        'zh-TW': '為「Agent 架構研究」制定防幻覺寫回紅線',
        'en-US': 'Draft anti-hallucination writeback guardrails for Agent Architecture',
      }),
      prompt: pickLang(lang, {
        'zh-CN': '为「Agent 架构研究」制定两条防幻觉写回红线，约束未裁决提案不能被下游读取',
        'zh-TW': '為「Agent 架構研究」制定兩條防幻覺寫回紅線，約束未裁決提案不能被下游讀取',
        'en-US': 'Define two anti-hallucination writeback guardrails for Agent Architecture so pending proposals cannot be read downstream',
      }),
      clusterId: 'cluster_002',
      mentions: [
        { id: 'cluster_002', label: '「Agent 架构研究」', kind: 'cluster' },
        {
          id: 'item_015',
          label: '提案驱动写回协议：为什么 Agent 不能静默修改事实库',
          kind: 'raw',
          itemKind: 'document',
          clusterId: 'cluster_002',
        },
        {
          id: 'item_016',
          label: 'Multi-Agent 幻觉传播案例：子 Agent 互相引用未证实摘要',
          kind: 'raw',
          itemKind: 'conversation',
          clusterId: 'cluster_002',
        },
      ],
    },
    {
      id: 'exec_bom',
      title: pickLang(lang, {
        'zh-CN': '对比分体薄垫 vs 一体旗舰 BOM 并更新定义',
        'zh-TW': '對比分體薄墊 vs 一體旗艦 BOM 並更新定義',
        'en-US': 'Compare split-pad vs. flagship BOM and update definition',
      }),
      prompt: pickLang(lang, {
        'zh-CN': '对比分体薄垫 vs 一体旗舰 BOM 测算并更新「智能床垫」项目定义',
        'zh-TW': '對比分體薄墊 vs 一體旗艦 BOM 測算並更新「智能床墊」專案定義',
        'en-US': 'Compare split-pad vs. flagship BOM costs and update the Smart Mattress cluster definition',
      }),
      clusterId: 'cluster_001',
      mentions: [
        { id: 'cluster_001', label: '「智能床垫」产品线', kind: 'cluster' },
        {
          id: 'item_004',
          label: '成本模型 v2：分体薄垫 vs 一体旗舰 BOM 测算',
          kind: 'raw',
          itemKind: 'file',
          clusterId: 'cluster_001',
        },
        {
          id: 'item_002',
          label: '产品方向争议：先做轻薄适配垫还是旗舰一体床',
          kind: 'raw',
          itemKind: 'conversation',
          clusterId: 'cluster_001',
        },
      ],
    },
    {
      id: 'exec_gamma',
      title: pickLang(lang, {
        'zh-CN': '用 @Gamma 对照「架构备忘 A/B」冲突边界',
        'zh-TW': '用 @Gamma 對照「架構備忘 A/B」衝突邊界',
        'en-US': 'Use @Gamma to audit conflicts between Architecture Memos A & B',
      }),
      prompt: pickLang(lang, {
        'zh-CN': '使用 @Gamma 对照检索「架构备忘 A/B」是否存在单侧论据过早收敛风险',
        'zh-TW': '使用 @Gamma 對照檢索「架構備忘 A/B」是否存在單側論據過早收斂風險',
        'en-US': 'Use @Gamma to contrast Architecture Memos A/B for premature convergence risk',
      }),
      clusterId: 'cluster_002',
      mentions: [
        { id: 'comp_gamma', label: 'Gamma Contrast', kind: 'companion' },
        {
          id: 'item_013',
          label: '架构备忘 A：单上下文窗全量注入的延迟实测',
          kind: 'raw',
          itemKind: 'document',
          clusterId: 'cluster_002',
        },
        {
          id: 'item_014',
          label: '架构备忘 B：完全无检索的纯长上下文主张（存在冲突）',
          kind: 'raw',
          itemKind: 'document',
          clusterId: 'cluster_002',
        },
      ],
    },
  ];
}

function getExploreCasePresets(lang: AppLanguage): StartCasePreset[] {
  return [
    {
      id: 'explore_cognition',
      title: pickLang(lang, {
        'zh-CN': '梳理分布式认知与状态锁上的个人模型演化',
        'zh-TW': '梳理分散式認知與狀態鎖上的個人模型演化',
        'en-US': 'Trace Personal Model evolution on distributed cognition & state locks',
      }),
      prompt: pickLang(lang, {
        'zh-CN': '梳理我在「分布式认知与状态锁」上的 Personal Model 演化并生成画像提案',
        'zh-TW': '梳理我在「分散式認知與狀態鎖」上的 Personal Model 演化並生成畫像提案',
        'en-US': 'Trace my Personal Model evolution on Distributed Cognition & State Locks and draft a portrait proposal',
      }),
      clusterId: 'cluster_002',
      mentions: [
        {
          id: 'item_018',
          label: '用户对“可见过程”的信任度盲测结果',
          kind: 'raw',
          itemKind: 'document',
          clusterId: 'cluster_002',
        },
        {
          id: 'item_015',
          label: '提案驱动写回协议：为什么 Agent 不能静默修改事实库',
          kind: 'raw',
          itemKind: 'document',
          clusterId: 'cluster_002',
        },
      ],
    },
    {
      id: 'explore_verify',
      title: pickLang(lang, {
        'zh-CN': '用 @Gamma 检验“线下体感优先”推断是否成立',
        'zh-TW': '用 @Gamma 檢驗「線下體感優先」推斷是否成立',
        'en-US': 'Verify "offline feel first" inference with @Gamma',
      }),
      prompt: pickLang(lang, {
        'zh-CN': '用 @Gamma 检验个人画像中“线下体感优先”的推断是否受区域样本局限',
        'zh-TW': '用 @Gamma 檢驗個人畫像中「線下體感優先」的推斷是否受區域樣本局限',
        'en-US': 'Use @Gamma to verify if the "offline feel first" portrait rule suffers from regional sampling bias',
      }),
      clusterId: 'cluster_001',
      mentions: [
        { id: 'comp_gamma', label: 'Gamma Contrast', kind: 'companion' },
        {
          id: 'item_007',
          label: '渠道试销复盘：杭州两家买手店首月转化数据',
          kind: 'raw',
          itemKind: 'document',
          clusterId: 'cluster_001',
        },
        {
          id: 'item_009',
          label: 'App 睡眠报告改版：砍掉 14 项无意义评分',
          kind: 'raw',
          itemKind: 'document',
          clusterId: 'cluster_001',
        },
      ],
    },
  ];
}

function getHandoffCasePresets(lang: AppLanguage): StartCasePreset[] {
  return [
    {
      id: 'handoff_passport',
      title: pickLang(lang, {
        'zh-CN': '打包「智能床垫」核心取舍生成外部交接简报',
        'zh-TW': '打包「智能床墊」核心取捨生成外部交接簡報',
        'en-US': 'Bundle Smart Mattress trade-offs into an external handoff brief',
      }),
      prompt: pickLang(lang, {
        'zh-CN': '打包「智能床垫」核心取舍、BOM 边界与待补齐阻塞，生成外部 Agent 交接简报',
        'zh-TW': '打包「智能床墊」核心取捨、BOM 邊界與待補齊阻塞，生成外部 Agent 交接簡報',
        'en-US': 'Bundle Smart Mattress trade-offs, BOM bounds, and open blockers into an external Agent handoff brief',
      }),
      clusterId: 'cluster_001',
      mentions: [
        { id: 'cluster_001', label: '「智能床垫」产品线', kind: 'cluster' },
        {
          id: 'item_001',
          label: '访谈记录 · 第三轮：华东中高端用户复访',
          kind: 'raw',
          itemKind: 'document',
          clusterId: 'cluster_001',
        },
        {
          id: 'item_007',
          label: '渠道试销复盘：杭州两家买手店首月转化数据',
          kind: 'raw',
          itemKind: 'document',
          clusterId: 'cluster_001',
        },
      ],
    },
    {
      id: 'handoff_novbee',
      title: pickLang(lang, {
        'zh-CN': '继续「Novbee」梳理并设为高管简报主页风格',
        'zh-TW': '繼續「Novbee」梳理並設為高管簡報主頁風格',
        'en-US': 'Continue Novbee synthesis with Executive Brief layout',
      }),
      prompt: pickLang(lang, {
        'zh-CN': '继续「Novbee 项目」梳理，将主页信息编排设为高管简报视觉',
        'zh-TW': '繼續「Novbee 專案」梳理，將主頁資訊編排設為高管簡報視覺',
        'en-US': 'Continue Novbee Project synthesis and set the homepage layout to Executive Brief style',
      }),
      clusterId: 'cluster_004',
      mentions: [
        { id: 'cluster_004', label: '「Novbee 项目」', kind: 'cluster' },
        {
          id: 'item_020',
          label: 'Novbee 首屏信息密度对比：三栏 vs 双栏实测',
          kind: 'raw',
          itemKind: 'conversation',
          clusterId: 'cluster_004',
        },
        {
          id: 'item_021',
          label: 'Novbee 外部协作者权限边界确认',
          kind: 'raw',
          itemKind: 'document',
          clusterId: 'cluster_004',
        },
      ],
    },
  ];
}

export interface StartPageProps {
  initialRecentOpen?: boolean;
}

export const StartPage: React.FC<StartPageProps> = ({
  initialRecentOpen = false,
}) => {
  const store = useGscStore();
  const { language, t, fmt } = useI18n();
  const isDark = store.settings.theme === 'dark';

  const activeUser =
    store.users.find((u) => u.id === store.loggedInUserId) ?? store.users[0];
  const displayName =
    activeUser?.name === 'Ceaser'
      ? 'CeaserZhao'
      : activeUser?.name ?? 'CeaserZhao';

  const greetingText = useMemo(() => {
    const h = new Date().getHours();
    const tpl =
      h < 12
        ? t.start.greetingMorning
        : h < 18
        ? t.start.greetingAfternoon
        : t.start.greetingEvening;
    return fmt(tpl, { name: displayName });
  }, [t, fmt, displayName]);

  const [scopeMode, setScopeMode] = useState<'team' | 'personal'>('team');
  const [selectedClusterId, setSelectedClusterId] = useState<string | undefined>(
    undefined
  );
  const [clusterMenuOpen, setClusterMenuOpen] = useState(false);
  const [recentOpen, setRecentOpen] = useState(initialRecentOpen);

  useEffect(() => {
    if (initialRecentOpen) setRecentOpen(true);
  }, [initialRecentOpen]);

  const [input, setInput] = useState('');
  const [mentions, setMentions] = useState<ChatMentionRef[]>([]);
  const [activeHashMode, setActiveHashMode] = useState<ActiveHashMode | null>(
    null
  );
  const [activeCard, setActiveCard] = useState<'execute' | 'explore' | 'handoff' | null>(
    null
  );

  // Quick Create Cluster modal (triggered by #new-cluster)
  const [createClusterOpen, setCreateClusterOpen] = useState(false);
  const [newClusterName, setNewClusterName] = useState('');
  const [newClusterDef, setNewClusterDef] = useState('');
  const [newClusterTpl, setNewClusterTpl] =
    useState<ClusterTemplateId>('research');

  const inputRef = useRef<HTMLInputElement>(null);
  const clusterMenuRef = useRef<HTMLDivElement>(null);

  const currentEffort = store.settings.reasoningEffort ?? 'high';
  const activeTier: ModelTierId = store.settings.modelTier ?? 'heavy';
  const activeTierMeta = getModelTierMeta(activeTier, language);
  const pendingProposalCount = useMemo(
    () => store.proposals.filter((p) => p.status === 'pending').length,
    [store.proposals]
  );

  useEffect(() => {
    if (!clusterMenuOpen && !activeCard && !createClusterOpen) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        clusterMenuOpen &&
        clusterMenuRef.current &&
        !clusterMenuRef.current.contains(target)
      ) {
        setClusterMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setClusterMenuOpen(false);
        setActiveCard(null);
        setCreateClusterOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [clusterMenuOpen, activeCard, createClusterOpen]);

  const selectedCluster = selectedClusterId
    ? store.clusters.find((c) => c.id === selectedClusterId)
    : undefined;

  const startHashCommands = useMemo<HashCommandItem[]>(
    () => {
      const chatModeLabel = pickLang(language, {
        'zh-CN': '对话模式',
        'zh-TW': '對話模式',
        'en-US': 'Chat Mode',
      });
      const openNowLabel = pickLang(language, {
        'zh-CN': '立即打开',
        'zh-TW': '立即開啟',
        'en-US': 'Open Now',
      });
      const goPageLabel = pickLang(language, {
        'zh-CN': '前往页面',
        'zh-TW': '前往頁面',
        'en-US': 'Open Page',
      });
      const scopeText =
        scopeMode === 'team'
          ? pickLang(language, { 'zh-CN': '团队', 'zh-TW': '團隊', 'en-US': 'Team' })
          : pickLang(language, { 'zh-CN': '个人', 'zh-TW': '個人', 'en-US': 'Personal' });

      return [
        {
          id: 'cmd_conflict',
          command: 'conflict',
          label: pickLang(language, { 'zh-CN': '对比冲突', 'zh-TW': '對比衝突', 'en-US': 'Contrast Conflicts' }),
          description: pickLang(language, {
            'zh-CN': '唤起 @Gamma 对照检索材料间的互斥论据与过早收敛风险',
            'zh-TW': '喚起 @Gamma 對照檢索材料間的互斥論據與過早收斂風險',
            'en-US': 'Invoke @Gamma to check conflicting evidence and premature convergence risks',
          }),
          category: 'workflow',
          icon: <ShieldAlert className="h-3.5 w-3.5" strokeWidth={2} />,
          kindLabel: chatModeLabel,
          keywords: 'gamma 冲突 矛盾 对照 质询 conflict contrast',
        },
        {
          id: 'cmd_portrait',
          command: 'portrait',
          label: pickLang(language, { 'zh-CN': '个人画像', 'zh-TW': '個人畫像', 'en-US': 'Personal Model' }),
          description: pickLang(language, {
            'zh-CN': '梳理当前上下文的 Personal Model 演化并提交候选节点提案',
            'zh-TW': '梳理當前上下文的 Personal Model 演化並提交候選節點提案',
            'en-US': 'Trace Personal Model evolution in context and draft candidate portrait proposals',
          }),
          category: 'workflow',
          icon: <Sparkles className="h-3.5 w-3.5" strokeWidth={2} />,
          kindLabel: chatModeLabel,
          keywords: 'personal model 画像 偏好 认知 portrait',
        },
        {
          id: 'cmd_handoff',
          command: 'handoff',
          label: pickLang(language, { 'zh-CN': '生成交接', 'zh-TW': '生成交接', 'en-US': 'Build Handoff' }),
          description: pickLang(language, {
            'zh-CN': '打包项目取舍、指标边界与阻塞项为 Context Passport 交接包',
            'zh-TW': '打包專案取捨、指標邊界與阻塞項為 Context Passport 交接包',
            'en-US': 'Bundle trade-offs, metric bounds, and blockers into a Context Passport handoff',
          }),
          category: 'workflow',
          icon: <PackageCheck className="h-3.5 w-3.5" strokeWidth={2} />,
          kindLabel: chatModeLabel,
          keywords: 'handoff passport 交接 简报 打包',
        },
        {
          id: 'cmd_rules',
          command: 'rules',
          label: pickLang(language, { 'zh-CN': '防幻觉红线', 'zh-TW': '防幻覺紅線', 'en-US': 'Anti-Hallucination Rules' }),
          description: pickLang(language, {
            'zh-CN': '制定未裁决提案隔离与强制引用出处规则，生成协作红线提案',
            'zh-TW': '制定未裁決提案隔離與強制引用出處規則，生成協作紅線提案',
            'en-US': 'Set isolation and mandatory citation rules, generating co-governance guardrail proposals',
          }),
          category: 'workflow',
          icon: <ListChecks className="h-3.5 w-3.5" strokeWidth={2} />,
          kindLabel: chatModeLabel,
          keywords: '规则 红线 协议 约束 rules guardrails',
        },
        {
          id: 'cmd_style',
          command: 'style',
          label: pickLang(language, { 'zh-CN': '主页编排', 'zh-TW': '主頁編排', 'en-US': 'Home Layout' }),
          description: pickLang(language, {
            'zh-CN': '用自然语言将目标 Cluster 主页编排为高管简报、蓝图或研报风格',
            'zh-TW': '用自然語言將目標 Cluster 主頁編排為高管簡報、藍圖或研報風格',
            'en-US': 'Customize target Cluster overview layout into Executive Brief, Blueprint, or Report style',
          }),
          category: 'workflow',
          icon: <Palette className="h-3.5 w-3.5" strokeWidth={2} />,
          kindLabel: chatModeLabel,
          keywords: '风格 排版 视觉 换肤 layout style',
        },
        {
          id: 'cmd_import',
          command: 'import',
          label: t.library.addMaterialBtn,
          description: pickLang(language, {
            'zh-CN': '立即打开双轨材料分流弹窗（支持文档、截图与文本粘贴）',
            'zh-TW': '立即開啟雙軌材料分流彈窗（支援文件、截圖與文字貼上）',
            'en-US': 'Open dual-track material ingestion modal (docs, files, or pasted text)',
          }),
          category: 'workspace',
          icon: <Inbox className="h-3.5 w-3.5" strokeWidth={2} />,
          kindLabel: openNowLabel,
          keywords: '添加 上传 资料 导入 import upload',
        },
        {
          id: 'cmd_automation',
          command: 'automation',
          label: t.automations.createRuleBtn,
          description: pickLang(language, {
            'zh-CN': '前往自动化页面并直接打开 3 步常驻代理创建向导',
            'zh-TW': '前往自動化頁面並直接開啟 3 步常駐代理建立精靈',
            'en-US': 'Go to Automations and open the 3-step background agent wizard',
          }),
          category: 'workspace',
          icon: <Zap className="h-3.5 w-3.5" strokeWidth={2} />,
          kindLabel: goPageLabel,
          keywords: '定时 巡检 自动化 workflow automation',
        },
        {
          id: 'cmd_new_cluster',
          command: 'new-cluster',
          label: t.library.newClusterBtn,
          description: pickLang(language, {
            'zh-CN': '在当前页快速新建协作 Cluster 并带入能力问题骨架',
            'zh-TW': '在當前頁快速新建協作 Cluster 並帶入能力問題骨架',
            'en-US': 'Create a new collaborative Cluster here with capability question scaffolding',
          }),
          category: 'workspace',
          icon: <FolderPlus className="h-3.5 w-3.5" strokeWidth={2} />,
          kindLabel: openNowLabel,
          keywords: 'cluster 项目 创建 工作区 new',
        },
        {
          id: 'cmd_recent',
          command: 'recent',
          label: t.start.recentBtn,
          description: pickLang(language, {
            'zh-CN': '从右侧滑出最近触碰的 Cluster、材料与结构化对象抽屉',
            'zh-TW': '從右側滑出最近觸碰的 Cluster、材料與結構化對象抽屜',
            'en-US': 'Open side drawer of recently touched Clusters, materials, and objects',
          }),
          category: 'workspace',
          icon: <Clock className="h-3.5 w-3.5" strokeWidth={2} />,
          kindLabel: pickLang(language, { 'zh-CN': '侧滑面板', 'zh-TW': '側滑面板', 'en-US': 'Drawer' }),
          keywords: 'recent 最近 历史',
        },
        {
          id: 'cmd_proposals',
          command: 'proposals',
          label: t.overview.kpiPending,
          description: pickLang(language, {
            'zh-CN': `查看总览队列（当前共有 ${pendingProposalCount} 条待确认提案）`,
            'zh-TW': `查看總覽佇列（當前共有 ${pendingProposalCount} 條待確認提案）`,
            'en-US': `Open Overview queue (${pendingProposalCount} pending proposals)`,
          }),
          category: 'workspace',
          icon: <LayoutTemplate className="h-3.5 w-3.5" strokeWidth={2} />,
          kindLabel: `${pendingProposalCount} ${t.common.pending}`,
          keywords: 'proposal 提案 审批 总览',
        },
        {
          id: 'cmd_sync',
          command: 'sync',
          label: t.nav.sync,
          description: pickLang(language, {
            'zh-CN': '前往 Sync 管理浏览器扩展、MCP 服务、CLI 与 REST API',
            'zh-TW': '前往 Sync 管理瀏覽器擴充、MCP 服務、CLI 與 REST API',
            'en-US': 'Open Sync to manage Browser Extension, MCP, CLI, and REST APIs',
          }),
          category: 'workspace',
          icon: <Plug className="h-3.5 w-3.5" strokeWidth={2} />,
          kindLabel: goPageLabel,
          keywords: 'sync mcp cli 扩展 接口',
        },
        {
          id: 'cmd_effort',
          command: 'effort',
          label: pickLang(language, { 'zh-CN': '切换推理深度', 'zh-TW': '切換推理深度', 'en-US': 'Cycle Reasoning Effort' }),
          description: pickLang(language, {
            'zh-CN': `当前为 ${currentEffort}，点击在 xhigh / high / balanced 间切换`,
            'zh-TW': `當前為 ${currentEffort}，點擊在 xhigh / high / balanced 間切換`,
            'en-US': `Current: ${currentEffort} — click to cycle xhigh / high / balanced`,
          }),
          category: 'mode',
          icon: <Gauge className="h-3.5 w-3.5" strokeWidth={2} />,
          kindLabel: currentEffort,
          keywords: 'reasoning effort 深度 xhigh balanced',
        },
        {
          id: 'cmd_scope',
          command: 'scope',
          label: pickLang(language, { 'zh-CN': '切换团队 / 个人视野', 'zh-TW': '切換團隊 / 個人視野', 'en-US': 'Switch Team / Personal Scope' }),
          description: pickLang(language, {
            'zh-CN': `当前为「${scopeText}」，点击快速切换上下文范围`,
            'zh-TW': `當前為「${scopeText}」，點擊快速切換上下文範圍`,
            'en-US': `Current scope: ${scopeText} — click to toggle context boundary`,
          }),
          category: 'mode',
          icon: <Cloud className="h-3.5 w-3.5" strokeWidth={2} />,
          kindLabel: scopeText,
          keywords: 'scope 团队 个人 视野 team personal',
        },
        {
          id: 'cmd_model',
          command: 'tier',
          label: pickLang(language, { 'zh-CN': '切换默认挡位', 'zh-TW': '切換預設檔位', 'en-US': 'Switch Default Tier' }),
          description: pickLang(language, {
            'zh-CN': `当前为 Default · ${activeTierMeta.label}（${activeTierMeta.shortTag}），点击在 Fast / Heavy / MAX 间切换`,
            'zh-TW': `當前為 Default · ${activeTierMeta.label}（${activeTierMeta.shortTag}），點擊在 Fast / Heavy / MAX 間切換`,
            'en-US': `Current: Default · ${activeTierMeta.label} (${activeTierMeta.shortTag}) — click to cycle Fast / Heavy / MAX`,
          }),
          category: 'mode',
          icon: <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={2} />,
          kindLabel: activeTierMeta.label,
          keywords: 'default model 模型 fast heavy max 挡位 tier',
        },
        {
          id: 'cmd_billing',
          command: 'upgrade',
          label: pickLang(language, { 'zh-CN': '套餐额度与订阅升级', 'zh-TW': '方案額度與訂閱升級', 'en-US': 'Plan Quotas & Upgrade' }),
          description: pickLang(language, {
            'zh-CN': '查看 Fast / Heavy / MAX 配额并通过微信 / 支付宝 / PayPal 升级 Plus',
            'zh-TW': '查看 Fast / Heavy / MAX 配額並透過微信 / 支付寶 / PayPal 升級 Plus',
            'en-US': 'View Fast / Heavy / MAX quotas and upgrade to Plus or Pro',
          }),
          category: 'workspace',
          icon: <Crown className="h-3.5 w-3.5" strokeWidth={2} />,
          kindLabel:
            store.subscription.plan === 'free'
              ? t.model.upgradePlusBtn
              : store.subscription.plan.toUpperCase(),
          keywords: 'plus pro billing 支付 订阅 套餐 额度 upgrade',
        },
      ];
    },
    [pendingProposalCount, currentEffort, scopeMode, activeTierMeta, store.subscription.plan, language, t]
  );

  const handleSelectHashCommand = (cmd: HashCommandItem) => {
    switch (cmd.id) {
      case 'cmd_import':
        gscActions.openAddMaterialModal(selectedClusterId);
        return;
      case 'cmd_automation':
        navigate('/automations?new=1');
        return;
      case 'cmd_new_cluster':
        setCreateClusterOpen(true);
        return;
      case 'cmd_recent':
        setRecentOpen(true);
        return;
      case 'cmd_proposals':
        navigate('/overview');
        return;
      case 'cmd_sync':
        navigate('/sync');
        return;
      case 'cmd_billing':
        navigate('/billing');
        return;
      case 'cmd_effort': {
        const order: Array<'xhigh' | 'high' | 'balanced'> = [
          'xhigh',
          'high',
          'balanced',
        ];
        const next = order[(order.indexOf(currentEffort) + 1) % order.length];
        gscActions.updateSettings({ reasoningEffort: next });
        emitTactileToast(
          pickLang(language, {
            'zh-CN': `推理深度已切换为 ${next}`,
            'zh-TW': `推理深度已切換為 ${next}`,
            'en-US': `Reasoning effort set to ${next}`,
          }),
          'info'
        );
        requestAnimationFrame(() => inputRef.current?.focus());
        return;
      }
      case 'cmd_scope': {
        const next = scopeMode === 'team' ? 'personal' : 'team';
        setScopeMode(next);
        emitTactileToast(
          pickLang(language, {
            'zh-CN': `上下文视野已切至「${next === 'team' ? '团队' : '个人'}」`,
            'zh-TW': `上下文視野已切至「${next === 'team' ? '團隊' : '個人'}」`,
            'en-US': `Context scope set to ${next === 'team' ? 'Team' : 'Personal'}`,
          }),
          'info'
        );
        requestAnimationFrame(() => inputRef.current?.focus());
        return;
      }
      case 'cmd_model': {
        const order: ModelTierId[] = ['fast', 'heavy', 'max'];
        const next = order[(order.indexOf(activeTier) + 1) % order.length];
        gscActions.selectModelTier(next);
        const meta = getModelTierMeta(next, language);
        emitTactileToast(`Default · ${meta.label} (${meta.shortTag})`, 'info');
        requestAnimationFrame(() => inputRef.current?.focus());
        return;
      }
      case 'cmd_conflict': {
        setActiveHashMode({
          id: cmd.id,
          command: cmd.command,
          label: cmd.label,
        });
        if (!mentions.some((m) => m.id === 'comp_gamma')) {
          setMentions((prev) => [
            ...prev,
            {
              id: 'comp_gamma',
              label: pickLang(language, {
                'zh-CN': 'Gamma（跨视角对照质询）',
                'zh-TW': 'Gamma（跨視角對照質詢）',
                'en-US': 'Gamma (Counter-Perspective)',
              }),
              kind: 'companion',
            },
          ]);
        }
        if (!input.trim()) {
          setInput(
            pickLang(language, {
              'zh-CN': `使用 @Gamma 对照检查${selectedCluster ? `「${selectedCluster.name}」` : '当前上下文'}中是否存在互斥论据或过早收敛风险`,
              'zh-TW': `使用 @Gamma 對照檢查${selectedCluster ? `「${selectedCluster.name}」` : '當前上下文'}中是否存在互斥論據或過早收斂風險`,
              'en-US': `Use @Gamma to contrast ${selectedCluster ? selectedCluster.name : 'current context'} for conflicting evidence or premature convergence`,
            })
          );
        }
        requestAnimationFrame(() => inputRef.current?.focus());
        return;
      }
      case 'cmd_portrait': {
        setScopeMode('personal');
        setActiveHashMode({
          id: cmd.id,
          command: cmd.command,
          label: cmd.label,
        });
        if (!input.trim()) {
          setInput(
            pickLang(language, {
              'zh-CN': `梳理我在${selectedCluster ? `「${selectedCluster.name}」` : '近期项目'}上的 Personal Model 演化并生成画像提案`,
              'zh-TW': `梳理我在${selectedCluster ? `「${selectedCluster.name}」` : '近期專案'}上的 Personal Model 演化並生成畫像提案`,
              'en-US': `Trace my Personal Model evolution across ${selectedCluster ? selectedCluster.name : 'recent projects'} and draft a proposal`,
            })
          );
        }
        requestAnimationFrame(() => inputRef.current?.focus());
        return;
      }
      case 'cmd_handoff': {
        setActiveHashMode({
          id: cmd.id,
          command: cmd.command,
          label: cmd.label,
        });
        if (!input.trim()) {
          setInput(
            pickLang(language, {
              'zh-CN': `打包${selectedCluster ? `「${selectedCluster.name}」` : '当前项目'}核心取舍、BOM 边界与待补齐阻塞，生成外部 Agent 交接简报`,
              'zh-TW': `打包${selectedCluster ? `「${selectedCluster.name}」` : '當前專案'}核心取捨、BOM 邊界與待補齊阻塞，生成外部 Agent 交接簡報`,
              'en-US': `Bundle trade-offs, BOM bounds, and blockers in ${selectedCluster ? selectedCluster.name : 'current project'} for external Agent handoff`,
            })
          );
        }
        requestAnimationFrame(() => inputRef.current?.focus());
        return;
      }
      case 'cmd_rules': {
        setActiveHashMode({
          id: cmd.id,
          command: cmd.command,
          label: cmd.label,
        });
        if (!input.trim()) {
          setInput(
            pickLang(language, {
              'zh-CN': `为${selectedCluster ? `「${selectedCluster.name}」` : '工作区'}制定两条防幻觉写回红线，约束未裁决提案不可被下游读取`,
              'zh-TW': `為${selectedCluster ? `「${selectedCluster.name}」` : '工作區'}制定兩條防幻覺寫回紅線，約束未裁決提案不可被下游讀取`,
              'en-US': `Draft two anti-hallucination writeback guardrails for ${selectedCluster ? selectedCluster.name : 'workspace'} so pending proposals stay isolated`,
            })
          );
        }
        requestAnimationFrame(() => inputRef.current?.focus());
        return;
      }
      case 'cmd_style': {
        const targetCl = selectedCluster ?? store.clusters[0];
        if (targetCl && !selectedClusterId) {
          setSelectedClusterId(targetCl.id);
        }
        setActiveHashMode({
          id: cmd.id,
          command: cmd.command,
          label: cmd.label,
        });
        if (!input.trim()) {
          setInput(
            pickLang(language, {
              'zh-CN': `将「${targetCl?.name ?? '当前 Cluster'}」主页信息编排设为高管简报视觉风格`,
              'zh-TW': `將「${targetCl?.name ?? '當前 Cluster'}」主頁資訊編排設為高管簡報視覺風格`,
              'en-US': `Set "${targetCl?.name ?? 'this Cluster'}" overview layout to Executive Brief visual style`,
            })
          );
        }
        requestAnimationFrame(() => inputRef.current?.focus());
        return;
      }
      default:
        return;
    }
  };

  const canSubmit = Boolean(
    input.trim() || mentions.length > 0 || activeHashMode
  );

  const handleSubmit = () => {
    const rawText = input.trim();
    const modePromptPrefix = activeHashMode
      ? activeHashMode.id === 'cmd_conflict'
        ? '【对比冲突】'
        : activeHashMode.id === 'cmd_portrait'
        ? '【Personal Model 画像演化】'
        : activeHashMode.id === 'cmd_handoff'
        ? '【生成交接 Context Passport】'
        : activeHashMode.id === 'cmd_rules'
        ? '【制定防幻觉写回红线规则】'
        : activeHashMode.id === 'cmd_style'
        ? '【主页视觉排版】'
        : ''
      : '';
    const finalPrompt =
      rawText || modePromptPrefix
        ? `${modePromptPrefix && !rawText.includes(modePromptPrefix.slice(1, 3)) ? `${modePromptPrefix} ` : ''}${rawText}`.trim()
        : '';

    if (!finalPrompt && mentions.length === 0) return;
    const chatId = gscActions.startChatFromPrompt(
      finalPrompt,
      selectedClusterId,
      mentions
    );
    setInput('');
    setMentions([]);
    setActiveHashMode(null);
    navigate(`/chat/${chatId}`);
  };

  const handleQuickCreateCluster = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClusterName.trim()) return;
    /* FI-2e：createCluster 已落库；失败时返回 null（错误已进 lastDataError），这里不再假装成功 */
    const created = await gscActions.createCluster(newClusterName, newClusterDef, {
      withTemplateQuestions: newClusterTpl !== 'blank',
      templateId: newClusterTpl,
    });
    if (!created) return;
    setCreateClusterOpen(false);
    setNewClusterName('');
    setNewClusterDef('');
    emitTactileToast(
      pickLang(language, {
        'zh-CN': `已创建 Cluster「${created.name}」`,
        'zh-TW': `已建立 Cluster「${created.name}」`,
        'en-US': `Created Cluster "${created.name}"`,
      }),
      'success'
    );
    navigate(`/clusters/${created.id}`);
  };

  const launchCaseDemo = (preset: StartCasePreset) => {
    const chatId = gscActions.startChatFromPrompt(
      preset.prompt,
      preset.clusterId,
      preset.mentions
    );
    navigate(`/chat/${chatId}`);
  };

  const activePresetGroup = useMemo(() => {
    if (activeCard === 'execute') {
      return {
        label: pickLang(language, { 'zh-CN': '执行', 'zh-TW': '執行', 'en-US': 'Execute' }),
        subtitle: pickLang(language, {
          'zh-CN': '选择一个场景模板，立即展开编排与决策对话',
          'zh-TW': '選擇一個場景範本，立即展開編排與決策對話',
          'en-US': 'Pick a scenario template to jump straight into an orchestrated conversation',
        }),
        presets: getExecuteCasePresets(language),
      };
    }
    if (activeCard === 'explore') {
      return {
        label: pickLang(language, { 'zh-CN': '探索', 'zh-TW': '探索', 'en-US': 'Explore' }),
        subtitle: pickLang(language, {
          'zh-CN': '围绕你的 Personal Model 轨迹发起演化检索与校验',
          'zh-TW': '圍繞你的 Personal Model 軌跡發起演化檢索與校驗',
          'en-US': 'Explore your Personal Model trajectory and cross-check assumptions',
        }),
        presets: getExploreCasePresets(language),
      };
    }
    if (activeCard === 'handoff') {
      return {
        label: pickLang(language, { 'zh-CN': '交接', 'zh-TW': '交接', 'en-US': 'Handoff' }),
        subtitle: pickLang(language, {
          'zh-CN': '打包项目取舍或延续既有上下文编排',
          'zh-TW': '打包專案取捨或延續既有上下文編排',
          'en-US': 'Bundle project trade-offs or resume existing context orchestration',
        }),
        presets: getHandoffCasePresets(language),
      };
    }
    return null;
  }, [activeCard, language]);

  const fillPresetToComposer = (preset: StartCasePreset) => {
    setInput(preset.prompt);
    setMentions(preset.mentions);
    setActiveHashMode(null);
    if (preset.clusterId) {
      setSelectedClusterId(preset.clusterId);
    }
    setActiveCard(null);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  return (
    <div className="gsc-page-enter relative flex min-h-full w-full flex-col items-center justify-center px-5 sm:px-8 py-8 lg:py-10">
      {/* Top-Right Monochrome Gray SVG Trigger for Demoted Recent Side Panel */}
      <div className="absolute right-5 top-4 sm:right-7 sm:top-5 z-20 flex items-center">
        <button
          type="button"
          onClick={() => setRecentOpen(true)}
          aria-expanded={recentOpen}
          aria-label={t.start.recentBtn}
          title={t.start.recentDrawerTitle}
          className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-secondary)] transition-colors cursor-pointer"
        >
          <Clock className="h-[18px] w-[18px]" strokeWidth={2} />
        </button>
      </div>

      <div className="w-full max-w-[820px] flex flex-col gap-6">
        {/* 1. Greeting Header */}
        <header className="space-y-1.5 px-0.5">
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] text-[var(--gsc-ink-primary)] leading-tight">
            {greetingText}
          </h1>
          <p className="text-[14px] sm:text-[15px] font-bold text-[var(--gsc-ink-primary)]/90 leading-relaxed">
            {t.start.subtitle}
          </p>
        </header>

        {/* 2. 3-Card Bento Grid (Execute / Explore / Handoff) */}
        <section
          aria-label={t.start.quickPromptsTitle}
          className="grid grid-cols-1 md:grid-cols-12 gap-4"
        >
          {/* Left Tall Card: 执行 */}
          <button
            type="button"
            onClick={() =>
              setActiveCard((prev) => (prev === 'execute' ? null : 'execute'))
            }
            aria-expanded={activeCard === 'execute'}
            className={`group relative md:col-span-6 md:row-span-2 flex flex-col justify-between rounded-[20px] border p-5 sm:p-6 text-left shadow-[var(--shadow-card)] transition-all duration-200 cursor-pointer min-h-[340px] ${
              activeCard === 'execute'
                ? 'border-[var(--cf-orange)]/70 bg-[var(--gsc-surface-elevated)] ring-1 ring-[var(--cf-orange)]/25'
                : 'border-[var(--gsc-border)] bg-[var(--gsc-surface)] hover:border-[var(--gsc-border-strong)] hover:-translate-y-0.5'
            }`}
          >
            <div>
              <h2 className="text-[22px] font-bold tracking-tight text-[var(--gsc-ink-primary)]">
                {pickLang(language, { 'zh-CN': '执行', 'zh-TW': '執行', 'en-US': 'Execute' })}
              </h2>
              <p className="mt-1.5 text-[13px] font-medium leading-[1.6] text-[var(--gsc-ink-secondary)] max-w-[260px]">
                {pickLang(language, {
                  'zh-CN': '创建新Cluster，或是更改规则？休息一会，然后我们开始头脑风暴吧！',
                  'zh-TW': '建立新 Cluster，或是更改規則？休息一會，然後我們開始頭腦風暴吧！',
                  'en-US': 'Spin up a new Cluster or refine co-governance rules and brainstorm together.',
                })}
              </p>
            </div>

            <div className="my-2 flex items-center justify-center flex-1">
              <MicroscopeIllustration
                isDark={isDark}
                className="w-full max-w-[204px] h-auto transition-transform duration-300 group-hover:scale-[1.03]"
              />
            </div>
          </button>

          {/* Right Top Card: Explore */}
          <button
            type="button"
            onClick={() =>
              setActiveCard((prev) => (prev === 'explore' ? null : 'explore'))
            }
            aria-expanded={activeCard === 'explore'}
            className={`group relative md:col-span-6 flex items-center justify-between gap-3 rounded-[20px] border p-5 sm:p-6 text-left shadow-[var(--shadow-card)] transition-all duration-200 cursor-pointer min-h-[162px] ${
              activeCard === 'explore'
                ? 'border-[var(--cf-orange)]/70 bg-[var(--gsc-surface-elevated)] ring-1 ring-[var(--cf-orange)]/25'
                : 'border-[var(--gsc-border)] bg-[var(--gsc-surface)] hover:border-[var(--gsc-border-strong)] hover:-translate-y-0.5'
            }`}
          >
            <div className="space-y-1.5 min-w-0 flex-1 self-start">
              <h2 className="text-[22px] font-bold tracking-tight text-[var(--gsc-ink-primary)]">
                {pickLang(language, { 'zh-CN': '探索', 'zh-TW': '探索', 'en-US': 'Explore' })}
              </h2>
              <p className="text-[13px] font-medium leading-[1.6] text-[var(--gsc-ink-secondary)]">
                {pickLang(language, {
                  'zh-CN': '探索你的画像，思维方式，和更多:3',
                  'zh-TW': '探索你的畫像，思維方式，和更多 :3',
                  'en-US': 'Inspect your Personal Model, reasoning patterns, and cross-view signals.',
                })}
              </p>
            </div>

            <div className="shrink-0 -mr-1">
              <CompassIllustration
                isDark={isDark}
                className="w-[116px] sm:w-[132px] h-auto transition-transform duration-300 group-hover:scale-[1.04]"
              />
            </div>
          </button>

          {/* Right Bottom Card: Handoff */}
          <button
            type="button"
            onClick={() =>
              setActiveCard((prev) => (prev === 'handoff' ? null : 'handoff'))
            }
            aria-expanded={activeCard === 'handoff'}
            className={`group relative md:col-span-6 flex items-center justify-between gap-3 rounded-[20px] border p-5 sm:p-6 text-left shadow-[var(--shadow-card)] transition-all duration-200 cursor-pointer min-h-[162px] ${
              activeCard === 'handoff'
                ? 'border-[var(--cf-orange)]/70 bg-[var(--gsc-surface-elevated)] ring-1 ring-[var(--cf-orange)]/25'
                : 'border-[var(--gsc-border)] bg-[var(--gsc-surface)] hover:border-[var(--gsc-border-strong)] hover:-translate-y-0.5'
            }`}
          >
            <div className="space-y-1.5 min-w-0 flex-1 self-start">
              <h2 className="text-[22px] font-bold tracking-tight text-[var(--gsc-ink-primary)]">
                {pickLang(language, { 'zh-CN': '交接', 'zh-TW': '交接', 'en-US': 'Handoff' })}
              </h2>
              <p className="text-[13px] font-medium leading-[1.6] text-[var(--gsc-ink-secondary)]">
                {pickLang(language, {
                  'zh-CN': '继续您的工作，并优化GSC的内容编排',
                  'zh-TW': '繼續您的工作，並優化 GSC 的內容編排',
                  'en-US': 'Resume existing work and refine Context Passports for seamless handoffs.',
                })}
              </p>
            </div>

            <div className="shrink-0 -mr-1">
              <HandoffTrayIllustration
                isDark={isDark}
                className="w-[116px] sm:w-[132px] h-auto transition-transform duration-300 group-hover:scale-[1.04]"
              />
            </div>
          </button>
        </section>

        {/* Contextual Case Templates Drawer (shown only after clicking a card) */}
        {activePresetGroup && (
          <section
            aria-label={`${activePresetGroup.label}`}
            className="gsc-row-drop-in rounded-[18px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-4 sm:p-5 shadow-[var(--shadow-card)] space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[14px] font-bold text-[var(--gsc-ink-primary)]">
                  {activePresetGroup.label} · {t.start.quickPromptsTitle}
                </h3>
                <p className="text-[12px] text-[var(--gsc-ink-secondary)] mt-0.5">
                  {activePresetGroup.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveCard(null)}
                className="rounded-[8px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer shrink-0"
                aria-label={t.common.close}
              >
                <X className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {activePresetGroup.presets.map((preset) => (
                <div
                  key={preset.id}
                  className="group/item flex items-center justify-between gap-3 rounded-[12px] border border-[var(--gsc-border)]/80 bg-[var(--gsc-surface-muted)]/40 hover:bg-[var(--gsc-surface-muted)] hover:border-[var(--gsc-border-strong)] px-3.5 py-2.5 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => launchCaseDemo(preset)}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <div className="text-[13px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                      {preset.title}
                    </div>
                    <div className="text-[11.5px] text-[var(--gsc-ink-muted)] truncate mt-0.5">
                      {preset.prompt}
                    </div>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => fillPresetToComposer(preset)}
                      className="rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] hover:border-[var(--gsc-border-strong)] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {pickLang(language, { 'zh-CN': '填入', 'zh-TW': '填入', 'en-US': 'Fill' })}
                    </button>
                    <button
                      type="button"
                      onClick={() => launchCaseDemo(preset)}
                      className="inline-flex items-center gap-1 rounded-[7px] bg-[var(--gsc-ink-primary)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--gsc-canvas)] hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                    >
                      <span>
                        {pickLang(language, {
                          'zh-CN': '开始对话',
                          'zh-TW': '開始對話',
                          'en-US': 'Start Chat',
                        })}
                      </span>
                      <ArrowUpRight className="h-3 w-3" strokeWidth={2.2} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 3. Two-Tier Matte Composer Dock */}
        <section
          aria-label={t.start.composerPlaceholder}
          className="mt-1 rounded-[20px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/85 p-2 shadow-[var(--shadow-card)]"
        >
          {/* Top Scope & Cluster Selector Strip */}
          <div className="flex items-center gap-4 px-3 pt-1 pb-2 text-[12px] font-bold text-[var(--gsc-ink-secondary)]">
            <button
              type="button"
              onClick={() =>
                setScopeMode((prev) => (prev === 'team' ? 'personal' : 'team'))
              }
              className="inline-flex items-center gap-1.5 rounded-[7px] px-1.5 py-0.5 hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-colors"
              title={pickLang(language, {
                'zh-CN': '切换协作可见范围（团队 / 个人）',
                'zh-TW': '切換協作可見範圍（團隊 / 個人）',
                'en-US': 'Toggle collaboration visibility (Team / Personal)',
              })}
            >
              {scopeMode === 'team' ? (
                <Cloud
                  className="h-3.5 w-3.5 text-[var(--gsc-ink-secondary)]"
                  strokeWidth={2.2}
                />
              ) : (
                <User
                  className="h-3.5 w-3.5 text-[var(--cf-orange)]"
                  strokeWidth={2.2}
                />
              )}
              <span>
                {scopeMode === 'team'
                  ? pickLang(language, { 'zh-CN': '团队', 'zh-TW': '團隊', 'en-US': 'Team' })
                  : pickLang(language, { 'zh-CN': '个人', 'zh-TW': '個人', 'en-US': 'Personal' })}
              </span>
            </button>

            <div className="relative" ref={clusterMenuRef}>
              <button
                type="button"
                onClick={() => setClusterMenuOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-[7px] px-1.5 py-0.5 cursor-pointer transition-colors ${
                  selectedCluster
                    ? 'text-[var(--gsc-ink-primary)]'
                    : 'hover:text-[var(--gsc-ink-primary)]'
                }`}
                aria-expanded={clusterMenuOpen}
                title={t.chat.contextScopeLabel}
              >
                {selectedCluster ? (
                  <ClusterSymbol symbol={selectedCluster.symbol} size={13} />
                ) : (
                  <Archive
                    className="h-3.5 w-3.5 text-[var(--gsc-ink-secondary)]"
                    strokeWidth={2.2}
                  />
                )}
                <span className="truncate max-w-[180px]">
                  {selectedCluster
                    ? selectedCluster.name
                    : pickLang(language, {
                        'zh-CN': '选择 Cluster',
                        'zh-TW': '選擇 Cluster',
                        'en-US': 'Select Cluster',
                      })}
                </span>
              </button>

              {clusterMenuOpen && (
                <div
                  className="cf-card absolute left-0 bottom-full mb-2 z-50 w-[240px] py-1.5"
                  style={{ boxShadow: 'var(--shadow-overlay)' }}
                >
                  <div className="px-3 py-1 text-[11px] font-bold text-[var(--gsc-ink-muted)]">
                    {t.chat.contextScopeLabel}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedClusterId(undefined);
                      setClusterMenuOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[12.5px] cursor-pointer hover:bg-[var(--gsc-surface-muted)] ${
                      !selectedClusterId
                        ? 'font-bold text-[var(--gsc-ink-primary)]'
                        : 'text-[var(--gsc-ink-secondary)]'
                    }`}
                  >
                    <span>{t.chat.allClustersScope}</span>
                    {!selectedClusterId && (
                      <Check
                        className="h-3.5 w-3.5 text-[var(--cf-orange)]"
                        strokeWidth={2.2}
                      />
                    )}
                  </button>
                  <div className="max-h-52 overflow-y-auto">
                    {store.clusters.map((c) => {
                      const active = c.id === selectedClusterId;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setSelectedClusterId(c.id);
                            setClusterMenuOpen(false);
                          }}
                          className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[12.5px] cursor-pointer hover:bg-[var(--gsc-surface-muted)] ${
                            active
                              ? 'font-bold text-[var(--gsc-ink-primary)] bg-[var(--gsc-surface-muted)]/60'
                              : 'text-[var(--gsc-ink-secondary)]'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <ClusterSymbol symbol={c.symbol} size={14} />
                            <span className="truncate">{c.name}</span>
                          </span>
                          {active && (
                            <Check
                              className="h-3.5 w-3.5 text-[var(--cf-orange)] shrink-0"
                              strokeWidth={2.2}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Inner Recessed Composer Input Well */}
          <MentionInputBar
            value={input}
            onChange={setInput}
            mentions={mentions}
            onMentionsChange={setMentions}
            onSubmit={handleSubmit}
            preferredClusterId={selectedClusterId}
            inputRef={inputRef}
            variant="dock"
            formClassName="rounded-[15px] border border-[var(--gsc-border)] bg-[var(--gsc-canvas)]/75 px-4 pt-3.5 pb-2.5 space-y-3 focus-within:border-[var(--gsc-border-strong)] transition-colors"
            inputClassName="h-9 text-[13.5px]"
            ariaLabel={t.start.composerPlaceholder}
            placeholder={t.start.composerPlaceholder}
            hashCommands={startHashCommands}
            onSelectHashCommand={handleSelectHashCommand}
            activeHashMode={activeHashMode}
            onClearHashMode={() => setActiveHashMode(null)}
            dockFooterLeftSlot={
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => gscActions.openAddMaterialModal(selectedClusterId)}
                  className="gsc-machined-keycap flex h-[34px] w-[34px] items-center justify-center rounded-[10px] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer shrink-0"
                  title={t.nav.addMaterial}
                  aria-label={t.nav.addMaterial}
                >
                  <Plus className="h-4 w-4" strokeWidth={2.2} />
                </button>

                {/* Direct 1-click Inline Model Tier Switcher (Fast / Heavy / MAX) */}
                <InlineTierSwitcher />
              </div>
            }
            submitSlot={
              <button
                type="submit"
                disabled={!canSubmit}
                aria-label={t.start.sendBtn}
                className={`cf-keycap inline-flex h-[34px] w-[34px] items-center justify-center rounded-full transition-all duration-150 cursor-pointer disabled:cursor-not-allowed ${
                  canSubmit
                    ? 'bg-[var(--gsc-ink-primary)] text-[var(--gsc-canvas)] hover:opacity-90 shadow-[var(--shadow-btn-secondary)]'
                    : 'bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-muted)] opacity-75'
                }`}
              >
                <ArrowUp className="h-4 w-4" strokeWidth={2.3} />
              </button>
            }
          />
        </section>
      </div>

      <StartRecentDrawer
        open={recentOpen}
        onClose={() => setRecentOpen(false)}
      />

      {/* Quick Create Cluster Modal */}
      {createClusterOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setCreateClusterOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={t.library.newClusterBtn}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleQuickCreateCluster}
            className="w-full max-w-[460px] rounded-[18px] border border-[var(--gsc-border-strong)] bg-[var(--gsc-surface)] dark:bg-[var(--gsc-canvas)] p-6 space-y-4 shadow-[var(--shadow-overlay)]"
          >
            <div className="flex items-center justify-between border-b border-[var(--gsc-border-subtle)] pb-3">
              <div>
                <h2 className="text-[16px] font-bold text-[var(--gsc-ink-primary)]">
                  {t.library.newClusterBtn}
                </h2>
                <p className="text-[12px] text-[var(--gsc-ink-muted)] mt-0.5">
                  {pickLang(language, {
                    'zh-CN': '创建后自动建立问题骨架并进入独立上下文边界。',
                    'zh-TW': '建立後自動建立問題骨架並進入獨立上下文邊界。',
                    'en-US': 'Scaffolds capability questions and creates an isolated context boundary.',
                  })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateClusterOpen(false)}
                className="rounded-[8px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] cursor-pointer"
                aria-label={t.common.close}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-[12.5px]">
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--gsc-ink-secondary)]">
                  {pickLang(language, {
                    'zh-CN': 'Cluster 名称 *',
                    'zh-TW': 'Cluster 名稱 *',
                    'en-US': 'Cluster Name *',
                  })}
                </span>
                <input
                  type="text"
                  required
                  autoFocus
                  value={newClusterName}
                  onChange={(e) => setNewClusterName(e.target.value)}
                  placeholder={pickLang(language, {
                    'zh-CN': '例如：Q1 线下体验店选址研究',
                    'zh-TW': '例如：Q1 線下體驗店選址研究',
                    'en-US': 'e.g., Q1 Retail Store Site Research',
                  })}
                  className="h-9 w-full rounded-[9px] border border-[var(--gsc-border)] bg-[var(--gsc-canvas)] px-3 text-[13px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-[var(--gsc-ink-secondary)]">
                  {pickLang(language, {
                    'zh-CN': '一句核心定位',
                    'zh-TW': '一句核心定位',
                    'en-US': 'Core Scope Definition',
                  })}
                </span>
                <input
                  type="text"
                  value={newClusterDef}
                  onChange={(e) => setNewClusterDef(e.target.value)}
                  placeholder={pickLang(language, {
                    'zh-CN': '说明这个项目要回答什么问题或产出的决策…',
                    'zh-TW': '說明這個專案要回答什麼問題或產出的決策…',
                    'en-US': 'Describe the core question or decision this Cluster anchors…',
                  })}
                  className="h-9 w-full rounded-[9px] border border-[var(--gsc-border)] bg-[var(--gsc-canvas)] px-3 text-[13px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
                />
              </label>

              <div className="space-y-1.5">
                <span className="block font-semibold text-[var(--gsc-ink-secondary)]">
                  {pickLang(language, {
                    'zh-CN': '骨架模板',
                    'zh-TW': '骨架範本',
                    'en-US': 'Scaffold Template',
                  })}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    {
                      id: 'research' as ClusterTemplateId,
                      label: pickLang(language, { 'zh-CN': '产品调研', 'zh-TW': '產品調研', 'en-US': 'Product Research' }),
                    },
                    {
                      id: 'takeover' as ClusterTemplateId,
                      label: pickLang(language, { 'zh-CN': '接手既有工作', 'zh-TW': '接手既有工作', 'en-US': 'Work Takeover' }),
                    },
                    {
                      id: 'handoff' as ClusterTemplateId,
                      label: pickLang(language, { 'zh-CN': 'Agent 交接包', 'zh-TW': 'Agent 交接包', 'en-US': 'Agent Handoff' }),
                    },
                    {
                      id: 'contrast' as ClusterTemplateId,
                      label: pickLang(language, { 'zh-CN': '分歧对照', 'zh-TW': '分歧對照', 'en-US': 'Contrast Audit' }),
                    },
                    {
                      id: 'blank' as ClusterTemplateId,
                      label: pickLang(language, { 'zh-CN': '空白', 'zh-TW': '空白', 'en-US': 'Blank' }),
                    },
                  ].map((tpl) => {
                    const active = newClusterTpl === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setNewClusterTpl(tpl.id)}
                        className={`h-7 rounded-[7px] border px-2.5 text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'border-[var(--cf-orange)] bg-[var(--cf-orange-soft)] text-[var(--gsc-ink-primary)]'
                            : 'border-[var(--gsc-border)] bg-[var(--gsc-canvas)] text-[var(--gsc-ink-secondary)]'
                        }`}
                      >
                        {tpl.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[var(--gsc-border-subtle)] pt-3">
              <ActionButton
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setCreateClusterOpen(false)}
              >
                {t.common.cancel}
              </ActionButton>
              <ActionButton type="submit" size="sm" variant="cf-primary">
                {t.common.create}
              </ActionButton>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
