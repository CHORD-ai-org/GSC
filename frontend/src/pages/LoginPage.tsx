import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Layers,
  Loader2,
  Moon,
  RotateCcw,
  Sun,
  X,
} from 'lucide-react';
import { GSCLogo, GammaSpirit, TauSpirit } from '../components/brand/BrandAssets';
import { LanguageQuickSwitch } from '../components/i18n/LanguageQuickSwitch';
import { ActionButton, PendingMarker } from '../components/ui/Primitives';
import { formatMessage, pickLang, useI18n } from '../i18n/locale';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type { AppLanguage, ModelTierId, UserRole } from '../types/gsc';

interface LoginPageProps {
  initialMode?: 'login' | 'register';
}

type ProposalVerdict = 'pending' | 'accepted' | 'rejected';

interface SandboxProposal {
  id: string;
  title: string;
  source: string;
  impact: string;
  acceptedText: string;
  rejectedText: string;
  verdict: ProposalVerdict;
}

interface SandboxMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  tier?: ModelTierId;
  withGamma?: boolean;
  proposal?: SandboxProposal;
}

interface ShowcaseScenario {
  id: string;
  tabLabel: string;
  quickPrompts: string[];
  initialMessages: SandboxMessage[];
}

function getShowcaseScenarios(lang: AppLanguage): ShowcaseScenario[] {
  if (lang === 'en-US') {
    return [
      {
        id: 'adjudication',
        tabLabel: 'Proposal Quarantine',
        quickPrompts: [
          'Pull direct quotes backing the split pad',
          'Have @Gamma audit misread risks',
        ],
        initialMessages: [
          {
            id: 'adj-u1',
            role: 'user',
            text: 'Review Round 3 user interviews and surface first-hand quotes contradicting the "flagship unibody mattress" assumption.',
          },
          {
            id: 'adj-a1',
            role: 'assistant',
            text: 'Retrieved Round 3 East China interviews with @Gamma cross-check. Three frequent travelers explicitly rejected replacing their full bed—proposing a scope update with counter-evidence:',
            tier: 'heavy',
            withGamma: true,
            proposal: {
              id: 'adj-p1',
              title: 'Prioritize "Ultra-thin Split Adapter Pad" in Smart Mattress Core CQ',
              source: 'Source: Round 3 Quote #14 · @Gamma Cross-Check',
              impact: 'Updates 1 capability definition & 2 evidence anchors',
              acceptedText: 'Committed to Smart Mattress Cluster facts with audit trail',
              rejectedText: 'Proposal skipped; existing project definition unchanged',
              verdict: 'pending',
            },
          },
        ],
      },
      {
        id: 'contrast',
        tabLabel: '@Gamma Contrast',
        quickPrompts: [
          'Surface another counter-example',
          'Draft cross-agent quarantine rule',
        ],
        initialMessages: [
          {
            id: 'con-u1',
            role: 'user',
            text: '@Gamma Audit Architecture Memo A/B for premature convergence on a single context.',
          },
          {
            id: 'con-a1',
            role: 'assistant',
            text: 'Contrast engine flagged that Memo B omits cross-Cluster retrieval noise benchmarks. Proposing an anti-hallucination writeback guardrail:',
            tier: 'max',
            withGamma: true,
            proposal: {
              id: 'con-p1',
              title: 'Block downstream sub-agents from reading unverified Pending Proposals',
              source: 'Source: Multi-Agent Drift Postmortem · -73% Drift',
              impact: 'Adds collaboration rule to Agent Architecture Research',
              acceptedText: 'Guardrail locked; sub-agents read confirmed facts only',
              rejectedText: 'Kept current policy without writeback lock',
              verdict: 'pending',
            },
          },
        ],
      },
      {
        id: 'passport',
        tabLabel: 'Context Passport',
        quickPrompts: [
          'Append open blockers',
          'Trim to 3 handoff bullets',
        ],
        initialMessages: [
          {
            id: 'pas-u1',
            role: 'user',
            text: 'Bundle confirmed trade-offs and open blockers for "Novbee Project" into an external handoff brief.',
          },
          {
            id: 'pas-a1',
            role: 'assistant',
            text: 'Extracted 4 confirmed decisions and 1 open blocker within strict boundary checks into a portable Context Passport:',
            tier: 'heavy',
            proposal: {
              id: 'pas-p1',
              title: 'Issue "Novbee Project" v2.4 Context Passport (with 3-col benchmarks)',
              source: 'Source: First-screen density audit + permission boundaries',
              impact: 'Generates read-only handoff snapshot; raw sources untouched',
              acceptedText: 'Issued Context Passport v2.4 and archived handoff log',
              rejectedText: 'Canceled Context Passport issuance',
              verdict: 'pending',
            },
          },
        ],
      },
    ];
  }

  if (lang === 'zh-TW') {
    return [
      {
        id: 'adjudication',
        tabLabel: '提案隔離裁決',
        quickPrompts: ['找出支持分體方案的原話', '讓 @Gamma 檢查誤判風險'],
        initialMessages: [
          {
            id: 'adj-u1',
            role: 'user',
            text: '梳理第三輪用戶訪談，找出與「旗艦一體床」假設衝突的一手原話。',
          },
          {
            id: 'adj-a1',
            role: 'assistant',
            text: '已檢索《華東第三輪訪談》並喚起 @Gamma 對照檢查，發現 3 位高頻出差用戶明確拒絕整床更換，建議修訂產品主線定義並補充反方證據：',
            tier: 'heavy',
            withGamma: true,
            proposal: {
              id: 'adj-p1',
              title: '將「分體輕薄適配墊優先」納入「智能床墊」核心能力問題',
              source: '依據：華東第三輪訪談原話 #14 · @Gamma 交叉核驗',
              impact: '僅更新 1 條能力定義與 2 處證據錨點',
              acceptedText: '已寫入「智能床墊」Cluster 事實庫並記錄事件溯源',
              rejectedText: '已忽略該建議，原專案定義保持不變',
              verdict: 'pending',
            },
          },
        ],
      },
      {
        id: 'contrast',
        tabLabel: '@Gamma 反方對照',
        quickPrompts: ['再給一條反方反例', '生成跨 Agent 隔離條款'],
        initialMessages: [
          {
            id: 'con-u1',
            role: 'user',
            text: '@Gamma 檢查《架構備忘 A/B》是否存在單一上下文過早收斂風險。',
          },
          {
            id: 'con-a1',
            role: 'assistant',
            text: '對照引擎發現備忘 B 忽略了跨 Cluster 檢索噪音實測數據。建議為當前工作流新增一條防幻覺寫回紅線：',
            tier: 'max',
            withGamma: true,
            proposal: {
              id: 'con-p1',
              title: '未裁決的 Pending Proposal 禁止被下游子 Agent 讀取或互相引用',
              source: '依據：Multi-Agent 幻覺傳播覆盤 · 實測降漂移 73%',
              impact: '寫入「Agent 架構研究」協作紅線規則',
              acceptedText: '已鎖定協作紅線，子 Agent 僅可讀取已確認事實',
              rejectedText: '已保留現有策略，未啟用寫回鎖定',
              verdict: 'pending',
            },
          },
        ],
      },
      {
        id: 'passport',
        tabLabel: 'Context Passport',
        quickPrompts: ['追加未閉合阻塞項', '精簡為 3 條交接要點'],
        initialMessages: [
          {
            id: 'pas-u1',
            role: 'user',
            text: '打包「Novbee 專案」核心取捨與待補齊阻塞，生成外部交接簡報。',
          },
          {
            id: 'pas-a1',
            role: 'assistant',
            text: '已按嚴格勾選邊界提取 4 項已確認決策與 1 項未閉合阻塞，生成可直接貼至外部模型的標準上下文護照：',
            tier: 'heavy',
            proposal: {
              id: 'pas-p1',
              title: '簽發「Novbee 專案」v2.4 Context Passport（含三欄實測依據）',
              source: '依據：Novbee 首屏資訊密度對比 + 權限邊界確認',
              impact: '生成唯讀交接快照，不修改原始材料',
              acceptedText: '已簽發 Context Passport v2.4 並歸檔交接記錄',
              rejectedText: '已取消本次交接快照簽發',
              verdict: 'pending',
            },
          },
        ],
      },
    ];
  }

  return [
    {
      id: 'adjudication',
      tabLabel: '提案隔离裁决',
      quickPrompts: ['找出支持分体方案的原话', '让 @Gamma 检查误判风险'],
      initialMessages: [
        {
          id: 'adj-u1',
          role: 'user',
          text: '梳理第三轮用户访谈，找出与“旗舰一体床”假设冲突的一手原话。',
        },
        {
          id: 'adj-a1',
          role: 'assistant',
          text: '已检索《华东第三轮访谈》并唤起 @Gamma 对照检查，发现 3 位高频出差用户明确拒绝整床更换，建议修订产品主线定义并补充反方证据：',
          tier: 'heavy',
          withGamma: true,
          proposal: {
            id: 'adj-p1',
            title: '将「分体轻薄适配垫优先」纳入「智能床垫」核心能力问题',
            source: '依据：华东第三轮访谈原话 #14 · @Gamma 交叉核验',
            impact: '仅更新 1 条能力定义与 2 处证据锚点',
            acceptedText: '已写入「智能床垫」Cluster 事实库并记录事件溯源',
            rejectedText: '已忽略该建议，原项目定义保持不变',
            verdict: 'pending',
          },
        },
      ],
    },
    {
      id: 'contrast',
      tabLabel: '@Gamma 反方对照',
      quickPrompts: ['再给一条反方反例', '生成跨 Agent 隔离条款'],
      initialMessages: [
        {
          id: 'con-u1',
          role: 'user',
          text: '@Gamma 检查《架构备忘 A/B》是否存在单一上下文过早收敛风险。',
        },
        {
          id: 'con-a1',
          role: 'assistant',
          text: '对照引擎发现备忘 B 忽略了跨 Cluster 检索噪音实测数据。建议为当前工作流新增一条防幻觉写回红线：',
          tier: 'max',
          withGamma: true,
          proposal: {
            id: 'con-p1',
            title: '未裁决的 Pending Proposal 禁止被下游子 Agent 读取或互相引用',
            source: '依据：Multi-Agent 幻觉传播复盘 · 实测降漂移 73%',
            impact: '写入「Agent 架构研究」协作红线规则',
            acceptedText: '已锁定协作红线，子 Agent 仅可读取已确认事实',
            rejectedText: '已保留现有策略，未启用写回锁定',
            verdict: 'pending',
          },
        },
      ],
    },
    {
      id: 'passport',
      tabLabel: 'Context Passport',
      quickPrompts: ['追加未闭合阻塞项', '精简为 3 条交接要点'],
      initialMessages: [
        {
          id: 'pas-u1',
          role: 'user',
          text: '打包「Novbee 项目」核心取舍与待补齐阻塞，生成外部交接简报。',
        },
        {
          id: 'pas-a1',
          role: 'assistant',
          text: '已按严格勾选边界提取 4 项已确认决策与 1 项未闭合阻塞，生成可直接粘贴至外部模型的标准上下文护照：',
          tier: 'heavy',
          proposal: {
            id: 'pas-p1',
            title: '签发「Novbee 项目」v2.4 Context Passport（含三栏实测依据）',
            source: '依据：Novbee 首屏信息密度对比 + 权限边界确认',
            impact: '生成只读交接快照，不修改原始材料',
            acceptedText: '已签发 Context Passport v2.4 并归档交接记录',
            rejectedText: '已取消本次交接快照签发',
            verdict: 'pending',
          },
        },
      ],
    },
  ];
}

