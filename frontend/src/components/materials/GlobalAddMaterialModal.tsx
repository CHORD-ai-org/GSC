import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCheck,
  Cloud,
  Copy,
  Eye,
  FileCode2,
  FileSpreadsheet,
  FileText,
  FileUp,
  GitBranch,
  Globe,
  Image as ImageIcon,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { pickLang, useI18n, type AppLanguage } from '../../i18n/locale';
import { navigate } from '../../router';
import { gscActions, useGscStore } from '../../store/store';
import type { Item, PipelinePresetId, Proposal } from '../../types/gsc';
import {
  classifyIntakeFile,
  formatBytes,
  getPipelinePreset,
  getPipelinePresets,
  readBrowserFileForIntake,
  runCanonicalPipeline,
  type IntakeTrack,
} from '../../utils/materialPipeline';
import { VerdictModal } from '../proposals/VerdictModal';
import {
  ActionButton,
  emitTactileToast,
  PendingMarker,
  useOverlayLifecycle,
} from '../ui/Primitives';

type IntakeMode = 'file' | 'paste' | 'url';
type VisualBackdrop = 'checker' | 'light' | 'dark';
type PipelinePreviewTab = 'canonical' | 'raw';

interface QueuedIntakeFile {
  localId: string;
  fileName: string;
  customTitle: string;
  mimeType: string;
  fileSizeBytes: number;
  previewDataUrl?: string;
  width?: number;
  height?: number;
  isSvg?: boolean;
  textContent: string;
  sourceUrl?: string;
  track: IntakeTrack;
  autoReason: string;
  pipelineId: PipelinePresetId;
}

interface CompletedBatchResult {
  cloudItems: Item[];
  pipelineResults: Array<{
    proposal: Proposal;
    ephemeralItem: Item;
    pipelineName: string;
  }>;
}

const SAMPLE_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" fill="none">
  <rect width="160" height="160" rx="28" fill="#09090B"/>
  <rect x="20" y="20" width="120" height="120" rx="18" stroke="#F6821F" stroke-width="4"/>
  <path d="M52 54H108V70H68V90H100V106H52V54Z" fill="#FFFFFF"/>
  <circle cx="104" cy="98" r="10" fill="#E35D94"/>
