import type {
  AppLanguage,
  PersonalNodeStatus,
  PersonalOrigin,
  PersonalRelationType,
  PersonalTopicCategory,
  UserCanvasFragment,
} from '../../types/gsc';

function pickL(
  language: AppLanguage = 'zh-CN',
  m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }
): string {
  if (language === 'en-US') return m['en-US'];
  if (language === 'zh-TW') return m['zh-TW'];
  return m['zh-CN'];
}

export interface TopicCategoryMeta {
  id: PersonalTopicCategory;
  index: string;
  label: string;
  english: string;
  subtitle: string;
  accentHex: string;
}

export function getPersonalTopicCategories(
  language: AppLanguage = 'zh-CN'
): TopicCategoryMeta[] {
  return [
    {
      id: 'interests',
      index: '01',
      label: pickL(language, {
        'zh-CN': '持续兴趣',
        'zh-TW': '持續興趣',
        'en-US': 'Interests',
      }),
      english: 'Interests',
      subtitle: pickL(language, {
        'zh-CN': '反复研究、跨 Context 涌现的技术与认知课题',
        'zh-TW': '反覆研究、跨 Context 湧現的技術與認知課題',
        'en-US': 'Recurring technical and cognitive themes emerging across Contexts',
      }),
      accentHex: '#059669',
    },
    {
      id: 'goals',
      index: '02',
      label: pickL(language, {
        'zh-CN': '当前目标',
        'zh-TW': '當前目標',
        'en-US': 'Goals',
      }),
      english: 'Goals',
      subtitle: pickL(language, {
        'zh-CN': '正在推进的产品路线、方法论沉淀与长期方向',
        'zh-TW': '正在推進的產品路線、方法論沉澱與長期方向',
        'en-US': 'Active product roadmaps, methodology, and long-term direction',
      }),
      accentHex: '#4f46e5',
    },
    {
      id: 'preferences',
      index: '03',
      label: pickL(language, {
        'zh-CN': '协作偏好',
        'zh-TW': '協作偏好',
        'en-US': 'Preferences',
      }),
      english: 'Preferences',
      subtitle: pickL(language, {
        'zh-CN': '人机协作边界、信息密度要求与明确红线准则',
        'zh-TW': '人機協作邊界、資訊密度要求與明確紅線準則',
        'en-US': 'Human-AI boundaries, density expectations, and hard guardrails',
      }),
      accentHex: '#0051c3',
    },
    {
      id: 'patterns',
      index: '04',
      label: pickL(language, {
        'zh-CN': '行为与模式',
        'zh-TW': '行為與模式',
        'en-US': 'Patterns',
      }),
      english: 'Patterns',
      subtitle: pickL(language, {
        'zh-CN': '从历史决策与实证取舍中归纳的反复行为倾向',
        'zh-TW': '從歷史決策與實證取捨中歸納的反覆行為傾向',
        'en-US': 'Behavioral tendencies synthesized from past verdicts and trade-offs',
      }),
      accentHex: '#7c3aed',
    },
    {
      id: 'background',
      index: '05',
      label: pickL(language, {
        'zh-CN': '背景与已淘汰假设',
        'zh-TW': '背景與已淘汰假設',
        'en-US': 'Facts & History',
      }),
      english: 'Facts & History',
      subtitle: pickL(language, {
        'zh-CN': '保留演变脉络的过往假设、事实背景与边界记录',
        'zh-TW': '保留演變脈絡的過往假設、事實背景與邊界記錄',
        'en-US': 'Outdated assumptions, background facts, and preserved lineage',
      }),
      accentHex: '#71717a',
    },
  ];
}

export const PERSONAL_TOPIC_CATEGORIES: TopicCategoryMeta[] =
  getPersonalTopicCategories('zh-CN');