function createInitialThreads(lang: AppLanguage): Record<string, SandboxMessage[]> {
  const out: Record<string, SandboxMessage[]> = {};
  for (const sc of getShowcaseScenarios(lang)) {
    out[sc.id] = sc.initialMessages.map((m) => ({
      ...m,
      proposal: m.proposal ? { ...m.proposal } : undefined,
    }));
  }
  return out;
}

function buildSandboxReply(
  prompt: string,
  scenarioId: string,
  tier: ModelTierId,
  withGamma: boolean,
  lang: AppLanguage
): SandboxMessage {
  const trimmed = prompt.trim();
  const gammaActive = withGamma || /@gamma/i.test(trimmed);
  const tierLabel = tier === 'fast' ? 'Fast' : tier === 'max' ? 'MAX' : 'Heavy';
  const id = `sb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const shortText = `${trimmed.slice(0, 22)}${trimmed.length > 22 ? '…' : ''}`;
  const shortTitle = `${trimmed.slice(0, 18)}${trimmed.length > 18 ? '…' : ''}`;

  if (lang === 'en-US') {
    if (gammaActive) {
      return {
        id,
        role: 'assistant',
        tier,
        withGamma: true,
        text: `Stress-tested "${shortText}" via Default · ${tierLabel} with @Gamma contrast audit and surfaced 1 assumption risk as a pending proposal:`,
        proposal: {
          id: `${id}-p`,
          title: `Add counter-boundary check for "${shortTitle}"`,
          source: `Source: @Gamma Contrast · Default ${tierLabel}`,
          impact: 'Stages 1 constraint proposal (isolated until confirmed)',
          acceptedText: 'Adopted constraint into active context rules',
          rejectedText: 'Skipped constraint; original assumption kept',
          verdict: 'pending',
        },
      };
    }

    if (scenarioId === 'passport' || /handoff|passport|brief|summary/i.test(trimmed)) {
      return {
        id,
        role: 'assistant',
        tier,
        text: `Compiled confirmed facts and blockers via Default · ${tierLabel} into a portable Context Passport update:`,
        proposal: {
          id: `${id}-p`,
          title: `Append handoff bullet: "${shortTitle}"`,
          source: `Source: Confirmed boundary · Default ${tierLabel}`,
          impact: 'Appends 1 handoff item; source files remain read-only',
          acceptedText: 'Updated latest Context Passport snapshot',
          rejectedText: 'Skipped handoff addition',
          verdict: 'pending',
        },
      };
    }

    return {
      id,
      role: 'assistant',
      tier,
      text: `Synthesized response with Default · ${tierLabel} across selected scope. Changes are isolated below for your verdict:`,
      proposal: {
        id: `${id}-p`,
        title: `Revise working hypothesis around "${shortTitle}"`,
        source: `Source: Active scope · Default ${tierLabel}`,
        impact: 'Pending verdict; committed with provenance once accepted',
        acceptedText: 'Adopted and synced to workspace facts',
        rejectedText: 'Rejected candidate change; facts unchanged',
        verdict: 'pending',
      },
    };
  }

  if (lang === 'zh-TW') {
    if (gammaActive) {
      return {
        id,
        role: 'assistant',
        tier,
        withGamma: true,
        text: `已透過 Default · ${tierLabel} 聯合 @Gamma 對「${shortText}」進行反方壓力測試，定位到 1 處前提脆弱點並整理為待裁決提案：`,
        proposal: {
          id: `${id}-p`,
          title: `補充反向邊界條件：針對「${shortTitle}」設定驗證門檻`,
          source: `依據：@Gamma 反方對照 · Default ${tierLabel} 推演`,
          impact: '新增 1 條待審閱約束（未採用前不污染已確認事實）',
          acceptedText: '已採納該約束並寫入當前上下文規則集',
          rejectedText: '已跳過該約束建議，維持原有假設',
          verdict: 'pending',
        },
      };
    }

    if (scenarioId === 'passport' || /交接|passport|摘要|打包/i.test(trimmed)) {
      return {
        id,
        role: 'assistant',
        tier,
        text: `已按 Default · ${tierLabel} 提取已裁決事實與當前阻塞點，生成可跨工具複用的增量交接提案：`,
        proposal: {
          id: `${id}-p`,
          title: `更新交接快照要點：納入「${shortTitle}」`,
          source: `依據：已確認事實邊界 · Default ${tierLabel} 歸納`,
          impact: '僅追加 1 條交接條目，原始資料保持唯讀',
          acceptedText: '已更新至 Context Passport 最新版',
          rejectedText: '已忽略該補充條目',
          verdict: 'pending',
        },
      };
    }

    return {
      id,
      role: 'assistant',
      tier,
      text: `已使用 Default · ${tierLabel} 結合當前勾選上下文完成推演。為保證事實庫零污染，以下修改建議已隔離為候選提案，等待你的裁決：`,
      proposal: {
        id: `${id}-p`,
        title: `基於「${shortTitle}」修訂工作台工作假設`,
        source: `依據：當前作用域上下文 · Default ${tierLabel}`,
        impact: '待裁決狀態，採用後寫入事實庫並保留溯源記錄',
        acceptedText: '已採用並同步至當前工作台事實庫',
        rejectedText: '已拒絕該候選修改，原結論不受影響',
        verdict: 'pending',
      },
    };
  }

  if (gammaActive) {
    return {
      id,
      role: 'assistant',
      tier,
      withGamma: true,
      text: `已通过 Default · ${tierLabel} 联合 @Gamma 对「${shortText}」进行反方压力测试，定位到 1 处前提脆弱点并整理为待裁决提案：`,
      proposal: {
        id: `${id}-p`,
        title: `补充反向边界条件：针对「${shortTitle}」设置验证门槛`,
        source: `依据：@Gamma 反方对照 · Default ${tierLabel} 推演`,
        impact: '新增 1 条待审阅约束（未采用前不污染已确认事实）',
        acceptedText: '已采纳该约束并写入当前上下文规则集',
        rejectedText: '已跳过该约束建议，维持原有假设',
        verdict: 'pending',
      },
    };
  }

  if (scenarioId === 'passport' || /交接|passport|摘要|打包/i.test(trimmed)) {
    return {
      id,
      role: 'assistant',
      tier,
      text: `已按 Default · ${tierLabel} 提取已裁决事实与当前阻塞点，生成可跨工具复用的增量交接提案：`,
      proposal: {
        id: `${id}-p`,
        title: `更新交接快照要点：纳入「${shortTitle}」`,
        source: `依据：已确认事实边界 · Default ${tierLabel} 归纳`,
        impact: '仅追加 1 条交接条目，原始资料保持只读',
        acceptedText: '已更新至 Context Passport 最新版',
        rejectedText: '已忽略该补充条目',
        verdict: 'pending',
      },
    };
  }

  return {
    id,
    role: 'assistant',
    tier,
    text: `已使用 Default · ${tierLabel} 结合当前勾选上下文完成推演。为保证事实库零污染，以下修改建议已隔离为候选提案，等待你的裁决：`,
    proposal: {
      id: `${id}-p`,
      title: `基于「${shortTitle}」修订工作台工作假设`,
      source: `依据：当前作用域上下文 · Default ${tierLabel}`,
      impact: '待裁决状态，采用后写入事实库并保留溯源记录',
      acceptedText: '已采用并同步至当前工作台事实库',
      rejectedText: '已拒绝该候选修改，原结论不受影响',
      verdict: 'pending',
    },
  };
}

export const LoginPage: React.FC<LoginPageProps> = ({ initialMode = 'login' }) => {
  const store = useGscStore();
  const { language, t, fmt } = useI18n();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);

  const roleOptions: Array<{ id: UserRole; label: string; hint: string }> = [
    { id: 'owner', label: t.auth.roleOwner, hint: t.auth.roleOwnerHint },
    { id: 'editor', label: t.auth.roleEditor, hint: t.auth.roleEditorHint },
    { id: 'viewer', label: t.auth.roleViewer, hint: t.auth.roleViewerHint },
  ];

  const showcaseScenarios = getShowcaseScenarios(language);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const [selectedUserId, setSelectedUserId] = useState<string>(
    store.loggedInUserId || store.users[0]?.id || 'user_ceaser'
  );
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

  // 登录表单状态（邮箱 + 本地口令）
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPasscode, setLoginPasscode] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // 注册表单状态
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPasscode, setRegPasscode] = useState('');
  const [showRegPass, setShowRegPass] = useState(false);
  const [regRole, setRegRole] = useState<UserRole>('owner');
  const [regCompanion, setRegCompanion] = useState(store.settings.companionName || 'Tau');
  const [runOnboarding, setRunOnboarding] = useState(true);
  const [regError, setRegError] = useState<string | null>(null);

  // 右侧可交互工作台沙盒状态
  const [scenarioIndex, setScenarioIndex] = useState(0);
  const [threadsByScenario, setThreadsByScenario] = useState<Record<string, SandboxMessage[]>>(
    () => createInitialThreads(language)
  );
  const [sandboxDraft, setSandboxDraft] = useState('');
  const [sandboxTier, setSandboxTier] = useState<ModelTierId>('heavy');
  const [sandboxGamma, setSandboxGamma] = useState(false);
  const [sandboxThinking, setSandboxThinking] = useState(false);
  const streamEndRef = useRef<HTMLDivElement>(null);
  const replyTimerRef = useRef<number | null>(null);

  // Sync default scenario messages when language switches while preserving custom prompts/verdicts
  useEffect(() => {
    const localized = getShowcaseScenarios(language);
    setThreadsByScenario((prev) => {
      const next: Record<string, SandboxMessage[]> = {};
      for (const sc of localized) {
        const existing = prev[sc.id] ?? [];
        const hasExtra = existing.length > sc.initialMessages.length;
        if (hasExtra) {
          next[sc.id] = existing;
        } else {
          next[sc.id] = sc.initialMessages.map((m) => {
            const old = existing.find((o) => o.id === m.id);
            return {
              ...m,
              proposal: m.proposal
                ? {
                    ...m.proposal,
                    verdict: old?.proposal?.verdict ?? m.proposal.verdict,
                  }
                : undefined,
            };
          });
        }
      }
      return next;
    });
  }, [language]);

  const selectedUser =
    store.users.find((u) => u.id === selectedUserId) ?? store.users[0];
  const activeScenario = showcaseScenarios[scenarioIndex] ?? showcaseScenarios[0];
  const activeMessages = threadsByScenario[activeScenario.id] ?? activeScenario.initialMessages;

  useEffect(() => {
    return () => {
      if (replyTimerRef.current !== null) {
        window.clearTimeout(replyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    streamEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeMessages.length, sandboxThinking, scenarioIndex]);

  const handleVerdictChange = (
    scenarioId: string,
    proposalId: string,
    verdict: ProposalVerdict
  ) => {
    setThreadsByScenario((prev) => ({
      ...prev,
      [scenarioId]: (prev[scenarioId] ?? []).map((msg) =>
        msg.proposal && msg.proposal.id === proposalId
          ? { ...msg, proposal: { ...msg.proposal, verdict } }
          : msg
      ),
    }));
  };

  const handleSandboxSend = (rawText?: string) => {
    const text = (rawText ?? sandboxDraft).trim();
    if (!text || sandboxThinking) return;

    const targetScenarioId = activeScenario.id;
    const usedTier = sandboxTier;
    const usedGamma = sandboxGamma;
    const userMsg: SandboxMessage = {
      id: `sb-u-${Date.now()}`,
      role: 'user',
      text: usedGamma && !/@gamma/i.test(text) ? `@Gamma ${text}` : text,
    };

    setThreadsByScenario((prev) => ({
      ...prev,
      [targetScenarioId]: [...(prev[targetScenarioId] ?? []), userMsg],
    }));
    if (rawText === undefined) {
      setSandboxDraft('');
    }
    setSandboxThinking(true);

    if (replyTimerRef.current !== null) {
      window.clearTimeout(replyTimerRef.current);
    }
    replyTimerRef.current = window.setTimeout(() => {
      const assistantMsg = buildSandboxReply(text, targetScenarioId, usedTier, usedGamma, language);
      setThreadsByScenario((prev) => ({
        ...prev,
        [targetScenarioId]: [...(prev[targetScenarioId] ?? []), assistantMsg],
      }));
      setSandboxThinking(false);
    }, 420);
  };

  const handleResetActiveScenario = () => {
    if (replyTimerRef.current !== null) {
      window.clearTimeout(replyTimerRef.current);
      replyTimerRef.current = null;
    }
    setSandboxThinking(false);
    setSandboxDraft('');
    setThreadsByScenario((prev) => ({
      ...prev,
      [activeScenario.id]: activeScenario.initialMessages.map((m) => ({
        ...m,
        proposal: m.proposal ? { ...m.proposal } : undefined,
      })),
    }));
  };

  const hasCustomActivity =
    activeMessages.length > activeScenario.initialMessages.length ||
    activeMessages.some((m) => m.proposal && m.proposal.verdict !== 'pending');

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setLoginError(null);
    setRegError(null);
    setUserDropdownOpen(false);
    navigate(next === 'register' ? '/register' : '/login');
  };

  const handleQuickEnter = () => {
    const targetId = selectedUser?.id ?? 'user_ceaser';
    gscActions.loginLocal(targetId);
    navigate(store.settings.defaultLanding || '/');
  };

  const handleCredentialLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const email = loginEmail.trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setLoginError(t.auth.emailInvalidError);
      return;
    }
    if (loginPasscode.trim().length < 4) {
      setLoginError(t.auth.passcodeShortError);
      return;
    }
    setLoginError(null);

    const localPrefix = email.split('@')[0].toLowerCase();
    const matchedUser =
      store.users.find((u) => u.name.toLowerCase() === localPrefix) ?? selectedUser;
    if (matchedUser) {
      gscActions.loginLocal(matchedUser.id);
    }
    navigate(store.settings.defaultLanding || '/');
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = regName.trim();
    const email = regEmail.trim();
    if (name.length < 1) {
      setRegError(t.auth.nameRequiredError);
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setRegError(t.auth.regEmailInvalidError);
      return;
    }
    if (regPasscode.trim().length > 0 && regPasscode.trim().length < 4) {
      setRegError(t.auth.regPasscodeShortError);
      return;
    }
    setRegError(null);

    gscActions.registerLocalAccount({
      name,
      email,
      role: regRole,
      companionName: regCompanion,
    });
    navigate(runOnboarding ? '/onboarding' : store.settings.defaultLanding || '/');
  };

  const previewInitial = regName.trim()
    ? regName.trim().slice(0, 1).toUpperCase()
    : language === 'en-US'
    ? 'N'
    : '新';
  const previewRoleLabel =
    roleOptions.find((r) => r.id === regRole)?.label ?? t.auth.roleOwner;

  return (
    <div className="gsc-page-enter min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-[var(--gsc-canvas)] text-[var(--gsc-ink-primary)]">
      {/* ==================================================================== */}
      {/* LEFT COLUMN (50%): Anthropic-Grade Minimal Editorial Auth Canvas     */}
      {/* ==================================================================== */}
      <div className="flex flex-col justify-between px-6 py-6 sm:px-10 lg:px-12 lg:py-8">
        {/* Minimal Top Header */}
        <header className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center text-[var(--gsc-ink-primary)] cursor-pointer"
            aria-label={t.common.backToWorkspace}
          >
            <GSCLogo height={22} />
          </button>

          <div className="flex items-center gap-2">
            <LanguageQuickSwitch compact />
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex h-8 items-center gap-1.5 rounded-[8px] px-2.5 text-[12px] font-medium text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.8} />
              <span>{t.common.backToWorkspace}</span>
            </button>
            <button
              type="button"
              onClick={() => gscActions.toggleTheme()}
              className="gsc-machined-keycap inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
              aria-label={t.common.toggleTheme}
              title={store.settings.theme === 'light' ? t.common.switchToDark : t.common.switchToLight}
            >
              {store.settings.theme === 'light' ? (
                <Moon className="h-4 w-4" strokeWidth={1.8} />
              ) : (
                <Sun className="h-4 w-4" strokeWidth={1.8} />
              )}
            </button>
          </div>
        </header>

        {/* Centered Editorial Auth Column */}
        <main className="w-full max-w-[400px] mx-auto my-8 space-y-6">
          {/* Editorial Serif Headline Block */}
          <div className="text-center space-y-2.5">
            <h1 className="font-serif text-[34px] sm:text-[40px] font-normal tracking-[-0.025em] leading-[1.12] text-balance text-[var(--gsc-ink-primary)]">
              {mode === 'login' ? t.auth.loginTitle : t.auth.registerTitle}
            </h1>
            {mode === 'register' && (
              <p className="text-[14px] text-[var(--gsc-ink-secondary)] leading-relaxed">
                {t.auth.registerSubtitle}
              </p>
            )}
          </div>

          {/* Crisp Framed Auth Card (Anthropic claude.ai/login structure) */}
          <div className="rounded-[20px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-6 sm:p-7 shadow-[var(--shadow-card)] space-y-5">
            {mode === 'login' ? (
              <>
                {/* 1. Primary Quick-Continue Action (mirrors Continue with Google slot) */}
                <div className="space-y-2 relative">
                  <div className="flex items-stretch gap-1.5">
                    <button
                      type="button"
                      onClick={handleQuickEnter}
                      className="gsc-machined-keycap flex-1 h-11 rounded-[10px] px-3.5 inline-flex items-center justify-center gap-2.5 text-[13.5px] font-semibold text-[var(--gsc-ink-primary)] cursor-pointer"
                    >
                      <span
                        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10.5px] font-bold text-white"
                        style={{ backgroundColor: selectedUser?.color || '#0285ff' }}
                      >
                        {selectedUser?.initial ?? 'C'}
                      </span>
                      <span className="truncate">
                        {fmt(t.auth.quickContinueAs, {
                          name: selectedUser?.name ?? 'Ceaser',
                        })}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setUserDropdownOpen((v) => !v)}
                      aria-expanded={userDropdownOpen}
                      aria-label={t.auth.switchSavedAccountAria}
                      title={t.auth.switchSavedAccountAria}
                      className="gsc-machined-keycap h-11 w-11 shrink-0 rounded-[10px] inline-flex items-center justify-center text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                    >
                      <ChevronDown
                        className={`h-4 w-4 transition-transform duration-150 ${
                          userDropdownOpen ? 'rotate-180' : ''
                        }`}
                        strokeWidth={2}
                      />
                    </button>
                  </div>

                  {/* Optional Local Identity Switcher Popover */}
                  {userDropdownOpen && (
                    <div
                      role="listbox"
                      aria-label={t.auth.savedIdentitiesHeading}
                      className="cf-card gsc-row-drop-in absolute left-0 right-0 top-full mt-1.5 z-30 p-1.5 space-y-0.5"
                      style={{ boxShadow: 'var(--shadow-overlay)' }}
                    >
                      <div className="px-2.5 py-1 text-[11px] font-medium text-[var(--gsc-ink-muted)] flex items-center justify-between">
                        <span>{t.auth.savedIdentitiesHeading}</span>
                        <span className="font-mono-tabular tabular-nums">
                          {fmt(t.auth.accountsCount, { count: store.users.length })}
                        </span>
                      </div>
                      {store.users.map((u) => {
                        const active = u.id === selectedUser?.id;
                        return (
                          <button
                            key={u.id}
                            type="button"
                            role="option"
                            aria-selected={active}
                            onClick={() => {
                              setSelectedUserId(u.id);
                              setUserDropdownOpen(false);
                            }}
                            className={`flex w-full items-center justify-between gap-2.5 rounded-[8px] px-2.5 py-2 text-left text-[12.5px] transition-colors cursor-pointer ${
                              active
                                ? 'bg-[var(--gsc-surface-muted)] font-semibold text-[var(--gsc-ink-primary)]'
                                : 'text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)]/65 hover:text-[var(--gsc-ink-primary)]'
                            }`}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <span
                                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                                style={{ backgroundColor: u.color }}
                              >
                                {u.initial}
                              </span>
                              <span className="min-w-0">
                                <span className="block truncate">
                                  {u.name} · {u.roleLabel}
                                </span>
                                <span className="block text-[11px] font-normal text-[var(--gsc-ink-muted)] truncate">
                                  {u.bio}
                                </span>
                              </span>
                            </span>
                            {active && (
                              <Check
                                className="h-3.5 w-3.5 text-[var(--cf-orange)] shrink-0"
                                strokeWidth={2.3}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 2. Quiet "OR" Divider */}
                <div className="flex items-center gap-3">
                  <div className="h-[1px] flex-1 bg-[var(--gsc-border)]" />
                  <span className="text-[11px] font-medium text-[var(--gsc-ink-muted)]">
                    {t.auth.orDivider}
                  </span>
                  <div className="h-[1px] flex-1 bg-[var(--gsc-border)]" />
                </div>

                {/* 3. Email & Passcode Form */}
                <form onSubmit={handleCredentialLogin} className="space-y-3.5" noValidate>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="login-email"
                      className="sr-only"
                    >
                      {t.auth.emailSrLabel}
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      value={loginEmail}
                      onChange={(e) => {
                        setLoginEmail(e.target.value);
                        if (loginError) setLoginError(null);
                      }}
                      placeholder={t.auth.emailPlaceholder}
                      className="cf-input-well w-full h-11 rounded-[10px] border border-[var(--gsc-border-strong)]/70 bg-[var(--gsc-canvas)]/70 px-3.5 text-[13.5px] text-[var(--gsc-ink-primary)] placeholder:text-[var(--gsc-ink-muted)] focus:outline-none focus:border-[var(--cf-orange)]"
                    />
                  </div>

                  <div className="relative">
                    <label htmlFor="login-passcode" className="sr-only">
                      {t.auth.passcodeSrLabel}
                    </label>
                    <input
                      id="login-passcode"
                      type={showLoginPass ? 'text' : 'password'}
                      value={loginPasscode}
                      onChange={(e) => {
                        setLoginPasscode(e.target.value);
                        if (loginError) setLoginError(null);
                      }}
                      placeholder={t.auth.passcodePlaceholder}
                      className="cf-input-well w-full h-11 rounded-[10px] border border-[var(--gsc-border-strong)]/70 bg-[var(--gsc-canvas)]/70 pl-3.5 pr-10 text-[13.5px] text-[var(--gsc-ink-primary)] placeholder:text-[var(--gsc-ink-muted)] focus:outline-none focus:border-[var(--cf-orange)]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPass((v) => !v)}
                      className="absolute right-3 top-3 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                      aria-label={showLoginPass ? t.auth.hidePasscode : t.auth.showPasscode}
                    >
                      {showLoginPass ? (
                        <EyeOff className="h-4 w-4" strokeWidth={1.7} />
                      ) : (
                        <Eye className="h-4 w-4" strokeWidth={1.7} />
                      )}
                    </button>
                  </div>

                  {loginError && (
                    <p className="text-[12px] text-[var(--gsc-crimson)]" role="alert">
                      {loginError}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="cf-keycap w-full h-11 rounded-[10px] bg-[var(--gsc-ink-primary)] text-[var(--gsc-canvas)] text-[13.5px] font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    {t.auth.continueWithEmail}
                  </button>
                </form>

                <p className="text-center text-[11.5px] leading-relaxed text-[var(--gsc-ink-muted)]">
                  {t.auth.localSandboxNotice}
                </p>
              </>
            ) : (
              /* Register Mode */
              <form onSubmit={handleRegisterSubmit} className="space-y-4" noValidate>
                {/* Live Identity Preview Row */}
                <div className="flex items-center gap-3 pb-3 border-b border-[var(--gsc-border-subtle)]">
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--cf-orange)] text-white text-[14px] font-semibold">
                    {previewInitial}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                      {regName.trim() || t.auth.unnamedIdentity}
                      <span className="ml-1.5 text-[12px] font-normal text-[var(--gsc-ink-muted)]">
                        · {previewRoleLabel}
                      </span>
                    </div>
                    <div className="text-[11.5px] text-[var(--gsc-ink-muted)] truncate">
                      {regEmail.trim() || t.auth.waitingEmail} · {t.auth.companionPrefix}{' '}
                      {regCompanion.trim() || 'Tau'}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label
                      htmlFor="reg-name"
                      className="block text-[11.5px] font-medium text-[var(--gsc-ink-secondary)]"
                    >
                      {t.auth.regNameLabel}
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      value={regName}
                      onChange={(e) => {
                        setRegName(e.target.value);
                        if (regError) setRegError(null);
                      }}
                      placeholder={t.auth.regNamePlaceholder}
                      className="cf-input-well w-full h-10 rounded-[9px] border border-[var(--gsc-border-strong)]/70 bg-[var(--gsc-canvas)]/70 px-3 text-[13px] focus:outline-none focus:border-[var(--cf-orange)]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="reg-companion"
                      className="block text-[11.5px] font-medium text-[var(--gsc-ink-secondary)]"
                    >
                      {t.auth.regCompanionLabel}
                    </label>
                    <input
                      id="reg-companion"
                      type="text"
                      value={regCompanion}
                      onChange={(e) => setRegCompanion(e.target.value)}
                      placeholder={t.auth.regCompanionPlaceholder}
                      className="cf-input-well w-full h-10 rounded-[9px] border border-[var(--gsc-border-strong)]/70 bg-[var(--gsc-canvas)]/70 px-3 text-[13px] focus:outline-none focus:border-[var(--cf-orange)]"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="reg-email"
                    className="block text-[11.5px] font-medium text-[var(--gsc-ink-secondary)]"
                  >
                    {t.auth.regEmailLabel}
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    value={regEmail}
                    onChange={(e) => {
                      setRegEmail(e.target.value);
                      if (regError) setRegError(null);
                    }}
                    placeholder={t.auth.regEmailPlaceholder}
                    className="cf-input-well w-full h-10 rounded-[9px] border border-[var(--gsc-border-strong)]/70 bg-[var(--gsc-canvas)]/70 px-3 text-[13px] focus:outline-none focus:border-[var(--cf-orange)]"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="reg-passcode"
                    className="block text-[11.5px] font-medium text-[var(--gsc-ink-secondary)]"
                  >
                    {t.auth.regPasscodeLabel}
                  </label>
                  <div className="relative">
                    <input
                      id="reg-passcode"
                      type={showRegPass ? 'text' : 'password'}
                      value={regPasscode}
                      onChange={(e) => {
                        setRegPasscode(e.target.value);
                        if (regError) setRegError(null);
                      }}
                      placeholder={t.auth.regPasscodePlaceholder}
                      className="cf-input-well w-full h-10 rounded-[9px] border border-[var(--gsc-border-strong)]/70 bg-[var(--gsc-canvas)]/70 pl-3 pr-9 text-[13px] focus:outline-none focus:border-[var(--cf-orange)]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPass((v) => !v)}
                      className="absolute right-2.5 top-2.5 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                      aria-label={showRegPass ? t.auth.hidePasscode : t.auth.showPasscode}
                    >
                      {showRegPass ? (
                        <EyeOff className="h-4 w-4" strokeWidth={1.7} />
                      ) : (
                        <Eye className="h-4 w-4" strokeWidth={1.7} />
                      )}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11.5px] font-medium text-[var(--gsc-ink-secondary)]">
                    {t.auth.regRoleLabel}
                  </div>
                  <div
                    className="grid grid-cols-3 gap-2"
                    role="radiogroup"
                    aria-label={t.auth.regRoleLabel}
                  >
                    {roleOptions.map((r) => {
                      const active = regRole === r.id;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setRegRole(r.id)}
                          className={`cf-keycap rounded-[9px] border p-2 text-left cursor-pointer transition-all ${
                            active
                              ? 'border-[var(--cf-orange)] bg-[var(--cf-orange-soft)]/55 text-[var(--gsc-ink-primary)]'
                              : 'border-[var(--gsc-border)] bg-[var(--gsc-canvas)]/50 text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border-strong)]'
                          }`}
                        >
                          <div className="text-[12.5px] font-semibold">{r.label}</div>
                          <div className="text-[10.5px] text-[var(--gsc-ink-muted)] truncate">
                            {r.hint}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="flex items-center gap-2 text-[12.5px] text-[var(--gsc-ink-secondary)] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={runOnboarding}
                    onChange={(e) => setRunOnboarding(e.target.checked)}
                    className="h-4 w-4 accent-[var(--cf-orange)] rounded"
                  />
                  <span>{t.auth.regOnboardingCheck}</span>
                </label>

                {regError && (
                  <p className="text-[12px] text-[var(--gsc-crimson)]" role="alert">
                    {regError}
                  </p>
                )}

                <button
                  type="submit"
                  className="cf-keycap w-full h-11 rounded-[10px] bg-[var(--gsc-ink-primary)] text-[var(--gsc-canvas)] text-[13.5px] font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                >
                  {t.auth.createAccountSubmit}
                </button>
              </form>
            )}
          </div>

          {/* Clean Mode Toggle Beneath Card */}
          <div className="text-center text-[13px] text-[var(--gsc-ink-secondary)]">
            {mode === 'login' ? (
              <>
                <span>{t.auth.noAccountPrompt}</span>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="ml-1.5 font-semibold text-[var(--gsc-ink-primary)] underline underline-offset-4 decoration-[var(--gsc-border-strong)] hover:decoration-[var(--cf-orange)] cursor-pointer"
                >
                  {t.auth.createLocalIdentityBtn}
                </button>
              </>
            ) : (
              <>
                <span>{t.auth.hasAccountPrompt}</span>
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="ml-1.5 font-semibold text-[var(--gsc-ink-primary)] underline underline-offset-4 decoration-[var(--gsc-border-strong)] hover:decoration-[var(--cf-orange)] cursor-pointer"
                >
                  {t.auth.backToLoginBtn}
                </button>
              </>
            )}
          </div>
        </main>

        {/* Quiet Editorial Footer */}
        <footer className="flex items-center justify-between text-[11.5px] text-[var(--gsc-ink-muted)]">
          <span>{t.common.appName}</span>
        </footer>
      </div>

      {/* ==================================================================== */}
      {/* RIGHT COLUMN (50%): Interactive Anthropic-Style Showcase Sandbox     */}
      {/* ==================================================================== */}
      <aside
        aria-label={t.auth.sandboxAria}
        className="p-3 sm:p-4 lg:p-5 flex"
      >
        <div className="relative flex-1 rounded-[24px] border border-[var(--gsc-border)] bg-[#EFECE6] dark:bg-[#17181C] overflow-hidden flex flex-col justify-between p-5 sm:p-7 lg:p-8">
          {/* Subtle Ambient Light Wash (Cool Sapphire / Tau — zero orange) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-75 dark:opacity-100"
            style={{
              backgroundImage:
                'radial-gradient(60% 48% at 82% 8%, rgba(2,133,255,0.08) 0%, transparent 70%), radial-gradient(48% 52% at 15% 88%, rgba(227,93,148,0.06) 0%, transparent 72%)',
            }}
          />

          {/* Top Scenario Switcher + Reset */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label={t.auth.sandboxTabsAria}>
              {showcaseScenarios.map((sc, idx) => {
                const active = idx === scenarioIndex;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setScenarioIndex(idx)}
                    className={`h-8 rounded-[8px] px-3 text-[12px] transition-all cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] font-semibold shadow-[var(--shadow-btn-secondary)] border border-[var(--gsc-border)]'
                        : 'text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] hover:bg-[var(--gsc-surface)]/45'
                    }`}
                  >
                    {sc.tabLabel}
                  </button>
                );
              })}
            </div>

            {hasCustomActivity && (
              <button
                type="button"
                onClick={handleResetActiveScenario}
                className="inline-flex h-7 items-center gap-1.5 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/75 px-2.5 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] hover:bg-[var(--gsc-surface)] transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-3 w-3" strokeWidth={2} />
                <span>{t.auth.sandboxResetExample}</span>
              </button>
            )}
          </div>

          {/* Center Interactive Floating Conversation + Proposal Card */}
          <div className="relative z-10 my-5 w-full max-w-[520px] mx-auto">
            <div className="rounded-[18px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] shadow-[var(--shadow-overlay)] overflow-hidden flex flex-col">
              {/* Live Scrollable Conversation Stream */}
              <div className="p-5 sm:p-6 space-y-5 max-h-[410px] overflow-y-auto">
                {activeMessages.map((msg) =>
                  msg.role === 'user' ? (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[88%] rounded-[14px] rounded-tr-[4px] bg-[var(--gsc-surface-muted)] px-4 py-2.5 text-[13px] text-[var(--gsc-ink-primary)] leading-relaxed">
                        {msg.text}
                      </div>
                    </div>
                  ) : (
                    <div key={msg.id} className="flex items-start gap-3">
                      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--gsc-border)] bg-[var(--gsc-surface)]">
                        <TauSpirit size={19} />
                      </div>

                      <div className="min-w-0 flex-1 space-y-3">
                        <div className="space-y-1">
                          {(msg.tier || msg.withGamma) && (
                            <div className="flex items-center gap-2 text-[10.5px] font-medium text-[var(--gsc-ink-muted)]">
                              {msg.tier && (
                                <span className="uppercase tracking-[0.04em]">
                                  Default · {msg.tier}
                                </span>
                              )}
                              {msg.withGamma && <span>· {t.auth.sandboxCrossVerified}</span>}
                            </div>
                          )}
                          <p className="text-[13px] leading-[1.6] text-[var(--gsc-ink-secondary)]">
                            {msg.text}
                          </p>
                        </div>

                        {msg.proposal && (
                          <div className="rounded-[12px] border border-[var(--gsc-border-strong)]/80 bg-[var(--gsc-canvas)]/70 p-4 space-y-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--gsc-ink-muted)]">
                                <GammaSpirit size={16} />
                                <span>{t.auth.sandboxCandidateProposal}</span>
                              </span>
                              {msg.proposal.verdict === 'pending' ? (
                                <PendingMarker />
                              ) : (
                                <span
                                  className={`text-[11.5px] font-semibold ${
                                    msg.proposal.verdict === 'accepted'
                                      ? 'text-[var(--gsc-emerald)]'
                                      : 'text-[var(--gsc-ink-muted)]'
                                  }`}
                                >
                                  {msg.proposal.verdict === 'accepted'
                                    ? t.auth.sandboxWrittenToFacts
                                    : t.auth.sandboxSkippedProposal}
                                </span>
                              )}
                            </div>

                            <div className="text-[13.5px] font-semibold text-[var(--gsc-ink-primary)] leading-snug">
                              {msg.proposal.title}
                            </div>

                            <div className="text-[11.5px] text-[var(--gsc-ink-muted)] leading-relaxed">
                              {msg.proposal.source} · {msg.proposal.impact}
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-0.5">
                              <div className="flex items-center gap-2">
                                <ActionButton
                                  size="sm"
                                  variant={
                                    msg.proposal.verdict === 'accepted' ? 'tau' : 'outline'
                                  }
                                  onClick={() =>
                                    handleVerdictChange(
                                      activeScenario.id,
                                      msg.proposal!.id,
                                      'accepted'
                                    )
                                  }
                                >
                                  <Check className="h-3.5 w-3.5" strokeWidth={2} />
                                  <span>
                                    {msg.proposal.verdict === 'accepted'
                                      ? t.auth.sandboxAdopted
                                      : t.auth.sandboxAdopt}
                                  </span>
                                </ActionButton>
                                <ActionButton
                                  size="sm"
                                  variant={
                                    msg.proposal.verdict === 'rejected' ? 'primary' : 'outline'
                                  }
                                  onClick={() =>
                                    handleVerdictChange(
                                      activeScenario.id,
                                      msg.proposal!.id,
                                      'rejected'
                                    )
                                  }
                                >
                                  <X className="h-3.5 w-3.5" strokeWidth={2} />
                                  <span>
                                    {msg.proposal.verdict === 'rejected'
                                      ? t.auth.sandboxRejected
                                      : t.auth.sandboxReject}
                                  </span>
                                </ActionButton>
                              </div>

                              {msg.proposal.verdict !== 'pending' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleVerdictChange(
                                      activeScenario.id,
                                      msg.proposal!.id,
                                      'pending'
                                    )
                                  }
                                  className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--cf-blue)] hover:underline cursor-pointer"
                                >
                                  <RotateCcw className="h-3 w-3" strokeWidth={2} />
                                  <span>{t.common.reset}</span>
                                </button>
                              )}
                            </div>

                            {msg.proposal.verdict !== 'pending' && (
                              <div className="pt-2 border-t border-[var(--gsc-border-subtle)] text-[11.5px] text-[var(--gsc-ink-secondary)]">
                                {msg.proposal.verdict === 'accepted'
                                  ? msg.proposal.acceptedText
                                  : msg.proposal.rejectedText}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )
                )}

                {sandboxThinking && (
                  <div className="flex items-center gap-3 text-[12.5px] text-[var(--gsc-ink-muted)]">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--gsc-border)] bg-[var(--gsc-surface)]">
                      <TauSpirit size={19} />
                    </div>
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--cf-orange)]" />
                      <span>{t.auth.sandboxThinking}</span>
                    </span>
                  </div>
                )}

                <div ref={streamEndRef} />
              </div>

              {/* Interactive Follow-up Chips + Real Working Composer */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSandboxSend();
                }}
                className="border-t border-[var(--gsc-border-subtle)] bg-[var(--gsc-surface-muted)]/40 px-4 pt-2.5 pb-3 space-y-2.5"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  {activeScenario.quickPrompts.map((qp) => (
                    <button
                      key={qp}
                      type="button"
                      disabled={sandboxThinking}
                      onClick={() => handleSandboxSend(qp)}
                      className="rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/80 px-2.5 py-1 text-[11px] font-medium text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] hover:border-[var(--gsc-border-strong)] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {qp}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 rounded-[12px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-3 py-2 focus-within:border-[var(--cf-orange)] transition-colors">
                  <input
                    type="text"
                    value={sandboxDraft}
                    onChange={(e) => setSandboxDraft(e.target.value)}
                    placeholder={t.auth.sandboxInputPlaceholder}
                    aria-label={t.auth.sandboxInputPlaceholder}
                    className="min-w-0 flex-1 bg-transparent text-[12.5px] text-[var(--gsc-ink-primary)] placeholder:text-[var(--gsc-ink-muted)] focus:outline-none"
                  />

                  <button
                    type="submit"
                    disabled={!sandboxDraft.trim() || sandboxThinking}
                    aria-label={t.auth.sandboxSendAria}
                    className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-all ${
                      sandboxDraft.trim() && !sandboxThinking
                        ? 'bg-[var(--gsc-ink-primary)] text-[var(--gsc-canvas)] cursor-pointer hover:opacity-90'
                        : 'bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-muted)] cursor-not-allowed'
                    }`}
                  >
                    <ArrowUp className="h-3.5 w-3.5" strokeWidth={2.2} />
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 font-medium text-[var(--gsc-ink-secondary)] pr-1">
                      <Layers className="h-3 w-3 text-[var(--cf-orange)]" strokeWidth={2} />
                      <span>{t.model.defaultLabel}</span>
                    </span>

                    <div
                      role="radiogroup"
                      aria-label={pickLang(language, {
                        'zh-CN': '选择沙盒推理挡位',
                        'zh-TW': '選擇沙盒推理檔位',
                        'en-US': 'Select sandbox tier',
                      })}
                      className="inline-flex items-center rounded-[7px] bg-[var(--gsc-surface-muted)] p-0.5"
                    >
                      {(['fast', 'heavy', 'max'] as ModelTierId[]).map((tier) => {
                        const active = sandboxTier === tier;
                        const label =
                          tier === 'fast' ? 'Fast' : tier === 'heavy' ? 'Heavy' : 'MAX';
                        return (
                          <button
                            key={tier}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => setSandboxTier(tier)}
                            className={`rounded-[5px] px-2 py-0.5 text-[10.5px] font-semibold transition-all cursor-pointer ${
                              active
                                ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                                : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="button"
                    aria-pressed={sandboxGamma}
                    onClick={() => setSandboxGamma((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-[7px] border px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                      sandboxGamma
                        ? 'border-[var(--cf-orange)] bg-[var(--cf-orange-soft)]/70 text-[var(--gsc-ink-primary)]'
                        : 'border-[var(--gsc-border)] bg-[var(--gsc-surface)]/70 text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)]'
                    }`}
                  >
                    <GammaSpirit size={13} />
                    <span>{t.auth.sandboxGammaBtn}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* Bottom Editorial Caption inside Showcase */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 text-[12px] text-[var(--gsc-ink-secondary)]">
            <span className="font-serif italic text-[14px] text-[var(--gsc-ink-primary)]">
              “{t.auth.sandboxQuote}”
            </span>
          </div>
        </div>
      </aside>
    </div>
  );
};
