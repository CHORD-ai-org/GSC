import type {
  AppLanguage,
  BillingCycle,
  ModelTierId,
  PlanTierId,
} from '../types/gsc';

export interface ModelTierMeta {
  id: ModelTierId;
  label: string;
  shortTag: string;
  engineLabel: string;
  modelName: string;
  effort: 'balanced' | 'high' | 'xhigh';
  description: string;
  latencyHint: string;
}

export const MODEL_TIERS: ModelTierMeta[] = [
  {
    id: 'fast',
    label: 'Fast',
    shortTag: '极速',
    engineLabel: 'DeepSeek Flash',
    modelName: 'deepseek-flash',
    effort: 'balanced',
    description: '毫秒级上下文召回、摘要提取与快速日常问答',
    latencyHint: '~0.4s 首字',
  },
  {
    id: 'heavy',
    label: 'Heavy',
    shortTag: '均衡深度',
    engineLabel: 'DeepSeek V4.1',
    modelName: 'deepseek-v4.1-flash',
    effort: 'high',
    description: '多文档综合推演、自动化管线与结构化对象起草',
    latencyHint: '~1.1s 首字',
  },
  {
    id: 'max',
    label: 'MAX',
    shortTag: '旗舰推理',
    engineLabel: 'DeepSeek V4 Pro',
    modelName: 'deepseek-v4-pro',
    effort: 'xhigh',
    description: '长链条逻辑反思、@Gamma 跨视角反方对照与复杂决策核验',
    latencyHint: '深度思考链',
  },
];

const MODEL_TIERS_BY_LANG: Record<AppLanguage, ModelTierMeta[]> = {
  'zh-CN': MODEL_TIERS,
  'zh-TW': [
    {
      ...MODEL_TIERS[0],
      shortTag: '極速',
      description: '毫秒級上下文召回、摘要提取與快速日常問答',
      latencyHint: '~0.4s 首字',
    },
    {
      ...MODEL_TIERS[1],
      shortTag: '均衡深度',
      description: '多文件綜合推演、自動化管線與結構化物件起草',
      latencyHint: '~1.1s 首字',
    },
    {
      ...MODEL_TIERS[2],
      shortTag: '旗艦推理',
      description: '長鏈條邏輯反思、@Gamma 跨視角反方對照與複雜決策核驗',
      latencyHint: '深度思考鏈',
    },
  ],
  'en-US': [
    {
      ...MODEL_TIERS[0],
      shortTag: 'Rapid',
      description: 'Sub-second context recall, summary extraction, and everyday Q&A',
      latencyHint: '~0.4s TTFT',
    },
    {
      ...MODEL_TIERS[1],
      shortTag: 'Balanced',
      description: 'Multi-document synthesis, automation runs, and structured drafting',
      latencyHint: '~1.1s TTFT',
    },
    {
      ...MODEL_TIERS[2],
      shortTag: 'Flagship',
      description: 'Long-chain reflection, @Gamma counter-perspective checks, and deep audits',
      latencyHint: 'Deep Reasoning',
    },
  ],
};

export function getLocalizedModelTiers(language: AppLanguage = 'zh-CN'): ModelTierMeta[] {
  return MODEL_TIERS_BY_LANG[language] ?? MODEL_TIERS;
}

export function getModelTierMeta(
  tierId?: ModelTierId,
  language: AppLanguage = 'zh-CN'
): ModelTierMeta {
  const list = getLocalizedModelTiers(language);
  return list.find((t) => t.id === tierId) ?? list[1];
}

export function inferTierFromModelName(modelName: string): ModelTierId {
  if (modelName === 'deepseek-flash') return 'fast';
  if (modelName === 'deepseek-v4-pro') return 'max';
  return 'heavy';
}

export interface SubscriptionPlanSpec {
  id: PlanTierId;
  name: string;
  tagline: string;
  badge?: string;
  monthlyCny: number;
  monthlyUsd: number;
  yearlyMonthlyCny: number;
  yearlyMonthlyUsd: number;
  allowCustomApi: boolean;
  quotas: Record<ModelTierId, number>;
  features: string[];
}

