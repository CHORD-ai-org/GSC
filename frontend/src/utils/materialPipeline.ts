import { pickLang, type AppLanguage } from '../i18n/locale';
import type { AxisType, ItemKind, PipelinePresetId } from '../types/gsc';

export type IntakeTrack = 'cloud_visual' | 'pipeline_canonical';

export interface PipelinePreset {
  id: PipelinePresetId;
  name: string;
  templateLabel: string;
  description: string;
  outputKind: ItemKind;
  outputAxis: AxisType;
  sections: string[];
  steps: string[];
}

export function getPipelinePresets(language: AppLanguage = 'zh-CN'): PipelinePreset[] {
  const L = (map: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, map);
  return [
    {
      id: 'fact_brief',
      name: L({
        'zh-CN': '标准事实纪要口径',
        'zh-TW': '標準事實紀要口徑',
        'en-US': 'Fact Brief Canonical',
      }),
      templateLabel: L({
        'zh-CN': 'GSC-DOC-01 · 事实纪要标准口径',
        'zh-TW': 'GSC-DOC-01 · 事實紀要標準口徑',
        'en-US': 'GSC-DOC-01 · Fact Brief Canonical',
      }),
      description: L({
        'zh-CN': '剥离寒暄与冗余格式，统一提炼事实背景、核心结论与待核验问题。',
        'zh-TW': '剝離寒暄與冗餘格式，統一提煉事實背景、核心結論與待核驗問題。',
        'en-US': 'Strip noise and boilerplate; extract factual context, core conclusions, and open checks.',
      }),
      outputKind: 'concept',
      outputAxis: '信息',
      sections: [
        L({ 'zh-CN': '背景与上下文边界', 'zh-TW': '背景與上下文邊界', 'en-US': 'Context & Boundaries' }),
        L({ 'zh-CN': '统一口径核心结论', 'zh-TW': '統一口徑核心結論', 'en-US': 'Canonical Conclusions' }),
        L({ 'zh-CN': '关键事实依据', 'zh-TW': '關鍵事實依據', 'en-US': 'Key Factual Evidence' }),
        L({ 'zh-CN': '待核验与分歧项', 'zh-TW': '待核驗與分歧項', 'en-US': 'Open Checks & Conflicts' }),
      ],
      steps: [
        L({ 'zh-CN': '解码与编码归一化', 'zh-TW': '解碼與編碼歸一化', 'en-US': 'Decode & normalize encoding' }),
        L({ 'zh-CN': '噪声剥离与术语统一', 'zh-TW': '雜訊剝離與術語統一', 'en-US': 'Strip noise & unify terms' }),
        L({ 'zh-CN': '装配标准纪要模板', 'zh-TW': '裝配標準紀要範本', 'en-US': 'Assemble canonical brief' }),
      ],
    },
    {
      id: 'interview_evidence',
      name: L({
        'zh-CN': '用户访谈实证口径',
        'zh-TW': '用戶訪談實證口徑',
        'en-US': 'Interview Evidence Canonical',
      }),
      templateLabel: L({
        'zh-CN': 'GSC-DOC-02 · 访谈实证标准口径',
        'zh-TW': 'GSC-DOC-02 · 訪談實證標準口徑',
        'en-US': 'GSC-DOC-02 · Interview Evidence',
      }),
      description: L({
        'zh-CN': '清洗时间轴与口语碎片，统一输出受访对象、真实痛点与行为实证。',
        'zh-TW': '清洗時間軸與口語碎片，統一輸出受訪對象、真實痛點與行為實證。',
        'en-US': 'Clean timestamps and filler; extract participant profile, pain points, and behavioral proof.',
      }),
      outputKind: 'concept',
      outputAxis: '轨迹',
      sections: [
        L({ 'zh-CN': '受访角色与场景', 'zh-TW': '受訪角色與場景', 'en-US': 'Participant & Scenario' }),
        L({ 'zh-CN': '高频痛点与阻碍', 'zh-TW': '高頻痛點與阻礙', 'en-US': 'Frequent Pain Points' }),
        L({ 'zh-CN': '可验证行为事实', 'zh-TW': '可驗證行為事實', 'en-US': 'Verifiable Behaviors' }),
        L({ 'zh-CN': '原话佐证摘要', 'zh-TW': '原話佐證摘要', 'en-US': 'Verbatim Evidence Summary' }),
      ],
      steps: [
        L({ 'zh-CN': '清除时间戳与口语停顿', 'zh-TW': '清除時間戳與口語停頓', 'en-US': 'Remove timestamps & filler' }),
        L({ 'zh-CN': '归并事实断言与情绪描述', 'zh-TW': '歸併事實斷言與情緒描述', 'en-US': 'Separate factual claims from sentiment' }),
        L({ 'zh-CN': '生成实证结构模板', 'zh-TW': '生成實證結構範本', 'en-US': 'Build structured evidence doc' }),
      ],
    },
    {
      id: 'product_decision',
      name: L({
        'zh-CN': '产品需求与决策口径',
        'zh-TW': '產品需求與決策口徑',
        'en-US': 'Product Spec & Decision',
      }),
      templateLabel: L({
        'zh-CN': 'GSC-DOC-03 · 需求决策标准口径',
        'zh-TW': 'GSC-DOC-03 · 需求決策標準口徑',
        'en-US': 'GSC-DOC-03 · Spec & Decision',
      }),
      description: L({
        'zh-CN': '对齐跨团队方案文档写法，提取目标约束、拟定决策与影响范围。',
        'zh-TW': '對齊跨團隊方案文件寫法，提取目標約束、擬定決策與影響範圍。',
        'en-US': 'Standardize cross-team RFCs into goals, constraints, decisions, and blast radius.',
      }),
      outputKind: 'decision',
      outputAxis: '方向',
      sections: [
        L({ 'zh-CN': '目标与边界约束', 'zh-TW': '目標與邊界約束', 'en-US': 'Goals & Constraints' }),
        L({ 'zh-CN': '裁决结论与取舍', 'zh-TW': '裁決結論與取捨', 'en-US': 'Decisions & Tradeoffs' }),
        L({ 'zh-CN': '影响范围与依赖', 'zh-TW': '影響範圍與依賴', 'en-US': 'Impact & Dependencies' }),
        L({ 'zh-CN': '风险与回退边界', 'zh-TW': '風險與回退邊界', 'en-US': 'Risks & Rollback' }),
      ],
      steps: [
        L({ 'zh-CN': '识别目标与约束句式', 'zh-TW': '識別目標與約束句式', 'en-US': 'Detect goals & constraints' }),
        L({ 'zh-CN': '抽取决策项与权衡理由', 'zh-TW': '抽取決策項與權衡理由', 'en-US': 'Extract decisions & rationale' }),
        L({ 'zh-CN': '对齐决策口径模板', 'zh-TW': '對齊決策口徑範本', 'en-US': 'Format into decision template' }),
      ],
    },
    {
      id: 'data_digest',
      name: L({
        'zh-CN': '数据表摘要口径',
        'zh-TW': '資料表摘要口徑',
        'en-US': 'Dataset Digest Canonical',
      }),
      templateLabel: L({
        'zh-CN': 'GSC-DOC-04 · 数据摘要标准口径',
        'zh-TW': 'GSC-DOC-04 · 資料摘要標準口徑',
        'en-US': 'GSC-DOC-04 · Dataset Digest',
      }),
      description: L({
        'zh-CN': '针对 CSV / JSON / 指标报表自动抽取字段纲要、规模分布与异常点。',
        'zh-TW': '針對 CSV / JSON / 指標報表自動抽取欄位綱要、規模分佈與異常點。',
        'en-US': 'Extract schema summary, scale distribution, and anomalies from CSV / JSON / reports.',
      }),
      outputKind: 'hypothesis',
      outputAxis: '立场',
      sections: [
        L({ 'zh-CN': '数据集规模与字段纲要', 'zh-TW': '資料集規模與欄位綱要', 'en-US': 'Dataset Scale & Schema' }),
        L({ 'zh-CN': '关键指标与区间分布', 'zh-TW': '關鍵指標與區間分佈', 'en-US': 'Key Metrics & Distribution' }),
        L({ 'zh-CN': '观测到的异常信号', 'zh-TW': '觀測到的異常信號', 'en-US': 'Observed Anomalies' }),
        L({ 'zh-CN': '后续核查建议', 'zh-TW': '後續核查建議', 'en-US': 'Follow-up Checks' }),
      ],
      steps: [
        L({ 'zh-CN': '解析结构化列与键值', 'zh-TW': '解析結構化欄與鍵值', 'en-US': 'Parse columns & keys' }),
        L({ 'zh-CN': '计算样本量与字段覆盖', 'zh-TW': '計算樣本量與欄位覆蓋', 'en-US': 'Compute row counts & coverage' }),
        L({ 'zh-CN': '生成统一数据摘要', 'zh-TW': '生成統一資料摘要', 'en-US': 'Generate canonical digest' }),
      ],
    },
  ];
}

