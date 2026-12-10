import { resolveMaterialFormat, type MaterialBrandFormat } from '../components/ui/MaterialFormatLogo';
import { pickLang, type AppLanguage } from '../i18n/locale';
import type {
  Cluster,
  ExtensionGatewayState,
  Item,
  Proposal,
} from '../types/gsc';

export interface RepoFileEntry {
  id: string;
  item: Item;
  fileName: string;
  ext: string;
  format: MaterialBrandFormat;
  badgeLabel: string;
  folderId: string;
  selected: boolean;
  isDraft: boolean;
  sharedAcross: boolean;
  sizeLabel: string;
}

export interface RepoFolderGroup {
  id: string;
  name: string;
  pathLabel: string;
  tintColor: string;
  description: string;
  files: RepoFileEntry[];
}

export interface ArchSourceBranch {
  id: string;
  channelKey: string;
  kicker: string;
  slug: string;
  title: string;
  subtitle: string;
  statusLabel: 'Synced' | 'Draft' | 'Empty';
  statusTone: 'emerald' | 'amber' | 'muted';
  itemCount: number;
  selectedCount: number;
  lastTouchedAt: string;
  itemIds: string[];
  primaryFormat: MaterialBrandFormat;
}

export interface ArchDeploymentNode {
  id: string;
  kicker: string;
  slug: string;
  title: string;
  subtitle: string;
  statusLabel: string;
  statusTone: 'emerald' | 'amber' | 'muted' | 'orange';
  metricLabel: string;
  metricValue: string;
  updatedAt: string;
  actionType: 'passport' | 'extension' | 'members' | 'sync';
  primaryActionLabel: string;
  secondaryActionLabel: string;
}

export interface ClusterArchitectureProjection {
  root: {
    id: string;
    kicker: string;
    slug: string;
    title: string;
    subtitle: string;
    statusLabel: string;
    statusTone: 'emerald' | 'amber';
    selectedCount: number;
    totalCount: number;
    objectCount: number;
    pendingCount: number;
    lastTouchedAt: string;
  };
  sourceBranches: ArchSourceBranch[];
  deploymentTargets: ArchDeploymentNode[];
}

function getFileExtensionForFormat(format: MaterialBrandFormat, badgeLabel: string): string {
  switch (format) {
    case 'pdf':
      return 'pdf';
    case 'excel':
      return badgeLabel.toLowerCase() === 'csv' ? 'csv' : 'xlsx';
    case 'word':
      return 'docx';
    case 'markdown':
      return 'md';
    case 'json':
      return badgeLabel.toLowerCase() === 'yaml' ? 'yaml' : 'json';
    case 'svg':
      return 'svg';
    case 'image':
      return badgeLabel.toLowerCase() || 'png';
    case 'figma':
      return 'fig';
    case 'github':
      return 'repo';
    case 'notion':
      return 'notion';
    case 'feishu':
      return 'lark';
    case 'gmail':
      return 'eml';
    default:
      return 'md';
  }
}

function sanitizeFileSlug(rawTitle: string): string {
  const cleaned = rawTitle
    .replace(/[·：:？?！!《》「」【】()（）/\\]/g, ' ')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 42);
  return cleaned || 'untitled-material';
}