export function getAvailableAgents(language: AppLanguage = 'zh-CN') {
  return [
    {
      id: 'Tau 伴灵',
      label: pickL(language, {
        'zh-CN': 'Tau 伴灵',
        'zh-TW': 'Tau 伴靈',
        'en-US': 'Tau Companion',
      }),
      role: pickL(language, {
        'zh-CN': '日常协作梳理与起草建议',
        'zh-TW': '日常協作梳理與起草建議',
        'en-US': 'Daily collaboration synthesis and drafting suggestions',
      }),
    },
    {
      id: 'Gamma 对照引擎',
      label: pickL(language, {
        'zh-CN': 'Gamma 对照引擎',
        'zh-TW': 'Gamma 對照引擎',
        'en-US': 'Gamma Contrast Engine',
      }),
      role: pickL(language, {
        'zh-CN': '反方质询与跨材料冲突对照',
        'zh-TW': '反方質詢與跨材料衝突對照',
        'en-US': 'Counter-arguments and cross-source conflict detection',
      }),
    },
    {
      id: 'Claude Code 协作者',
      label: pickL(language, {
        'zh-CN': 'Claude Code 协作者',
        'zh-TW': 'Claude Code 協作者',
        'en-US': 'Claude Code Collaborator',
      }),
      role: pickL(language, {
        'zh-CN': '工程实现与外部 Context Passport 读取',
        'zh-TW': '工程實現與外部 Context Passport 讀取',
        'en-US': 'Engineering execution and external Context Passport reads',
      }),
    },
  ] as const;
}

export const AVAILABLE_AGENTS = getAvailableAgents('zh-CN');

export interface SpatialClusterBox {
  id: 'interests' | 'goals' | 'preferences' | 'patterns';
  index: string;
  label: string;
  english: string;
  description: string;
  x: number;
  y: number;
  w: number;
  h: number;
  accent: string;
}

export function getSpatialClusterBoxes(
  language: AppLanguage = 'zh-CN'
): SpatialClusterBox[] {
  return [
    {
      id: 'interests',
      index: '01',
      label: pickL(language, {
        'zh-CN': '持续兴趣',
        'zh-TW': '持續興趣',
        'en-US': 'Interests',
      }),
      english: 'Interests',
      description: pickL(language, {
        'zh-CN': '长期追踪课题与新兴研究支线',
        'zh-TW': '長期追蹤課題與新興研究支線',
        'en-US': 'Long-running focus areas and emerging research threads',
      }),
      x: 56,
      y: 56,
      w: 620,
      h: 372,
      accent: '#059669',
    },
    {
      id: 'goals',
      index: '02',
      label: pickL(language, {
        'zh-CN': '当前目标',
        'zh-TW': '當前目標',
        'en-US': 'Goals',
      }),
      english: 'Goals',
      description: pickL(language, {
        'zh-CN': '产品方向准则与阶段性交付目标',
        'zh-TW': '產品方向準則與階段性交付目標',
        'en-US': 'Product direction principles and milestone goals',
      }),
      x: 720,
      y: 56,
      w: 604,
      h: 372,
      accent: '#4f46e5',
    },
    {
      id: 'preferences',
      index: '03',
      label: pickL(language, {
        'zh-CN': '协作偏好与红线',
        'zh-TW': '協作偏好與紅線',
        'en-US': 'Preferences & Rules',
      }),
      english: 'Preferences',
      description: pickL(language, {
        'zh-CN': 'Agent 协同边界、写回锁与版式偏好',
        'zh-TW': 'Agent 協同邊界、寫回鎖與版式偏好',
        'en-US': 'Agent collaboration boundaries, write locks, and layout prefs',
      }),
      x: 56,
      y: 458,
      w: 620,
      h: 382,
      accent: '#0051c3',
    },
    {
      id: 'patterns',
      index: '04',
      label: pickL(language, {
        'zh-CN': '行为模式与演化脉络',
        'zh-TW': '行為模式與演化脈絡',
        'en-US': 'Patterns & History',
      }),
      english: 'Patterns & History',
      description: pickL(language, {
        'zh-CN': '决策倾向归纳与历史淘汰假设档案',
        'zh-TW': '決策傾向歸納與歷史淘汰假設檔案',
        'en-US': 'Decision tendencies and archived outdated hypotheses',
      }),
      x: 720,
      y: 458,
      w: 604,
      h: 382,
      accent: '#71717a',
    },
  ];
}