export const PIPELINE_PRESETS: PipelinePreset[] = getPipelinePresets('zh-CN');

export function getPipelinePreset(
  id: PipelinePresetId,
  language: AppLanguage = 'zh-CN'
): PipelinePreset {
  const presets = getPipelinePresets(language);
  return presets.find((p) => p.id === id) ?? presets[0];
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export interface ClassificationResult {
  track: IntakeTrack;
  reason: string;
  suggestedPipelineId: PipelinePresetId;
  isVisualFile: boolean;
}

const VISUAL_EXTS = new Set([
  'svg',
  'png',
  'jpg',
  'jpeg',
  'webp',
  'gif',
  'ico',
  'avif',
  'fig',
  'sketch',
  'psd',
  'ai',
  'eps',
]);

export function classifyIntakeFile(
  fileName: string,
  mimeType = '',
  language: AppLanguage = 'zh-CN'
): ClassificationResult {
  const L = (map: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, map);
  const lowerName = fileName.toLowerCase();
  const ext = lowerName.includes('.') ? lowerName.split('.').pop() ?? '' : '';
  const lowerMime = mimeType.toLowerCase();

  const isVisualMime = lowerMime.startsWith('image/');
  const isVisualExt = VISUAL_EXTS.has(ext);
  const isVisual = isVisualMime || isVisualExt;

  let suggestedPipelineId: PipelinePresetId = 'fact_brief';
  if (ext === 'csv' || ext === 'tsv' || ext === 'json' || /(指标|数据|报表|metric|report|data)/i.test(lowerName)) {
    suggestedPipelineId = 'data_digest';
  } else if (/(访谈|录音|反馈|用户|interview|transcript|feedback|survey)/i.test(lowerName)) {
    suggestedPipelineId = 'interview_evidence';
  } else if (/(prd|需求|决策|架构|方案|spec|rfc|decision|proposal)/i.test(lowerName)) {
    suggestedPipelineId = 'product_decision';
  }

  if (isVisual) {
    return {
      track: 'cloud_visual',
      isVisualFile: true,
      suggestedPipelineId,
      reason: L({
        'zh-CN': '视觉文件 · 云端托管',
        'zh-TW': '視覺檔案 · 雲端託管',
        'en-US': 'Visual asset · Cloud hosted',
      }),
    };
  }

  return {
    track: 'pipeline_canonical',
    isVisualFile: false,
    suggestedPipelineId,
    reason: L({
      'zh-CN': '文本/数据 · 口径化流水线',
      'zh-TW': '文字/資料 · 口徑化流水線',
      'en-US': 'Text/data · Canonical pipeline',
    }),
  };
}

export function sanitizeSvgMarkup(rawSvg: string): string {
  return rawSvg
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|xlink:href)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '')
    .trim();
}

