import React from 'react';
import {
  Bell,
  BookOpen,
  Compass,
  FileText,
  FolderPlus,
  GitBranch,
  Layers,
  MessageSquare,
  Plus,
  Sparkles,
} from 'lucide-react';
import { ClusterSymbol } from '../ui/TypeIcon';
import { pickLang, useI18n } from '../../i18n/locale';
import type { AppLanguage, Cluster, Item, Proposal, User } from '../../types/gsc';
import { formatRelativeTime } from '../../utils/time';

interface ClusterBentoWallProps {
  clusters: Cluster[];
  items: Item[];
  proposals: Proposal[];
  users: User[];
  isDark: boolean;
  isFiltered: boolean;
  onSelectCluster: (clusterId: string) => void;
  onCreateCluster: () => void;
}

const BENTO_THEMES = [
  // 0: Lavender Iris (Customization tall hero)
  {
    bgLight: '#C9BCEE',
    bgDark: '#2D2542',
    borderDark: 'rgba(196, 181, 253, 0.2)',
    titleLight: '#18181B',
    descLight: '#27272A',
    accentColor: '#6D28D9',
  },
  // 1: Rose Blossom (Scheduling wide top-right)
  {
    bgLight: '#F48EA7',
    bgDark: '#42212D',
    borderDark: 'rgba(251, 166, 189, 0.2)',
    titleLight: '#18181B',
    descLight: '#27272A',
    accentColor: '#BE185D',
  },
  // 2: Matcha Sage (Wallet compact square)
  {
    bgLight: '#CFE396',
    bgDark: '#24311E',
    borderDark: 'rgba(190, 227, 130, 0.2)',
    titleLight: '#18181B',
    descLight: '#27272A',
    accentColor: '#3F6212',
  },
  // 3: Sunlit Butter (Inbox compact square)
  {
    bgLight: '#FCE16B',
    bgDark: '#3A3116',
    borderDark: 'rgba(253, 224, 71, 0.2)',
    titleLight: '#18181B',
    descLight: '#27272A',
    accentColor: '#A16207',
  },
  // 4: Warm Apricot (Send Gifts wide bottom-left)
  {
    bgLight: '#F8AF76',
    bgDark: '#3D281A',
    borderDark: 'rgba(251, 182, 127, 0.2)',
    titleLight: '#18181B',
    descLight: '#27272A',
    accentColor: '#C2410C',
  },
  // 5: Powder Sky (Reminders compact bottom-right)
  {
    bgLight: '#B7CBD8',
    bgDark: '#1E2C36',
    borderDark: 'rgba(165, 200, 224, 0.2)',
    titleLight: '#18181B',
    descLight: '#27272A',
    accentColor: '#0369A1',
  },
] as const;

function getCollageSourceTiles(language: AppLanguage) {
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) => pickLang(language, m);
  return [
    { label: 'Notion', bg: '#1D4ED8', fg: '#FFFFFF', sub: L({ 'zh-CN': '文档库', 'zh-TW': '文件庫', 'en-US': 'Docs' }) },
    { label: L({ 'zh-CN': '飞书纪要', 'zh-TW': '飛書紀要', 'en-US': 'Feishu Notes' }), bg: '#0284C7', fg: '#FFFFFF', sub: L({ 'zh-CN': '会议流', 'zh-TW': '會議流', 'en-US': 'Meetings' }) },
    { label: 'Markdown', bg: '#10B981', fg: '#FFFFFF', sub: L({ 'zh-CN': '研究笔记', 'zh-TW': '研究筆記', 'en-US': 'Notes' }) },
    { label: L({ 'zh-CN': 'PDF 报告', 'zh-TW': 'PDF 報告', 'en-US': 'PDF Report' }), bg: '#F4F4F5', fg: '#18181B', sub: L({ 'zh-CN': '实证文件', 'zh-TW': '實證文件', 'en-US': 'Evidence' }) },
    { label: 'GitHub', bg: '#18181B', fg: '#FFFFFF', sub: 'RFC' },
    { label: L({ 'zh-CN': 'CSV 测算', 'zh-TW': 'CSV 測算', 'en-US': 'CSV Model' }), bg: '#FB7185', fg: '#FFFFFF', sub: 'BOM' },
    { label: L({ 'zh-CN': 'MCP 接入', 'zh-TW': 'MCP 接入', 'en-US': 'MCP Bridge' }), bg: '#4F46E5', fg: '#FFFFFF', sub: 'Agent' },
    { label: L({ 'zh-CN': '网页剪藏', 'zh-TW': '網頁剪藏', 'en-US': 'Web Clip' }), bg: '#FFFFFF', fg: '#18181B', sub: 'Clipper' },
    { label: L({ 'zh-CN': '能力问题', 'zh-TW': '能力問題', 'en-US': 'CQ Matrix' }), bg: '#DC2626', fg: '#FFFFFF', sub: 'CQ' },
  ];
}