export const SPATIAL_CLUSTER_BOXES: SpatialClusterBox[] =
  getSpatialClusterBoxes('zh-CN');

export function resolveFragmentCategory(f: UserCanvasFragment): PersonalTopicCategory {
  if (f.topicCategory) return f.topicCategory;
  return f.kind === 'rule' ? 'preferences' : 'patterns';
}

export function resolveSpatialBucket(
  f: UserCanvasFragment
): 'interests' | 'goals' | 'preferences' | 'patterns' {
  const cat = resolveFragmentCategory(f);
  if (cat === 'background') return 'patterns';
  return cat;
}

export function resolveFragmentStatus(f: UserCanvasFragment): PersonalNodeStatus {
  if (f.status) return f.status;
  return f.isPlaceholder ? 'proposed' : 'confirmed';
}

export function resolveFragmentOrigin(f: UserCanvasFragment): PersonalOrigin {
  if (f.origin) return f.origin;
  return f.kind === 'rule' ? 'explicit' : 'inferred';
}

export function getStatusLabel(
  status: PersonalNodeStatus,
  language: AppLanguage = 'zh-CN'
): string {
  switch (status) {
    case 'confirmed':
      return pickL(language, {
        'zh-CN': '已确认 · Confirmed',
        'zh-TW': '已確認 · Confirmed',
        'en-US': 'Confirmed',
      });
    case 'proposed':
      return pickL(language, {
        'zh-CN': '候选理解 · Proposed',
        'zh-TW': '候選理解 · Proposed',
        'en-US': 'Proposed',
      });
    case 'outdated':
      return pickL(language, {
        'zh-CN': '已过时 · Outdated',
        'zh-TW': '已過時 · Outdated',
        'en-US': 'Outdated',
      });
    case 'rejected':
      return pickL(language, {
        'zh-CN': '已驳回 · Rejected',
        'zh-TW': '已駁回 · Rejected',
        'en-US': 'Rejected',
      });
  }
}

export function getOriginLabel(
  origin: PersonalOrigin,
  language: AppLanguage = 'zh-CN'
): string {
  return origin === 'explicit'
    ? pickL(language, {
        'zh-CN': '用户明确陈述',
        'zh-TW': '使用者明確陳述',
        'en-US': 'User stated',
      })
    : pickL(language, {
        'zh-CN': 'GSC 实证推断',
        'zh-TW': 'GSC 實證推斷',
        'en-US': 'GSC inferred',
      });
}

export function getRelationLabel(
  type: PersonalRelationType,
  language: AppLanguage = 'zh-CN'
): string {
  switch (type) {
    case 'belongs_to':
      return pickL(language, {
        'zh-CN': '归属集群 · Belongs to',
        'zh-TW': '歸屬集群 · Belongs to',
        'en-US': 'Belongs to',
      });
    case 'related_to':
      return pickL(language, {
        'zh-CN': '语义关联 · Related to',
        'zh-TW': '語意關聯 · Related to',
        'en-US': 'Related to',
      });
    case 'supported_by':
      return pickL(language, {
        'zh-CN': '实证支撑 · Supported by',
        'zh-TW': '實證支撐 · Supported by',
        'en-US': 'Supported by',
      });
    case 'evolved_from':
      return pickL(language, {
        'zh-CN': '演化承接 · Evolved from',
        'zh-TW': '演化承接 · Evolved from',
        'en-US': 'Evolved from',
      });
  }
}

export function getFragmentEvidenceIds(f: UserCanvasFragment): string[] {
  const merged = new Set<string>();
  if (f.evidenceItemId) merged.add(f.evidenceItemId);
  (f.evidenceItemIds ?? []).forEach((id) => {
    if (id) merged.add(id);
  });
  return Array.from(merged);
}

export function getCategoryMeta(
  cat: PersonalTopicCategory,
  language: AppLanguage = 'zh-CN'
): TopicCategoryMeta {
  const list = getPersonalTopicCategories(language);
  return list.find((c) => c.id === cat) ?? list[0];
}
