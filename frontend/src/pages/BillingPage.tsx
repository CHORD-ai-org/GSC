import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  FolderKanban,
  Gauge,
  KeyRound,
  Layers,
  Lock,
  MessageCircle,
  Receipt,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import {
  getLocalizedModelTiers,
  getLocalizedSubscriptionPlans,
  getPlanCharge,
  getPlanSpec,
} from '../data/plans';
import { pickLang, useI18n } from '../i18n/locale';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type {
  BillingCycle,
  PaymentMethodId,
  PaymentRecord,
} from '../types/gsc';
import {
  formatLocalizedCurrency,
  formatLocalizedNumber,
  formatShortDate,
  resolveEffectiveCurrency,
} from '../utils/time';
import { emitTactileToast } from '../components/ui/Primitives';

interface BillingPageProps {
  initialPlan?: string | null;
}

/* ============================================================================
 * Authentic Payment Brand SVGs & Deterministic Scannable QR Matrix
 * ========================================================================== */

const PayPalMark: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 92 24"
    className={`h-5 w-auto ${className}`}
    aria-label="PayPal"
    role="img"
  >
    <path
      d="M7.6 3.5h5.8c3.1 0 4.9 1.5 4.4 4.4-.6 3.6-2.9 5.5-6.2 5.5H9.9l-1 6.1H5.1L7.6 3.5zm3.3 6.8h1.5c1.5 0 2.5-.8 2.8-2.3.2-1.3-.5-1.9-2-1.9h-1.6l-.7 4.2z"
      fill="#003087"
    />
    <path
      d="M11.2 6.8h5.3c2.8 0 4.4 1.3 4 4-.5 3.2-2.6 4.9-5.6 4.9h-1.5l-.9 5.4H9l2.2-14.3z"
      fill="#0070BA"
      opacity="0.88"
    />
    <text
      x="24"
      y="17.5"
      fontFamily="Inter, system-ui, sans-serif"
      fontWeight="800"
      fontSize="14.5"
      letterSpacing="-0.4"
      fill="#003087"
    >
      Pay
    </text>
    <text
      x="50"
      y="17.5"
      fontFamily="Inter, system-ui, sans-serif"
      fontWeight="800"
      fontSize="14.5"
      letterSpacing="-0.4"
      fill="#0070BA"
    >
      Pal
    </text>
  </svg>
);

const WeChatPayIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <rect width="24" height="24" rx="6" fill="#07C160" />
    <path
      d="M12 5.5C7.85 5.5 4.5 8.27 4.5 11.7c0 1.94 1.09 3.67 2.8 4.82l-.7 2.13 2.47-1.26c.91.27 1.9.42 2.93.42 4.15 0 7.5-2.77 7.5-6.2S16.15 5.5 12 5.5zm-1.6 7.98l-2.3-2.25.88-.88 1.42 1.38 3.65-3.4.85.9-4.5 4.25z"
      fill="#FFFFFF"
    />
  </svg>
);

const AlipayIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <rect width="24" height="24" rx="6" fill="#1677FF" />
    <path
      d="M6.4 8.2h11.2v1.6H12.9v1.9h3.9v1.4h-3.9c-.4 1.35-1.15 2.55-2.18 3.46 2.16.76 4.73 1.44 7.78 2.02l-.68 1.62c-3.2-.65-5.93-1.45-8.46-2.4-1.38.94-3.05 1.54-4.78 1.72l-.48-1.65c1.38-.15 2.75-.61 3.88-1.36-.9-.57-1.67-1.34-2.06-2.31l1.48-.6c.35.72.97 1.28 1.78 1.71.77-.64 1.36-1.46 1.7-2.41H6.9v-1.4h4.4V9.8H6.4V8.2z"
      fill="#FFFFFF"
    />
  </svg>
);

const DeterministicQrMatrix: React.FC<{
  seed: string;
  accentColor: string;
  centerBadge: React.ReactNode;
  ariaLabel?: string;
}> = ({ seed, accentColor, centerBadge, ariaLabel = 'QR Code' }) => {
  const cells = useMemo(() => {
    const size = 21;
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    const isFinder = (r: number, c: number) => {
      const inTL = r < 7 && c < 7;
      const inTR = r < 7 && c >= size - 7;
      const inBL = r >= size - 7 && c < 7;
      if (!inTL && !inTR && !inBL) return null;
      const lr = r >= size - 7 ? r - (size - 7) : r;
      const lc = c >= size - 7 ? c - (size - 7) : c;
      if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true;
      if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true;
      return false;
    };

    const grid: boolean[] = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const inCenter = r >= 8 && r <= 12 && c >= 8 && c <= 12;
        if (inCenter) {
          grid.push(false);
          continue;
        }
        const finder = isFinder(r, c);
        if (finder !== null) {
          grid.push(finder);
          continue;
        }
        hash ^= (r * 31 + c * 17) & 0xff;
        hash = Math.imul(hash, 16777619);
        grid.push(((hash >>> 24) & 1) === 1);
      }
    }
    return { size, grid };
  }, [seed]);

  return (
    <div className="relative inline-flex items-center justify-center rounded-[16px] border border-slate-200/90 bg-white p-3.5 shadow-[0_12px_32px_-10px_rgba(15,23,42,0.22)]">
      <svg
        width={156}
        height={156}
        viewBox={`0 0 ${cells.size} ${cells.size}`}
        className="block"
        role="img"
        aria-label={ariaLabel}
      >
        {cells.grid.map((filled, idx) => {
          if (!filled) return null;
          const x = idx % cells.size;
          const y = Math.floor(idx / cells.size);
          return (
            <rect
              key={idx}
              x={x}
              y={y}
              width={0.92}
              height={0.92}
              rx={0.18}
              fill="#111827"
            />
          );
        })}
      </svg>
      <div
        className="absolute flex h-9 w-9 items-center justify-center rounded-[9px] bg-white p-1 shadow-md ring-2 ring-white"
        style={{ borderColor: accentColor }}
      >
        {centerBadge}
      </div>
    </div>
  );
};