</svg>`;

const SAMPLE_INTERVIEW_MD = `# Q4 智能床垫线下体验复盘录音整理
[00:02:14] 受访者A（上海浦东门店店长）：
很多客户进店第一句话不是问传感器精度，而是担心旧床垫怎么搬走处理。
[00:05:40] 关键观测：
- 连续 3 周周末试睡 5 分钟以上的客户中，有 68% 会在现场询问旧床回收补贴。
- 对比组只放参数海报的门店，成单周期平均多出 9 天。
- 待确认分歧：电商团队仍认为首屏应主打双区独立温控曲线，而不是门店试睡预约。`;

const SAMPLE_METRICS_CSV = `store_city,trial_sessions,old_bed_inquiry_rate,avg_close_days,conversion_rate
Shanghai_Pudong,142,0.68,6.2,0.24
Hangzhou_Westlake,98,0.61,7.1,0.21
Beijing_Chaoyang,116,0.54,8.4,0.18
Chengdu_Taikooli,84,0.63,6.8,0.22
Shenzhen_Nanshan_PosterOnly,76,0.19,15.3,0.09`;

const SAMPLE_RFC_MD = `# RFC-024: Agent 上下文交接协议瘦身方案
## 背景与问题
目前跨 Agent 交接时全量附带原始网页全文与冗余日志，导致主推理上下文超载 34%。
## 拟定取舍
- 默认交接仅传递标准化 Object 与结构化摘要，视觉原件统一通过 gsc://cloud URI 引用。
- 当下游显式触发溯源时，再按 Item ID 延迟加载对应原始片段。
## 影响范围
需要同步调整 Cursor MCP 读接口与浏览器扩展自动归档规则。`;

function getPasteTemplates(language: AppLanguage): Array<{
  label: string;
  title: string;
  body: string;
  pipelineId: PipelinePresetId;
}> {
  const L = (map: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, map);
  return [
    {
      label: L({ 'zh-CN': '访谈实证模板', 'zh-TW': '訪談實證範本', 'en-US': 'Interview template' }),
      title: L({ 'zh-CN': '线下体验店客户访谈实录', 'zh-TW': '線下體驗店客戶訪談實錄', 'en-US': 'In-store Customer Interview Log' }),
      pipelineId: 'interview_evidence',
      body: L({
        'zh-CN': `[00:03:12] 访谈对象：门店资深顾问\n核心观察：\n- 试睡超过 5 分钟的用户中，超过六成率先询问售后与搬运方案。\n- 仅展示硬件参数表会导致转化犹豫期拉长。\n待核验：是否需要在预约页置顶“免费旧床回收”权益。`,
        'zh-TW': `[00:03:12] 訪談對象：門市資深顧問\n核心觀察：\n- 試睡超過 5 分鐘的用戶中，超過六成率先詢問售後與搬運方案。\n- 僅展示硬體參數表會導致轉化猶豫期拉長。\n待核驗：是否需要在預約頁置頂「免費舊床回收」權益。`,
        'en-US': `[00:03:12] Participant: Senior Store Advisor\nKey Observations:\n- Over 60% of customers who tested >5 mins asked about removal & after-sales first.\n- Spec-sheet-only posters lengthen the decision cycle.\nTo Verify: Feature "Free Old Mattress Pickup" at the top of the booking page.`,
      }),
    },
    {
      label: L({ 'zh-CN': '产品决策草稿', 'zh-TW': '產品決策草稿', 'en-US': 'Product decision draft' }),
      title: L({ 'zh-CN': 'V2 知识入库双轨策略评审', 'zh-TW': 'V2 知識入庫雙軌策略評審', 'en-US': 'V2 Dual-Track Ingestion Review' }),
      pipelineId: 'product_decision',
      body: L({
        'zh-CN': `目标约束：既要保留品牌视觉资产的原文件清晰度，又要防止凌乱原稿污染语义检索。\n拟定决策：视觉资产走云端引用，纯文本与表格经标准口径流水线清洗后销毁临时原稿。\n风险边界：流水线输出结果必须经过你确认后才可写入正式库。`,
        'zh-TW': `目標約束：既要保留品牌視覺資產的原檔案清晰度，又要防止凌亂原稿污染語意檢索。\n擬定決策：視覺資產走雲端引用，純文字與表格經標準口徑流水線清洗後銷毀臨時原稿。\n風險邊界：流水線輸出結果必須經過你確認後才可寫入正式庫。`,
        'en-US': `Goal & Constraints: Preserve lossless fidelity for brand visual assets while keeping raw text clutter out of semantic search.\nProposed Decision: Route visuals to cloud storage and pass text/tables through the canonical pipeline before purging temporary raw files.\nGuardrail: Pipeline outputs require confirmation before entering the canonical store.`,
      }),
    },
    {
      label: L({ 'zh-CN': '周会纪要模板', 'zh-TW': '週會紀要範本', 'en-US': 'Weekly sync template' }),
      title: L({ 'zh-CN': '周五跨团队对齐会纪要', 'zh-TW': '週五跨團隊對齊會紀要', 'en-US': 'Friday Cross-Team Alignment Minutes' }),
      pipelineId: 'fact_brief',
      body: L({
        'zh-CN': `参会方：产品、算法、硬件供应链\n已确认结论：\n1. 下周优先上线供应链交期预测口径。\n2. 浏览器扩展离线队列默认保留 7 天。\n遗留待查：华东仓 Q4 安全库存系数尚缺最新实盘数据。`,
        'zh-TW': `參會方：產品、演算法、硬體供應鏈\n已確認結論：\n1. 下週優先上線供應鏈交期預測口徑。\n2. 瀏覽器擴充功能離線佇列預設保留 7 天。\n遺留待查：華東倉 Q4 安全庫存係數尚缺最新實盤資料。`,
        'en-US': `Attendees: Product, Algorithms, Hardware Supply Chain\nConfirmed:\n1. Ship lead-time forecasting canonical template next week.\n2. Keep browser extension offline queue for 7 days by default.\nOpen Check: Missing latest Q4 safety-stock figures for East China warehouse.`,
      }),
    },
  ];
}

function stripExtension(name: string): string {
  return name.replace(/\.[^/.]+$/, '').trim() || name;
}

function getFileVisualIcon(fileName: string, isVisual: boolean) {
  const lower = fileName.toLowerCase();
  if (isVisual) return ImageIcon;
  if (lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.json')) {
    return FileSpreadsheet;
  }
  if (lower.endsWith('.md') || lower.endsWith('.yaml') || lower.endsWith('.yml')) {
    return FileCode2;
  }
  return FileText;
}

export const GlobalAddMaterialModal: React.FC = () => {
  const store = useGscStore();
  const { language } = useI18n();
  const L = (map: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, map);

  const pipelinePresets = useMemo(() => getPipelinePresets(language), [language]);
  const pasteTemplates = useMemo(() => getPasteTemplates(language), [language]);

  const isOpen = store.addMaterialModalOpen;

  const [targetClusterId, setTargetClusterId] = useState<string>('');
  const [queue, setQueue] = useState<QueuedIntakeFile[]>([]);
  const [selectedLocalId, setSelectedLocalId] = useState<string | null>(null);
  const [intakeMode, setIntakeMode] = useState<IntakeMode>('file');
  const [addingMoreOpen, setAddingMoreOpen] = useState(false);

  const [dragActive, setDragActive] = useState(false);
  const [pasteTitle, setPasteTitle] = useState('');
  const [pasteBody, setPasteBody] = useState('');
  const [pastePipeline, setPastePipeline] = useState<PipelinePresetId>('fact_brief');

  const [urlInput, setUrlInput] = useState('');
  const [urlTitle, setUrlTitle] = useState('');
  const [urlExcerpt, setUrlExcerpt] = useState('');
  const [urlPipeline, setUrlPipeline] = useState<PipelinePresetId>('fact_brief');

  const [visualBackdrop, setVisualBackdrop] = useState<VisualBackdrop>('checker');
  const [pipelinePreviewTab, setPipelinePreviewTab] = useState<PipelinePreviewTab>('canonical');
  const [readError, setReadError] = useState<string | null>(null);

  const [phase, setPhase] = useState<'staging' | 'processing' | 'done'>('staging');
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const [completedBatch, setCompletedBatch] = useState<CompletedBatchResult | null>(null);
  const [copiedUri, setCopiedUri] = useState<string | null>(null);
  const [verdictTarget, setVerdictTarget] = useState<Proposal | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const { mounted, visible } = useOverlayLifecycle(isOpen, 280);

  useEffect(() => {
    if (isOpen) {
      setTargetClusterId(store.addMaterialDefaultClusterId ?? '');
      setReadError(null);
      if (store.addMaterialPendingFiles && store.addMaterialPendingFiles.length > 0) {
        const filesToLoad = store.addMaterialPendingFiles;
        gscActions.consumeAddMaterialPendingFiles();
        void enqueueFiles(filesToLoad);
      }
    } else {
      setQueue([]);
      setSelectedLocalId(null);
      setIntakeMode('file');
      setAddingMoreOpen(false);
      setPhase('staging');
      setActiveStageIdx(0);
      setCompletedBatch(null);
      setPasteTitle('');
      setPasteBody('');
      setUrlInput('');
      setUrlTitle('');
      setUrlExcerpt('');
      setReadError(null);
      setVerdictTarget(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, store.addMaterialDefaultClusterId, store.addMaterialPendingFiles]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && phase !== 'processing' && !verdictTarget) {
        gscActions.closeAddMaterialModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, phase, verdictTarget]);

  const activeItem = useMemo(() => {
    if (queue.length === 0) return null;
    return queue.find((q) => q.localId === selectedLocalId) ?? queue[0];
  }, [queue, selectedLocalId]);

  const targetCluster = useMemo(
    () => store.clusters.find((c) => c.id === targetClusterId),
    [store.clusters, targetClusterId]
  );

  const liveCanonicalPreview = useMemo(() => {
    if (!activeItem || activeItem.track !== 'pipeline_canonical') return null;
    const base = runCanonicalPipeline({
      fileName: activeItem.fileName,
      fileSizeBytes: activeItem.fileSizeBytes,
      rawText: activeItem.textContent,
      pipelineId: activeItem.pipelineId,
      clusterName: targetCluster?.name,
      language,
    });
    const editedTitle = activeItem.customTitle.trim();
    return {
      ...base,
      title: editedTitle
        ? L({
            'zh-CN': `${editedTitle}（标准口径）`,
            'zh-TW': `${editedTitle}（標準口徑）`,
            'en-US': `${editedTitle} (Canonical)`,
          })
        : base.title,
    };
  }, [activeItem, targetCluster?.name, language]);

  if (!mounted) return null;

  const appendQueuedItems = (items: QueuedIntakeFile[]) => {
    if (items.length === 0) return;
    setQueue((prev) => [...prev, ...items]);
    setSelectedLocalId(items[0].localId);
    setAddingMoreOpen(false);
    setPhase('staging');
  };

  const enqueueFiles = async (fileList: FileList | File[]) => {
    setReadError(null);
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const nextItems: QueuedIntakeFile[] = [];
    for (const file of files) {
      try {
        const parsed = await readBrowserFileForIntake(file, language);
        const cls = classifyIntakeFile(parsed.fileName, parsed.mimeType, language);
        nextItems.push({
          localId: `q_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          fileName: parsed.fileName,
          customTitle: stripExtension(parsed.fileName),
          mimeType: parsed.mimeType,
          fileSizeBytes: parsed.fileSizeBytes,
          previewDataUrl: parsed.previewDataUrl,
          width: parsed.width,
          height: parsed.height,
          isSvg: parsed.isSvg,
          textContent: parsed.textContent,
          track: cls.track,
          autoReason: cls.reason,
          pipelineId: cls.suggestedPipelineId,
        });
      } catch {
        setReadError(
          L({
            'zh-CN': `文件「${file.name}」读取失败，请确认文件可读后重试。`,
            'zh-TW': `檔案「${file.name}」讀取失敗，請確認檔案可讀後重試。`,
            'en-US': `Failed to read "${file.name}". Please ensure the file is readable and try again.`,
          })
        );
      }
    }

    appendQueuedItems(nextItems);
  };

  const handleLoadSamplePack = (pack: 'dual' | 'csv' | 'rfc') => {
    setReadError(null);
    const nowTag = Date.now().toString(36);
    if (pack === 'dual') {
      const svgUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(SAMPLE_LOGO_SVG)}`;
      const logoCls = classifyIntakeFile('gsc-brand-logo.svg', 'image/svg+xml', language);
      const mdCls = classifyIntakeFile('Q4-智能床垫门店访谈原稿.md', 'text/markdown', language);
      appendQueuedItems([
        {
          localId: `q_demo_logo_${nowTag}`,
          fileName: 'gsc-brand-logo.svg',
          customTitle: L({ 'zh-CN': 'GSC 品牌主标识 SVG', 'zh-TW': 'GSC 品牌主識別 SVG', 'en-US': 'GSC Brand Logo SVG' }),
          mimeType: 'image/svg+xml',
          fileSizeBytes: SAMPLE_LOGO_SVG.length,
          previewDataUrl: svgUri,
          width: 160,
          height: 160,
          isSvg: true,
          textContent: SAMPLE_LOGO_SVG,
          track: logoCls.track,
          autoReason: logoCls.reason,
          pipelineId: logoCls.suggestedPipelineId,
        },
        {
          localId: `q_demo_md_${nowTag}`,
          fileName: 'Q4-智能床垫门店访谈原稿.md',
          customTitle: L({ 'zh-CN': 'Q4 智能床垫门店访谈实录', 'zh-TW': 'Q4 智慧床墊門市訪談實錄', 'en-US': 'Q4 Smart Mattress Store Interview' }),
          mimeType: 'text/markdown',
          fileSizeBytes: new Blob([SAMPLE_INTERVIEW_MD]).size,
          textContent: SAMPLE_INTERVIEW_MD,
          track: mdCls.track,
          autoReason: mdCls.reason,
          pipelineId: mdCls.suggestedPipelineId,
        },
      ]);
      return;
    }

    if (pack === 'csv') {
      const csvCls = classifyIntakeFile('Q4_门店试睡转化指标.csv', 'text/csv', language);
      appendQueuedItems([
        {
          localId: `q_demo_csv_${nowTag}`,
          fileName: 'Q4_门店试睡转化指标.csv',
          customTitle: L({ 'zh-CN': 'Q4 门店试睡与旧床询问转化指标', 'zh-TW': 'Q4 門市試睡與舊床詢問轉化指標', 'en-US': 'Q4 Store Trial & Conversion Metrics' }),
          mimeType: 'text/csv',
          fileSizeBytes: new Blob([SAMPLE_METRICS_CSV]).size,
          textContent: SAMPLE_METRICS_CSV,
          track: csvCls.track,
          autoReason: csvCls.reason,
          pipelineId: csvCls.suggestedPipelineId,
        },
      ]);
      return;
    }

    const rfcCls = classifyIntakeFile('RFC-024-Agent交接协议瘦身.md', 'text/markdown', language);
    appendQueuedItems([
      {
        localId: `q_demo_rfc_${nowTag}`,
        fileName: 'RFC-024-Agent交接协议瘦身.md',
        customTitle: L({ 'zh-CN': 'RFC-024 Agent 交接协议瘦身方案', 'zh-TW': 'RFC-024 Agent 交接協議瘦身方案', 'en-US': 'RFC-024 Slim Agent Handoff Protocol' }),
        mimeType: 'text/markdown',
        fileSizeBytes: new Blob([SAMPLE_RFC_MD]).size,
        textContent: SAMPLE_RFC_MD,
        track: rfcCls.track,
        autoReason: rfcCls.reason,
        pipelineId: rfcCls.suggestedPipelineId,
      },
    ]);
  };

  const handleAddPastedText = () => {
    const body = pasteBody.trim();
    if (!body) return;
    const cleanName = (
      pasteTitle.trim() ||
      L({ 'zh-CN': '手写资料片段', 'zh-TW': '手寫資料片段', 'en-US': 'Pasted note snippet' })
    ).replace(/\.md$/i, '');
    const fileName = `${cleanName}.md`;
    appendQueuedItems([
      {
        localId: `q_paste_${Date.now().toString(36)}`,
        fileName,
        customTitle: cleanName,
        mimeType: 'text/markdown',
        fileSizeBytes: new Blob([body]).size,
        textContent: body,
        track: 'pipeline_canonical',
        autoReason: L({
          'zh-CN': '手动速录文本 · 口径化流水线',
          'zh-TW': '手動速錄文字 · 口徑化流水線',
          'en-US': 'Pasted note · Canonical pipeline',
        }),
        pipelineId: pastePipeline,
      },
    ]);
    setPasteTitle('');
    setPasteBody('');
  };

  const handleAddWebUrl = () => {
    const rawUrl = urlInput.trim();
    if (!rawUrl) return;
    const normalizedUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    let hostname = 'webpage';
    try {
      hostname = new URL(normalizedUrl).hostname.replace(/^www\./, '');
    } catch {
      setReadError(
        L({
          'zh-CN': '请输入有效的网页 URL（如 https://example.com/article）。',
          'zh-TW': '請輸入有效的網頁 URL（如 https://example.com/article）。',
          'en-US': 'Please enter a valid web URL (e.g., https://example.com/article).',
        })
      );
      return;
    }
    setReadError(null);
    const derivedTitle =
      urlTitle.trim() ||
      L({
        'zh-CN': `${hostname} 网页摘录`,
        'zh-TW': `${hostname} 網頁摘錄`,
        'en-US': `${hostname} Web Clip`,
      });
    const presetName = getPipelinePreset(urlPipeline, language).name;
    const body =
      urlExcerpt.trim() ||
      L({
        'zh-CN': `网页来源：${normalizedUrl}\n摘要说明：已通过 GSC 网页摘录器捕获该页面核心语义，交由「${presetName}」整理为标准化背景资料。`,
        'zh-TW': `網頁來源：${normalizedUrl}\n摘要說明：已透過 GSC 網頁摘錄器捕獲該頁面核心語意，交由「${presetName}」整理為標準化背景資料。`,
        'en-US': `Source URL: ${normalizedUrl}\nNote: Captured via GSC Web Clipper and routed to "${presetName}" for canonical normalization.`,
      });

    appendQueuedItems([
      {
        localId: `q_url_${Date.now().toString(36)}`,
        fileName: `${derivedTitle}.md`,
        customTitle: derivedTitle,
        mimeType: 'text/markdown',
        fileSizeBytes: new Blob([body]).size,
        textContent: body,
        sourceUrl: normalizedUrl,
        track: 'pipeline_canonical',
        autoReason: L({
          'zh-CN': `网页来源 (${hostname}) · 口径化流水线`,
          'zh-TW': `網頁來源 (${hostname}) · 口徑化流水線`,
          'en-US': `Web source (${hostname}) · Canonical pipeline`,
        }),
        pipelineId: urlPipeline,
      },
    ]);
    setUrlInput('');
    setUrlTitle('');
    setUrlExcerpt('');
  };

  const updateQueuedItem = (
    localId: string,
    updater: (prev: QueuedIntakeFile) => QueuedIntakeFile
  ) => {
    setQueue((prev) => prev.map((q) => (q.localId === localId ? updater(q) : q)));
  };

  const removeQueuedItem = (localId: string) => {
    setQueue((prev) => {
      const next = prev.filter((q) => q.localId !== localId);
      if (selectedLocalId === localId) {
        setSelectedLocalId(next[0]?.localId ?? null);
      }
      if (next.length === 0) {
        setAddingMoreOpen(false);
      }
      return next;
    });
  };

  const handleRunIntake = () => {
    if (queue.length === 0) return;

    const clusterId = targetClusterId || undefined;
    const hasPipeline = queue.some((q) => q.track === 'pipeline_canonical');

    const executeCommit = () => {
      const cloudItems: Item[] = [];
      const pipelineResults: CompletedBatchResult['pipelineResults'] = [];

      queue.forEach((entry) => {
        if (entry.track === 'cloud_visual') {
          const item = gscActions.ingestCloudVisualAsset({
            fileName: entry.fileName,
            customTitle: entry.customTitle,
            mimeType: entry.mimeType,
            fileSizeBytes: entry.fileSizeBytes,
            previewDataUrl: entry.previewDataUrl,
            width: entry.width,
            height: entry.height,
            isSvg: entry.isSvg,
            clusterId,
            sourceUrl: entry.sourceUrl,
          });
          cloudItems.push(item);
        } else {
          const res = gscActions.submitFileToCanonicalPipeline({
            fileName: entry.fileName,
            customTitle: entry.customTitle,
            fileSizeBytes: entry.fileSizeBytes,
            rawText: entry.textContent,
            pipelineId: entry.pipelineId,
            clusterId,
            sourceUrl: entry.sourceUrl,
          });
          pipelineResults.push({
            ...res,
            pipelineName: getPipelinePreset(entry.pipelineId, language).name,
          });
        }
      });

      setCompletedBatch({ cloudItems, pipelineResults });
      setPhase('done');
    };

    if (!hasPipeline || store.settings.reduceMotion) {
      executeCommit();
      return;
    }

    setPhase('processing');
    setActiveStageIdx(0);
    window.setTimeout(() => setActiveStageIdx(1), 240);
    window.setTimeout(() => setActiveStageIdx(2), 480);
    window.setTimeout(() => executeCommit(), 720);
  };

  const cloudCount = queue.filter((q) => q.track === 'cloud_visual').length;
  const pipelineCount = queue.filter((q) => q.track === 'pipeline_canonical').length;

  const pendingPipelineProposals = completedBatch
    ? completedBatch.pipelineResults
        .map((r) => store.proposals.find((p) => p.id === r.proposal.id) ?? r.proposal)
        .filter((p) => p.status === 'pending')
    : [];

  const handleAcceptAllProposals = () => {
    if (pendingPipelineProposals.length === 0) return;
    pendingPipelineProposals.forEach((p) => {
      gscActions.adjudicateProposal(p.id, 'accepted');
    });
    emitTactileToast(
      L({
        'zh-CN': `已全部采用 ${pendingPipelineProposals.length} 份口径文档并清理临时原件`,
        'zh-TW': `已全部採用 ${pendingPipelineProposals.length} 份口徑文件並清理臨時原件`,
        'en-US': `Accepted all ${pendingPipelineProposals.length} canonical docs and purged temporary raw files`,
      }),
      'success'
    );
  };

  const handleCopyUri = (uri: string) => {
    navigator.clipboard?.writeText(uri).catch(() => {});
    setCopiedUri(uri);
    emitTactileToast(
      L({
        'zh-CN': '云端引用地址已复制到剪贴板',
        'zh-TW': '雲端引用位址已複製到剪貼簿',
        'en-US': 'Cloud asset URI copied to clipboard',
      }),
      'success'
    );
    window.setTimeout(() => setCopiedUri((c) => (c === uri ? null : c)), 1600);
  };

  const renderIntakeForm = (compact = false) => (
    <div className="space-y-4">
      {/* 录入方式切换栏 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-1"
          role="tablist"
          aria-label={L({
            'zh-CN': '选择资料导入方式',
            'zh-TW': '選擇資料匯入方式',
            'en-US': 'Select material intake mode',
          })}
        >
          {[
            {
              id: 'file' as IntakeMode,
              label: L({ 'zh-CN': '本地文件', 'zh-TW': '本地檔案', 'en-US': 'Local files' }),
              icon: FileUp,
            },
            {
              id: 'paste' as IntakeMode,
              label: L({ 'zh-CN': '粘贴文本', 'zh-TW': '貼上文字', 'en-US': 'Paste text' }),
              icon: FileText,
            },
            {
              id: 'url' as IntakeMode,
              label: L({ 'zh-CN': '网页摘录', 'zh-TW': '網頁摘錄', 'en-US': 'Web clip' }),
              icon: Globe,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = intakeMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setIntakeMode(tab.id);
                  setReadError(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-[12.5px] whitespace-nowrap cursor-pointer transition-all duration-150 ${
                  active
                    ? 'bg-[var(--gsc-surface)] font-semibold text-[var(--gsc-ink-primary)] shadow-[var(--shadow-card)]'
                    : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* 快速演示样本入口 */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11.5px] text-[var(--gsc-ink-muted)] mr-1 whitespace-nowrap">
            {L({ 'zh-CN': '快速试样：', 'zh-TW': '快速試樣：', 'en-US': 'Samples:' })}
          </span>
          <button
            type="button"
            onClick={() => handleLoadSamplePack('dual')}
            className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-tau)]/60 hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-colors whitespace-nowrap"
          >
            <Sparkles className="h-3 w-3 text-[var(--gsc-tau)]" strokeWidth={1.6} />
            <span>{L({ 'zh-CN': '双轨混排示例', 'zh-TW': '雙軌混排範例', 'en-US': 'Dual-track pack' })}</span>
          </button>
          <button
            type="button"
            onClick={() => handleLoadSamplePack('csv')}
            className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)] hover:border-[var(--cf-orange)]/60 hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3 w-3 text-[var(--cf-orange)]" strokeWidth={1.6} />
            <span>{L({ 'zh-CN': 'CSV 转化表', 'zh-TW': 'CSV 轉化表', 'en-US': 'CSV metrics' })}</span>
          </button>
          <button
            type="button"
            onClick={() => handleLoadSamplePack('rfc')}
            className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)] hover:border-[var(--cf-blue)]/60 hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-colors whitespace-nowrap"
          >
            <FileCode2 className="h-3 w-3 text-[var(--cf-blue)]" strokeWidth={1.6} />
            <span>{L({ 'zh-CN': 'RFC 方案', 'zh-TW': 'RFC 方案', 'en-US': 'RFC spec' })}</span>
          </button>
        </div>
      </div>

      {intakeMode === 'file' && (
        <div className="space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              if (e.dataTransfer.files?.length) {
                void enqueueFiles(e.dataTransfer.files);
              }
            }}
            className={`cf-dot-grid relative rounded-[12px] border border-dashed transition-all duration-150 ${
              compact ? 'px-5 py-6' : 'px-6 py-10'
            } text-center ${
              dragActive
                ? 'border-[var(--cf-orange)] bg-[var(--cf-orange-soft)] scale-[1.005]'
                : 'border-[var(--gsc-border-strong)] bg-[var(--gsc-surface-muted)]/45 hover:border-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)]/70'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".svg,.png,.jpg,.jpeg,.webp,.gif,.md,.txt,.csv,.tsv,.json,.yaml,.yml,.pdf,.doc,.docx"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) {
                  void enqueueFiles(e.target.files);
                  e.target.value = '';
                }
              }}
            />
            <div className="mx-auto flex max-w-[480px] flex-col items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] shadow-[var(--shadow-card)]">
                <FileUp className="h-5 w-5" strokeWidth={1.5} />
              </div>
              <div className="space-y-1">
                <div className="text-[14.5px] font-semibold text-[var(--gsc-ink-primary)]">
                  {L({
                    'zh-CN': '拖拽文件到此，或从本机批量选取',
                    'zh-TW': '拖曳檔案到此，或從本機批次選取',
                    'en-US': 'Drop files here or browse from your device',
                  })}
                </div>
                <p className="text-[12.5px] text-[var(--gsc-ink-muted)]">
                  {L({
                    'zh-CN': '支持一次拖入多类混合资料，系统将自动识别格式并分配处理轨道',
                    'zh-TW': '支援一次拖入多類混合資料，系統將自動識別格式並分配處理軌道',
                    'en-US': 'Drop mixed formats together; GSC detects file types and routes each to the right track.',
                  })}
                </p>
              </div>
              <ActionButton
                size="sm"
                variant="secondary"
                onClick={() => fileInputRef.current?.click()}
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.6} />
                <span>{L({ 'zh-CN': '选取本机文件', 'zh-TW': '選取本機檔案', 'en-US': 'Choose files' })}</span>
              </ActionButton>
            </div>
          </div>

          {!compact && (
            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[var(--gsc-border)] rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]">
              <div className="p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[var(--gsc-ink-primary)]">
                  <Cloud className="h-4 w-4 text-[var(--cf-blue)]" strokeWidth={1.6} />
                  <span>
                    {L({
                      'zh-CN': '轨道 A · 云端视觉资产托管',
                      'zh-TW': '軌道 A · 雲端視覺資產託管',
                      'en-US': 'Track A · Cloud Visual Hosting',
                    })}
                  </span>
                </div>
                <p className="text-[12px] leading-relaxed text-[var(--gsc-ink-secondary)]">
                  {L({
                    'zh-CN': '针对 SVG / PNG / JPG / WebP 等视觉物料保留高保真云端原件，生成 gsc:// 引用地址并支持棋盘格/深浅底板校验。',
                    'zh-TW': '針對 SVG / PNG / JPG / WebP 等視覺物料保留高保真雲端原件，生成 gsc:// 引用位址並支援棋盤格/深淺底板校驗。',
                    'en-US': 'Keeps lossless originals for SVG/PNG/JPG/WebP, issues gsc:// URIs, and previews on checkerboard/light/dark backdrops.',
                  })}
                </p>
              </div>
              <div className="p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[var(--gsc-ink-primary)]">
                  <GitBranch className="h-4 w-4 text-[var(--gsc-tau)]" strokeWidth={1.6} />
                  <span>
                    {L({
                      'zh-CN': '轨道 B · 口径化流水线与原件清理',
                      'zh-TW': '軌道 B · 口徑化流水線與原件清理',
                      'en-US': 'Track B · Canonical Pipeline & Purge',
                    })}
                  </span>
                </div>
                <p className="text-[12px] leading-relaxed text-[var(--gsc-ink-secondary)]">
                  {L({
                    'zh-CN': '针对 Markdown / TXT / CSV / JSON 剥离时间轴与格式噪音，映射为统一口径文档，经你采纳确认后安全销毁临时原件。',
                    'zh-TW': '針對 Markdown / TXT / CSV / JSON 剝離時間軸與格式雜訊，映射為統一口徑文件，經你採納確認後安全銷毀臨時原件。',
                    'en-US': 'Strips timestamps and noise from Markdown/TXT/CSV/JSON into canonical docs, then purges temp originals once confirmed.',
                  })}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {intakeMode === 'paste' && (
        <div className="rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12.5px] font-semibold text-[var(--gsc-ink-primary)]">
              {L({ 'zh-CN': '速录文本与会议纪要', 'zh-TW': '速錄文字與會議紀要', 'en-US': 'Notes & meeting transcripts' })}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {pasteTemplates.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => {
                    setPasteTitle(tpl.title);
                    setPasteBody(tpl.body);
                    setPastePipeline(tpl.pipelineId);
                  }}
                  className="rounded-[5px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/60 px-2 py-1 text-[11px] text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border-strong)] hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-colors"
                >
                  {L({
                    'zh-CN': `填入${tpl.label}`,
                    'zh-TW': `填入${tpl.label}`,
                    'en-US': `Use ${tpl.label}`,
                  })}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <input
              type="text"
              value={pasteTitle}
              onChange={(e) => setPasteTitle(e.target.value)}
              placeholder={L({
                'zh-CN': '文档标题（如：Q4 供应链评审纪要）',
                'zh-TW': '文件標題（如：Q4 供應鏈評審紀要）',
                'en-US': 'Document title (e.g., Q4 Supply Chain Review)',
              })}
              className="cf-input-well sm:col-span-7 h-9 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/50 px-3 text-[13px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
            />
            <select
              value={pastePipeline}
              onChange={(e) => setPastePipeline(e.target.value as PipelinePresetId)}
              aria-label={L({ 'zh-CN': '选择目标口径模板', 'zh-TW': '選擇目標口徑範本', 'en-US': 'Select canonical preset' })}
              className="cf-input-well sm:col-span-5 h-9 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/50 px-2.5 text-[12.5px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
            >
              {pipelinePresets.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <textarea
            rows={compact ? 5 : 7}
            value={pasteBody}
            onChange={(e) => setPasteBody(e.target.value)}
            placeholder={L({
              'zh-CN': '直接粘贴凌乱的会议原话、零散记录、客户反馈或 Markdown 草稿，稍后可在右侧预览台实时查看清洗效果…',
              'zh-TW': '直接貼上凌亂的會議原話、零散記錄、客戶回饋或 Markdown 草稿，稍後可在右側預覽台即時查看清洗效果…',
              'en-US': 'Paste raw meeting notes, interview transcripts, feedback, or Markdown drafts to preview canonical normalization on the right…',
            })}
            className="cf-input-well w-full rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/40 px-3 py-2.5 text-[13px] leading-relaxed text-[var(--gsc-ink-primary)] resize-y focus:outline-none focus:border-[var(--cf-orange)]"
          />

          <div className="flex items-center justify-between gap-3">
            <span className="text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)]">
              {L({
                'zh-CN': `${pasteBody.trim().length} 字符 · 将自动进入「${getPipelinePreset(pastePipeline, language).name}」`,
                'zh-TW': `${pasteBody.trim().length} 字元 · 將自動進入「${getPipelinePreset(pastePipeline, language).name}」`,
                'en-US': `${pasteBody.trim().length} chars · Routes to "${getPipelinePreset(pastePipeline, language).name}"`,
              })}
            </span>
            <ActionButton
              size="sm"
              variant="cf-primary"
              disabled={!pasteBody.trim()}
              onClick={handleAddPastedText}
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>{L({ 'zh-CN': '加入分流队列', 'zh-TW': '加入分流佇列', 'en-US': 'Add to queue' })}</span>
            </ActionButton>
          </div>
        </div>
      )}

      {intakeMode === 'url' && (
        <div className="rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-4 space-y-3.5">
          <div className="space-y-0.5">
            <div className="text-[12.5px] font-semibold text-[var(--gsc-ink-primary)]">
              {L({ 'zh-CN': '网页来源 URL 与摘录归档', 'zh-TW': '網頁來源 URL 與摘錄歸檔', 'en-US': 'Web source URL & clip archive' })}
            </div>
            <p className="text-[12px] text-[var(--gsc-ink-muted)]">
              {L({
                'zh-CN': '为文档保留完整来源链接，后续在对象预览台可直接溯源回原网页。',
                'zh-TW': '為文件保留完整來源連結，後續在對象預覽台可直接溯源回原網頁。',
                'en-US': 'Preserves the source URL so you can trace back to the original page from the inspector.',
              })}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://example.com/research/article"
              className="cf-input-well sm:col-span-7 h-9 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/50 px-3 text-[13px] font-mono-tabular text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
            />
            <select
              value={urlPipeline}
              onChange={(e) => setUrlPipeline(e.target.value as PipelinePresetId)}
              aria-label={L({ 'zh-CN': '网页口径流水线', 'zh-TW': '網頁口徑流水線', 'en-US': 'Web canonical preset' })}
              className="cf-input-well sm:col-span-5 h-9 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/50 px-2.5 text-[12.5px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
            >
              {pipelinePresets.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <input
            type="text"
            value={urlTitle}
            onChange={(e) => setUrlTitle(e.target.value)}
            placeholder={L({
              'zh-CN': '网页标题（可选，留空将自动从域名提取）',
              'zh-TW': '網頁標題（可選，留空將自動從網域提取）',
              'en-US': 'Page title (optional; defaults to hostname)',
            })}
            className="cf-input-well w-full h-9 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/50 px-3 text-[13px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
          />

          <textarea
            rows={compact ? 4 : 5}
            value={urlExcerpt}
            onChange={(e) => setUrlExcerpt(e.target.value)}
            placeholder={L({
              'zh-CN': '粘贴页面关键段落、技术结论或阅读批注（可选）…',
              'zh-TW': '貼上頁面關鍵段落、技術結論或閱讀批註（可選）…',
              'en-US': 'Paste key excerpts, technical takeaways, or reading notes (optional)…',
            })}
            className="cf-input-well w-full rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/40 px-3 py-2.5 text-[13px] leading-relaxed text-[var(--gsc-ink-primary)] resize-y focus:outline-none focus:border-[var(--cf-orange)]"
          />

          <div className="flex items-center justify-end">
            <ActionButton
              size="sm"
              variant="cf-primary"
              disabled={!urlInput.trim()}
              onClick={handleAddWebUrl}
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>{L({ 'zh-CN': '加入分流队列', 'zh-TW': '加入分流佇列', 'en-US': 'Add to queue' })}</span>
            </ActionButton>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      <div
        className={`fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[4px] px-4 py-5 transition-opacity duration-[320ms] [transition-timing-function:var(--ease-glide)] ${
          visible ? 'opacity-100' : 'opacity-0'
        }`}
        onClick={() => {
          if (phase !== 'processing') gscActions.closeAddMaterialModal();
        }}
        role="dialog"
        aria-modal="true"
        aria-label={L({ 'zh-CN': '全局添加与分流资料', 'zh-TW': '全域新增與分流資料', 'en-US': 'Add and route materials' })}
      >
        <div
          className={`cf-card flex max-h-[90vh] w-full max-w-[960px] flex-col overflow-hidden transition-all duration-[420ms] [transition-timing-function:var(--ease-glide-lag)] will-change-transform ${
            visible
              ? 'opacity-100 translate-y-0 scale-100'
              : 'opacity-0 translate-y-6 scale-[0.97]'
          }`}
          style={{ boxShadow: 'var(--shadow-overlay)' }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* 弹窗顶栏 */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--gsc-border)] px-6 py-4">
            <div className="min-w-0 space-y-0.5">
              <h2 className="text-[17px] font-semibold tracking-tight text-[var(--gsc-ink-primary)]">
                {L({ 'zh-CN': '添加与分流资料', 'zh-TW': '新增與分流資料', 'en-US': 'Add & Route Materials' })}
              </h2>
              <p className="text-[12px] text-[var(--gsc-ink-muted)] truncate">
                {L({
                  'zh-CN': '视觉原件直入云端托管 · 文本与数据经流水线统一口径并安全清理原件',
                  'zh-TW': '視覺原件直入雲端託管 · 文字與資料經流水線統一口徑並安全清理原件',
                  'en-US': 'Visual originals go to cloud storage · Text & data pass through canonical pipelines before raw purge',
                })}
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {phase === 'staging' && (
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="add-mat-cluster"
                    className="text-[12px] text-[var(--gsc-ink-muted)] whitespace-nowrap"
                  >
                    {L({ 'zh-CN': '写入目标', 'zh-TW': '寫入目標', 'en-US': 'Destination' })}
                  </label>
                  <select
                    id="add-mat-cluster"
                    value={targetClusterId}
                    onChange={(e) => setTargetClusterId(e.target.value)}
                    className="cf-input-well h-8 max-w-[210px] rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-2.5 text-[12.5px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
                  >
                    <option value="">
                      {L({
                        'zh-CN': '全局资料库（不绑定 Cluster）',
                        'zh-TW': '全域資料庫（不綁定 Cluster）',
                        'en-US': 'Global library (unassigned)',
                      })}
                    </option>
                    {store.clusters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <button
                type="button"
                disabled={phase === 'processing'}
                onClick={() => gscActions.closeAddMaterialModal()}
                className="rounded-[6px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] disabled:opacity-40 cursor-pointer shrink-0"
                aria-label={L({ 'zh-CN': '关闭添加资料弹窗', 'zh-TW': '關閉新增資料彈窗', 'en-US': 'Close add material modal' })}
              >
                <X className="h-4 w-4" strokeWidth={1.6} />
              </button>
            </div>
          </div>

          {/* 弹窗主体 */}
          <div className="flex-1 overflow-y-auto">
            {phase === 'done' && completedBatch ? (
              <div className="p-6 space-y-5">
                <div className="rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/50 px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-[15px] font-semibold text-[var(--gsc-ink-primary)]">
                      <Check className="h-4 w-4 text-[var(--gsc-emerald)]" strokeWidth={2.2} />
                      <span>{L({ 'zh-CN': '分流处理已完成', 'zh-TW': '分流處理已完成', 'en-US': 'Routing Complete' })}</span>
                    </div>
                    <p className="text-[12.5px] text-[var(--gsc-ink-secondary)] tabular-nums">
                      {L({
                        'zh-CN': `云端视觉资产 ${completedBatch.cloudItems.length} 份 · 待裁决口径提案 ${completedBatch.pipelineResults.length} 份`,
                        'zh-TW': `雲端視覺資產 ${completedBatch.cloudItems.length} 份 · 待裁決口徑提案 ${completedBatch.pipelineResults.length} 份`,
                        'en-US': `${completedBatch.cloudItems.length} cloud visual asset(s) · ${completedBatch.pipelineResults.length} pending canonical proposal(s)`,
                      })}
                      {targetCluster
                        ? L({
                            'zh-CN': ` · 目标工作区：${targetCluster.name}`,
                            'zh-TW': ` · 目標工作區：${targetCluster.name}`,
                            'en-US': ` · Target: ${targetCluster.name}`,
                          })
                        : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {pendingPipelineProposals.length > 1 && (
                      <ActionButton
                        size="sm"
                        variant="tau"
                        onClick={handleAcceptAllProposals}
                      >
                        <CheckCheck className="h-3.5 w-3.5" strokeWidth={1.7} />
                        <span>
                          {L({
                            'zh-CN': `一键全部采用 (${pendingPipelineProposals.length})`,
                            'zh-TW': `一鍵全部採用 (${pendingPipelineProposals.length})`,
                            'en-US': `Accept All (${pendingPipelineProposals.length})`,
                          })}
                        </span>
                      </ActionButton>
                    )}
                    <ActionButton
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setQueue([]);
                        setSelectedLocalId(null);
                        setCompletedBatch(null);
                        setPhase('staging');
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>{L({ 'zh-CN': '继续添加', 'zh-TW': '繼續新增', 'en-US': 'Add More' })}</span>
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      variant="cf-primary"
                      onClick={() => {
                        gscActions.closeAddMaterialModal();
                        navigate(targetClusterId ? `/clusters/${targetClusterId}` : '/knowledge/objects');
                      }}
                    >
                      <span>
                        {targetClusterId
                          ? L({ 'zh-CN': '前往所属 Cluster', 'zh-TW': '前往所屬 Cluster', 'en-US': 'Open Target Cluster' })
                          : L({ 'zh-CN': '前往知识库查看', 'zh-TW': '前往知識庫查看', 'en-US': 'View in Library' })}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </ActionButton>
                  </div>
                </div>

                {completedBatch.cloudItems.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2 text-[12px] font-medium text-[var(--gsc-ink-muted)]">
                      <Cloud className="h-3.5 w-3.5 text-[var(--cf-blue)]" strokeWidth={1.6} />
                      <span>
                        {L({
                          'zh-CN': `已写入云端视觉资产 (${completedBatch.cloudItems.length})`,
                          'zh-TW': `已寫入雲端視覺資產 (${completedBatch.cloudItems.length})`,
                          'en-US': `Saved Cloud Visual Assets (${completedBatch.cloudItems.length})`,
                        })}
                      </span>
                    </div>
                    <ul className="divide-y divide-[var(--gsc-border)] rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]">
                      {completedBatch.cloudItems.map((item) => (
                        <li
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div
                              className="h-11 w-11 shrink-0 rounded-[7px] border border-[var(--gsc-border)] flex items-center justify-center overflow-hidden p-1"
                              style={{
                                backgroundImage:
                                  'repeating-conic-gradient(var(--gsc-surface-muted) 0% 25%, transparent 0% 50%)',
                                backgroundSize: '10px 10px',
                              }}
                            >
                              {item.cloudAsset?.previewDataUrl ? (
                                <img
                                  src={item.cloudAsset.previewDataUrl}
                                  alt={item.title}
                                  className="max-h-full max-w-full object-contain"
                                />
                              ) : (
                                <ImageIcon className="h-4 w-4 text-[var(--gsc-ink-muted)]" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="text-[13.5px] font-medium text-[var(--gsc-ink-primary)] truncate">
                                {item.title}
                              </div>
                              <div className="text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)] truncate">
                                {item.cloudAsset?.uri}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {item.cloudAsset?.uri && (
                              <ActionButton
                                size="sm"
                                variant="ghost"
                                onClick={() => handleCopyUri(item.cloudAsset!.uri)}
                              >
                                {copiedUri === item.cloudAsset.uri ? (
                                  <Check className="h-3 w-3 text-[var(--cf-orange)]" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                                <span>
                                  {copiedUri === item.cloudAsset.uri
                                    ? L({ 'zh-CN': '已复制', 'zh-TW': '已複製', 'en-US': 'Copied' })
                                    : L({ 'zh-CN': '复制 URI', 'zh-TW': '複製 URI', 'en-US': 'Copy URI' })}
                                </span>
                              </ActionButton>
                            )}
                            <ActionButton
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                gscActions.closeAddMaterialModal();
                                navigate(`/raw/${item.id}`);
                              }}
                            >
                              <Eye className="h-3 w-3" strokeWidth={1.6} />
                              <span>{L({ 'zh-CN': '打开预览', 'zh-TW': '打開預覽', 'en-US': 'Preview' })}</span>
                            </ActionButton>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {completedBatch.pipelineResults.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2 text-[12px] font-medium text-[var(--gsc-ink-muted)]">
                      <Sparkles className="h-3.5 w-3.5 text-[var(--gsc-tau)]" strokeWidth={1.6} />
                      <span>
                        {L({
                          'zh-CN': `口径化流水线提案 (${completedBatch.pipelineResults.length})`,
                          'zh-TW': `口徑化流水線提案 (${completedBatch.pipelineResults.length})`,
                          'en-US': `Canonical Pipeline Proposals (${completedBatch.pipelineResults.length})`,
                        })}
                      </span>
                    </div>
                    <ul className="space-y-2.5">
                      {completedBatch.pipelineResults.map(({ proposal, pipelineName }) => {
                        const liveProp =
                          store.proposals.find((p) => p.id === proposal.id) ?? proposal;
                        const isResolved = liveProp.status !== 'pending';
                        const acceptedDoc =
                          liveProp.status === 'accepted'
                            ? store.items.find(
                                (i) =>
                                  i.category === 'object' &&
                                  i.storageMode === 'canonical_doc' &&
                                  i.title === liveProp.proposedValue
                              )
                            : undefined;

                        return (
                          <li
                            key={proposal.id}
                            className={`rounded-[10px] border p-4 space-y-2 transition-colors ${
                              liveProp.status === 'accepted'
                                ? 'border-[var(--gsc-emerald)]/35 bg-[var(--gsc-surface)]'
                                : 'border-[var(--gsc-tau)]/40 bg-[var(--gsc-surface)]'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 text-[12px] text-[var(--gsc-ink-muted)]">
                                <span>{pipelineName}</span>
                                <span aria-hidden="true">·</span>
                                {liveProp.status === 'pending' ? (
                                  <PendingMarker />
                                ) : liveProp.status === 'accepted' ? (
                                  <span className="text-[var(--gsc-emerald)] font-medium">
                                    {L({
                                      'zh-CN': '已采纳 · 临时原件已清理',
                                      'zh-TW': '已採納 · 臨時原件已清理',
                                      'en-US': 'Accepted · Temp raw purged',
                                    })}
                                  </span>
                                ) : (
                                  <span>{L({ 'zh-CN': '已跳过', 'zh-TW': '已跳過', 'en-US': 'Skipped' })}</span>
                                )}
                              </div>

                              {!isResolved ? (
                                <div className="flex items-center gap-2">
                                  <ActionButton
                                    size="sm"
                                    variant="ghost"
                                    onClick={() =>
                                      gscActions.adjudicateProposal(liveProp.id, 'rejected')
                                    }
                                  >
                                    {L({ 'zh-CN': '跳过', 'zh-TW': '跳過', 'en-US': 'Skip' })}
                                  </ActionButton>
                                  <ActionButton
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setVerdictTarget(liveProp)}
                                  >
                                    {L({ 'zh-CN': '详细对照裁决', 'zh-TW': '詳細對照裁決', 'en-US': 'Compare & Decide' })}
                                  </ActionButton>
                                  <ActionButton
                                    size="sm"
                                    variant="tau"
                                    onClick={() =>
                                      gscActions.adjudicateProposal(liveProp.id, 'accepted')
                                    }
                                  >
                                    <Check className="h-3 w-3" strokeWidth={1.7} />
                                    <span>{L({ 'zh-CN': '直接采用', 'zh-TW': '直接採用', 'en-US': 'Accept' })}</span>
                                  </ActionButton>
                                </div>
                              ) : acceptedDoc ? (
                                <ActionButton
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    gscActions.closeAddMaterialModal();
                                    navigate(`/knowledge/objects/${acceptedDoc.id}`);
                                  }}
                                >
                                  <Eye className="h-3 w-3" strokeWidth={1.6} />
                                  <span>{L({ 'zh-CN': '在对象库查看', 'zh-TW': '在對象庫查看', 'en-US': 'View in Objects' })}</span>
                                </ActionButton>
                              ) : null}
                            </div>
                            <div className="text-[14px] font-semibold text-[var(--gsc-ink-primary)]">
                              {liveProp.title}
                            </div>
                            <p className="text-[12.5px] text-[var(--gsc-ink-secondary)]">
                              {liveProp.impactScope}
                            </p>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>
            ) : phase === 'processing' ? (
              <div className="py-14 px-6 max-w-[540px] mx-auto space-y-6">
                <div className="text-center space-y-1.5">
                  <div className="text-[16px] font-semibold text-[var(--gsc-ink-primary)]">
                    {L({
                      'zh-CN': `正在分流并整理 ${queue.length} 份资料…`,
                      'zh-TW': `正在分流並整理 ${queue.length} 份資料…`,
                      'en-US': `Routing and structuring ${queue.length} item(s)…`,
                    })}
                  </div>
                  <p className="text-[12.5px] text-[var(--gsc-ink-muted)] tabular-nums">
                    {L({
                      'zh-CN': `云端视觉资产 ${cloudCount} 份 · 口径化流水线 ${pipelineCount} 份`,
                      'zh-TW': `雲端視覺資產 ${cloudCount} 份 · 口徑化流水線 ${pipelineCount} 份`,
                      'en-US': `${cloudCount} cloud visual · ${pipelineCount} canonical pipeline`,
                    })}
                  </p>
                </div>

                {/* 平滑进度条 */}
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--gsc-surface-muted)]">
                  <div
                    className="h-full rounded-full bg-[var(--cf-orange)] transition-all duration-300 ease-out"
                    style={{
                      width: `${Math.min(100, ((activeStageIdx + 1) / 3) * 100)}%`,
                    }}
                  />
                </div>

                <div className="rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] divide-y divide-[var(--gsc-border)]">
                  {[
                    L({
                      'zh-CN': '文件格式识别与双轨分流核验',
                      'zh-TW': '檔案格式識別與雙軌分流核驗',
                      'en-US': 'Format detection & dual-track verification',
                    }),
                    L({
                      'zh-CN': '时间轴/格式噪音剥离与口径结构映射',
                      'zh-TW': '時間軸/格式噪音剝離與口徑結構映射',
                      'en-US': 'Strip timestamps/formatting noise & map canonical schema',
                    }),
                    L({
                      'zh-CN': '封装结构化裁决提案与原件清理清单',
                      'zh-TW': '封裝結構化裁決提案與原件清理清單',
                      'en-US': 'Package verdict proposals & raw purge manifest',
                    }),
                  ].map((stepLabel, idx) => {
                    const done = idx < activeStageIdx;
                    const current = idx === activeStageIdx;
                    return (
                      <div
                        key={stepLabel}
                        className="flex items-center justify-between px-4 py-3 text-[13px]"
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-mono-tabular border transition-colors ${
                              done
                                ? 'border-[var(--cf-orange)] bg-[var(--cf-orange)] text-white'
                                : current
                                ? 'border-[var(--gsc-tau)] text-[var(--gsc-tau)] font-semibold'
                                : 'border-[var(--gsc-border)] text-[var(--gsc-ink-muted)]'
                            }`}
                          >
                            {done ? '✓' : idx + 1}
                          </span>
                          <span
                            className={
                              current
                                ? 'font-medium text-[var(--gsc-ink-primary)]'
                                : done
                                ? 'text-[var(--gsc-ink-secondary)]'
                                : 'text-[var(--gsc-ink-muted)]'
                            }
                          >
                            {stepLabel}
                          </span>
                        </div>
                        <span className="text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                          {done
                            ? L({ 'zh-CN': '完成', 'zh-TW': '完成', 'en-US': 'Done' })
                            : current
                            ? L({ 'zh-CN': '处理中', 'zh-TW': '處理中', 'en-US': 'Running' })
                            : L({ 'zh-CN': '排队', 'zh-TW': '排隊', 'en-US': 'Queued' })}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : queue.length === 0 ? (
              <div className="p-6 space-y-4">
                {renderIntakeForm(false)}
                {readError && (
                  <div className="rounded-[8px] border border-[var(--gsc-crimson)]/40 bg-[var(--gsc-crimson-soft)] px-3.5 py-2.5 text-[12.5px] text-[var(--gsc-crimson)]">
                    {readError}
                  </div>
                )}
              </div>
            ) : (
              /* 分流工作台双栏布局：左侧待处理队列 + 右侧实时预览与口径调节 */
              <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[460px]">
                {/* 左栏：待分流队列 */}
                <div className="lg:col-span-5 flex flex-col border-b lg:border-b-0 lg:border-r border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/25">
                  <div className="flex items-center justify-between gap-2 border-b border-[var(--gsc-border)] px-4 py-3">
                    <div className="flex items-center gap-2 text-[12.5px]">
                      <Layers className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)]" strokeWidth={1.6} />
                      <span className="font-semibold text-[var(--gsc-ink-primary)] tabular-nums">
                        {L({
                          'zh-CN': `待分流队列 (${queue.length})`,
                          'zh-TW': `待分流佇列 (${queue.length})`,
                          'en-US': `Intake Queue (${queue.length})`,
                        })}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setAddingMoreOpen((v) => !v)}
                        className={`inline-flex items-center gap-1 rounded-[6px] px-2 py-1 text-[11.5px] font-medium cursor-pointer transition-colors ${
                          addingMoreOpen
                            ? 'bg-[var(--gsc-surface)] text-[var(--cf-orange)] shadow-[var(--shadow-card)]'
                            : 'text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)]'
                        }`}
                      >
                        <Plus className="h-3 w-3" strokeWidth={1.7} />
                        <span>
                          {addingMoreOpen
                            ? L({ 'zh-CN': '收起添加', 'zh-TW': '收起新增', 'en-US': 'Collapse' })
                            : L({ 'zh-CN': '继续添置', 'zh-TW': '繼續新增', 'en-US': 'Add more' })}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setQueue([]);
                          setSelectedLocalId(null);
                          setAddingMoreOpen(false);
                        }}
                        className="text-[11.5px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-crimson)] cursor-pointer px-1.5 py-1"
                      >
                        {L({ 'zh-CN': '清空', 'zh-TW': '清空', 'en-US': 'Clear' })}
                      </button>
                    </div>
                  </div>

                  {/* 快速补加文件抽屉 */}
                  {addingMoreOpen && (
                    <div className="border-b border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-3.5">
                      {renderIntakeForm(true)}
                    </div>
                  )}

                  {readError && (
                    <div className="m-3 rounded-[7px] border border-[var(--gsc-crimson)]/40 bg-[var(--gsc-crimson-soft)] px-3 py-2 text-[12px] text-[var(--gsc-crimson)]">
                      {readError}
                    </div>
                  )}

                  {/* 队列条目列表 */}
                  <ul
                    className="flex-1 overflow-y-auto divide-y divide-[var(--gsc-border)]"
                    role="listbox"
                    aria-label={L({ 'zh-CN': '待处理资料队列', 'zh-TW': '待處理資料佇列', 'en-US': 'Pending intake queue' })}
                  >
                    {queue.map((item) => {
                      const selected = activeItem?.localId === item.localId;
                      const isCloud = item.track === 'cloud_visual';
                      const Icon = getFileVisualIcon(item.fileName, isCloud);
                      const presetName = getPipelinePreset(item.pipelineId, language).name;

                      return (
                        <li
                          key={item.localId}
                          className={`group relative transition-colors ${
                            selected
                              ? 'bg-[var(--gsc-surface)]'
                              : 'hover:bg-[var(--gsc-surface)]/70'
                          }`}
                        >
                          <div
                            role="option"
                            aria-selected={selected}
                            tabIndex={0}
                            onClick={() => setSelectedLocalId(item.localId)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setSelectedLocalId(item.localId);
                              }
                            }}
                            className="flex items-start gap-3 px-4 py-3 pr-9 cursor-pointer focus:outline-none"
                          >
                            <div
                              className={`h-10 w-10 shrink-0 rounded-[7px] border flex items-center justify-center overflow-hidden p-1 ${
                                selected
                                  ? 'border-[var(--cf-orange)]/60'
                                  : 'border-[var(--gsc-border)]'
                              } bg-[var(--gsc-surface-muted)]`}
                              style={
                                isCloud && item.previewDataUrl
                                  ? {
                                      backgroundImage:
                                        'repeating-conic-gradient(var(--gsc-surface-muted) 0% 25%, transparent 0% 50%)',
                                      backgroundSize: '8px 8px',
                                    }
                                  : undefined
                              }
                            >
                              {item.previewDataUrl ? (
                                <img
                                  src={item.previewDataUrl}
                                  alt={item.fileName}
                                  className="max-h-full max-w-full object-contain"
                                />
                              ) : (
                                <Icon className="h-4 w-4 text-[var(--gsc-ink-muted)]" strokeWidth={1.6} />
                              )}
                            </div>

                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="text-[13px] font-medium text-[var(--gsc-ink-primary)] truncate">
                                {item.customTitle || item.fileName}
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--gsc-ink-muted)]">
                                <span
                                  className={`font-medium ${
                                    isCloud ? 'text-[var(--cf-blue)]' : 'text-[var(--gsc-tau)]'
                                  }`}
                                >
                                  {isCloud
                                    ? L({ 'zh-CN': '云端原件', 'zh-TW': '雲端原件', 'en-US': 'Cloud Raw' })
                                    : presetName}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono-tabular">
                                  {formatBytes(item.fileSizeBytes)}
                                </span>
                                {item.sourceUrl && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>{L({ 'zh-CN': '网页摘录', 'zh-TW': '網頁摘錄', 'en-US': 'Web clip' })}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => removeQueuedItem(item.localId)}
                            className="absolute right-2.5 top-3 rounded-[5px] p-1 text-[var(--gsc-ink-muted)] opacity-70 hover:opacity-100 hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-crimson)] cursor-pointer"
                            aria-label={L({
                              'zh-CN': `移除 ${item.fileName}`,
                              'zh-TW': `移除 ${item.fileName}`,
                              'en-US': `Remove ${item.fileName}`,
                            })}
                          >
                            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* 右栏：实时分流预览与参数台 */}
                {activeItem && (
                  <div className="lg:col-span-7 flex flex-col p-5 space-y-4 overflow-y-auto bg-[var(--gsc-surface)]">
                    {/* 标题修改与处理轨道切换 */}
                    <div className="space-y-3 pb-3.5 border-b border-[var(--gsc-border)]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-[11.5px] text-[var(--gsc-ink-muted)] truncate">
                          {L({ 'zh-CN': '原文件：', 'zh-TW': '原檔案：', 'en-US': 'Original: ' })}
                          {activeItem.fileName} ·{' '}
                          <span className="font-mono-tabular">
                            {formatBytes(activeItem.fileSizeBytes)}
                          </span>
                          {activeItem.width && activeItem.height ? (
                            <span className="font-mono-tabular">
                              {' '}
                              · {activeItem.width}×{activeItem.height} px
                            </span>
                          ) : null}
                        </div>

                        <div
                          className="inline-flex items-center gap-0.5 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5 text-[11.5px]"
                          role="group"
                          aria-label={L({ 'zh-CN': '切换处理轨道', 'zh-TW': '切換處理軌道', 'en-US': 'Switch processing track' })}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              updateQueuedItem(activeItem.localId, (q) => ({
                                ...q,
                                track: 'cloud_visual',
                              }))
                            }
                            className={`inline-flex items-center gap-1 px-2.5 h-7 rounded-[5px] whitespace-nowrap cursor-pointer transition-all ${
                              activeItem.track === 'cloud_visual'
                                ? 'bg-[var(--gsc-surface)] font-medium text-[var(--cf-blue)] shadow-[var(--shadow-card)]'
                                : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                            }`}
                          >
                            <Cloud className="h-3 w-3" strokeWidth={1.6} />
                            <span>{L({ 'zh-CN': '云端原件', 'zh-TW': '雲端原件', 'en-US': 'Cloud Raw' })}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateQueuedItem(activeItem.localId, (q) => ({
                                ...q,
                                track: 'pipeline_canonical',
                              }))
                            }
                            className={`inline-flex items-center gap-1 px-2.5 h-7 rounded-[5px] whitespace-nowrap cursor-pointer transition-all ${
                              activeItem.track === 'pipeline_canonical'
                                ? 'bg-[var(--gsc-surface)] font-medium text-[var(--gsc-tau)] shadow-[var(--shadow-card)]'
                                : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                            }`}
                          >
                            <GitBranch className="h-3 w-3" strokeWidth={1.6} />
                            <span>{L({ 'zh-CN': '口径化流水线', 'zh-TW': '口徑化流水線', 'en-US': 'Canonical Pipeline' })}</span>
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="active-item-custom-title"
                          className="text-[11.5px] font-medium text-[var(--gsc-ink-muted)]"
                        >
                          {L({ 'zh-CN': '入库标题（可随时微调）', 'zh-TW': '入庫標題（可隨時微調）', 'en-US': 'Library title (editable)' })}
                        </label>
                        <input
                          id="active-item-custom-title"
                          type="text"
                          value={activeItem.customTitle}
                          onChange={(e) =>
                            updateQueuedItem(activeItem.localId, (q) => ({
                              ...q,
                              customTitle: e.target.value,
                            }))
                          }
                          placeholder={stripExtension(activeItem.fileName)}
                          className="cf-input-well w-full h-9 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/45 px-3 text-[13.5px] font-medium text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
                        />
                      </div>
                    </div>

                    {activeItem.track === 'cloud_visual' ? (
                      /* 轨道 A：云端视觉原件校验台 */
                      <div className="space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
                            {L({ 'zh-CN': '视觉高保真底板校验', 'zh-TW': '視覺高保真底板校驗', 'en-US': 'Visual backdrop inspection' })}
                          </span>
                          <div className="inline-flex items-center gap-0.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5 text-[11px]">
                            {[
                              { id: 'checker' as VisualBackdrop, label: L({ 'zh-CN': '棋盘格', 'zh-TW': '棋盤格', 'en-US': 'Grid' }) },
                              { id: 'light' as VisualBackdrop, label: L({ 'zh-CN': '浅色底', 'zh-TW': '淺色底', 'en-US': 'Light' }) },
                              { id: 'dark' as VisualBackdrop, label: L({ 'zh-CN': '深色底', 'zh-TW': '深色底', 'en-US': 'Dark' }) },
                            ].map((mode) => (
                              <button
                                key={mode.id}
                                type="button"
                                onClick={() => setVisualBackdrop(mode.id)}
                                className={`px-2 py-1 rounded-[4px] cursor-pointer transition-colors ${
                                  visualBackdrop === mode.id
                                    ? 'bg-[var(--gsc-surface)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-card)]'
                                    : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                                }`}
                              >
                                {mode.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div
                          className={`flex h-[220px] items-center justify-center rounded-[10px] border border-[var(--gsc-border)] p-6 overflow-hidden ${
                            visualBackdrop === 'dark'
                              ? 'bg-[#111114]'
                              : visualBackdrop === 'light'
                              ? 'bg-[#FFFFFF]'
                              : ''
                          }`}
                          style={
                            visualBackdrop === 'checker'
                              ? {
                                  backgroundImage:
                                    'repeating-conic-gradient(var(--gsc-surface-muted) 0% 25%, var(--gsc-surface) 0% 50%)',
                                  backgroundSize: '18px 18px',
                                }
                              : undefined
                          }
                        >
                          {activeItem.previewDataUrl ? (
                            <img
                              src={activeItem.previewDataUrl}
                              alt={activeItem.customTitle || activeItem.fileName}
                              className="max-h-full max-w-full object-contain"
                            />
                          ) : (
                            <div className="text-center space-y-1.5 text-[var(--gsc-ink-muted)]">
                              <ImageIcon className="h-8 w-8 mx-auto" strokeWidth={1.4} />
                              <div className="text-[12px]">
                                {L({
                                  'zh-CN': '非像素预览格式（将保留原始二进制文件）',
                                  'zh-TW': '非像素預覽格式（將保留原始二進位檔案）',
                                  'en-US': 'Non-raster format (raw binary file preserved)',
                                })}
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="rounded-[9px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/40 px-4 py-3 space-y-1.5 text-[12px]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[var(--gsc-ink-muted)]">
                              {L({ 'zh-CN': '云端永久 URI 预览', 'zh-TW': '雲端永久 URI 預覽', 'en-US': 'Permanent Cloud URI' })}
                            </span>
                            <span className="font-mono-tabular text-[var(--cf-blue)] truncate">
                              gsc://cloud/visual-assets/{(activeItem.customTitle || 'asset').slice(0, 20)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[var(--gsc-ink-muted)]">
                              {L({ 'zh-CN': '原件保留策略', 'zh-TW': '原件保留策略', 'en-US': 'Retention policy' })}
                            </span>
                            <span className="text-[var(--gsc-ink-secondary)]">
                              {L({
                                'zh-CN': '不压缩 SVG / 高保真保留原件供跨 Agent 引用',
                                'zh-TW': '不壓縮 SVG / 高保真保留原件供跨 Agent 引用',
                                'en-US': 'Lossless SVG & high-fidelity original for cross-Agent reference',
                              })}
                            </span>
                          </div>
                        </div>
                      </div>
                    ) : (
                      /* 轨道 B：口径化流水线参数与实时产出对比 */
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <div className="text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
                            {L({ 'zh-CN': '选择标准化流水线模板', 'zh-TW': '選擇標準化流水線範本', 'en-US': 'Select canonical pipeline preset' })}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {pipelinePresets.map((preset) => {
                              const selected = activeItem.pipelineId === preset.id;
                              return (
                                <button
                                  key={preset.id}
                                  type="button"
                                  onClick={() =>
                                    updateQueuedItem(activeItem.localId, (q) => ({
                                      ...q,
                                      pipelineId: preset.id,
                                    }))
                                  }
                                  className={`rounded-[8px] border p-2.5 text-left cursor-pointer transition-all ${
                                    selected
                                      ? 'border-[var(--gsc-tau)] bg-[var(--gsc-surface)] ring-1 ring-[var(--gsc-tau)]/20'
                                      : 'border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/35 hover:border-[var(--gsc-border-strong)]'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[12.5px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                                      {preset.name}
                                    </span>
                                    <span className="text-[10.5px] text-[var(--gsc-ink-muted)] shrink-0">
                                      {preset.outputAxis}
                                    </span>
                                  </div>
                                  <p className="mt-1 text-[11px] text-[var(--gsc-ink-muted)] line-clamp-1">
                                    {preset.description}
                                  </p>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* 实时清洗前后对照 */}
                        <div className="rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] overflow-hidden">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/45 px-3.5 py-2">
                            <div className="inline-flex items-center gap-1 rounded-[6px] bg-[var(--gsc-canvas)]/70 p-0.5 border border-[var(--gsc-border)]">
                              <button
                                type="button"
                                onClick={() => setPipelinePreviewTab('canonical')}
                                className={`px-2.5 py-1 rounded-[4px] text-[11.5px] cursor-pointer transition-colors ${
                                  pipelinePreviewTab === 'canonical'
                                    ? 'bg-[var(--gsc-surface)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-card)]'
                                    : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                                }`}
                              >
                                {L({ 'zh-CN': '标准化输出预览', 'zh-TW': '標準化輸出預覽', 'en-US': 'Canonical Output' })}
                              </button>
                              <button
                                type="button"
                                onClick={() => setPipelinePreviewTab('raw')}
                                className={`px-2.5 py-1 rounded-[4px] text-[11.5px] cursor-pointer transition-colors ${
                                  pipelinePreviewTab === 'raw'
                                    ? 'bg-[var(--gsc-surface)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-card)]'
                                    : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                                }`}
                              >
                                {L({ 'zh-CN': '原始输入对照', 'zh-TW': '原始輸入對照', 'en-US': 'Raw Input' })}
                              </button>
                            </div>

                            <span className="text-[11px] text-[var(--gsc-ink-muted)]">
                              {L({
                                'zh-CN': '裁决采纳后将安全销毁原始临时文档',
                                'zh-TW': '裁決採納後將安全銷毀原始臨時文件',
                                'en-US': 'Temporary raw file purged upon acceptance',
                              })}
                            </span>
                          </div>

                          <div className="max-h-[210px] overflow-y-auto p-3.5 text-[12.5px] leading-relaxed">
                            {pipelinePreviewTab === 'canonical' && liveCanonicalPreview ? (
                              <div className="space-y-2.5">
                                <div className="space-y-0.5">
                                  <div className="text-[13.5px] font-semibold text-[var(--gsc-ink-primary)]">
                                    {liveCanonicalPreview.title}
                                  </div>
                                  <div className="text-[11px] text-[var(--gsc-ink-muted)]">
                                    {liveCanonicalPreview.domain} · {liveCanonicalPreview.axis} ·{' '}
                                    {liveCanonicalPreview.canonicalTemplate}
                                  </div>
                                </div>
                                <pre className="whitespace-pre-wrap font-sans text-[12px] leading-relaxed text-[var(--gsc-ink-secondary)]">
                                  {liveCanonicalPreview.content}
                                </pre>
                              </div>
                            ) : (
                              <pre className="whitespace-pre-wrap font-mono-tabular text-[11.5px] leading-relaxed text-[var(--gsc-ink-secondary)]">
                                {activeItem.textContent}
                              </pre>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 弹窗底栏 */}
          {phase === 'staging' && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/60 px-6 py-3.5">
              <div className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                {queue.length === 0
                  ? L({
                      'zh-CN': '可上传文件、粘贴纪要或抓取网页链接，并支持一键载入演示样本',
                      'zh-TW': '可上傳檔案、貼上紀要或擷取網頁連結，並支援一鍵載入示範樣本',
                      'en-US': 'Upload files, paste notes, clip web URLs, or load sample packs',
                    })
                  : L({
                      'zh-CN': `队列共 ${queue.length} 份：云端视觉 ${cloudCount} 份 · 口径化流水线 ${pipelineCount} 份`,
                      'zh-TW': `佇列共 ${queue.length} 份：雲端視覺 ${cloudCount} 份 · 口徑化流水線 ${pipelineCount} 份`,
                      'en-US': `${queue.length} queued: ${cloudCount} cloud visual · ${pipelineCount} canonical pipeline`,
                    })}
              </div>
              <div className="flex items-center gap-2">
                <ActionButton
                  variant="outline"
                  onClick={() => gscActions.closeAddMaterialModal()}
                >
                  {L({ 'zh-CN': '取消', 'zh-TW': '取消', 'en-US': 'Cancel' })}
                </ActionButton>
                <ActionButton
                  variant="cf-primary"
                  disabled={queue.length === 0}
                  onClick={handleRunIntake}
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={1.7} />
                  <span>
                    {queue.length > 0
                      ? L({
                          'zh-CN': `开始分流处理 (${queue.length})`,
                          'zh-TW': `開始分流處理 (${queue.length})`,
                          'en-US': `Start Routing (${queue.length})`,
                        })
                      : L({ 'zh-CN': '开始分流处理', 'zh-TW': '開始分流處理', 'en-US': 'Start Routing' })}
                  </span>
                </ActionButton>
              </div>
            </div>
          )}
        </div>
      </div>

      <VerdictModal
        proposal={verdictTarget}
        onClose={() => setVerdictTarget(null)}
        onAdjudicate={(id, decision) => gscActions.adjudicateProposal(id, decision)}
      />
    </>
  );
};