function estimateSizeLabel(item: Item): string {
  if (item.cloudAsset?.fileSizeBytes) {
    const kb = Math.max(1, Math.round(item.cloudAsset.fileSizeBytes / 1024));
    return kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`;
  }
  if (item.pipelineMeta?.originalSizeBytes) {
    const kb = Math.max(1, Math.round(item.pipelineMeta.originalSizeBytes / 1024));
    return `${kb} KB`;
  }
  const bytes = Math.max(1.2, (item.content.length * 2.4) / 1024);
  return `${bytes.toFixed(1)} KB`;
}

export function projectClusterRepoTree(
  cluster: Cluster,
  clusterItems: Item[],
  clusterObjects: Item[],
  language: AppLanguage = 'zh-CN'
): RepoFolderGroup[] {
  const L = (map: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, map);

  const folderDefs: Record<
    string,
    { name: string; pathLabel: string; tintColor: string; description: string }
  > = {
    research: {
      name: 'research',
      pathLabel: 'research/',
      tintColor: '#60A5FA',
      description: L({
        'zh-CN': '用户访谈、竞品拆解与实证原始记录',
        'zh-TW': '用戶訪談、競品拆解與實證原始記錄',
        'en-US': 'User interviews, teardown notes, and primary field records',
      }),
    },
    specs: {
      name: 'specs',
      pathLabel: 'specs/',
      tintColor: '#38BDF8',
      description: L({
        'zh-CN': '技术规范、工程验证与系统架构文档',
        'zh-TW': '技術規範、工程驗證與系統架構文件',
        'en-US': 'Technical specs, engineering validation, and architecture docs',
      }),
    },
    meetings: {
      name: 'meetings',
      pathLabel: 'meetings/',
      tintColor: '#6366F1',
      description: L({
        'zh-CN': '周会纪要、路线争议对话与评审记录',
        'zh-TW': '週會紀要、路線爭議對話與評審記錄',
        'en-US': 'Meeting minutes, roadmap threads, and review transcripts',
      }),
    },
    data: {
      name: 'data',
      pathLabel: 'data/',
      tintColor: '#34D399',
      description: L({
        'zh-CN': 'BOM 模型、数据报表与渠道试销统计',
        'zh-TW': 'BOM 模型、資料報表與管道試銷統計',
        'en-US': 'BOM models, metric reports, and channel trial numbers',
      }),
    },
    assets: {
      name: 'assets',
      pathLabel: 'assets/',
      tintColor: '#A78BFA',
      description: L({
        'zh-CN': '云端视觉原件、Figma 与 SVG 资产',
        'zh-TW': '雲端視覺原件、Figma 與 SVG 資產',
        'en-US': 'Cloud visual originals, Figma frames, and SVG assets',
      }),
    },
    drafts: {
      name: 'drafts',
      pathLabel: 'drafts/',
      tintColor: '#E57DA8',
      description: L({
        'zh-CN': '插件捕获与待转正随手草稿',
        'zh-TW': '外掛捕獲與待轉正隨手草稿',
        'en-US': 'Extension captures and unpromoted drafts',
      }),
    },
  };

  const buckets: Record<string, RepoFileEntry[]> = {
    research: [],
    specs: [],
    meetings: [],
    data: [],
    assets: [],
    drafts: [],
  };

  clusterItems.forEach((item) => {
    const { format, badgeLabel } = resolveMaterialFormat(item);
    const ext = getFileExtensionForFormat(format, badgeLabel);
    const fileName = `${sanitizeFileSlug(item.title)}.${ext}`;

    let folderId = 'research';
    if (item.isDraft) {
      folderId = 'drafts';
    } else if (
      item.storageMode === 'cloud_visual' ||
      format === 'image' ||
      format === 'svg' ||
      format === 'figma'
    ) {
      folderId = 'assets';
    } else if (format === 'excel' || format === 'json') {
      folderId = 'data';
    } else if (item.kind === 'conversation' || format === 'feishu' || format === 'gmail') {
      folderId = 'meetings';
    } else if (
      format === 'github' ||
      format === 'pdf' ||
      /架构|工程|协议|规范|设计|测试/.test(`${item.domain} ${item.title}`)
    ) {
      folderId = 'specs';
    }

    buckets[folderId].push({
      id: item.id,
      item,
      fileName,
      ext,
      format,
      badgeLabel,
      folderId,
      selected: cluster.selectedSourceIds.includes(item.id),
      isDraft: Boolean(item.isDraft),
      sharedAcross: item.clusterIds.length > 1,
      sizeLabel: estimateSizeLabel(item),
    });
  });

  const nonEmpty = Object.entries(folderDefs)
    .map(([id, def]) => ({
      id,
      ...def,
      files: buckets[id] ?? [],
    }))
    .filter((g) => g.files.length > 0);

  if (nonEmpty.length === 0 && clusterObjects.length > 0) {
    return [
      {
        id: 'decisions',
        name: 'decisions',
        pathLabel: 'decisions/',
        tintColor: '#0285FF',
        description: L({
          'zh-CN': '已沉淀结构化决策与概念索引',
          'zh-TW': '已沉澱結構化決策與概念索引',
          'en-US': 'Confirmed structured decisions and concept index',
        }),
        files: clusterObjects.map((obj) => {
          const { format, badgeLabel } = resolveMaterialFormat(obj);
          return {
            id: obj.id,
            item: obj,
            fileName: `${sanitizeFileSlug(obj.title)}.md`,
            ext: 'md',
            format,
            badgeLabel,
            folderId: 'decisions',
            selected: true,
            isDraft: false,
            sharedAcross: obj.clusterIds.length > 1,
            sizeLabel: estimateSizeLabel(obj),
          };
        }),
      },
    ];
  }

  return nonEmpty;
}

export function projectClusterArchitectureGraph(
  cluster: Cluster,
  clusterItems: Item[],
  clusterObjects: Item[],
  pendingProposals: Proposal[],
  extension: ExtensionGatewayState,
  language: AppLanguage = 'zh-CN'
): ClusterArchitectureProjection {
  const L = (map: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, map);
  const clusterSlug = cluster.id.replace('cluster_', 'cluster-');

  const channelMap = new Map<
    string,
    {
      channelKey: string;
      kicker: string;
      slug: string;
      title: string;
      items: Item[];
      primaryFormat: MaterialBrandFormat;
    }
  >();

  clusterItems.forEach((item) => {
    const { format } = resolveMaterialFormat(item);
    const src = `${item.sourceName} ${item.sourceType}`.toLowerCase();

    let channelKey = 'local-docs';
    let kicker = 'Source · Docs';
    let slug = 'local-documents';
    let title = L({
      'zh-CN': '本地文档与结构化研究',
      'zh-TW': '本地文件與結構化研究',
      'en-US': 'Local docs & structured research',
    });
    let primaryFormat: MaterialBrandFormat = format;

    if (item.sourceUrl || /扩展|插件|web|chrome|browser/.test(src)) {
      channelKey = 'web-capture';
      kicker = 'Source · Web';
      slug = 'extension-captures';
      title = L({
        'zh-CN': '浏览器扩展与网页捕获',
        'zh-TW': '瀏覽器擴充功能與網頁捕獲',
        'en-US': 'Browser extension & web captures',
      });
    } else if (/notion/.test(src)) {
      channelKey = 'notion';
      kicker = 'Source · Notion';
      slug = 'notion-knowledge-base';
      title = L({
        'zh-CN': 'Notion 访谈与数据库',
        'zh-TW': 'Notion 訪談與資料庫',
        'en-US': 'Notion interviews & databases',
      });
      primaryFormat = 'notion';
    } else if (/飞书|lark/.test(src)) {
      channelKey = 'feishu';
      kicker = 'Source · Feishu';
      slug = 'feishu-discussions';
      title = L({
        'zh-CN': '飞书纪要与同步会话',
        'zh-TW': '飛書紀要與同步會話',
        'en-US': 'Feishu minutes & synced threads',
      });
      primaryFormat = 'feishu';
    } else if (/github|仓库|repo/.test(src)) {
      channelKey = 'github';
      kicker = 'Source · GitHub';
      slug = 'github-repository';
      title = L({
        'zh-CN': 'GitHub 仓库与工程规范',
        'zh-TW': 'GitHub 倉庫與工程規範',
        'en-US': 'GitHub repos & engineering specs',
      });
      primaryFormat = 'github';
    } else if (format === 'excel') {
      channelKey = 'spreadsheets';
      kicker = 'Source · Sheets';
      slug = 'bom-and-metrics';
      title = L({
        'zh-CN': '成本测算与渠道表格',
        'zh-TW': '成本測算與管道表格',
        'en-US': 'Cost models & channel sheets',
      });
      primaryFormat = 'excel';
    } else if (format === 'pdf' || item.storageMode === 'canonical_doc') {
      channelKey = 'reports';
      kicker = 'Source · Reports';
      slug = 'verified-reports';
      title = L({
        'zh-CN': '实验室报告与口径归档',
        'zh-TW': '實驗室報告與口徑歸檔',
        'en-US': 'Lab reports & canonical archives',
      });
      primaryFormat = 'pdf';
    } else if (item.storageMode === 'cloud_visual' || format === 'figma' || format === 'svg' || format === 'image') {
      channelKey = 'visual-assets';
      kicker = 'Source · Assets';
      slug = 'cloud-visual-assets';
      title = L({
        'zh-CN': '云端视觉原件与设计稿',
        'zh-TW': '雲端視覺原件與設計稿',
        'en-US': 'Cloud visuals & design comps',
      });
    }

    const existing = channelMap.get(channelKey);
    if (existing) {
      existing.items.push(item);
    } else {
      channelMap.set(channelKey, {
        channelKey,
        kicker,
        slug,
        title,
        items: [item],
        primaryFormat,
      });
    }
  });

  const sourceBranches: ArchSourceBranch[] = Array.from(channelMap.values())
    .slice(0, 4)
    .map((group) => {
      const selectedCount = group.items.filter((i) =>
        cluster.selectedSourceIds.includes(i.id)
      ).length;
      const draftCount = group.items.filter((i) => i.isDraft).length;
      const latest =
        [...group.items].sort((a, b) =>
          b.lastTouchedAt.localeCompare(a.lastTouchedAt)
        )[0]?.lastTouchedAt ?? cluster.lastTouchedAt;

      return {
        id: `branch_${group.channelKey}`,
        channelKey: group.channelKey,
        kicker: group.kicker,
        slug: group.slug,
        title: group.title,
        subtitle: L({
          'zh-CN': `纳入边界 ${selectedCount}/${group.items.length} 份${draftCount > 0 ? ` · ${draftCount} 草稿` : ''}`,
          'zh-TW': `納入邊界 ${selectedCount}/${group.items.length} 份${draftCount > 0 ? ` · ${draftCount} 草稿` : ''}`,
          'en-US': `${selectedCount}/${group.items.length} in scope${draftCount > 0 ? ` · ${draftCount} drafts` : ''}`,
        }),
        statusLabel: draftCount > 0 && selectedCount === 0 ? 'Draft' : 'Synced',
        statusTone: draftCount > 0 && selectedCount === 0 ? 'amber' : 'emerald',
        itemCount: group.items.length,
        selectedCount,
        lastTouchedAt: latest,
        itemIds: group.items.map((i) => i.id),
        primaryFormat: group.primaryFormat,
      };
    });

  const canonicalCount = clusterItems.filter(
    (i) => i.storageMode === 'canonical_doc'
  ).length;
  const cloudAssetCount = clusterItems.filter(
    (i) => i.storageMode === 'cloud_visual'
  ).length;
  const extCapturesForCluster = extension.recentCaptures.filter((cap) =>
    cap.contextIds.includes(cluster.id)
  ).length;

  const deploymentTargets: ArchDeploymentNode[] = [
    {
      id: 'deploy_passport',
      kicker: 'Deployment · MCP',
      slug: `passport-${clusterSlug}`,
      title: L({
        'zh-CN': 'Context Passport 分发端',
        'zh-TW': 'Context Passport 分發端',
        'en-US': 'Context Passport Endpoint',
      }),
      subtitle: L({
        'zh-CN': `向外部 Agent 暴露 ${cluster.selectedSourceIds.length} 份边界材料与 ${clusterObjects.length} 项共识`,
        'zh-TW': `向外部 Agent 暴露 ${cluster.selectedSourceIds.length} 份邊界材料與 ${clusterObjects.length} 項共識`,
        'en-US': `Expose ${cluster.selectedSourceIds.length} scoped sources & ${clusterObjects.length} objects to Agents`,
      }),
      statusLabel: cluster.selectedSourceIds.length > 0 ? 'Active' : 'Standby',
      statusTone: cluster.selectedSourceIds.length > 0 ? 'emerald' : 'muted',
      metricLabel: 'Objects',
      metricValue: L({
        'zh-CN': `${clusterObjects.length} 项`,
        'zh-TW': `${clusterObjects.length} 項`,
        'en-US': `${clusterObjects.length}`,
      }),
      updatedAt: cluster.lastTouchedAt,
      actionType: 'passport',
      primaryActionLabel: L({ 'zh-CN': '携带卡', 'zh-TW': '攜帶卡', 'en-US': 'Passport' }),
      secondaryActionLabel: L({ 'zh-CN': '日志', 'zh-TW': '日誌', 'en-US': 'Logs' }),
    },
    {
      id: 'deploy_extension',
      kicker: 'Deployment · Gateway',
      slug: 'chrome-extension-relay',
      title: L({
        'zh-CN': '浏览器扩展捕获通道',
        'zh-TW': '瀏覽器擴充功能捕獲通道',
        'en-US': 'Browser Extension Relay',
      }),
      subtitle:
        extension.connectionStatus === 'connected'
          ? extension.autoModeEnabled
            ? L({
                'zh-CN': 'Auto Mode 规则监听中，直连当前 Cluster',
                'zh-TW': 'Auto Mode 規則監聽中，直連目前 Cluster',
                'en-US': 'Auto Mode listening, routed to this Cluster',
              })
            : L({
                'zh-CN': '已登录连接，支持一键采纳或入草稿',
                'zh-TW': '已登入連接，支援一鍵採納或入草稿',
                'en-US': 'Connected; one-click accept or save to drafts',
              })
          : L({
              'zh-CN': '扩展当前离线，采集记录暂存本地队列',
              'zh-TW': '擴充功能目前離線，採集記錄暫存本地佇列',
              'en-US': 'Extension offline; captures queued locally',
            }),
      statusLabel:
        extension.connectionStatus === 'connected' ? 'Connected' : 'Offline',
      statusTone:
        extension.connectionStatus === 'connected' ? 'emerald' : 'amber',
      metricLabel: 'Captures',
      metricValue: L({
        'zh-CN': `${extCapturesForCluster} 条`,
        'zh-TW': `${extCapturesForCluster} 條`,
        'en-US': `${extCapturesForCluster}`,
      }),
      updatedAt: extension.recentCaptures[0]?.createdAt ?? cluster.lastTouchedAt,
      actionType: 'extension',
      primaryActionLabel: L({ 'zh-CN': '扩展控制台', 'zh-TW': '擴充控制台', 'en-US': 'Extension' }),
      secondaryActionLabel: L({ 'zh-CN': '配置', 'zh-TW': '設定', 'en-US': 'Config' }),
    },
    {
      id: 'deploy_sharing',
      kicker: 'Deployment · Access',
      slug: cluster.sharedPublic ? 'team-shared-boundary' : 'private-workspace',
      title: cluster.sharedPublic
        ? L({ 'zh-CN': '团队共享只读边界', 'zh-TW': '團隊共享唯讀邊界', 'en-US': 'Team read-only boundary' })
        : L({ 'zh-CN': '私有单人工作区', 'zh-TW': '私有單人工作區', 'en-US': 'Private workspace' }),
      subtitle: cluster.sharedPublic
        ? L({
            'zh-CN': `${cluster.members.length} 位成员协作（只读成员不可裁决提案）`,
            'zh-TW': `${cluster.members.length} 位成員協作（唯讀成員不可裁決提案）`,
            'en-US': `${cluster.members.length} collaborators (read-only members cannot adjudicate)`,
          })
        : L({
            'zh-CN': '仅所有者可见材料细节与未裁决提案',
            'zh-TW': '僅擁有者可見材料細節與未裁決提案',
            'en-US': 'Only owner can view material details & pending proposals',
          }),
      statusLabel: cluster.sharedPublic ? 'Shared' : 'Private',
      statusTone: cluster.sharedPublic ? 'emerald' : 'orange',
      metricLabel: 'Members',
      metricValue: L({
        'zh-CN': `${cluster.members.length} 人`,
        'zh-TW': `${cluster.members.length} 人`,
        'en-US': `${cluster.members.length}`,
      }),
      updatedAt: cluster.lastTouchedAt,
      actionType: 'members',
      primaryActionLabel: L({ 'zh-CN': '成员权限', 'zh-TW': '成員權限', 'en-US': 'Access' }),
      secondaryActionLabel: L({ 'zh-CN': '日志', 'zh-TW': '日誌', 'en-US': 'Logs' }),
    },
    {
      id: 'deploy_sync',
      kicker: 'Deployment · Pipeline',
      slug: 'canonical-pipeline-store',
      title: L({
        'zh-CN': '双轨口径化与云端归档',
        'zh-TW': '雙軌口徑化與雲端歸檔',
        'en-US': 'Canonical & Cloud Archive',
      }),
      subtitle: L({
        'zh-CN': `口径文档 ${canonicalCount} 份 · 云端原件 ${cloudAssetCount} 份`,
        'zh-TW': `口徑文件 ${canonicalCount} 份 · 雲端原件 ${cloudAssetCount} 份`,
        'en-US': `${canonicalCount} canonical docs · ${cloudAssetCount} cloud assets`,
      }),
      statusLabel: pendingProposals.length > 0 ? `${pendingProposals.length} Pending` : 'Ready',
      statusTone: pendingProposals.length > 0 ? 'amber' : 'emerald',
      metricLabel: 'Indexed',
      metricValue: L({
        'zh-CN': `${clusterItems.length} 份`,
        'zh-TW': `${clusterItems.length} 份`,
        'en-US': `${clusterItems.length}`,
      }),
      updatedAt: cluster.lastTouchedAt,
      actionType: 'sync',
      primaryActionLabel: L({ 'zh-CN': '同步与导出', 'zh-TW': '同步與匯出', 'en-US': 'Sync & Export' }),
      secondaryActionLabel: L({ 'zh-CN': '日志', 'zh-TW': '日誌', 'en-US': 'Logs' }),
    },
  ];

  return {
    root: {
      id: cluster.id,
      kicker: 'Cluster Core',
      slug: clusterSlug,
      title: cluster.name,
      subtitle: cluster.definition,
      statusLabel: cluster.needsRecompute ? 'Recompute' : 'Synced',
      statusTone: cluster.needsRecompute ? 'amber' : 'emerald',
      selectedCount: cluster.selectedSourceIds.length,
      totalCount: clusterItems.length,
      objectCount: clusterObjects.length,
      pendingCount: pendingProposals.length,
      lastTouchedAt: cluster.lastTouchedAt,
    },
    sourceBranches,
    deploymentTargets,
  };
}

export interface GeneratedIntroVariant {
  angleLabel: string;
  intro: string;
  nextIndex: number;
}

export function generateClusterIntroVariant(
  cluster: Cluster,
  clusterItems: Item[],
  clusterObjects: Item[],
  ownerName: string,
  currentDefinition: string,
  stepIndex: number,
  language: AppLanguage = 'zh-CN'
): GeneratedIntroVariant {
  const L = (map: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, map);
  const selectedItems = clusterItems.filter((it) =>
    cluster.selectedSourceIds.includes(it.id)
  );
  const activePool = selectedItems.length > 0 ? selectedItems : clusterItems;
  const domains = Array.from(
    new Set(activePool.map((it) => it.domain).filter(Boolean))
  ).slice(0, 3);
  const domainPhrase =
    domains.length > 0
      ? domains.join(language === 'en-US' ? ', ' : '、')
      : L({
          'zh-CN': '多源上下文协同',
          'zh-TW': '多源上下文協同',
          'en-US': 'multi-source context synthesis',
        });
  const sourceNames = Array.from(
    new Set(activePool.map((it) => it.sourceName).filter(Boolean))
  ).slice(0, 3);
  const sourcePhrase =
    sourceNames.length > 0
      ? sourceNames.join(' / ')
      : L({
          'zh-CN': '本地与云端材料',
          'zh-TW': '本地與雲端材料',
          'en-US': 'local & cloud sources',
        });

  const answeredQs = cluster.questions.filter(
    (q) => q.supportingItemIds.length > 0
  );
  const openQs = cluster.questions.filter(
    (q) => q.supportingItemIds.length === 0
  );
  const topHighlightTitles = activePool
    .slice(0, 2)
    .map((it) => (language === 'en-US' ? `"${it.title}"` : `「${it.title}」`))
    .join(language === 'en-US' ? ' and ' : '与');
  const topObjectTitles = clusterObjects
    .slice(0, 2)
    .map((o) => (language === 'en-US' ? `"${o.title}"` : `「${o.title}」`))
    .join(language === 'en-US' ? ', ' : '、');
  const draftCount = clusterItems.filter((it) => Boolean(it.isDraft)).length;
  const sharedCount = clusterItems.filter((it) => it.clusterIds.length > 1).length;

  const variants: Array<{ angleLabel: string; intro: string }> = [
    {
      angleLabel: L({ 'zh-CN': '全景概览', 'zh-TW': '全景概覽', 'en-US': 'Full Overview' }),
      intro: L({
        'zh-CN': `${cluster.name}聚焦${domainPhrase}方向，当前已汇集 ${clusterItems.length} 份原始材料（其中 ${selectedItems.length} 份已纳入推理边界），沉淀 ${clusterObjects.length} 项结构化共识，并完成 ${answeredQs.length}/${cluster.questions.length} 项核心能力问题实证。`,
        'zh-TW': `${cluster.name}聚焦${domainPhrase}方向，目前已彙集 ${clusterItems.length} 份原始材料（其中 ${selectedItems.length} 份已納入推理邊界），沉澱 ${clusterObjects.length} 項結構化共識，並完成 ${answeredQs.length}/${cluster.questions.length} 項核心能力問題實證。`,
        'en-US': `${cluster.name} focuses on ${domainPhrase}, uniting ${clusterItems.length} materials (${selectedItems.length} active in boundary), ${clusterObjects.length} structured objects, and ${answeredQs.length}/${cluster.questions.length} verified capability questions.`,
      }),
    },
    {
      angleLabel: L({ 'zh-CN': '共识主线', 'zh-TW': '共識主線', 'en-US': 'Consensus Thread' }),
      intro:
        clusterObjects.length > 0
          ? L({
              'zh-CN': `围绕「${cluster.name}」的核心推演已收敛出 ${clusterObjects.length} 项关键结论，重点依托${topObjectTitles}建立团队共享口径，所有变更均支持溯源与确认后生效。`,
              'zh-TW': `圍繞「${cluster.name}」的核心推演已收斂出 ${clusterObjects.length} 項關鍵結論，重點依託${topObjectTitles}建立團隊共享口徑，所有變更均支援溯源與確認後生效。`,
              'en-US': `Synthesis around "${cluster.name}" has converged on ${clusterObjects.length} key objects anchored by ${topObjectTitles}, with full provenance on every update.`,
            })
          : L({
              'zh-CN': `「${cluster.name}」正处于原始证据聚合与能力问题对齐阶段，已围绕 ${cluster.questions.length} 项关键问题建立索引，待进一步裁决沉淀结构化决策对象。`,
              'zh-TW': `「${cluster.name}」正處於原始證據聚合與能力問題對齊階段，已圍繞 ${cluster.questions.length} 項關鍵問題建立索引，待進一步裁決沉澱結構化決策對象。`,
              'en-US': `"${cluster.name}" is indexing primary evidence across ${cluster.questions.length} capability questions ahead of structured decision adjudication.`,
            }),
    },
    {
      angleLabel: L({ 'zh-CN': '证据版图', 'zh-TW': '證據版圖', 'en-US': 'Evidence Map' }),
      intro: L({
        'zh-CN': `该项目主要采集自 ${sourcePhrase} 等渠道${topHighlightTitles ? `（含核心资料${topHighlightTitles}）` : ''}，覆盖${domainPhrase}领域的一手实证与规范文档，支持随时增删勾选来动态划定 AI 伴灵与外部代理的可见范围。`,
        'zh-TW': `該專案主要採集自 ${sourcePhrase} 等管道${topHighlightTitles ? `（含核心資料${topHighlightTitles}）` : ''}，覆蓋${domainPhrase}領域的一手實證與規範文件，支援隨時增刪勾選來動態劃定 AI 伴靈與外部代理的可見範圍。`,
        'en-US': `Sourced from ${sourcePhrase}${topHighlightTitles ? ` (including ${topHighlightTitles})` : ''}, covering ${domainPhrase} records and specs with live checkbox boundary control for companions and external agents.`,
      }),
    },
    {
      angleLabel: L({ 'zh-CN': '待解卡点', 'zh-TW': '待解卡點', 'en-US': 'Open Blockers' }),
      intro:
        openQs.length > 0
          ? L({
              'zh-CN': `当前「${cluster.name}」仍保留 ${openQs.length} 项待补齐能力问题（如「${openQs[0].prompt}」）${draftCount > 0 ? `，另有 ${draftCount} 份随手草稿待转正归档` : ''}；优先围绕已实证线索推进下一轮验证即可收口。`,
              'zh-TW': `目前「${cluster.name}」仍保留 ${openQs.length} 項待補齊能力問題（如「${openQs[0].prompt}」）${draftCount > 0 ? `，另有 ${draftCount} 份隨手草稿待轉正歸檔` : ''}；優先圍繞已實證線索推進下一輪驗證即可收口。`,
              'en-US': `"${cluster.name}" still has ${openQs.length} open capability questions (e.g., "${openQs[0].prompt}")${draftCount > 0 ? ` plus ${draftCount} drafts awaiting promotion` : ''}.`,
            })
          : L({
              'zh-CN': `「${cluster.name}」现有的 ${cluster.questions.length} 项能力问题均已挂接支撑材料${draftCount > 0 ? `，当前还有 ${draftCount} 份新捕获草稿等待人工审阅转正` : '，整体证据链条已闭环，可直接对外生成 Context Passport'}。`,
              'zh-TW': `「${cluster.name}」現有的 ${cluster.questions.length} 項能力問題均已掛接支撐材料${draftCount > 0 ? `，目前還有 ${draftCount} 份新捕獲草稿等待人工審閱轉正` : '，整體證據鏈條已閉環，可直接對外生成 Context Passport'}。`,
              'en-US': `All ${cluster.questions.length} capability questions in "${cluster.name}" have linked evidence${draftCount > 0 ? `, with ${draftCount} newly captured drafts pending review` : ', ready to issue a Context Passport'}.`,
            }),
    },
    {
      angleLabel: L({ 'zh-CN': '协同与交付', 'zh-TW': '協同與交付', 'en-US': 'Collaboration & Delivery' }),
      intro: L({
        'zh-CN': `由 ${ownerName} 主导、共 ${cluster.members.length} 位成员参与的${cluster.sharedPublic ? '团队共享' : '个人专属'}上下文空间${sharedCount > 0 ? `（含 ${sharedCount} 份跨项目复用资料）` : ''}，可通过右侧工作台实时查阅项目文件树与来源—部署拓扑，并一键导出标准化携带卡。`,
        'zh-TW': `由 ${ownerName} 主導、共 ${cluster.members.length} 位成員參與的${cluster.sharedPublic ? '團隊共享' : '個人專屬'}上下文空間${sharedCount > 0 ? `（含 ${sharedCount} 份跨專案複用資料）` : ''}，可透過右側工作台即時查閱專案檔案樹與來源—部署拓撲，並一鍵匯出標準化攜帶卡。`,
        'en-US': `${cluster.sharedPublic ? 'Team-shared' : 'Private'} context space led by ${ownerName} with ${cluster.members.length} members${sharedCount > 0 ? ` (${sharedCount} cross-Cluster items)` : ''}. Inspect the repo tree, topology graph, or export a Context Passport anytime.`,
      }),
    },
    {
      angleLabel: L({ 'zh-CN': '精炼名片', 'zh-TW': '精煉名片', 'en-US': 'Concise Card' }),
      intro: L({
        'zh-CN': `${cluster.name}：以 ${selectedItems.length} 份高可信边界资料为底座、持续校准${domainPhrase}关键决策的活体项目记忆体。`,
        'zh-TW': `${cluster.name}：以 ${selectedItems.length} 份高可信邊界資料為底座、持續校準${domainPhrase}關鍵決策的活體專案記憶體。`,
        'en-US': `${cluster.name}: living project memory anchored by ${selectedItems.length} vetted sources guiding ${domainPhrase} decisions.`,
      }),
    },
  ];

  let chosenIdx = ((stepIndex % variants.length) + variants.length) % variants.length;
  if (variants[chosenIdx].intro.trim() === currentDefinition.trim()) {
    chosenIdx = (chosenIdx + 1) % variants.length;
  }

  return {
    angleLabel: variants[chosenIdx].angleLabel,
    intro: variants[chosenIdx].intro,
    nextIndex: chosenIdx + 1,
  };
}