export interface ReadIntakeFileResult {
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  previewDataUrl?: string;
  width?: number;
  height?: number;
  isSvg?: boolean;
  textContent: string;
}

function readAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function compressImageDataUrl(
  rawDataUrl: string,
  mimeType: string
): Promise<{ dataUrl: string; width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const origW = img.naturalWidth || 320;
      const origH = img.naturalHeight || 240;
      const maxDim = 900;
      const scale = Math.min(1, maxDim / Math.max(origW, origH));
      const targetW = Math.max(1, Math.round(origW * scale));
      const targetH = Math.max(1, Math.round(origH * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ dataUrl: rawDataUrl, width: origW, height: origH });
        return;
      }
      ctx.drawImage(img, 0, 0, targetW, targetH);
      const keepPng = mimeType.includes('png') || mimeType.includes('webp');
      const outUrl = canvas.toDataURL(keepPng ? 'image/png' : 'image/jpeg', 0.86);
      resolve({
        dataUrl: outUrl.length < rawDataUrl.length ? outUrl : rawDataUrl,
        width: origW,
        height: origH,
      });
    };
    img.onerror = () => resolve({ dataUrl: rawDataUrl, width: 0, height: 0 });
    img.src = rawDataUrl;
  });
}

export async function readBrowserFileForIntake(
  file: File,
  language: AppLanguage = 'zh-CN'
): Promise<ReadIntakeFileResult> {
  const L = (map: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, map);
  const mime = file.type || '';
  const lower = file.name.toLowerCase();
  const isSvg = mime.includes('svg') || lower.endsWith('.svg');
  const isRasterImage =
    !isSvg &&
    (mime.startsWith('image/') ||
      /\.(png|jpg|jpeg|webp|gif|ico|avif)$/i.test(lower));

  if (isSvg) {
    const rawSvg = await readAsText(file);
    const cleanSvg = sanitizeSvgMarkup(rawSvg);
    const previewDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cleanSvg)}`;
    const widthMatch = cleanSvg.match(/viewBox=["']\s*[\d.-]+\s+[\d.-]+\s+([\d.]+)\s+([\d.]+)/i);
    const width = widthMatch ? Math.round(Number(widthMatch[1])) : 256;
    const height = widthMatch ? Math.round(Number(widthMatch[2])) : 256;
    return {
      fileName: file.name,
      mimeType: 'image/svg+xml',
      fileSizeBytes: file.size,
      previewDataUrl,
      width,
      height,
      isSvg: true,
      textContent: cleanSvg.slice(0, 8000),
    };
  }

  if (isRasterImage) {
    const rawUrl = await readAsDataUrl(file);
    const { dataUrl, width, height } = await compressImageDataUrl(rawUrl, mime);
    return {
      fileName: file.name,
      mimeType: mime || 'image/png',
      fileSizeBytes: file.size,
      previewDataUrl: dataUrl,
      width,
      height,
      isSvg: false,
      textContent: L({
        'zh-CN': `视觉文件「${file.name}」（${width}×${height} px，${formatBytes(file.size)}）。若改走 Pipeline，将基于文件元信息与命名上下文提炼视觉资产摘要。`,
        'zh-TW': `視覺檔案「${file.name}」（${width}×${height} px，${formatBytes(file.size)}）。若改走 Pipeline，將基於檔案元資訊與命名上下文提煉視覺資產摘要。`,
        'en-US': `Visual file "${file.name}" (${width}×${height} px, ${formatBytes(file.size)}). If routed through Pipeline, a visual asset brief will be extracted from metadata and filename context.`,
      }),
    };
  }

  const isLikelyText =
    mime.startsWith('text/') ||
    mime.includes('json') ||
    mime.includes('xml') ||
    /\.(md|markdown|txt|csv|tsv|json|yaml|yml|log|html|htm|xml)$/i.test(lower);

  if (isLikelyText) {
    const text = await readAsText(file);
    return {
      fileName: file.name,
      mimeType: mime || 'text/plain',
      fileSizeBytes: file.size,
      textContent: text.slice(0, 24000),
    };
  }

  return {
    fileName: file.name,
    mimeType: mime || 'application/octet-stream',
    fileSizeBytes: file.size,
    textContent: L({
      'zh-CN': `已读取文档「${file.name}」（体积 ${formatBytes(file.size)}）。该文件包含结构化段落与附件描述，已交由口径化流水线抽取核心字段与摘要。`,
      'zh-TW': `已讀取文件「${file.name}」（體積 ${formatBytes(file.size)}）。該檔案包含結構化段落與附件描述，已交由口徑化流水線抽取核心欄位與摘要。`,
      'en-US': `Loaded document "${file.name}" (${formatBytes(file.size)}). Structured sections and attachment metadata have been routed to the canonical pipeline.`,
    }),
  };
}

export interface CanonicalDocOutput {
  title: string;
  summary: string;
  content: string;
  domain: string;
  axis: AxisType;
  kind: ItemKind;
  tags: string[];
  fields: Record<string, string>;
  pipelineId: PipelinePresetId;
  pipelineName: string;
  canonicalTemplate: string;
}

export function runCanonicalPipeline(params: {
  fileName: string;
  fileSizeBytes: number;
  rawText: string;
  pipelineId: PipelinePresetId;
  clusterName?: string;
  language?: AppLanguage;
}): CanonicalDocOutput {
  const language: AppLanguage = params.language ?? 'zh-CN';
  const L = (map: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, map);
  const preset = getPipelinePreset(params.pipelineId, language);
  const baseTitle =
    params.fileName.replace(/\.[^/.]+$/, '').trim() ||
    L({ 'zh-CN': '未命名资料', 'zh-TW': '未命名資料', 'en-US': 'Untitled material' });
  const cleanedRaw = params.rawText
    .replace(/\r\n/g, '\n')
    .replace(/\[\d{1,2}:\d{2}(?::\d{2})?\]/g, '')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const nonEmptyLines = cleanedRaw
    .split('\n')
    .map((l) => l.replace(/^[-*•>\s]+/, '').trim())
    .filter((l) => l.length > 1);

  const keyPoints = nonEmptyLines.slice(0, 4);
  const detailPoints = nonEmptyLines.slice(4, 9);

  let dataSummaryLine = '';
  let dataFields: Record<string, string> = {};
  if (params.pipelineId === 'data_digest') {
    const lower = params.fileName.toLowerCase();
    const listSep = language === 'en-US' ? ', ' : '、';
    if (lower.endsWith('.json')) {
      try {
        const parsed = JSON.parse(cleanedRaw);
        const isArr = Array.isArray(parsed);
        const keys = isArr
          ? Object.keys((parsed[0] as Record<string, unknown>) ?? {})
          : Object.keys((parsed as Record<string, unknown>) ?? {});
        const keysText = keys.slice(0, 8).join(listSep) || L({ 'zh-CN': '无', 'zh-TW': '無', 'en-US': 'none' });
        dataSummaryLine = isArr
          ? L({
              'zh-CN': `共解析 ${parsed.length} 条记录，核心字段包括：${keysText}。`,
              'zh-TW': `共解析 ${parsed.length} 條記錄，核心欄位包括：${keysText}。`,
              'en-US': `Parsed ${parsed.length} records; key fields include: ${keysText}.`,
            })
          : L({
              'zh-CN': `解析 JSON 对象结构，顶层键包含：${keysText}。`,
              'zh-TW': `解析 JSON 對象結構，頂層鍵包含：${keysText}。`,
              'en-US': `Parsed JSON object with top-level keys: ${keysText}.`,
            });
        dataFields = {
          [L({ 'zh-CN': '数据结构', 'zh-TW': '資料結構', 'en-US': 'Data structure' })]: isArr
            ? L({
                'zh-CN': `记录数组 (${parsed.length} 行)`,
                'zh-TW': `記錄陣列 (${parsed.length} 行)`,
                'en-US': `Record array (${parsed.length} rows)`,
              })
            : L({ 'zh-CN': '键值对象', 'zh-TW': '鍵值對象', 'en-US': 'Key-value object' }),
          [L({ 'zh-CN': '提取字段', 'zh-TW': '提取欄位', 'en-US': 'Extracted fields' })]:
            keys.slice(0, 6).join(', ') || L({ 'zh-CN': '已归一化', 'zh-TW': '已歸一化', 'en-US': 'Normalized' }),
        };
      } catch {
        dataSummaryLine = L({
          'zh-CN': '按半结构化文本完成键值抽取与口径整理。',
          'zh-TW': '按半結構化文字完成鍵值抽取與口徑整理。',
          'en-US': 'Extracted key-value structure from semi-structured text.',
        });
      }
    } else if (lower.endsWith('.csv') || lower.endsWith('.tsv')) {
      const sep = lower.endsWith('.tsv') ? '\t' : ',';
      const rows = cleanedRaw.split('\n').filter((r) => r.trim().length > 0);
      const headers = (rows[0] ?? '').split(sep).map((h) => h.trim()).filter(Boolean);
      const rowCount = Math.max(0, rows.length - 1);
      const headersText = headers.slice(0, 8).join(listSep) || L({ 'zh-CN': '未命名列', 'zh-TW': '未命名欄', 'en-US': 'unnamed columns' });
      dataSummaryLine = L({
        'zh-CN': `共 ${rowCount} 行数据记录，识别出 ${headers.length} 个标准列：${headersText}。`,
        'zh-TW': `共 ${rowCount} 行資料記錄，識別出 ${headers.length} 個標準欄：${headersText}。`,
        'en-US': `${rowCount} data rows with ${headers.length} columns detected: ${headersText}.`,
      });
      dataFields = {
        [L({ 'zh-CN': '样本行数', 'zh-TW': '樣本行數', 'en-US': 'Row count' })]: L({
          'zh-CN': `${rowCount} 行`,
          'zh-TW': `${rowCount} 行`,
          'en-US': `${rowCount} rows`,
        }),
        [L({ 'zh-CN': '标准列纲要', 'zh-TW': '標準欄綱要', 'en-US': 'Column schema' })]:
          headers.slice(0, 6).join(', ') || L({ 'zh-CN': '未检测到表头', 'zh-TW': '未檢測到表頭', 'en-US': 'No header detected' }),
      };
    }
  }

  const conclusionText =
    dataSummaryLine ||
    keyPoints.join(language === 'en-US' ? '; ' : '；') ||
    L({
      'zh-CN': `已完成对「${params.fileName}」的噪声清理与口径统一。`,
      'zh-TW': `已完成對「${params.fileName}」的雜訊清理與口徑統一。`,
      'en-US': `Cleaned noise and standardized "${params.fileName}" into canonical format.`,
    });

  const evidenceBullets =
    detailPoints.length > 0
      ? detailPoints.map((p, idx) => `${idx + 1}. ${p}`).join('\n')
      : keyPoints.length > 0
      ? keyPoints.map((p, idx) => `${idx + 1}. ${p}`).join('\n')
      : L({
          'zh-CN': `1. 来源文件「${params.fileName}」（${formatBytes(params.fileSizeBytes)}）已转换为统一结构化表述。`,
          'zh-TW': `1. 來源檔案「${params.fileName}」（${formatBytes(params.fileSizeBytes)}）已轉換為統一結構化表述。`,
          'en-US': `1. Source file "${params.fileName}" (${formatBytes(params.fileSizeBytes)}) converted into canonical structure.`,
        });

  const canonicalContent = [
    `【${preset.sections[0]}】`,
    L({
      'zh-CN': `归属范围：${params.clusterName ?? '待关联 Cluster'} · 原件「${params.fileName}」已通过「${preset.name}」执行口径清洗。`,
      'zh-TW': `歸屬範圍：${params.clusterName ?? '待關聯 Cluster'} · 原件「${params.fileName}」已透過「${preset.name}」執行口徑清洗。`,
      'en-US': `Scope: ${params.clusterName ?? 'Unassigned Cluster'} · Source "${params.fileName}" standardized via "${preset.name}".`,
    }),
    '',
    `【${preset.sections[1]}】`,
    conclusionText,
    '',
    `【${preset.sections[2]}】`,
    evidenceBullets,
    '',
    `【${preset.sections[3]}】`,
    L({
      'zh-CN': '已剔除原始文本冗余排版；原始文档将在本提案采纳后永久销毁，仅保留当前标准化结构文档。',
      'zh-TW': '已剔除原始文字冗餘排版；原始文件將在本提案採納後永久銷毀，僅保留目前標準化結構文件。',
      'en-US': 'Redundant formatting stripped; the raw source will be permanently purged upon acceptance, keeping only this canonical document.',
    }),
  ].join('\n');

  const summary =
    conclusionText.length > 120 ? `${conclusionText.slice(0, 118)}…` : conclusionText;

  const domain =
    params.clusterName && params.clusterName.includes('床垫')
      ? L({ 'zh-CN': '硬件与用户研究', 'zh-TW': '硬體與用戶研究', 'en-US': 'Hardware & User Research' })
      : params.clusterName && params.clusterName.includes('Agent')
      ? L({ 'zh-CN': 'Agent 架构', 'zh-TW': 'Agent 架構', 'en-US': 'Agent Architecture' })
      : L({ 'zh-CN': '统一口径文档', 'zh-TW': '統一口徑文件', 'en-US': 'Canonical Document' });

  const fields: Record<string, string> = {
    [L({ 'zh-CN': '口径模板', 'zh-TW': '口徑範本', 'en-US': 'Canonical template' })]: preset.templateLabel,
    [L({ 'zh-CN': '归属流水线', 'zh-TW': '歸屬流水線', 'en-US': 'Pipeline' })]: preset.name,
    [L({ 'zh-CN': '核心结论', 'zh-TW': '核心結論', 'en-US': 'Core takeaway' })]: summary,
    [L({ 'zh-CN': '原件处置', 'zh-TW': '原件處置', 'en-US': 'Raw file handling' })]: L({
      'zh-CN': '裁决采纳后销毁原始文档',
      'zh-TW': '裁決採納後銷毀原始文件',
      'en-US': 'Purge raw document after verdict',
    }),
    [L({ 'zh-CN': '原件体积', 'zh-TW': '原件體積', 'en-US': 'Original size' })]: formatBytes(params.fileSizeBytes),
    ...dataFields,
  };

  return {
    title: L({
      'zh-CN': `${baseTitle}（标准口径）`,
      'zh-TW': `${baseTitle}（標準口徑）`,
      'en-US': `${baseTitle} (Canonical)`,
    }),
    summary,
    content: canonicalContent,
    domain,
    axis: preset.outputAxis,
    kind: preset.outputKind,
    tags: [
      L({ 'zh-CN': '口径化文档', 'zh-TW': '口徑化文件', 'en-US': 'Canonical Doc' }),
      preset.name,
    ],
    fields,
    pipelineId: preset.id,
    pipelineName: preset.name,
    canonicalTemplate: preset.templateLabel,
  };
}