export const BillingPage: React.FC<BillingPageProps> = ({ initialPlan }) => {
  const store = useGscStore();
  const { language } = useI18n();
  const L = (map: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, map);

  const sub = store.subscription;
  const activeTier = store.settings.modelTier ?? 'heavy';
  const effectiveCurrency = resolveEffectiveCurrency(
    store.settings.currencyPreference,
    language
  );
  const localizedPlans = useMemo(
    () => getLocalizedSubscriptionPlans(language),
    [language]
  );
  const localizedTiers = useMemo(
    () => getLocalizedModelTiers(language),
    [language]
  );

  const resolvedSegment: 'personal' | 'pro' =
    initialPlan === 'pro' ? 'pro' : 'personal';

  const [segment, setSegment] = useState<'personal' | 'pro'>(resolvedSegment);
  const [cycle, setCycle] = useState<BillingCycle>(sub.billingCycle ?? 'monthly');
  const [showAllPlans, setShowAllPlans] = useState(false);

  // Checkout Modal State (PayPal / WeChat Pay / Alipay)
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<'plus' | 'pro'>(
    initialPlan === 'pro' ? 'pro' : 'plus'
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>(
    effectiveCurrency === 'USD' ? 'paypal' : 'wechat'
  );
  const [alipayMode, setAlipayMode] = useState<'qr' | 'express'>('qr');
  const [paypalFunding, setPaypalFunding] = useState<'balance' | 'card'>('card');
  const [paypalEmail, setPaypalEmail] = useState('zhaoceaser@gmail.com');
  const [checkoutStep, setCheckoutStep] = useState<
    'ready' | 'processing' | 'paid'
  >('ready');
  const [latestReceipt, setLatestReceipt] = useState<PaymentRecord | null>(null);
  const [countdownSec, setCountdownSec] = useState(900);

  useEffect(() => {
    if (!checkoutOpen || paymentMethod === 'paypal') return;
    setCountdownSec(900);
    const id = window.setInterval(() => {
      setCountdownSec((prev) => (prev > 1 ? prev - 1 : 900));
    }, 1000);
    return () => window.clearInterval(id);
  }, [checkoutOpen, paymentMethod, selectedPlan, cycle]);

  useEffect(() => {
    if (!checkoutOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCheckoutOpen(false);
    };
    document.addEventListener('keydown', onEsc);
    return () => document.removeEventListener('keydown', onEsc);
  }, [checkoutOpen]);

  const featuredPlanId: 'plus' | 'pro' = segment === 'pro' ? 'pro' : 'plus';
  const featuredSpec = getPlanSpec(featuredPlanId, language);
  const featuredCharge = getPlanCharge(featuredSpec, cycle);

  const checkoutPlanSpec = getPlanSpec(selectedPlan, language);
  const charge = getPlanCharge(checkoutPlanSpec, cycle);

  const orderId = useMemo(
    () =>
      `GSC-${selectedPlan.toUpperCase()}-${cycle === 'yearly' ? 'YR' : 'MO'}-8429`,
    [selectedPlan, cycle]
  );

  const countdownLabel = useMemo(() => {
    const mins = Math.floor(countdownSec / 60)
      .toString()
      .padStart(2, '0');
    const secs = (countdownSec % 60).toString().padStart(2, '0');
    return `${mins}:${secs}`;
  }, [countdownSec]);

  const openCheckoutFor = (planId: 'plus' | 'pro') => {
    setSelectedPlan(planId);
    setCheckoutStep('ready');
    setLatestReceipt(null);
    setCheckoutOpen(true);
  };

  const handleConfirmPayment = () => {
    if (checkoutStep === 'processing') return;
    setCheckoutStep('processing');
    window.setTimeout(() => {
      const receipt = gscActions.upgradeSubscription({
        plan: selectedPlan,
        cycle,
        paymentMethod,
        amountCny: charge.cny,
        amountUsd: charge.usd,
      });
      setLatestReceipt(receipt);
      setCheckoutStep('paid');
      emitTactileToast(
        L({
          'zh-CN': `支付成功！${checkoutPlanSpec.name} 套餐与自定义 API 权限已生效`,
          'zh-TW': `支付成功！${checkoutPlanSpec.name} 方案與自訂 API 權限已生效`,
          'en-US': `Payment complete! ${checkoutPlanSpec.name} plan and Custom API access are now active.`,
        }),
        'success'
      );
    }, 780);
  };

  const starterFeatures = [
    {
      icon: MessageCircle,
      label: L({
        'zh-CN': 'Fast 极速挡位每月 300 次调用',
        'zh-TW': 'Fast 極速檔位每月 300 次呼叫',
        'en-US': '300 Fast tier calls per month',
      }),
    },
    {
      icon: Gauge,
      label: L({
        'zh-CN': 'Heavy 深度挡位每月 60 次调用',
        'zh-TW': 'Heavy 深度檔位每月 60 次呼叫',
        'en-US': '60 Heavy tier calls per month',
      }),
    },
    {
      icon: Sparkles,
      label: L({
        'zh-CN': 'MAX 旗舰思考每月 12 次额度',
        'zh-TW': 'MAX 旗艦思考每月 12 次額度',
        'en-US': '12 MAX flagship reasoning calls per month',
      }),
    },
    {
      icon: FolderKanban,
      label: L({
        'zh-CN': '内置 3 个协作 Cluster 与提案状态锁',
        'zh-TW': '內建 3 個協作 Cluster 與提案狀態鎖',
        'en-US': 'Up to 3 collaborative Clusters with proposal locks',
      }),
    },
    {
      icon: ShieldCheck,
      label: L({
        'zh-CN': '支持桌面端、浏览器插件与基础同步',
        'zh-TW': '支援桌面端、瀏覽器外掛與基礎同步',
        'en-US': 'Desktop app, browser extension & basic sync',
      }),
    },
  ];

  const featuredFeatures =
    featuredPlanId === 'plus'
      ? [
          {
            icon: Sparkles,
            label: L({
              'zh-CN': 'Fast 3,000 / Heavy 800 / MAX 180 次月度额度',
              'zh-TW': 'Fast 3,000 / Heavy 800 / MAX 180 次月度額度',
              'en-US': '3,000 Fast / 800 Heavy / 180 MAX calls monthly',
            }),
          },
          {
            icon: KeyRound,
            label: L({
              'zh-CN': '解锁自定义第三方 API 密钥（OpenAI / Claude / Gemini）',
              'zh-TW': '解鎖自訂第三方 API 金鑰（OpenAI / Claude / Gemini）',
              'en-US': 'Unlock custom BYOK API keys (OpenAI / Claude / Gemini)',
            }),
          },
          {
            icon: SlidersHorizontal,
            label: L({
              'zh-CN': '任务路由矩阵：起草、对话、对照独立指定模型',
              'zh-TW': '任務路由矩陣：起草、對話、對照獨立指定模型',
              'en-US': 'Task routing matrix for drafting, chat & contrast',
            }),
          },
          {
            icon: Zap,
            label: L({
              'zh-CN': '常驻自动化队列扩容至 20 条，支持手动试跑看日志',
              'zh-TW': '常駐自動化佇列擴容至 20 條，支援手動試跑看日誌',
              'en-US': 'Up to 20 background automations with manual test logs',
            }),
          },
          {
            icon: FolderKanban,
            label: L({
              'zh-CN': '无限量协作 Cluster 与多维检索材料空间',
              'zh-TW': '無限量協作 Cluster 與多維檢索材料空間',
              'en-US': 'Unlimited Clusters & multi-axis material workspace',
            }),
          },
          {
            icon: Bot,
            label: L({
              'zh-CN': '优先低延迟推理通道与完整提案回溯历史',
              'zh-TW': '優先低延遲推理通道與完整提案回溯歷史',
              'en-US': 'Priority low-latency inference & full verdict history',
            }),
          },
          {
            icon: Layers,
            label: L({
              'zh-CN': '支持跨 Cluster 上下文交接包 Context Passport 导出',
              'zh-TW': '支援跨 Cluster 上下文交接包 Context Passport 匯出',
              'en-US': 'Cross-Cluster Context Passport export bundles',
            }),
          },
          {
            icon: Check,
            label: L({
              'zh-CN': '含完整电子收据与随时切换按年 8 折',
              'zh-TW': '含完整電子收據與隨時切換按年 8 折',
              'en-US': 'Full digital receipts & 20% off with annual billing',
            }),
          },
        ]
      : [
          {
            icon: Sparkles,
            label: L({
              'zh-CN': 'Fast 12,000 / Heavy 3,600 / MAX 900 次月度额度',
              'zh-TW': 'Fast 12,000 / Heavy 3,600 / MAX 900 次月度額度',
              'en-US': '12,000 Fast / 3,600 Heavy / 900 MAX calls monthly',
            }),
          },
          {
            icon: KeyRound,
            label: L({
              'zh-CN': '全量托管自有 API 与私有网关 / Ollama 本地端点',
              'zh-TW': '全量託管自有 API 與私有閘道 / Ollama 本地端點',
              'en-US': 'Full BYOK management & private gateways / Ollama local',
            }),
          },
          {
            icon: SlidersHorizontal,
            label: L({
              'zh-CN': '高并发 MAX 旗舰推理专用通道与零排队响应',
              'zh-TW': '高並發 MAX 旗艦推理專用通道與零排隊回應',
              'en-US': 'High-concurrency MAX lane with zero-queue priority',
            }),
          },
          {
            icon: Zap,
            label: L({
              'zh-CN': '无限常驻自动化、Webhook 写入与定时调度策略',
              'zh-TW': '無限常駐自動化、Webhook 寫入與定時調度策略',
              'en-US': 'Unlimited automations, Webhook triggers & schedules',
            }),
          },
          {
            icon: FolderKanban,
            label: L({
              'zh-CN': '多成员协作角色权限与团队共享上下文边界',
              'zh-TW': '多成員協作角色權限與團隊共享上下文邊界',
              'en-US': 'Multi-member role permissions & shared Cluster scopes',
            }),
          },
          {
            icon: Bot,
            label: L({
              'zh-CN': '支持 Claude Code / Cursor / MCP 双向同步',
              'zh-TW': '支援 Claude Code / Cursor / MCP 雙向同步',
              'en-US': 'Two-way sync with Claude Code / Cursor / MCP',
            }),
          },
          {
            icon: ShieldCheck,
            label: L({
              'zh-CN': '团队审计日志导出与跨项目防幻觉红线策略',
              'zh-TW': '團隊審計日誌匯出與跨專案防幻覺紅線策略',
              'en-US': 'Team audit exports & cross-project evidence guardrails',
            }),
          },
          {
            icon: Check,
            label: L({
              'zh-CN': '专属企业电子对账单与优先技术支持',
              'zh-TW': '專屬企業電子對帳單與優先技術支援',
              'en-US': 'Dedicated billing statements & priority support',
            }),
          },
        ];

  const primaryUnitPrice =
    effectiveCurrency === 'USD' ? featuredCharge.unitUsd : featuredCharge.unitCny;
  const secondaryUnitPriceLabel =
    effectiveCurrency === 'USD'
      ? `≈ ¥${featuredCharge.unitCny} CNY`
      : `$${featuredCharge.unitUsd} USD`;

  return (
    <div className="gsc-page-enter mx-auto max-w-[960px] px-2 sm:px-4 pt-2 pb-14 space-y-8">
      {/* Subtle Top-Left Return Action */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('/settings/model')}
          className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>
            {L({
              'zh-CN': '返回模型与 API 设置',
              'zh-TW': '返回模型與 API 設定',
              'en-US': 'Back to Model & API Settings',
            })}
          </span>
        </button>

        {/* Subtle Monthly / Yearly Pill Toggle */}
        <div
          role="group"
          aria-label={L({ 'zh-CN': '计费周期', 'zh-TW': '計費週期', 'en-US': 'Billing cycle' })}
          className="inline-flex items-center rounded-full border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/80 p-0.5 text-[12px]"
        >
          <button
            type="button"
            onClick={() => setCycle('monthly')}
            className={`rounded-full px-3 py-1 font-medium transition-all cursor-pointer whitespace-nowrap ${
              cycle === 'monthly'
                ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] shadow-xs'
                : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
            }`}
          >
            {L({ 'zh-CN': '按月', 'zh-TW': '按月', 'en-US': 'Monthly' })}
          </button>
          <button
            type="button"
            onClick={() => setCycle('yearly')}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-medium transition-all cursor-pointer whitespace-nowrap ${
              cycle === 'yearly'
                ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] shadow-xs'
                : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
            }`}
          >
            <span>{L({ 'zh-CN': '按年', 'zh-TW': '按年', 'en-US': 'Yearly' })}</span>
            <span className="font-mono-tabular text-[11px] font-semibold text-[#0285FF] dark:text-[#60A5FA]">
              -20%
            </span>
          </button>
        </div>
      </div>

      {/* Centered Hero Title & Capsule Segment Switcher */}
      <header className="flex flex-col items-center text-center space-y-5">
        <h1 className="text-[30px] sm:text-[34px] font-bold tracking-[-0.025em] text-[var(--gsc-ink-primary)]">
          {L({ 'zh-CN': '升级套餐', 'zh-TW': '升級方案', 'en-US': 'Upgrade Plan' })}
        </h1>

        <div
          role="tablist"
          aria-label={L({ 'zh-CN': '套餐分类', 'zh-TW': '方案分類', 'en-US': 'Plan segment' })}
          className="inline-flex items-center rounded-full border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={segment === 'personal'}
            onClick={() => setSegment('personal')}
            className={`h-8 rounded-full px-5 text-[13px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
              segment === 'personal'
                ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
            }`}
          >
            {L({ 'zh-CN': '个人', 'zh-TW': '個人', 'en-US': 'Personal' })}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={segment === 'pro'}
            onClick={() => setSegment('pro')}
            className={`h-8 rounded-full px-5 text-[13px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
              segment === 'pro'
                ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
            }`}
          >
            {L({ 'zh-CN': '团队 · Pro', 'zh-TW': '團隊 · Pro', 'en-US': 'Team · Pro' })}
          </button>
        </div>
      </header>

      {/* Dual Comparison Cards — Left Matte Starter vs Right Oceanic Sapphire Upgrade Card */}
      <section
        aria-label={L({ 'zh-CN': '核心套餐对比', 'zh-TW': '核心方案對比', 'en-US': 'Core Plan Comparison' })}
        className="mx-auto grid max-w-[820px] grid-cols-1 md:grid-cols-2 gap-5 items-stretch"
      >
        {/* Left Card: Free Starter */}
        <div className="flex flex-col justify-between rounded-[22px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/85 dark:bg-[#202022]/95 p-7 sm:p-8 shadow-[var(--shadow-card)]">
          <div>
            <div className="text-[13.5px] font-semibold text-[var(--gsc-ink-primary)]">
              {L({ 'zh-CN': '免费版', 'zh-TW': '免費版', 'en-US': 'Free' })}
            </div>
            <h2 className="mt-2.5 text-[24px] font-bold tracking-tight text-[var(--gsc-ink-primary)]">
              {L({ 'zh-CN': '试用 GSC', 'zh-TW': '試用 GSC', 'en-US': 'Try GSC' })}
            </h2>
            <p className="mt-1 text-[13px] text-[var(--gsc-ink-secondary)]">
              {L({
                'zh-CN': '体验共享上下文与默认三挡位工作流。',
                'zh-TW': '體驗共享上下文與預設三檔位工作流。',
                'en-US': 'Explore shared context and the built-in 3-tier workflow.',
              })}
            </p>

            {/* Full-width Capsule Status Button */}
            <div className="mt-5">
              <button
                type="button"
                disabled
                className="h-11 w-full rounded-full border border-[var(--gsc-border-strong)] bg-transparent text-[13px] font-semibold text-[var(--gsc-ink-muted)] cursor-default"
              >
                {sub.plan === 'free'
                  ? L({ 'zh-CN': '你的当前套餐', 'zh-TW': '你的目前方案', 'en-US': 'Your current plan' })
                  : L({ 'zh-CN': '已包含全部基础能力', 'zh-TW': '已包含全部基礎能力', 'en-US': 'Included in your plan' })}
              </button>
            </div>

            {/* Superscript Currency + Display Price */}
            <div className="mt-6 flex items-baseline gap-1">
              <span className="text-[14px] font-semibold text-[var(--gsc-ink-muted)] self-start mt-1.5">
                {effectiveCurrency === 'USD' ? '$' : '¥'}
              </span>
              <span className="font-mono-tabular text-[38px] font-bold tracking-tight leading-none text-[var(--gsc-ink-primary)]">
                0
              </span>
              <span className="ml-1 text-[13px] text-[var(--gsc-ink-muted)]">
                {L({ 'zh-CN': '/ 月', 'zh-TW': '/ 月', 'en-US': '/ mo' })}
              </span>
            </div>

            {/* Clean Line-Icon Feature List */}
            <ul className="mt-6 space-y-3.5 text-[13.5px] text-[var(--gsc-ink-secondary)]">
              {starterFeatures.map((feat) => {
                const Icon = feat.icon;
                return (
                  <li key={feat.label} className="flex items-start gap-3">
                    <Icon
                      className="mt-0.5 h-[16px] w-[16px] shrink-0 text-[var(--gsc-ink-muted)]"
                      strokeWidth={1.8}
                    />
                    <span className="leading-snug">{feat.label}</span>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="mt-8 pt-4 text-[11.5px] leading-relaxed text-[var(--gsc-ink-muted)]">
            <p>
              {L({
                'zh-CN': '内置默认档位按月重置配额，受公平使用规则约束。',
                'zh-TW': '內建預設檔位按月重設配額，受公平使用規則約束。',
                'en-US': 'Built-in tier quotas reset monthly under fair use guidelines.',
              })}
            </p>
            <p className="mt-0.5">
              {L({ 'zh-CN': '想对比高阶配额？', 'zh-TW': '想對比高階配額？', 'en-US': 'Need higher quotas?' })}{' '}
              <button
                type="button"
                onClick={() => setShowAllPlans((v) => !v)}
                className="underline underline-offset-4 hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-colors"
              >
                {L({
                  'zh-CN': '查看详细配额与账单记录',
                  'zh-TW': '查看詳細配額與帳單記錄',
                  'en-US': 'View detailed quotas & receipts',
                })}
              </button>
            </p>
          </div>
        </div>

        {/* Right Card: Plus / Pro Oceanic Sapphire Gradient Card */}
        <div
          className="relative flex flex-col justify-between rounded-[22px] border p-7 sm:p-8 transition-all
            border-[#0285FF]/35 bg-[linear-gradient(160deg,#EFF7FF_0%,#E2F0FF_56%,#D4E8FF_100%)]
            dark:border-[#2563EB]/45 dark:bg-[linear-gradient(165deg,rgba(17,52,96,0.78)_0%,rgba(14,35,66,0.88)_55%,rgba(12,24,44,0.96)_100%)]
            shadow-[0_18px_44px_-16px_rgba(2,133,255,0.28)]"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13.5px] font-semibold text-[var(--gsc-ink-primary)]">
                {featuredSpec.name}
              </span>
              <span className="rounded-full bg-[#0285FF]/14 dark:bg-[#3898FF]/20 px-3 py-0.5 text-[11.5px] font-semibold text-[#0285FF] dark:text-[#7CC0FF]">
                {featuredPlanId === 'plus'
                  ? L({ 'zh-CN': '推荐', 'zh-TW': '推薦', 'en-US': 'Recommended' })
                  : L({ 'zh-CN': '高密度团队', 'zh-TW': '高密度團隊', 'en-US': 'Teams' })}
              </span>
            </div>

            <h2 className="mt-2.5 text-[24px] font-bold tracking-tight text-[var(--gsc-ink-primary)]">
              {featuredPlanId === 'plus'
                ? L({ 'zh-CN': '高级功能', 'zh-TW': '進階功能', 'en-US': 'Power Features' })
                : L({ 'zh-CN': '全量智能协同', 'zh-TW': '全量智能協同', 'en-US': 'Full Team Collaboration' })}
            </h2>
            <p className="mt-1 text-[13px] text-[var(--gsc-ink-secondary)]">
              {featuredPlanId === 'plus'
                ? L({
                    'zh-CN': '高配额多挡位推理与自有 API，助力深度研究与工作。',
                    'zh-TW': '高配額多檔位推理與自有 API，助力深度研究與工作。',
                    'en-US': 'High-quota multi-tier reasoning & BYOK endpoints for deep work.',
                  })
                : L({
                    'zh-CN': '为研发团队提供高并发推理、自动化管线与私有网关支持。',
                    'zh-TW': '為研發團隊提供高並發推理、自動化管線與私有閘道支援。',
                    'en-US': 'High-concurrency reasoning, automations, and private gateways for teams.',
                  })}
            </p>

            {/* Iconic Electric Sapphire Blue Full-Width Capsule CTA */}
            <div className="mt-5">
              <button
                type="button"
                onClick={() => openCheckoutFor(featuredPlanId)}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#0285FF] hover:bg-[#1990FF] active:scale-[0.99] text-[14px] font-semibold text-white shadow-[0_8px_22px_-6px_rgba(2,133,255,0.65)] transition-all cursor-pointer"
              >
                <Sparkles className="h-4 w-4 fill-current" strokeWidth={1.8} />
                <span>
                  {sub.plan === featuredPlanId
                    ? L({
                        'zh-CN': `续费 ${featuredSpec.name}`,
                        'zh-TW': `續費 ${featuredSpec.name}`,
                        'en-US': `Renew ${featuredSpec.name}`,
                      })
                    : L({
                        'zh-CN': `升级至 ${featuredSpec.name}`,
                        'zh-TW': `升級至 ${featuredSpec.name}`,
                        'en-US': `Upgrade to ${featuredSpec.name}`,
                      })}
                </span>
              </button>
            </div>

            {/* Superscript Currency + Display Price */}
            <div className="mt-6 flex items-baseline gap-1">
              <span className="text-[14px] font-semibold text-[var(--gsc-ink-secondary)] self-start mt-1.5">
                {effectiveCurrency === 'USD' ? '$' : '¥'}
              </span>
              <span className="font-mono-tabular text-[38px] font-bold tracking-tight leading-none text-[var(--gsc-ink-primary)]">
                {primaryUnitPrice}
              </span>
              <span className="ml-1 text-[13px] text-[var(--gsc-ink-muted)]">
                {L({
                  'zh-CN': `/ 月${cycle === 'yearly' ? '（年付折合）' : ''}`,
                  'zh-TW': `/ 月${cycle === 'yearly' ? '（年付折合）' : ''}`,
                  'en-US': `/ mo${cycle === 'yearly' ? ' (billed annually)' : ''}`,
                })}
              </span>
              <span className="ml-auto font-mono-tabular text-[12px] text-[var(--gsc-ink-muted)]">
                {secondaryUnitPriceLabel}
              </span>
            </div>

            {/* Clean Sky-Blue Line-Icon Feature List */}
            <ul className="mt-6 space-y-3 text-[13.5px] text-[var(--gsc-ink-primary)]/90">
              {featuredFeatures.map((feat) => {
                const Icon = feat.icon;
                return (
                  <li key={feat.label} className="flex items-start gap-3">
                    <Icon
                      className="mt-0.5 h-[16px] w-[16px] shrink-0 text-[#0285FF] dark:text-[#60A5FA]"
                      strokeWidth={1.9}
                    />
                    <span className="leading-snug">{feat.label}</span>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="mt-7 pt-3 flex items-center justify-between gap-2 text-[11.5px] text-[var(--gsc-ink-muted)]">
            <span>
              {L({
                'zh-CN': '支持微信支付、支付宝与 PayPal 即时开通。',
                'zh-TW': '支援微信支付、支付寶與 PayPal 即時開通。',
                'en-US': 'Instant activation via WeChat Pay, Alipay & PayPal.',
              })}
            </span>
            <button
              type="button"
              onClick={() => openCheckoutFor(featuredPlanId)}
              className="font-semibold text-[#0285FF] dark:text-[#60A5FA] hover:underline cursor-pointer shrink-0 whitespace-nowrap"
            >
              {L({ 'zh-CN': '打开收银台 →', 'zh-TW': '開啟收銀台 →', 'en-US': 'Open Checkout →' })}
            </button>
          </div>
        </div>
      </section>

      {/* Centered "View all plans" Underlined Link */}
      <div className="flex justify-center pt-1">
        <button
          type="button"
          onClick={() => setShowAllPlans((v) => !v)}
          className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[var(--gsc-ink-primary)] underline decoration-dotted underline-offset-[6px] hover:opacity-80 cursor-pointer transition-opacity"
        >
          <span>
            {showAllPlans
              ? L({ 'zh-CN': '收起所有套餐与配额详情', 'zh-TW': '收起所有方案與配額詳情', 'en-US': 'Hide plan details & quotas' })
              : L({ 'zh-CN': '查看所有套餐', 'zh-TW': '查看所有方案', 'en-US': 'View all plans' })}
          </span>
          {showAllPlans ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {/* Expanded Section: Live Quota Snapshot + Full 3-Tier Matrix + Receipts */}
      {showAllPlans && (
        <div className="gsc-row-drop-in space-y-6 pt-2">
          {/* Live Fast / Heavy / MAX Usage Strip */}
          <section className="cf-card p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <h3 className="text-[14.5px] font-bold text-[var(--gsc-ink-primary)]">
                  {L({
                    'zh-CN': '当前内置挡位月度配额（Default）',
                    'zh-TW': '目前內建檔位月度配額（Default）',
                    'en-US': 'Built-in Model Tier Monthly Quotas (Default)',
                  })}
                </h3>
                <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                  {L({
                    'zh-CN': '点击下方卡片可随时切换当前默认挡位，无需离开页面。',
                    'zh-TW': '點擊下方卡片可隨時切換目前預設檔位，無需離開頁面。',
                    'en-US': 'Click any tier card below to switch the active default tier.',
                  })}
                </p>
              </div>
              <span className="font-mono-tabular text-[12px] text-[var(--gsc-ink-muted)]">
                {sub.plan === 'free'
                  ? L({ 'zh-CN': '每月 1 日自动重置', 'zh-TW': '每月 1 日自動重設', 'en-US': 'Resets on the 1st of each month' })
                  : L({
                      'zh-CN': `有效期至 ${sub.renewalDate.slice(0, 10)}`,
                      'zh-TW': `有效期至 ${sub.renewalDate.slice(0, 10)}`,
                      'en-US': `Valid until ${sub.renewalDate.slice(0, 10)}`,
                    })}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {localizedTiers.map((tier) => {
                const usage = sub.tierUsage[tier.id];
                const remaining = Math.max(0, usage.limit - usage.used);
                const pct = Math.min(
                  100,
                  Math.round((usage.used / Math.max(1, usage.limit)) * 100)
                );
                const isActiveTier =
                  store.settings.modelSourceMode !== 'custom_api' &&
                  activeTier === tier.id;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => {
                      gscActions.selectModelTier(tier.id);
                      emitTactileToast(
                        L({
                          'zh-CN': `已切换默认挡位至 ${tier.label}`,
                          'zh-TW': `已切換預設檔位至 ${tier.label}`,
                          'en-US': `Switched default tier to ${tier.label}`,
                        }),
                        'info'
                      );
                    }}
                    className={`rounded-[12px] border p-3.5 text-left transition-all cursor-pointer ${
                      isActiveTier
                        ? 'border-[#0285FF]/70 bg-[#0285FF]/6 dark:bg-[#3898FF]/10'
                        : 'border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/30 hover:border-[var(--gsc-border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13.5px] font-bold text-[var(--gsc-ink-primary)]">
                        {tier.label}
                      </span>
                      <span className="text-[11px] font-semibold text-[#0285FF] dark:text-[#60A5FA]">
                        {isActiveTier
                          ? L({ 'zh-CN': '使用中', 'zh-TW': '使用中', 'en-US': 'Active' })
                          : tier.shortTag}
                      </span>
                    </div>
                    <div className="mt-2.5 h-1.5 w-full rounded-full bg-[var(--gsc-border)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#0285FF] dark:bg-[#3898FF] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                      <span>
                        {L({
                          'zh-CN': `已用 ${formatLocalizedNumber(usage.used, language)} / ${formatLocalizedNumber(usage.limit, language)}`,
                          'zh-TW': `已用 ${formatLocalizedNumber(usage.used, language)} / ${formatLocalizedNumber(usage.limit, language)}`,
                          'en-US': `Used ${formatLocalizedNumber(usage.used, language)} / ${formatLocalizedNumber(usage.limit, language)}`,
                        })}
                      </span>
                      <span>
                        {L({
                          'zh-CN': `剩余 ${formatLocalizedNumber(remaining, language)}`,
                          'zh-TW': `剩餘 ${formatLocalizedNumber(remaining, language)}`,
                          'en-US': `${formatLocalizedNumber(remaining, language)} left`,
                        })}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Complete 3-Tier Plan Table */}
          <section className="cf-card overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/55 text-[12px] text-[var(--gsc-ink-muted)]">
                  <th className="py-3 px-5 font-semibold">
                    {L({ 'zh-CN': '套餐层级', 'zh-TW': '方案層級', 'en-US': 'Plan Tier' })}
                  </th>
                  <th className="py-3 px-4 font-semibold">
                    {L({ 'zh-CN': '月费', 'zh-TW': '月費', 'en-US': 'Monthly Rate' })}
                  </th>
                  <th className="py-3 px-4 font-semibold">
                    {L({ 'zh-CN': 'Fast / Heavy / MAX 配额', 'zh-TW': 'Fast / Heavy / MAX 配額', 'en-US': 'Fast / Heavy / MAX Quotas' })}
                  </th>
                  <th className="py-3 px-4 font-semibold">
                    {L({ 'zh-CN': '自有外部 API', 'zh-TW': '自有外部 API', 'en-US': 'Custom BYOK API' })}
                  </th>
                  <th className="py-3 px-5 font-semibold text-right">
                    {L({ 'zh-CN': '操作', 'zh-TW': '操作', 'en-US': 'Action' })}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--gsc-border)]">
                {localizedPlans.map((plan) => {
                  const pCharge = getPlanCharge(plan, cycle);
                  const isCurrent = sub.plan === plan.id;
                  const unitPriceFormatted = formatLocalizedCurrency(
                    effectiveCurrency === 'USD' ? pCharge.unitUsd : pCharge.unitCny,
                    effectiveCurrency,
                    language
                  );
                  return (
                    <tr key={plan.id} className="h-14">
                      <td className="px-5 font-bold text-[var(--gsc-ink-primary)]">
                        {plan.id === 'free'
                          ? L({ 'zh-CN': '免费版', 'zh-TW': '免費版', 'en-US': 'Free' })
                          : plan.name}
                      </td>
                      <td className="px-4 font-mono-tabular text-[var(--gsc-ink-primary)]">
                        {unitPriceFormatted}
                        {L({ 'zh-CN': '/月', 'zh-TW': '/月', 'en-US': '/mo' })}
                      </td>
                      <td className="px-4 font-mono-tabular text-[var(--gsc-ink-secondary)]">
                        {formatLocalizedNumber(plan.quotas.fast, language)} /{' '}
                        {formatLocalizedNumber(plan.quotas.heavy, language)} /{' '}
                        {formatLocalizedNumber(plan.quotas.max, language)}
                      </td>
                      <td className="px-4">
                        {plan.allowCustomApi ? (
                          <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--gsc-emerald)]">
                            <Check className="h-3.5 w-3.5" />
                            <span>{L({ 'zh-CN': '已解锁', 'zh-TW': '已解鎖', 'en-US': 'Unlocked' })}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[12px] text-[var(--gsc-ink-muted)]">
                            <Lock className="h-3.5 w-3.5" />
                            <span>{L({ 'zh-CN': '仅内置挡位', 'zh-TW': '僅內建檔位', 'en-US': 'Built-in only' })}</span>
                          </span>
                        )}
                      </td>
                      <td className="px-5 text-right">
                        {plan.id === 'free' ? (
                          <span className="text-[12px] text-[var(--gsc-ink-muted)]">
                            {isCurrent
                              ? L({ 'zh-CN': '当前基础版', 'zh-TW': '目前基礎版', 'en-US': 'Current Base' })
                              : L({ 'zh-CN': '已包含', 'zh-TW': '已包含', 'en-US': 'Included' })}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              openCheckoutFor(plan.id === 'pro' ? 'pro' : 'plus')
                            }
                            className="inline-flex items-center gap-1 rounded-full bg-[#0285FF] hover:bg-[#1990FF] px-3.5 py-1.5 text-[12px] font-semibold text-white cursor-pointer transition-colors whitespace-nowrap"
                          >
                            <span>
                              {isCurrent
                                ? L({ 'zh-CN': '续费', 'zh-TW': '續費', 'en-US': 'Renew' })
                                : L({
                                    'zh-CN': `选择 ${plan.name}`,
                                    'zh-TW': `選擇 ${plan.name}`,
                                    'en-US': `Select ${plan.name}`,
                                  })}
                            </span>
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>

          {/* Payment Receipts History */}
          {sub.paymentHistory.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Receipt className="h-4 w-4 text-[var(--gsc-ink-muted)]" />
                <h3 className="text-[14.5px] font-bold text-[var(--gsc-ink-primary)]">
                  {L({ 'zh-CN': '支付凭证记录', 'zh-TW': '支付憑證記錄', 'en-US': 'Payment Receipts' })}
                </h3>
              </div>
              <div className="cf-card overflow-x-auto">
                <table className="w-full text-left border-collapse text-[12.5px]">
                  <thead>
                    <tr className="border-b border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[11.5px] text-[var(--gsc-ink-muted)]">
                      <th className="py-2.5 px-4 font-medium">
                        {L({ 'zh-CN': '凭证号', 'zh-TW': '憑證號', 'en-US': 'Receipt ID' })}
                      </th>
                      <th className="py-2.5 px-3 font-medium">
                        {L({ 'zh-CN': '订阅方案', 'zh-TW': '訂閱方案', 'en-US': 'Plan' })}
                      </th>
                      <th className="py-2.5 px-3 font-medium">
                        {L({ 'zh-CN': '支付渠道', 'zh-TW': '支付管道', 'en-US': 'Channel' })}
                      </th>
                      <th className="py-2.5 px-3 font-medium">
                        {L({ 'zh-CN': '金额', 'zh-TW': '金額', 'en-US': 'Amount' })}
                      </th>
                      <th className="py-2.5 px-4 font-medium text-right">
                        {L({ 'zh-CN': '时间', 'zh-TW': '時間', 'en-US': 'Time' })}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--gsc-border)]">
                    {sub.paymentHistory.map((rec) => (
                      <tr key={rec.id} className="h-11">
                        <td className="px-4 font-mono-tabular font-medium text-[var(--gsc-ink-primary)]">
                          {rec.receiptCode}
                        </td>
                        <td className="px-3 text-[var(--gsc-ink-secondary)]">
                          {getPlanSpec(rec.plan, language).name} ·{' '}
                          {rec.cycle === 'yearly'
                            ? L({ 'zh-CN': '年付', 'zh-TW': '年付', 'en-US': 'Yearly' })
                            : L({ 'zh-CN': '月付', 'zh-TW': '月付', 'en-US': 'Monthly' })}
                        </td>
                        <td className="px-3 text-[var(--gsc-ink-secondary)]">
                          {rec.method === 'paypal'
                            ? 'PayPal'
                            : rec.method === 'wechat'
                            ? L({ 'zh-CN': '微信支付', 'zh-TW': '微信支付', 'en-US': 'WeChat Pay' })
                            : L({ 'zh-CN': '支付宝', 'zh-TW': '支付寶', 'en-US': 'Alipay' })}
                        </td>
                        <td className="px-3 font-mono-tabular font-semibold text-[var(--gsc-ink-primary)]">
                          {rec.method === 'paypal'
                            ? formatLocalizedCurrency(rec.amountUsd, 'USD', language)
                            : formatLocalizedCurrency(rec.amountCny, 'CNY', language)}
                        </td>
                        <td className="px-4 text-right font-mono-tabular text-[var(--gsc-ink-muted)]">
                          {formatShortDate(rec.createdAt, { language })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}

      {/* ================================================================== */}
      {/* Sleek Multi-Channel Checkout Modal (WeChat Pay / Alipay / PayPal)  */}
      {/* ================================================================== */}
      {checkoutOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setCheckoutOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={L({ 'zh-CN': '收银台', 'zh-TW': '收銀台', 'en-US': 'Checkout' })}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[820px] rounded-[22px] border border-[var(--gsc-border-strong)] bg-[var(--gsc-surface)] dark:bg-[#1E1E22] overflow-hidden shadow-[var(--shadow-overlay)]"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[var(--gsc-border)] px-6 py-4">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-4 w-4 text-[var(--gsc-emerald)]" />
                <span className="text-[15px] font-bold text-[var(--gsc-ink-primary)]">
                  {L({
                    'zh-CN': 'GSC 安全收银台',
                    'zh-TW': 'GSC 安全收銀台',
                    'en-US': 'GSC Secure Checkout',
                  })}
                </span>
                <span className="font-mono-tabular text-[11.5px] text-[var(--gsc-ink-muted)]">
                  · {orderId}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                className="rounded-full p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer"
                aria-label={L({ 'zh-CN': '关闭收银台', 'zh-TW': '關閉收銀台', 'en-US': 'Close checkout' })}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {checkoutStep === 'paid' && latestReceipt ? (
              <div className="p-7 space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4 rounded-[16px] border border-[var(--gsc-emerald)]/35 bg-[var(--gsc-emerald-soft)]/50 p-5">
                  <div className="flex items-start gap-3.5">
                    <CheckCircle2 className="h-7 w-7 text-[var(--gsc-emerald)] shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <h3 className="text-[17px] font-bold text-[var(--gsc-ink-primary)]">
                        {L({
                          'zh-CN': `支付成功，${checkoutPlanSpec.name} 已开通`,
                          'zh-TW': `支付成功，${checkoutPlanSpec.name} 已開通`,
                          'en-US': `Payment Successful · ${checkoutPlanSpec.name} Active`,
                        })}
                      </h3>
                      <p className="text-[13px] text-[var(--gsc-ink-secondary)]">
                        {L({
                          'zh-CN': 'Fast / Heavy / MAX 月度配额已完成扩容，所有第三方模型与自定义 API 配置已解锁。',
                          'zh-TW': 'Fast / Heavy / MAX 月度配額已完成擴容，所有第三方模型與自訂 API 設定已解鎖。',
                          'en-US': 'Fast / Heavy / MAX monthly quotas are expanded, and third-party custom API endpoints are unlocked.',
                        })}
                      </p>
                    </div>
                  </div>
                  <div className="font-mono-tabular text-right">
                    <div className="text-[20px] font-bold text-[var(--gsc-ink-primary)]">
                      {latestReceipt.method === 'paypal'
                        ? `$${latestReceipt.amountUsd.toFixed(2)} USD`
                        : `¥${latestReceipt.amountCny.toFixed(2)}`}
                    </div>
                    <div className="text-[11px] text-[var(--gsc-ink-muted)]">
                      {L({
                        'zh-CN': `凭证 ${latestReceipt.receiptCode}`,
                        'zh-TW': `憑證 ${latestReceipt.receiptCode}`,
                        'en-US': `Receipt ${latestReceipt.receiptCode}`,
                      })}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setCheckoutOpen(false);
                      navigate('/settings/model');
                    }}
                    className="inline-flex h-10 items-center gap-2 rounded-full border border-[var(--gsc-border-strong)] px-5 text-[13px] font-semibold text-[var(--gsc-ink-primary)] hover:bg-[var(--gsc-surface-muted)] cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <KeyRound className="h-4 w-4" />
                    <span>
                      {L({
                        'zh-CN': '去配置自有 API',
                        'zh-TW': '去設定自有 API',
                        'en-US': 'Configure Custom API',
                      })}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCheckoutOpen(false);
                      navigate('/');
                    }}
                    className="inline-flex h-10 items-center gap-2 rounded-full bg-[#0285FF] hover:bg-[#1990FF] px-5 text-[13px] font-semibold text-white cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>
                      {L({
                        'zh-CN': '回到 Start 开始工作',
                        'zh-TW': '回到 Start 開始工作',
                        'en-US': 'Back to Start',
                      })}
                    </span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-12">
                {/* Left Order Summary Column */}
                <div className="md:col-span-5 border-b md:border-b-0 md:border-r border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/35 p-6 flex flex-col justify-between space-y-5">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-semibold text-[var(--gsc-ink-muted)]">
                        {L({ 'zh-CN': '选择方案', 'zh-TW': '選擇方案', 'en-US': 'Plan' })}
                      </span>
                      <div className="inline-flex rounded-full border border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-0.5">
                        {(['plus', 'pro'] as const).map((pid) => (
                          <button
                            key={pid}
                            type="button"
                            onClick={() => setSelectedPlan(pid)}
                            className={`rounded-full px-3 py-1 text-[12px] font-semibold cursor-pointer transition-colors ${
                              selectedPlan === pid
                                ? 'bg-[#0285FF] text-white'
                                : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                            }`}
                          >
                            {pid === 'plus' ? 'Plus' : 'Pro'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-[14px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-4 space-y-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <div>
                          <div className="text-[16px] font-bold text-[var(--gsc-ink-primary)]">
                            GSC {checkoutPlanSpec.name}
                          </div>
                          <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                            {cycle === 'yearly'
                              ? L({
                                  'zh-CN': '按年订阅（已享 8 折优惠）',
                                  'zh-TW': '按年訂閱（已享 8 折優惠）',
                                  'en-US': 'Annual billing (20% off)',
                                })
                              : L({
                                  'zh-CN': '按月订阅 · 随时取消',
                                  'zh-TW': '按月訂閱 · 隨時取消',
                                  'en-US': 'Monthly billing · Cancel anytime',
                                })}
                          </div>
                        </div>
                        <div className="text-right font-mono-tabular">
                          <div className="text-[17px] font-bold text-[var(--gsc-ink-primary)]">
                            {effectiveCurrency === 'USD'
                              ? `$${charge.usd}`
                              : `¥${charge.cny}`}
                          </div>
                          <div className="text-[11px] text-[var(--gsc-ink-muted)]">
                            {effectiveCurrency === 'USD'
                              ? `≈ ¥${charge.cny} CNY`
                              : `≈ $${charge.usd} USD`}
                          </div>
                        </div>
                      </div>

                      <div className="border-t border-[var(--gsc-border)] pt-3 space-y-1.5 text-[12px] text-[var(--gsc-ink-secondary)]">
                        <div className="flex justify-between font-mono-tabular">
                          <span>
                            {L({ 'zh-CN': 'Fast 挡位月额度', 'zh-TW': 'Fast 檔位月額度', 'en-US': 'Fast Monthly Quota' })}
                          </span>
                          <span className="font-semibold text-[var(--gsc-ink-primary)]">
                            {formatLocalizedNumber(checkoutPlanSpec.quotas.fast, language)}{' '}
                            {L({ 'zh-CN': '次', 'zh-TW': '次', 'en-US': 'calls' })}
                          </span>
                        </div>
                        <div className="flex justify-between font-mono-tabular">
                          <span>
                            {L({ 'zh-CN': 'Heavy 挡位月额度', 'zh-TW': 'Heavy 檔位月額度', 'en-US': 'Heavy Monthly Quota' })}
                          </span>
                          <span className="font-semibold text-[var(--gsc-ink-primary)]">
                            {formatLocalizedNumber(checkoutPlanSpec.quotas.heavy, language)}{' '}
                            {L({ 'zh-CN': '次', 'zh-TW': '次', 'en-US': 'calls' })}
                          </span>
                        </div>
                        <div className="flex justify-between font-mono-tabular">
                          <span>
                            {L({ 'zh-CN': 'MAX 挡位月额度', 'zh-TW': 'MAX 檔位月額度', 'en-US': 'MAX Monthly Quota' })}
                          </span>
                          <span className="font-semibold text-[var(--gsc-ink-primary)]">
                            {formatLocalizedNumber(checkoutPlanSpec.quotas.max, language)}{' '}
                            {L({ 'zh-CN': '次', 'zh-TW': '次', 'en-US': 'calls' })}
                          </span>
                        </div>
                        <div className="flex justify-between pt-1 text-[var(--gsc-emerald)] font-medium">
                          <span>
                            {L({ 'zh-CN': '第三方自定义 API', 'zh-TW': '第三方自訂 API', 'en-US': 'Custom BYOK API' })}
                          </span>
                          <span>{L({ 'zh-CN': '包含', 'zh-TW': '包含', 'en-US': 'Included' })}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-[var(--gsc-border)] pt-4 space-y-1">
                    <div className="flex items-baseline justify-between">
                      <span className="text-[13px] font-semibold text-[var(--gsc-ink-secondary)]">
                        {L({ 'zh-CN': '应付金额', 'zh-TW': '應付金額', 'en-US': 'Amount Due' })}
                      </span>
                      <div className="font-mono-tabular">
                        <span className="text-[26px] font-bold text-[var(--gsc-ink-primary)]">
                          {paymentMethod === 'paypal'
                            ? `$${charge.usd.toFixed(2)}`
                            : `¥${charge.cny.toFixed(2)}`}
                        </span>
                        <span className="ml-1 text-[12px] text-[var(--gsc-ink-muted)]">
                          {paymentMethod === 'paypal' ? 'USD' : 'CNY'}
                        </span>
                      </div>
                    </div>
                    <p className="text-[11px] text-[var(--gsc-ink-muted)]">
                      {L({
                        'zh-CN': '开通即刻解锁权益并生成电子收据。',
                        'zh-TW': '開通即刻解鎖權益並產生電子收據。',
                        'en-US': 'Instant activation with digital receipt upon payment.',
                      })}
                    </p>
                  </div>
                </div>

                {/* Right Pre-Built Checkout Channels */}
                <div className="md:col-span-7 p-6 space-y-4">
                  <div
                    role="tablist"
                    aria-label={L({ 'zh-CN': '选择支付方式', 'zh-TW': '選擇支付方式', 'en-US': 'Payment Method' })}
                    className="grid grid-cols-3 gap-2"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={paymentMethod === 'wechat'}
                      onClick={() => setPaymentMethod('wechat')}
                      className={`flex items-center justify-center gap-2 h-10 rounded-[11px] border text-[12.5px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                        paymentMethod === 'wechat'
                          ? 'border-[#07C160] bg-[#07C160]/10 text-[var(--gsc-ink-primary)]'
                          : 'border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/35 text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border-strong)]'
                      }`}
                    >
                      <WeChatPayIcon size={17} />
                      <span>{L({ 'zh-CN': '微信支付', 'zh-TW': '微信支付', 'en-US': 'WeChat Pay' })}</span>
                    </button>

                    <button
                      type="button"
                      role="tab"
                      aria-selected={paymentMethod === 'alipay'}
                      onClick={() => setPaymentMethod('alipay')}
                      className={`flex items-center justify-center gap-2 h-10 rounded-[11px] border text-[12.5px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                        paymentMethod === 'alipay'
                          ? 'border-[#1677FF] bg-[#1677FF]/10 text-[var(--gsc-ink-primary)]'
                          : 'border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/35 text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border-strong)]'
                      }`}
                    >
                      <AlipayIcon size={17} />
                      <span>{L({ 'zh-CN': '支付宝', 'zh-TW': '支付寶', 'en-US': 'Alipay' })}</span>
                    </button>

                    <button
                      type="button"
                      role="tab"
                      aria-selected={paymentMethod === 'paypal'}
                      onClick={() => setPaymentMethod('paypal')}
                      className={`flex items-center justify-center gap-2 h-10 rounded-[11px] border text-[12.5px] font-semibold transition-all cursor-pointer ${
                        paymentMethod === 'paypal'
                          ? 'border-[#0070BA] bg-[#0070BA]/10 text-[var(--gsc-ink-primary)]'
                          : 'border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/35 text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border-strong)]'
                      }`}
                    >
                      <span className="rounded-[5px] bg-white px-2 py-0.5">
                        <PayPalMark className="h-3.5" />
                      </span>
                    </button>
                  </div>

                  {/* 1. WeChat Pay */}
                  {paymentMethod === 'wechat' && (
                    <div className="rounded-[15px] border border-[#07C160]/30 overflow-hidden bg-[var(--gsc-surface)]">
                      <div className="flex items-center justify-between bg-[#07C160] px-4 py-2.5 text-white">
                        <div className="flex items-center gap-2">
                          <WeChatPayIcon size={19} />
                          <span className="text-[13px] font-bold">
                            {L({
                              'zh-CN': '微信支付 WeChat Pay',
                              'zh-TW': '微信支付 WeChat Pay',
                              'en-US': 'WeChat Pay',
                            })}
                          </span>
                        </div>
                        <span className="font-mono-tabular text-[11.5px] opacity-95">
                          {L({
                            'zh-CN': `有效 ${countdownLabel}`,
                            'zh-TW': `有效 ${countdownLabel}`,
                            'en-US': `Expires in ${countdownLabel}`,
                          })}
                        </span>
                      </div>

                      <div className="p-5 flex flex-col sm:flex-row items-center gap-5">
                        <DeterministicQrMatrix
                          seed={`wxpay://f2f0?order=${orderId}&amt=${charge.cny}`}
                          accentColor="#07C160"
                          centerBadge={<WeChatPayIcon size={22} />}
                          ariaLabel={L({ 'zh-CN': '微信付款二维码', 'zh-TW': '微信付款二維碼', 'en-US': 'WeChat Pay QR Code' })}
                        />
                        <div className="flex-1 space-y-3 text-center sm:text-left">
                          <div>
                            <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                              {L({
                                'zh-CN': '打开微信扫一扫支付',
                                'zh-TW': '打開微信掃一掃支付',
                                'en-US': 'Scan with WeChat to pay',
                              })}
                            </div>
                            <div className="font-mono-tabular text-[26px] font-bold text-[var(--gsc-ink-primary)] mt-0.5">
                              ¥{charge.cny.toFixed(2)}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={checkoutStep === 'processing'}
                            onClick={handleConfirmPayment}
                            className="inline-flex h-10 w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-[#07C160] px-5 text-[13px] font-bold text-white hover:bg-[#06ad56] disabled:opacity-60 transition-colors cursor-pointer"
                          >
                            <Smartphone className="h-4 w-4" />
                            <span>
                              {checkoutStep === 'processing'
                                ? L({ 'zh-CN': '核验入账中…', 'zh-TW': '核驗入帳中…', 'en-US': 'Verifying payment…' })
                                : L({ 'zh-CN': '我已完成微信扫码', 'zh-TW': '我已完成微信掃碼', 'en-US': "I've completed WeChat scan" })}
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 2. Alipay */}
                  {paymentMethod === 'alipay' && (
                    <div className="rounded-[15px] border border-[#1677FF]/30 overflow-hidden bg-[var(--gsc-surface)]">
                      <div className="flex items-center justify-between bg-[#1677FF] px-4 py-2.5 text-white">
                        <div className="flex items-center gap-2">
                          <AlipayIcon size={19} />
                          <span className="text-[13px] font-bold">
                            {L({
                              'zh-CN': '支付宝 Alipay',
                              'zh-TW': '支付寶 Alipay',
                              'en-US': 'Alipay',
                            })}
                          </span>
                        </div>
                        <div className="inline-flex rounded-full bg-white/15 p-0.5 text-[11px]">
                          <button
                            type="button"
                            onClick={() => setAlipayMode('qr')}
                            className={`rounded-full px-2.5 py-0.5 font-medium cursor-pointer transition-colors whitespace-nowrap ${
                              alipayMode === 'qr'
                                ? 'bg-white text-[#1677FF]'
                                : 'text-white'
                            }`}
                          >
                            {L({ 'zh-CN': '扫码付', 'zh-TW': '掃碼付', 'en-US': 'QR Scan' })}
                          </button>
                          <button
                            type="button"
                            onClick={() => setAlipayMode('express')}
                            className={`rounded-full px-2.5 py-0.5 font-medium cursor-pointer transition-colors whitespace-nowrap ${
                              alipayMode === 'express'
                                ? 'bg-white text-[#1677FF]'
                                : 'text-white'
                            }`}
                          >
                            {L({ 'zh-CN': '账户快捷付', 'zh-TW': '帳戶快捷付', 'en-US': 'Express' })}
                          </button>
                        </div>
                      </div>

                      {alipayMode === 'qr' ? (
                        <div className="p-5 flex flex-col sm:flex-row items-center gap-5">
                          <DeterministicQrMatrix
                            seed={`https://qr.alipay.com/bax/${orderId}/${charge.cny}`}
                            accentColor="#1677FF"
                            centerBadge={<AlipayIcon size={22} />}
                            ariaLabel={L({ 'zh-CN': '支付宝付款二维码', 'zh-TW': '支付寶付款二維碼', 'en-US': 'Alipay QR Code' })}
                          />
                          <div className="flex-1 space-y-3 text-center sm:text-left">
                            <div>
                              <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                                {L({
                                  'zh-CN': '支付宝扫一扫（花呗 / 余额宝可用）',
                                  'zh-TW': '支付寶掃一掃（花唄 / 餘額寶可用）',
                                  'en-US': 'Scan with Alipay app to pay',
                                })}
                              </div>
                              <div className="font-mono-tabular text-[26px] font-bold text-[var(--gsc-ink-primary)] mt-0.5">
                                ¥{charge.cny.toFixed(2)}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={checkoutStep === 'processing'}
                              onClick={handleConfirmPayment}
                              className="inline-flex h-10 w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-[#1677FF] px-5 text-[13px] font-bold text-white hover:bg-[#0e67e8] disabled:opacity-60 transition-colors cursor-pointer"
                            >
                              <Check className="h-4 w-4" />
                              <span>
                                {checkoutStep === 'processing'
                                  ? L({ 'zh-CN': '核验回执中…', 'zh-TW': '核驗回執中…', 'en-US': 'Verifying receipt…' })
                                  : L({
                                      'zh-CN': `确认完成支付宝付款 ¥${charge.cny}`,
                                      'zh-TW': `確認完成支付寶付款 ¥${charge.cny}`,
                                      'en-US': `Confirm Alipay Payment ¥${charge.cny}`,
                                    })}
                              </span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="p-5 space-y-4">
                          <div className="flex items-center justify-between rounded-[12px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/45 p-3.5">
                            <div className="flex items-center gap-3">
                              <AlipayIcon size={28} />
                              <div>
                                <div className="text-[13px] font-bold text-[var(--gsc-ink-primary)]">
                                  {L({
                                    'zh-CN': '支付宝账户：138••••8042',
                                    'zh-TW': '支付寶帳戶：138••••8042',
                                    'en-US': 'Alipay Account: 138••••8042',
                                  })}
                                </div>
                                <div className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                                  {L({
                                    'zh-CN': '扣款通道：余额宝 / 招商银行（尾号 6190）',
                                    'zh-TW': '扣款通道：餘額寶 / 招商銀行（尾號 6190）',
                                    'en-US': 'Source: Yu’e Bao / CMB Card (•••• 6190)',
                                  })}
                                </div>
                              </div>
                            </div>
                            <span className="font-mono-tabular text-[17px] font-bold text-[#1677FF]">
                              ¥{charge.cny.toFixed(2)}
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled={checkoutStep === 'processing'}
                            onClick={handleConfirmPayment}
                            className="w-full h-10 rounded-full bg-[#1677FF] text-[13.5px] font-bold text-white hover:bg-[#0e67e8] disabled:opacity-60 transition-colors cursor-pointer"
                          >
                            {checkoutStep === 'processing'
                              ? L({ 'zh-CN': '安全校验与扣款中…', 'zh-TW': '安全校驗與扣款中…', 'en-US': 'Authorizing payment…' })
                              : L({
                                  'zh-CN': `支付宝一键确认支付 ¥${charge.cny.toFixed(2)}`,
                                  'zh-TW': `支付寶一鍵確認支付 ¥${charge.cny.toFixed(2)}`,
                                  'en-US': `Pay ¥${charge.cny.toFixed(2)} with Alipay Express`,
                                })}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* 3. PayPal Express */}
                  {paymentMethod === 'paypal' && (
                    <div className="rounded-[15px] border border-[#0070BA]/30 overflow-hidden bg-[var(--gsc-surface)]">
                      <div className="flex items-center justify-between border-b border-[var(--gsc-border)] bg-[#f5f8fd] px-4 py-2.5">
                        <PayPalMark />
                        <span className="text-[11px] font-semibold text-[#003087]">
                          Buyer Protection
                        </span>
                      </div>

                      <div className="p-5 space-y-3.5">
                        <div className="space-y-1">
                          <label
                            htmlFor="paypal-email"
                            className="block text-[11.5px] font-semibold text-[var(--gsc-ink-secondary)]"
                          >
                            {L({
                              'zh-CN': 'PayPal 账户邮箱',
                              'zh-TW': 'PayPal 帳戶信箱',
                              'en-US': 'PayPal Account Email',
                            })}
                          </label>
                          <input
                            id="paypal-email"
                            type="email"
                            value={paypalEmail}
                            onChange={(e) => setPaypalEmail(e.target.value)}
                            className="cf-input-well h-9 w-full rounded-[9px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-3 text-[12.5px] font-mono-tabular focus:outline-none focus:border-[#0070BA]"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setPaypalFunding('card')}
                            className={`flex items-center gap-2.5 rounded-[10px] border p-2.5 text-left transition-all cursor-pointer ${
                              paypalFunding === 'card'
                                ? 'border-[#0070BA] bg-[#0070BA]/8'
                                : 'border-[var(--gsc-border)] hover:border-[var(--gsc-border-strong)]'
                            }`}
                          >
                            <CreditCard className="h-4 w-4 text-[#0070BA] shrink-0" />
                            <div className="min-w-0">
                              <div className="text-[12px] font-bold text-[var(--gsc-ink-primary)] truncate">
                                Visa •••• 4242
                              </div>
                              <div className="text-[10.5px] text-[var(--gsc-ink-muted)]">
                                {L({ 'zh-CN': '信用卡 USD', 'zh-TW': '信用卡 USD', 'en-US': 'Credit Card · USD' })}
                              </div>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => setPaypalFunding('balance')}
                            className={`flex items-center gap-2.5 rounded-[10px] border p-2.5 text-left transition-all cursor-pointer ${
                              paypalFunding === 'balance'
                                ? 'border-[#0070BA] bg-[#0070BA]/8'
                                : 'border-[var(--gsc-border)] hover:border-[var(--gsc-border-strong)]'
                            }`}
                          >
                            <ShieldCheck className="h-4 w-4 text-[#003087] shrink-0" />
                            <div className="min-w-0">
                              <div className="text-[12px] font-bold text-[var(--gsc-ink-primary)] truncate">
                                PayPal Balance
                              </div>
                              <div className="text-[10.5px] text-[var(--gsc-ink-muted)]">
                                {L({ 'zh-CN': '$248.50 可用', 'zh-TW': '$248.50 可用', 'en-US': '$248.50 available' })}
                              </div>
                            </div>
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={checkoutStep === 'processing'}
                          onClick={handleConfirmPayment}
                          className="flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#0070BA] text-[13px] font-bold text-white hover:bg-[#005ea6] disabled:opacity-60 transition-colors cursor-pointer"
                        >
                          <span>
                            {checkoutStep === 'processing'
                              ? L({
                                  'zh-CN': '正在连接 PayPal Express…',
                                  'zh-TW': '正在連線 PayPal Express…',
                                  'en-US': 'Connecting to PayPal Express…',
                                })
                              : L({
                                  'zh-CN': `使用 PayPal 支付 $${charge.usd.toFixed(2)} USD`,
                                  'zh-TW': `使用 PayPal 支付 $${charge.usd.toFixed(2)} USD`,
                                  'en-US': `Pay $${charge.usd.toFixed(2)} USD with PayPal`,
                                })}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