export const ClusterBentoWall: React.FC<ClusterBentoWallProps> = ({
  clusters,
  items,
  proposals,
  users,
  isDark,
  isFiltered,
  onSelectCluster,
  onCreateCluster,
}) => {
  const { language } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) => pickLang(language, m);
  const collageSourceTiles = getCollageSourceTiles(language);
  const getClusterItems = (cluster: Cluster) => {
    const idSet = new Set(cluster.itemIds);
    return items.filter((it) => idSet.has(it.id) || it.clusterIds.includes(cluster.id));
  };

  const getPendingCount = (clusterId: string) =>
    proposals.filter((p) => p.status === 'pending' && p.targetClusterId === clusterId);

  const getCoveragePct = (cluster: Cluster) => {
    if (cluster.questions.length === 0) return 0;
    const answered = cluster.questions.filter(
      (q) => q.supportingItemIds.length > 0
    ).length;
    return Math.round((answered / cluster.questions.length) * 100);
  };

  const renderSlotVisual = (slotIdx: number, cluster: Cluster) => {
    const clusterItems = getClusterItems(cluster);
    const pendingList = getPendingCount(cluster.id);
    const covPct = getCoveragePct(cluster);
    const cardSurface = isDark
      ? 'bg-[#18181B] text-[#F4F4F5] border border-white/10'
      : 'bg-white text-[#18181B] border border-black/5';

    switch (slotIdx % 6) {
      // Slot 0: Customization-style overlapping tilted cards + floating tool dock
      case 0: {
        const primaryItem = clusterItems[0];
        const secondaryItem = clusterItems[1];
        return (
          <div className="relative my-3 flex flex-col items-center justify-center py-2">
            <div className="relative h-[196px] w-full max-w-[268px] flex items-center justify-center">
              {/* Left Tilted Sheet */}
              <div
                className={`absolute left-3 top-3 w-[132px] h-[164px] rounded-[12px] p-3 flex flex-col justify-between shadow-[0_14px_28px_-10px_rgba(15,23,42,0.28)] -rotate-[7deg] transition-transform duration-300 group-hover:-rotate-[9deg] group-hover:-translate-y-1 z-10 ${cardSurface}`}
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-[7px] bg-[#EDE9FE] text-[#5B21B6]">
                    <ClusterSymbol symbol={cluster.symbol} size={13} />
                  </span>
                  <span className="font-mono-tabular text-[10px] opacity-55">
                    {L({ 'zh-CN': `${clusterItems.length} 份`, 'zh-TW': `${clusterItems.length} 份`, 'en-US': `${clusterItems.length}` })}
                  </span>
                </div>
                <div className="space-y-1.5 my-auto pt-1">
                  <div className="text-[11px] font-bold leading-snug line-clamp-3">
                    {primaryItem?.title ?? cluster.name}
                  </div>
                  <div className="h-[2px] w-8 rounded-full bg-[#8B5CF6]/45" />
                  <div className="text-[9.5px] opacity-65 line-clamp-2 leading-tight">
                    {primaryItem?.domain ?? L({ 'zh-CN': '核心证据', 'zh-TW': '核心證據', 'en-US': 'Core Evidence' })}
                  </div>
                </div>
                <div className="flex items-center justify-between text-[9px] opacity-50 pt-1 border-t border-current/10">
                  <span>✦ ✦ ✦</span>
                  <span className="font-mono-tabular">{covPct}%</span>
                </div>
              </div>

              {/* Right Tilted Visual Accent Card */}
              <div className="absolute right-3 top-5 w-[130px] h-[160px] rounded-[12px] bg-[#2563EB] text-white p-3 flex flex-col justify-between shadow-[0_14px_28px_-10px_rgba(30,58,138,0.42)] rotate-[7deg] transition-transform duration-300 group-hover:rotate-[9deg] group-hover:-translate-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold text-white/80">
                    {L({ 'zh-CN': '结构视角', 'zh-TW': '結構視角', 'en-US': 'Structure View' })}
                  </span>
                  <Sparkles className="h-3.5 w-3.5 text-[#FDE047]" />
                </div>
                <div className="my-auto flex flex-col items-center justify-center gap-1.5 py-2">
                  <div className="w-11 h-11 rounded-[10px] bg-[#FDE047] text-[#18181B] flex items-center justify-center shadow-sm">
                    <Layers className="h-5 w-5" strokeWidth={2.2} />
                  </div>
                  <div className="text-[10px] font-bold text-center leading-tight line-clamp-2">
                    {secondaryItem?.domain ?? L({ 'zh-CN': '能力问答', 'zh-TW': '能力問答', 'en-US': 'Capability Q&A' })}
                  </div>
                </div>
                <div className="flex items-center justify-between text-[9.5px] font-mono-tabular text-white/85">
                  <span>{L({ 'zh-CN': `${cluster.questions.length} 问题`, 'zh-TW': `${cluster.questions.length} 問題`, 'en-US': `${cluster.questions.length} CQs` })}</span>
                  <span>{L({ 'zh-CN': `${pendingList.length} 待裁决`, 'zh-TW': `${pendingList.length} 待裁決`, 'en-US': `${pendingList.length} pending` })}</span>
                </div>
              </div>
            </div>

            {/* Floating Toolbar Strip */}
            <div
              className={`relative z-20 -mt-5 flex items-center justify-between gap-2.5 rounded-[14px] px-3.5 py-2 shadow-[0_14px_30px_-8px_rgba(15,23,42,0.24)] transition-transform duration-300 group-hover:-translate-y-0.5 ${cardSurface}`}
            >
              {[
                { icon: FileText, label: L({ 'zh-CN': '资料', 'zh-TW': '資料', 'en-US': 'Files' }), color: '#64748B' },
                { icon: BookOpen, label: L({ 'zh-CN': '概念', 'zh-TW': '概念', 'en-US': 'Concepts' }), color: '#E11D48' },
                { icon: Sparkles, label: L({ 'zh-CN': '提案', 'zh-TW': '提案', 'en-US': 'Proposals' }), color: '#4F46E5' },
                { icon: GitBranch, label: L({ 'zh-CN': '架构', 'zh-TW': '架構', 'en-US': 'Arch' }), color: '#2563EB' },
                { icon: Compass, label: L({ 'zh-CN': '简报', 'zh-TW': '簡報', 'en-US': 'Brief' }), color: '#059669' },
              ].map((tool) => {
                const Icon = tool.icon;
                return (
                  <div
                    key={tool.label}
                    className="flex flex-col items-center gap-0.5 px-1"
                  >
                    <Icon
                      className="h-3.5 w-3.5"
                      style={{ color: tool.color }}
                      strokeWidth={2.2}
                    />
                    <span className="text-[9px] font-medium opacity-70 whitespace-nowrap">
                      {tool.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        );
      }

      // Slot 1: Scheduling-style tilted stacked backdrop + crisp floating question/agenda card
      case 1: {
        const qList =
          cluster.questions.length > 0
            ? cluster.questions.slice(0, 3)
            : [
                {
                  id: 'fallback_1',
                  axis: L({ 'zh-CN': '信息', 'zh-TW': '資訊', 'en-US': 'Info' }),
                  prompt: L({ 'zh-CN': '导入首批材料以生成能力问题', 'zh-TW': '匯入首批材料以生成能力問題', 'en-US': 'Import initial materials to generate CQs' }),
                  supportingItemIds: [],
                },
                {
                  id: 'fallback_2',
                  axis: L({ 'zh-CN': '方向', 'zh-TW': '方向', 'en-US': 'Direction' }),
                  prompt: L({ 'zh-CN': '界定当前阶段核心取舍目标', 'zh-TW': '界定當前階段核心取捨目標', 'en-US': 'Define core stage trade-off goals' }),
                  supportingItemIds: [],
                },
              ];
        return (
          <div className="relative h-full min-h-[188px] flex items-center justify-end pr-1 sm:pr-3">
            {/* Tilted Patterned Backing Card */}
            <div className="hidden sm:flex absolute right-[138px] -top-2 w-[108px] h-[148px] rounded-[12px] bg-[#E11D48] border-[3px] border-white/90 shadow-lg -rotate-[12deg] flex-col justify-between p-2.5 text-white transition-transform duration-300 group-hover:-rotate-[15deg]">
              <div className="text-[9px] font-mono-tabular uppercase tracking-wider text-white/80">
                GSC Deck
              </div>
              <div className="text-[12px] font-serif font-bold leading-tight">
                {L({ 'zh-CN': `${cluster.itemIds.length} 份`, 'zh-TW': `${cluster.itemIds.length} 份`, 'en-US': `${cluster.itemIds.length} items` })}
                <br />
                {L({ 'zh-CN': '核心上下文', 'zh-TW': '核心上下文', 'en-US': 'Core context' })}
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/30 overflow-hidden">
                <div
                  className="h-full bg-[#FDE047]"
                  style={{ width: `${Math.max(20, covPct)}%` }}
                />
              </div>
            </div>

            {/* Foreground Floating Picker Card */}
            <div
              className={`relative z-10 w-[210px] sm:w-[228px] rounded-[16px] p-3.5 shadow-[0_18px_36px_-12px_rgba(15,23,42,0.28)] rotate-[4deg] transition-transform duration-300 group-hover:rotate-[2deg] group-hover:-translate-y-0.5 ${cardSurface}`}
            >
              <div className="text-[9.5px] font-semibold text-center opacity-55 mb-2">
                {L({ 'zh-CN': '工作台议程 · 能力问题', 'zh-TW': '工作台議程 · 能力問題', 'en-US': 'Agenda · Capability Qs' })}
              </div>
              <div className="space-y-1.5 text-[10.5px]">
                {qList.map((q, qIdx) => {
                  const isFocus = qIdx === 1 || qList.length === 1;
                  return (
                    <div
                      key={q.id}
                      className={`flex items-center justify-between gap-2 rounded-[7px] px-2 py-1 ${
                        isFocus
                          ? isDark
                            ? 'bg-white/10 font-bold'
                            : 'bg-black/[0.06] font-bold'
                          : 'opacity-55'
                      }`}
                    >
                      <span className="truncate">{q.prompt}</span>
                      <span className="font-mono-tabular text-[9px] shrink-0 opacity-75">
                        {q.axis}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div
                className={`mt-2.5 w-full rounded-[9px] py-1.5 text-center text-[10.5px] font-semibold ${
                  isDark
                    ? 'bg-[#F4F4F5] text-[#18181B]'
                    : 'bg-[#18181B] text-white'
                }`}
              >
                {pendingList.length > 0
                  ? L({
                      'zh-CN': `查看 ${pendingList.length} 条待裁决`,
                      'zh-TW': `查看 ${pendingList.length} 條待裁決`,
                      'en-US': `Review ${pendingList.length} pending`,
                    })
                  : L({
                      'zh-CN': '打开项目工作台',
                      'zh-TW': '打開專案工作台',
                      'en-US': 'Open Workspace',
                    })}
              </div>
            </div>
          </div>
        );
      }

      // Slot 2: Wallet-style fanned tabs + sleek dark obsidian summary card
      case 2: {
        return (
          <div className="relative pt-3 pb-2 flex flex-col items-center">
            {/* Fanned Colored Source Cards Behind */}
            <div className="relative w-full max-w-[238px] h-[116px] flex items-end justify-center">
              <div className="absolute top-0 left-5 right-5 h-10 rounded-t-[11px] bg-[#E11D48] -rotate-[4deg] shadow-sm transition-transform duration-300 group-hover:-translate-y-1" />
              <div className="absolute top-2 left-3 right-3 h-10 rounded-t-[11px] bg-[#0285FF] rotate-[2deg] shadow-sm transition-transform duration-300 group-hover:-translate-y-0.5" />
              <div className="absolute top-4 left-2 right-2 h-10 rounded-t-[11px] bg-[#F8FAFC] border border-black/10 shadow-sm" />

              {/* Dark Obsidian Foreground Card */}
              <div className="relative z-10 w-full rounded-[13px] bg-[#1E1E22] text-white p-3.5 shadow-[0_14px_28px_-10px_rgba(0,0,0,0.45)] border border-white/10">
                <div className="flex items-center justify-between text-[10px] text-white/65">
                  <span className="truncate">GSC Context Vault</span>
                  <ClusterSymbol symbol={cluster.symbol} size={13} />
                </div>
                <div className="mt-2.5 flex items-end justify-between gap-2">
                  <div className="font-mono-tabular text-[22px] font-bold leading-none tracking-tight">
                    {clusterItems.length}
                    <span className="ml-1 text-[11px] font-medium text-white/70">
                      {L({ 'zh-CN': '份材料', 'zh-TW': '份材料', 'en-US': 'materials' })}
                    </span>
                  </div>
                  <span className="rounded-full bg-white/12 px-2.5 py-0.5 text-[9.5px] font-semibold tracking-wide text-white/90">
                    {cluster.questions.length > 0
                      ? L({ 'zh-CN': `${covPct}% 覆盖`, 'zh-TW': `${covPct}% 覆蓋`, 'en-US': `${covPct}% cov` })
                      : L({ 'zh-CN': '待充实', 'zh-TW': '待充實', 'en-US': 'Empty' })}
                  </span>
                </div>
              </div>
            </div>
          </div>
        );
      }

      // Slot 3: Inbox-style white activity feed card at bottom
      case 3: {
        const previewItems = clusterItems.slice(0, 3);
        return (
          <div
            className={`mt-3 rounded-[14px] p-2.5 shadow-[0_12px_24px_-10px_rgba(15,23,42,0.18)] space-y-2 transition-transform duration-300 group-hover:-translate-y-0.5 ${cardSurface}`}
          >
            {previewItems.length > 0 ? (
              previewItems.map((it, idx) => {
                const author = users.find((u) => u.id === it.authorId);
                return (
                  <div
                    key={it.id}
                    className="flex items-center justify-between gap-2 text-[10.5px]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[9px] font-bold text-white"
                        style={{
                          backgroundColor:
                            author?.color ??
                            (idx === 0
                              ? '#65A30D'
                              : idx === 1
                              ? '#2563EB'
                              : '#E11D48'),
                        }}
                      >
                        {author?.initial ?? 'G'}
                      </span>
                      <div className="min-w-0">
                        <div className="font-semibold truncate leading-tight">
                          {it.title}
                        </div>
                        <div className="text-[9px] opacity-55 truncate">
                          {it.sourceName} · {formatRelativeTime(it.lastTouchedAt, language)}
                        </div>
                      </div>
                    </div>
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] bg-current/5 opacity-70">
                      {it.kind === 'conversation' ? (
                        <MessageSquare className="h-3 w-3" />
                      ) : (
                        <FileText className="h-3 w-3" />
                      )}
                    </span>
                  </div>
                );
              })
            ) : (
              <div className="py-3 text-center text-[11px] opacity-60">
                {L({
                  'zh-CN': '暂无材料 · 点击进入导入首批上下文',
                  'zh-TW': '暫無材料 · 點擊進入匯入首批上下文',
                  'en-US': 'No materials yet · Click to import initial context',
                })}
              </div>
            )}
          </div>
        );
      }

      // Slot 4: Send Gifts-style diagonal tilted grid of vibrant source/topic cards
      case 4: {
        const dynamicTiles = [
          ...clusterItems.slice(0, 4).map((it, i) => ({
            label: it.domain || it.sourceName,
            bg: collageSourceTiles[i % collageSourceTiles.length].bg,
            fg: collageSourceTiles[i % collageSourceTiles.length].fg,
            sub: it.sourceType,
          })),
          ...collageSourceTiles,
        ].slice(0, 9);

        return (
          <div className="relative h-[196px] sm:h-full w-full overflow-hidden">
            <div className="absolute -right-6 -top-4 -bottom-6 w-[310px] sm:w-[360px] grid grid-cols-3 gap-2.5 -rotate-[14deg] transition-transform duration-300 group-hover:-rotate-[12deg] group-hover:scale-[1.03]">
              {dynamicTiles.map((tile, idx) => (
                <div
                  key={`${tile.label}-${idx}`}
                  className="rounded-[10px] p-2.5 flex flex-col justify-between shadow-[0_8px_18px_-6px_rgba(15,23,42,0.26)] h-[64px]"
                  style={{ backgroundColor: tile.bg, color: tile.fg }}
                >
                  <span className="text-[8.5px] opacity-75 truncate">
                    {tile.sub}
                  </span>
                  <span className="text-[11px] font-bold tracking-tight truncate">
                    {tile.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        );
      }

      // Slot 5: Reminders-style bottom-peeking sleek device notification frame
      default: {
        const latestProposal = pendingList[0];
        const latestItem = clusterItems[0];
        return (
          <div className="relative mt-auto pt-3 flex justify-center overflow-hidden -mb-5">
            <div className="w-[88%] max-w-[240px] rounded-t-[22px] border-t-[4px] border-x-[4px] border-[#18181B] bg-[#0F172A] px-3 pt-2.5 pb-4 text-white shadow-xl transition-transform duration-300 group-hover:-translate-y-1">
              <div className="flex items-center justify-between text-[9px] font-mono-tabular text-white/80 mb-2">
                <span>9:41</span>
                <span className="h-2.5 w-12 rounded-full bg-black/80" />
                <span>GSC</span>
              </div>
              <div className="rounded-[11px] bg-white/95 text-[#18181B] p-2.5 shadow-sm flex items-start gap-2">
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] bg-[#18181B] text-white mt-0.5">
                  <Bell className="h-3 w-3" />
                </span>
                <div className="min-w-0">
                  <div className="text-[10px] font-bold leading-tight truncate">
                    {latestProposal
                      ? L({ 'zh-CN': '待裁决更新提示', 'zh-TW': '待裁決更新提示', 'en-US': 'Pending verdict alert' })
                      : L({ 'zh-CN': '上下文已同步', 'zh-TW': '上下文已同步', 'en-US': 'Context synced' })}
                  </div>
                  <div className="text-[9.5px] text-[#52525B] line-clamp-2 mt-0.5 leading-snug">
                    {latestProposal?.title ??
                      latestItem?.title ??
                      L({
                        'zh-CN': `${cluster.name} 已就绪，点击进入协作`,
                        'zh-TW': `${cluster.name} 已就緒，點擊進入協作`,
                        'en-US': `${cluster.name} is ready — click to collaborate`,
                      })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      }
    }
  };

  // Layout span calculator matching the 6-card Bento composition
  const getSlotSpanClass = (idx: number, totalShown: number) => {
    if (isFiltered && totalShown <= 2) {
      return 'md:col-span-6 min-h-[250px]';
    }
    const mod = idx % 6;
    if (mod === 0) return 'md:col-span-6 lg:col-span-4 lg:row-span-2 min-h-[456px]';
    if (mod === 1) return 'md:col-span-6 lg:col-span-8 min-h-[220px]';
    if (mod === 2) return 'md:col-span-3 lg:col-span-4 min-h-[220px]';
    if (mod === 3) return 'md:col-span-3 lg:col-span-4 min-h-[220px]';
    if (mod === 4) return 'md:col-span-6 lg:col-span-8 min-h-[220px]';
    return 'md:col-span-6 lg:col-span-4 min-h-[220px]';
  };

  const renderCreateBentoTile = (slotIdx: number) => {
    const theme = BENTO_THEMES[slotIdx % 6];
    const isSlot5 = slotIdx % 6 === 5;
    const spanClass = isSlot5
      ? 'md:col-span-6 lg:col-span-4 min-h-[220px]'
      : 'md:col-span-6 lg:col-span-4 min-h-[210px]';

    return (
      <button
        key="create-cluster-bento"
        type="button"
        onClick={onCreateCluster}
        style={{
          backgroundColor: isDark ? theme.bgDark : theme.bgLight,
          borderColor: isDark ? theme.borderDark : 'rgba(15, 23, 42, 0.06)',
        }}
        className={`group relative flex flex-col justify-between overflow-hidden rounded-[22px] border p-5 sm:p-6 text-left shadow-[0_8px_24px_-12px_rgba(15,23,42,0.14)] hover:-translate-y-1 hover:shadow-[0_18px_36px_-14px_rgba(15,23,42,0.22)] transition-all duration-200 cursor-pointer ${spanClass}`}
      >
        <div className="relative z-10 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <h2
              className="font-serif text-[22px] font-bold tracking-tight leading-tight"
              style={{ color: isDark ? '#F4F4F5' : theme.titleLight }}
            >
              {L({ 'zh-CN': '新建 Cluster', 'zh-TW': '新建 Cluster', 'en-US': 'New Cluster' })}
            </h2>
            <span
              className="inline-flex h-7 w-7 items-center justify-center rounded-full transition-transform duration-200 group-hover:scale-110"
              style={{
                backgroundColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(24,24,27,0.1)',
                color: isDark ? '#F4F4F5' : '#18181B',
              }}
            >
              <Plus className="h-4 w-4" strokeWidth={2.2} />
            </span>
          </div>
          <p
            className="text-[12.5px] font-medium leading-relaxed max-w-[230px]"
            style={{ color: isDark ? '#D4D4D8' : theme.descLight }}
          >
            {L({
              'zh-CN': '按场景模板 10 秒创建共享上下文空间，沉淀证据与决策边界',
              'zh-TW': '按場景範本 10 秒建立共享上下文空間，沉澱證據與決策邊界',
              'en-US': 'Create a shared context space in 10 seconds with scene templates, evidence & boundaries',
            })}
          </p>
        </div>

        {/* Bottom Device Reminder Preview (echoing slot 5 in reference) */}
        <div className="relative mt-auto pt-3 flex justify-center overflow-hidden -mb-6">
          <div className="w-[88%] max-w-[236px] rounded-t-[22px] border-t-[4px] border-x-[4px] border-[#18181B] bg-[#0F172A] px-3 pt-2.5 pb-5 text-white shadow-xl transition-transform duration-300 group-hover:-translate-y-1">
            <div className="flex items-center justify-between text-[9px] font-mono-tabular text-white/80 mb-2">
              <span>9:41</span>
              <span className="h-2.5 w-12 rounded-full bg-black/80" />
              <span>New</span>
            </div>
            <div className="rounded-[11px] bg-white/95 text-[#18181B] p-2.5 shadow-sm flex items-start gap-2">
              <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] bg-[var(--cf-orange)] text-white mt-0.5">
                <FolderPlus className="h-3 w-3" />
              </span>
              <div className="min-w-0">
                <div className="text-[10px] font-bold leading-tight">
                  {L({ 'zh-CN': '启动新 Cluster 工作台', 'zh-TW': '啟動新 Cluster 工作台', 'en-US': 'Launch new Cluster workspace' })}
                </div>
                <div className="text-[9.5px] text-[#52525B] line-clamp-1 mt-0.5">
                  {L({ 'zh-CN': '产品调研 · 交接包 · 分歧对照', 'zh-TW': '產品調研 · 交接包 · 分歧對照', 'en-US': 'Research · Handoff · Divergence' })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </button>
    );
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-6 lg:grid-cols-12 gap-4 sm:gap-5">
      {clusters.map((cluster, idx) => {
        const theme = BENTO_THEMES[idx % 6];
        const slotMod = idx % 6;
        const pendingCount = getPendingCount(cluster.id).length;
        const spanClass = getSlotSpanClass(idx, clusters.length + 1);
        const titleColor = isDark ? '#F4F4F5' : theme.titleLight;
        const descColor = isDark ? '#D4D4D8' : theme.descLight;

        const isHorizontalSplit =
          (slotMod === 1 || slotMod === 4) && !(isFiltered && clusters.length <= 2);

        return (
          <button
            key={cluster.id}
            type="button"
            onClick={() => onSelectCluster(cluster.id)}
            style={{
              backgroundColor: isDark ? theme.bgDark : theme.bgLight,
              borderColor: isDark ? theme.borderDark : 'rgba(15, 23, 42, 0.06)',
            }}
            className={`group relative overflow-hidden rounded-[22px] border p-5 sm:p-6 text-left shadow-[0_8px_24px_-12px_rgba(15,23,42,0.14)] hover:-translate-y-1 hover:shadow-[0_18px_36px_-14px_rgba(15,23,42,0.22)] transition-all duration-200 cursor-pointer flex ${
              isHorizontalSplit
                ? 'flex-col sm:flex-row sm:items-stretch justify-between gap-4'
                : 'flex-col justify-between'
            } ${spanClass}`}
          >
            {/* Slot 0 (Tall Lavender): Title Top, Visual Center, Description Bottom */}
            {slotMod === 0 && (
              <>
                <div className="relative z-10 flex items-start justify-between gap-2">
                  <h2
                    className="font-serif text-[23px] font-bold tracking-tight leading-tight"
                    style={{ color: titleColor }}
                  >
                    {cluster.name}
                  </h2>
                  <span
                    className="text-[11.5px] font-medium tabular-nums shrink-0 pt-1 opacity-75"
                    style={{ color: descColor }}
                  >
                    {L({ 'zh-CN': `${cluster.itemIds.length} 份`, 'zh-TW': `${cluster.itemIds.length} 份`, 'en-US': `${cluster.itemIds.length}` })}
                  </span>
                </div>

                <div className="relative z-10 w-full">
                  {renderSlotVisual(0, cluster)}
                </div>

                <div className="relative z-10 space-y-2">
                  <p
                    className="text-[13px] font-medium leading-[1.5] line-clamp-2"
                    style={{ color: descColor }}
                  >
                    {cluster.definition}
                  </p>
                  <div
                    className="flex items-center gap-2 text-[11.5px] font-medium tabular-nums opacity-80"
                    style={{ color: descColor }}
                  >
                    <span>{L({ 'zh-CN': `${cluster.members.length} 位成员`, 'zh-TW': `${cluster.members.length} 位成員`, 'en-US': `${cluster.members.length} members` })}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {pendingCount > 0
                        ? L({ 'zh-CN': `${pendingCount} 待裁决`, 'zh-TW': `${pendingCount} 待裁決`, 'en-US': `${pendingCount} pending` })
                        : formatRelativeTime(cluster.lastTouchedAt, language)}
                    </span>
                  </div>
                </div>
              </>
            )}

            {/* Slot 1 (Rose Wide) & Slot 4 (Apricot Wide): Left Text (Bottom-Aligned), Right Visual Stage */}
            {isHorizontalSplit && (
              <>
                <div className="relative z-10 flex flex-col justify-end sm:w-[44%] space-y-2 pb-0.5">
                  <h2
                    className="font-serif text-[23px] font-bold tracking-tight leading-tight"
                    style={{ color: titleColor }}
                  >
                    {cluster.name}
                  </h2>
                  <p
                    className="text-[12.5px] font-medium leading-[1.5] line-clamp-2"
                    style={{ color: descColor }}
                  >
                    {cluster.definition}
                  </p>
                  <div
                    className="flex items-center gap-2 text-[11.5px] font-medium tabular-nums opacity-80 pt-0.5"
                    style={{ color: descColor }}
                  >
                    <span>{L({ 'zh-CN': `${cluster.itemIds.length} 份材料`, 'zh-TW': `${cluster.itemIds.length} 份材料`, 'en-US': `${cluster.itemIds.length} items` })}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {pendingCount > 0
                        ? L({ 'zh-CN': `${pendingCount} 待裁决`, 'zh-TW': `${pendingCount} 待裁決`, 'en-US': `${pendingCount} pending` })
                        : L({ 'zh-CN': `${cluster.members.length} 成员`, 'zh-TW': `${cluster.members.length} 成員`, 'en-US': `${cluster.members.length} members` })}
                    </span>
                  </div>
                </div>

                <div className="relative z-10 sm:w-[56%] flex items-center justify-end">
                  {renderSlotVisual(slotMod, cluster)}
                </div>
              </>
            )}

            {/* Slot 2 (Matcha Wallet): Visual Top, Title + Desc Bottom */}
            {slotMod === 2 && !isHorizontalSplit && (
              <>
                <div className="relative z-10 w-full">
                  {renderSlotVisual(2, cluster)}
                </div>
                <div className="relative z-10 space-y-1 pt-2">
                  <h2
                    className="font-serif text-[21px] font-bold tracking-tight leading-tight truncate"
                    style={{ color: titleColor }}
                  >
                    {cluster.name}
                  </h2>
                  <p
                    className="text-[12px] font-medium leading-[1.45] line-clamp-2"
                    style={{ color: descColor }}
                  >
                    {cluster.definition}
                  </p>
                </div>
              </>
            )}

            {/* Slot 3 (Butter Inbox) & Slot 5 (Sky Reminders) & Fallback Compact: Title Top, Visual Bottom */}
            {(slotMod === 3 || slotMod === 5 || (!isHorizontalSplit && (slotMod === 1 || slotMod === 4))) && (
              <>
                <div className="relative z-10 space-y-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2
                      className="font-serif text-[21px] font-bold tracking-tight leading-tight truncate"
                      style={{ color: titleColor }}
                    >
                      {cluster.name}
                    </h2>
                    {pendingCount > 0 && (
                      <span
                        className="text-[11px] font-semibold tabular-nums shrink-0 opacity-85"
                        style={{ color: descColor }}
                      >
                        {L({ 'zh-CN': `${pendingCount} 待确认`, 'zh-TW': `${pendingCount} 待確認`, 'en-US': `${pendingCount} pending` })}
                      </span>
                    )}
                  </div>
                  <p
                    className="text-[12px] font-medium leading-[1.45] line-clamp-2"
                    style={{ color: descColor }}
                  >
                    {cluster.definition}
                  </p>
                </div>

                <div className="relative z-10 w-full">
                  {renderSlotVisual(slotMod, cluster)}
                </div>
              </>
            )}
          </button>
        );
      })}

      {/* Append Create Cluster Bento Card (sits naturally in Slot 5 when 5 clusters exist!) */}
      {renderCreateBentoTile(clusters.length)}
    </div>
  );
};