export const SUBSCRIPTION_PLANS: SubscriptionPlanSpec[] = [
  {
    id: 'free',
    name: 'Free',
    tagline: '适合个人轻度梳理与体验 GSC 上下文协议',
    monthlyCny: 0,
    monthlyUsd: 0,
    yearlyMonthlyCny: 0,
    yearlyMonthlyUsd: 0,
    allowCustomApi: false,
    quotas: {
      fast: 300,
      heavy: 60,
      max: 12,
    },
    features: [
      '每月 300 次 Fast · DeepSeek 极速调用',
      '每月 60 次 Heavy · 深度综合推理',
      '每月 12 次 MAX · 旗舰长链条思考',
      '内置 3 个协作 Cluster 与提案锁保护',
    ],
  },
  {
    id: 'plus',
    name: 'Plus',
    tagline: '为高频研究者解锁高配额 DeepSeek 挡位与自有 API',
    badge: '最受欢迎',
    monthlyCny: 68,
    monthlyUsd: 9.9,
    yearlyMonthlyCny: 54,
    yearlyMonthlyUsd: 7.9,
    allowCustomApi: true,
    quotas: {
      fast: 3000,
      heavy: 800,
      max: 180,
    },
    features: [
      '每月 3,000 次 Fast / 800 次 Heavy / 180 次 MAX',
      '解锁自定义第三方 API（OpenAI / Claude / Gemini / Ollama）',
      '支持任务路由矩阵按任务独立绑定外部模型',
      '自动化常驻代理队列扩容至 20 条并支持即时试跑',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    tagline: '面向高密度团队决策与多 Agent 协同工作流',
    badge: '无限流通道',
    monthlyCny: 198,
    monthlyUsd: 28,
    yearlyMonthlyCny: 158,
    yearlyMonthlyUsd: 22,
    allowCustomApi: true,
    quotas: {
      fast: 12000,
      heavy: 3600,
      max: 900,
    },
    features: [
      '每月 12,000 次 Fast / 3,600 次 Heavy / 900 次 MAX',
      '全量开放自有 API 密钥托管与自定义网关端点',
      '优先高并发 DeepSeek MAX 推理通道与低延迟队列',
      '无限量 Cluster、Webhook 与多成员上下文交接导出',
    ],
  },
];

const PLANS_BY_LANG: Record<AppLanguage, SubscriptionPlanSpec[]> = {
  'zh-CN': SUBSCRIPTION_PLANS,
  'zh-TW': [
    {
      ...SUBSCRIPTION_PLANS[0],
      tagline: '適合個人輕度梳理與體驗 GSC 上下文協議',
      features: [
        '每月 300 次 Fast · DeepSeek 極速呼叫',
        '每月 60 次 Heavy · 深度綜合推理',
        '每月 12 次 MAX · 旗艦長鏈條思考',
        '內建 3 個協作 Cluster 與提案鎖保護',
      ],
    },
    {
      ...SUBSCRIPTION_PLANS[1],
      tagline: '為高頻研究者解鎖高配額 DeepSeek 檔位與自有 API',
      badge: '最受歡迎',
      features: [
        '每月 3,000 次 Fast / 800 次 Heavy / 180 次 MAX',
        '解鎖自訂第三方 API（OpenAI / Claude / Gemini / Ollama）',
        '支援任務路由矩陣按任務獨立綁定外部模型',
        '自動化常駐代理佇列擴容至 20 條並支援即時試跑',
      ],
    },
    {
      ...SUBSCRIPTION_PLANS[2],
      tagline: '面向高密度團隊決策與多 Agent 協同工作流',
      badge: '高階通道',
      features: [
        '每月 12,000 次 Fast / 3,600 次 Heavy / 900 次 MAX',
        '全量開放自有 API 金鑰託管與自訂閘道端點',
        '優先高並發 DeepSeek MAX 推理通道與低延遲佇列',
        '無限量 Cluster、Webhook 與多成員上下文交接匯出',
      ],
    },
  ],
  'en-US': [
    {
      ...SUBSCRIPTION_PLANS[0],
      tagline: 'For personal exploration and getting started with the GSC context protocol',
      features: [
        '300 Fast calls / month · Rapid context recall',
        '60 Heavy calls / month · Multi-doc synthesis',
        '12 MAX calls / month · Flagship deep reasoning',
        'Up to 3 collaborative Clusters with proposal lock guardrails',
      ],
    },
    {
      ...SUBSCRIPTION_PLANS[1],
      tagline: 'Higher built-in tier quotas plus your own API endpoints for active researchers',
      badge: 'Most Popular',
      features: [
        '3,000 Fast / 800 Heavy / 180 MAX calls per month',
        'Bring your own API keys (OpenAI / Claude / Gemini / Ollama)',
        'Per-task model routing matrix across drafting, chat & contrast',
        'Up to 20 background automation rules with instant test runs',
      ],
    },
    {
      ...SUBSCRIPTION_PLANS[2],
      tagline: 'Built for high-density team decisions and multi-agent workflows',
      badge: 'High Throughput',
      features: [
        '12,000 Fast / 3,600 Heavy / 900 MAX calls per month',
        'Full custom gateway & BYOK endpoint management',
        'Priority concurrency on MAX reasoning and low-latency queues',
        'Unlimited Clusters, Webhooks, and multi-member Context Passports',
      ],
    },
  ],
};

export function getLocalizedSubscriptionPlans(
  language: AppLanguage = 'zh-CN'
): SubscriptionPlanSpec[] {
  return PLANS_BY_LANG[language] ?? SUBSCRIPTION_PLANS;
}

export function getPlanSpec(
  planId: PlanTierId,
  language: AppLanguage = 'zh-CN'
): SubscriptionPlanSpec {
  const list = getLocalizedSubscriptionPlans(language);
  return list.find((p) => p.id === planId) ?? list[0];
}

export function getPlanCharge(
  plan: SubscriptionPlanSpec,
  cycle: BillingCycle
): { cny: number; usd: number; unitCny: number; unitUsd: number } {
  if (plan.id === 'free') {
    return { cny: 0, usd: 0, unitCny: 0, unitUsd: 0 };
  }
  if (cycle === 'yearly') {
    return {
      cny: plan.yearlyMonthlyCny * 12,
      usd: Number((plan.yearlyMonthlyUsd * 12).toFixed(2)),
      unitCny: plan.yearlyMonthlyCny,
      unitUsd: plan.yearlyMonthlyUsd,
    };
  }
  return {
    cny: plan.monthlyCny,
    usd: plan.monthlyUsd,
    unitCny: plan.monthlyCny,
    unitUsd: plan.monthlyUsd,
  };
}
