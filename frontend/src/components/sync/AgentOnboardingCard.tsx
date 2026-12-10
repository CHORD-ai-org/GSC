import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileText,
  Play,
  Send,
  Sparkles,
} from 'lucide-react';
import { ActionButton, SegmentedControl, emitTactileToast } from '../ui/Primitives';
import { pickLang, useI18n } from '../../i18n/locale';
import { gscActions, useGscStore } from '../../store/store';
import type { AgentRuleConfig } from '../../types/gsc';
import { formatRelativeTime } from '../../utils/time';
import { ConnectSurfaceLogo } from './ConnectSurfaceLogo';
import { McpGatewayPanel } from './McpGatewayPanel';

export type AgentOnboardingTarget = 'claude_code' | 'cursor' | 'codex';

interface AgentOnboardingCardProps {
  agentTarget: AgentOnboardingTarget;
  onMutate: (area: 'agent' | 'scope' | 'first_flight') => void;
}

export const AgentOnboardingCard: React.FC<AgentOnboardingCardProps> = ({
  agentTarget,
  onMutate,
}) => {
  const store = useGscStore();
  const { language, t } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, m);

  const gw = store.integrationsGateway;
  const pairing = gw.pairingSession;
  const rules = gw.agentRuleConfig;

  const [mode, setMode] = useState<'self_setup' | 'rules' | 'first_flight'>('self_setup');
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedRules, setCopiedRules] = useState(false);
  const [showAdvancedMcp, setShowAdvancedMcp] = useState(false);

  const defaultQuery = useMemo(() => {
    const firstCluster =
      store.clusters.find((c) => rules.scopedClusterIds.includes(c.id)) ?? store.clusters[0];
    if (!firstCluster) {
      return L({
        'zh-CN': '我最近关注的工作脉络有哪些？',
        'zh-TW': '我最近關注的工作脈絡有哪些？',
        'en-US': 'What are my most recent work threads?',
      });
    }
    return L({
      'zh-CN': `帮我回顾「${firstCluster.name}」的核心结论与最新材料`,
      'zh-TW': `幫我回顧「${firstCluster.name}」的核心結論與最新材料`,
      'en-US': `Summarize key decisions and materials in "${firstCluster.name}"`,
    });
  }, [store.clusters, rules.scopedClusterIds, language]);

  const [flightQuery, setFlightQuery] = useState(defaultQuery);

  const agentMeta = useMemo(() => {
    if (agentTarget === 'cursor') {
      return {
        name: 'Cursor IDE',
        clientId: 'client_cursor',
        recommendedRuleFile: '.cursorrules' as const,
        desc: L({
          'zh-CN': '在写代码与架构讨论时，让 Cursor 自动检索你的 GSC 专题笔记与历史权衡。',
          'zh-TW': '在寫程式碼與架構討論時，讓 Cursor 自動檢索你的 GSC 專題筆記與歷史權衡。',
          'en-US': 'Let Cursor pull your GSC cluster context and prior architecture trade-offs while coding.',
        }),
      };
    }
    if (agentTarget === 'codex') {
      return {
        name: 'OpenAI Codex',
        clientId: 'client_codex',
        recommendedRuleFile: 'AGENTS.md' as const,
        desc: L({
          'zh-CN': '让 Codex 在处理仓库任务前先读懂你的上下文底座，并在结束时提交待确认笔记。',
          'zh-TW': '讓 Codex 在處理倉庫任務前先讀懂你的上下文底座，並在結束時提交待確認筆記。',
          'en-US': 'Let Codex read your GSC workspace before repository tasks and stage findings back safely.',
        }),
      };
    }
    return {
      name: 'Claude Code',
      clientId: 'client_claude_code',
      recommendedRuleFile: 'CLAUDE.md' as const,
      desc: L({
        'zh-CN': '直接在终端对话中配置并挂载 GSC，让 Claude Code 成为延续你长期记忆的协作者。',
        'zh-TW': '直接在終端對話中配置並掛載 GSC，讓 Claude Code 成為延續你長期記憶的協作者。',
        'en-US': 'Configure and mount GSC right inside terminal chat so Claude Code works with your long-term context.',
      }),
    };
  }, [agentTarget, language]);

  const detectedClient = gw.detectedClients.find((c) => c.id === agentMeta.clientId);
  const scopedClusterNames = store.clusters
    .filter((c) => rules.scopedClusterIds.includes(c.id))
    .map((c) => c.name);

  const selfSetupPrompt = useMemo(() => {
    const clusterList =
      scopedClusterNames.join('、') ||
      L({ 'zh-CN': '全部公开专题', 'zh-TW': '全部公開專題', 'en-US': 'all scoped Clusters' });
    const configPath = detectedClient?.configPath ?? '~/.config/gsc';

    if (language === 'en-US') {
      return [
        `Please connect yourself to my GSC (Global Shared Context) workspace so you can read my context safely:`,
        `1. Run \`npx @gsc/cli link ${pairing.code}\` to pair with this device (or verify \`gsc doctor\`).`,
        `2. Mount the GSC MCP server into ${agentMeta.name} (${configPath}) with scope limited to: ${clusterList}.`,
        `3. Write or update ${agentMeta.recommendedRuleFile} so you query GSC before major decisions and never overwrite confirmed records directly.`,
        `4. Once linked, call \`search_context\` once to confirm what you can see and report back to me.`,
      ].join('\n');
    }
    if (language === 'zh-TW') {
      return [
        `請幫我把你接進我的 GSC（Global Shared Context）工作台：`,
        `1. 在終端執行 \`npx @gsc/cli link ${pairing.code}\` 完成本機配對（若已安裝可直接跑 \`gsc doctor\`）。`,
        `2. 將 GSC MCP 端點寫入 ${agentMeta.name} 的設定路徑（${configPath}），存取範圍限定在：${clusterList}。`,
        `3. 同步補充 ${agentMeta.recommendedRuleFile}，約定「做重要決策前先查 GSC，新結論先存為待確認更新，不覆蓋已確認內容」。`,
        `4. 完成後試著呼叫一次 \`search_context\` 檢索我的筆記，並回報你讀到了什麼。`,
      ].join('\n');
    }
    return [
      `请帮我把你接进我的 GSC（Global Shared Context）工作台：`,
      `1. 在终端运行 \`npx @gsc/cli link ${pairing.code}\` 完成本机配对（如已安装可直接运行 \`gsc doctor\`）。`,
      `2. 把 GSC MCP 端点写入 ${agentMeta.name} 的配置路径（${configPath}），访问范围限定在：${clusterList}。`,
      `3. 同步补充 ${agentMeta.recommendedRuleFile}，约定“做重要决定前先查 GSC，新结论先存为待确认更新，不直接覆盖已确认内容”。`,
      `4. 配置完成后试着调用一次 \`search_context\` 读取我的近期笔记，并向我汇报结果。`,
    ].join('\n');
  }, [agentMeta, detectedClient, language, pairing.code, scopedClusterNames]);

  const generatedRulePack = useMemo(() => {
    const scopeLine =
      scopedClusterNames.length > 0
        ? scopedClusterNames.map((n) => `- ${n}`).join('\n')
        : `- ${L({ 'zh-CN': '全部已开放 Cluster', 'zh-TW': '全部已開放 Cluster', 'en-US': 'All open Clusters' })}`;

    const writeRule =
      rules.writePolicy === 'read_only'
        ? L({
            'zh-CN': '只读检索 GSC 中已整理的资料与结论，不发起写入或修改。',
            'zh-TW': '唯讀檢索 GSC 中已整理的資料與結論，不發起寫入或修改。',
            'en-US': 'Read-only access over curated GSC Clusters. Never attempt writebacks.',
          })
        : L({
            'zh-CN': '当产生新的架构结论或关键事实时，调用 `submit_proposal` 提交为待确认更新，等待用户确认后再生效。',
            'zh-TW': '當產生新的架構結論或關鍵事實時，呼叫 `submit_proposal` 提交為待確認更新，等待用戶確認後再生效。',
            'en-US': 'When new decisions emerge, call `submit_proposal` to stage pending updates rather than editing confirmed records directly.',
          });

    return [
      `# ${rules.targetFile} · GSC Context Rules`,
      '',
      L({
        'zh-CN': '## 1. 上下文检索顺序',
        'zh-TW': '## 1. 上下文檢索順序',
        'en-US': '## 1. Context Retrieval Priority',
      }),
      L({
        'zh-CN': '开始架构设计、长文写作或重要技术取舍前，先通过 `search_context` 或 `read_cluster` 读取以下专题背景：',
        'zh-TW': '開始架構設計、長文寫作或重要技術取捨前，先透過 `search_context` 或 `read_cluster` 讀取以下專題背景：',
        'en-US': 'Before architectural decisions or major edits, query `search_context` or `read_cluster` across these scoped Clusters:',
      }),
      scopeLine,
      '',
      L({
        'zh-CN': '## 2. 边界与写入约定',
        'zh-TW': '## 2. 邊界與寫入約定',
        'en-US': '## 2. Boundaries & Write Policy',
      }),
      `- ${writeRule}`,
      rules.includePersonalModel
        ? `- ${L({
            'zh-CN': '需要对齐个人表达习惯与工作偏好时，可读取 `read_personal_model`。',
            'zh-TW': '需要對齊個人表達習慣與工作偏好時，可讀取 `read_personal_model`。',
            'en-US': 'Call `read_personal_model` when aligning tone and personal working preferences.',
          })}`
        : `- ${L({
            'zh-CN': '当前未授权读取个人画像偏好，请仅围绕项目专题上下文工作。',
            'zh-TW': '當前未授權讀取個人畫像偏好，請僅圍繞專案專題上下文工作。',
            'en-US': 'Personal profile preferences are excluded; stay strictly within project Cluster scope.',
          })}`,
    ].join('\n');
  }, [rules, scopedClusterNames, language]);

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(selfSetupPrompt);
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 1600);
      emitTactileToast(
        L({
          'zh-CN': `已复制引导话术，直接粘贴给 ${agentMeta.name} 即可自动配好`,
          'zh-TW': `已複製引導話術，直接貼給 ${agentMeta.name} 即可自動配好`,
          'en-US': `Copied self-setup prompt for ${agentMeta.name}`,
        }),
        'success'
      );
    } catch {
      emitTactileToast(
        L({ 'zh-CN': '复制失败，请手动选取复制', 'zh-TW': '複製失敗，請手動選取複製', 'en-US': 'Copy failed' }),
        'info'
      );
    }
  };

  const handleCopyRules = async () => {
    try {
      await navigator.clipboard.writeText(generatedRulePack);
      setCopiedRules(true);
      window.setTimeout(() => setCopiedRules(false), 1600);
      emitTactileToast(
        L({
          'zh-CN': `已复制 ${rules.targetFile} 规则内容`,
          'zh-TW': `已複製 ${rules.targetFile} 規則內容`,
          'en-US': `Copied ${rules.targetFile} rules`,
        }),
        'success'
      );
    } catch {
      emitTactileToast(
        L({ 'zh-CN': '复制失败，请手动复制', 'zh-TW': '複製失敗，請手動複製', 'en-US': 'Copy failed' }),
        'info'
      );
    }
  };

  const handleDownloadRules = () => {
    const blob = new Blob([generatedRulePack], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = rules.targetFile;
    a.click();
    URL.revokeObjectURL(url);
    emitTactileToast(
      L({
        'zh-CN': `已生成 ${rules.targetFile}`,
        'zh-TW': `已生成 ${rules.targetFile}`,
        'en-US': `Downloaded ${rules.targetFile}`,
      }),
      'success'
    );
  };

  const handleToggleClusterScope = (clusterId: string) => {
    const exists = rules.scopedClusterIds.includes(clusterId);
    const next = exists
      ? rules.scopedClusterIds.filter((id) => id !== clusterId)
      : [...rules.scopedClusterIds, clusterId];
    gscActions.updateAgentRuleConfig({ scopedClusterIds: next });
    onMutate('scope');
  };

  const handleRunFirstFlight = (e?: React.FormEvent) => {
    e?.preventDefault();
    const receipt = gscActions.runFirstFlightCheck(agentTarget, flightQuery);
    onMutate('first_flight');
    emitTactileToast(
      L({
        'zh-CN': `${agentMeta.name} 试飞成功 · 命中 ${receipt.matchedItemTitles.length} 份资料`,
        'zh-TW': `${agentMeta.name} 試飛成功 · 命中 ${receipt.matchedItemTitles.length} 份資料`,
        'en-US': `First-flight verified · ${receipt.matchedItemTitles.length} items retrieved`,
      }),
      'success'
    );
  };

  const latestAgentReceipt = gw.firstFlightReceipts.find((r) => r.surface === agentTarget);

  return (
    <div className="space-y-5">
      <section className="cf-card p-5 space-y-5">
        {/* Agent Top Bar */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="h-10 w-10 rounded-xl border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/60 flex items-center justify-center shrink-0">
              <ConnectSurfaceLogo id={agentTarget} size={22} />
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-[16px] font-semibold text-[var(--gsc-ink-primary)]">
                  {agentMeta.name}
                </h3>
                {detectedClient?.configPath && (
                  <span className="font-mono-tabular text-[11.5px] text-[var(--gsc-ink-muted)] truncate">
                    · {detectedClient.configPath}
                  </span>
                )}
              </div>
              <p className="text-[12.5px] text-[var(--gsc-ink-secondary)]">{agentMeta.desc}</p>
            </div>
          </div>

          {detectedClient && (
            <ActionButton
              size="sm"
              variant={detectedClient.installed ? 'outline' : 'cf-primary'}
              onClick={() => {
                gscActions.toggleDetectedLocalClient(detectedClient.id);
                onMutate('agent');
                emitTactileToast(
                  detectedClient.installed
                    ? L({
                        'zh-CN': `已取消挂载 ${agentMeta.name}`,
                        'zh-TW': `已取消掛載 ${agentMeta.name}`,
                        'en-US': `Unmounted ${agentMeta.name}`,
                      })
                    : L({
                        'zh-CN': `已一键写入 ${agentMeta.name} 本地配置`,
                        'zh-TW': `已一鍵寫入 ${agentMeta.name} 本地配置`,
                        'en-US': `Mounted config into ${agentMeta.name}`,
                      }),
                  detectedClient.installed ? 'info' : 'success'
                );
              }}
            >
              {detectedClient.installed ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[var(--gsc-emerald)]" />
                  <span>{L({ 'zh-CN': '已挂载', 'zh-TW': '已掛載', 'en-US': 'Mounted' })}</span>
                </>
              ) : (
                <span>
                  {L({
                    'zh-CN': '一键写入配置',
                    'zh-TW': '一鍵寫入配置',
                    'en-US': 'One-Click Mount',
                  })}
                </span>
              )}
            </ActionButton>
          )}
        </div>

        {/* Mode Switcher */}
        <SegmentedControl<'self_setup' | 'rules' | 'first_flight'>
          size="sm"
          tone="orange"
          ariaLabel={L({
            'zh-CN': 'Agent 引导模式',
            'zh-TW': 'Agent 引導模式',
            'en-US': 'Agent onboarding steps',
          })}
          value={mode}
          onChange={setMode}
          options={[
            {
              id: 'self_setup',
              label: L({
                'zh-CN': '1. 让 Agent 自己配好',
                'zh-TW': '1. 讓 Agent 自己配好',
                'en-US': '1. Agent Self-Setup',
              }),
            },
            {
              id: 'rules',
              label: L({
                'zh-CN': '2. 行为守则包',
                'zh-TW': '2. 行為守則包',
                'en-US': '2. Rule Pack',
              }),
            },
            {
              id: 'first_flight',
              label: L({
                'zh-CN': '3. 首航试飞',
                'zh-TW': '3. 首航試飛',
                'en-US': '3. First-Flight Check',
              }),
            },
          ]}
        />

        {/* Mode 1: Agent Self-Setup Prompt */}
        {mode === 'self_setup' && (
          <div className="gsc-stage-fade-up space-y-3.5">
            <p className="text-[13px] text-[var(--gsc-ink-secondary)] leading-relaxed">
              {L({
                'zh-CN': `把下面这段话直接发给 ${agentMeta.name}，它会自动完成 CLI 握手、写入配置路径，并主动回读一遍你的笔记验证连通。`,
                'zh-TW': `把下面這段話直接發給 ${agentMeta.name}，它會自動完成 CLI 握手、寫入配置路徑，並主動回讀一遍你的筆記驗證連通。`,
                'en-US': `Paste this prompt straight into ${agentMeta.name}. It will run the handshake, mount the config, and verify retrieval automatically.`,
              })}
            </p>

            <pre className="cf-panel cf-input-well p-4 text-[12.5px] leading-[1.7] text-[var(--gsc-ink-primary)] whitespace-pre-wrap font-sans">
              {selfSetupPrompt}
            </pre>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--gsc-ink-muted)]">
                <span>
                  {L({
                    'zh-CN': `当前握手口令：${pairing.code}`,
                    'zh-TW': `當前握手口令：${pairing.code}`,
                    'en-US': `Pairing code: ${pairing.code}`,
                  })}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <ActionButton
                  size="sm"
                  variant="ghost"
                  onClick={() => setMode('rules')}
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>
                    {L({
                      'zh-CN': '调整范围与守则',
                      'zh-TW': '調整範圍與守則',
                      'en-US': 'Adjust Scope',
                    })}
                  </span>
                </ActionButton>
                <ActionButton size="sm" variant="cf-primary" onClick={handleCopyPrompt}>
                  {copiedPrompt ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {copiedPrompt
                      ? t.common.copied
                      : L({
                          'zh-CN': `复制发给 ${agentMeta.name}`,
                          'zh-TW': `複製發給 ${agentMeta.name}`,
                          'en-US': `Copy for ${agentMeta.name}`,
                        })}
                  </span>
                </ActionButton>
              </div>
            </div>
          </div>
        )}

        {/* Mode 2: Rule Pack Generator (CLAUDE.md / AGENTS.md / .cursorrules) */}
        {mode === 'rules' && (
          <div className="gsc-stage-fade-up space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SegmentedControl<AgentRuleConfig['targetFile']>
                size="xs"
                tone="orange"
                ariaLabel="Rule file format"
                value={rules.targetFile}
                onChange={(targetFile) => {
                  gscActions.updateAgentRuleConfig({ targetFile });
                  onMutate('scope');
                }}
                options={[
                  { id: 'CLAUDE.md', label: 'CLAUDE.md' },
                  { id: 'AGENTS.md', label: 'AGENTS.md' },
                  { id: '.cursorrules', label: '.cursorrules' },
                ]}
              />

              <SegmentedControl<AgentRuleConfig['writePolicy']>
                size="xs"
                tone="surface"
                ariaLabel="Write policy"
                value={rules.writePolicy}
                onChange={(writePolicy) => {
                  gscActions.updateAgentRuleConfig({ writePolicy });
                  onMutate('scope');
                }}
                options={[
                  {
                    id: 'propose_only',
                    label: L({
                      'zh-CN': '建议需确认写入',
                      'zh-TW': '建議需確認寫入',
                      'en-US': 'Confirm before write',
                    }),
                  },
                  {
                    id: 'read_only',
                    label: L({
                      'zh-CN': '严格只读',
                      'zh-TW': '嚴格唯讀',
                      'en-US': 'Read-only',
                    }),
                  },
                ]}
              />
            </div>

            {/* Scoped Cluster Checkboxes */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[12px] text-[var(--gsc-ink-muted)]">
                <span>
                  {L({
                    'zh-CN': '勾选允许该 Agent 检索的 Cluster 范围：',
                    'zh-TW': '勾選允許該 Agent 檢索的 Cluster 範圍：',
                    'en-US': 'Select Clusters open to this Agent:',
                  })}
                </span>
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-[var(--gsc-ink-secondary)]">
                  <input
                    type="checkbox"
                    checked={rules.includePersonalModel}
                    onChange={() => {
                      gscActions.updateAgentRuleConfig({
                        includePersonalModel: !rules.includePersonalModel,
                      });
                      onMutate('scope');
                    }}
                    className="h-3.5 w-3.5 accent-[var(--cf-orange)] cursor-pointer"
                  />
                  <span>
                    {L({
                      'zh-CN': '附带个人偏好摘要',
                      'zh-TW': '附帶個人偏好摘要',
                      'en-US': 'Include preferences',
                    })}
                  </span>
                </label>
              </div>

              <div className="flex flex-wrap gap-2">
                {store.clusters.map((cluster) => {
                  const checked = rules.scopedClusterIds.includes(cluster.id);
                  return (
                    <button
                      key={cluster.id}
                      type="button"
                      onClick={() => handleToggleClusterScope(cluster.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12.5px] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        checked
                          ? 'border-[var(--cf-blue)]/45 bg-[var(--cf-blue-soft)] text-[var(--gsc-ink-primary)] font-medium'
                          : 'border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/45 text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)]'
                      }`}
                    >
                      {checked && <Check className="h-3 w-3 text-[var(--cf-blue)]" />}
                      <span>{cluster.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <pre className="cf-panel cf-input-well max-h-[220px] overflow-auto p-4 text-[12px] font-mono-tabular text-[var(--gsc-ink-secondary)] whitespace-pre-wrap leading-relaxed">
              {generatedRulePack}
            </pre>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <ActionButton size="sm" variant="outline" onClick={handleDownloadRules}>
                <Download className="h-3.5 w-3.5" />
                <span>
                  {L({
                    'zh-CN': `下载 ${rules.targetFile}`,
                    'zh-TW': `下載 ${rules.targetFile}`,
                    'en-US': `Download ${rules.targetFile}`,
                  })}
                </span>
              </ActionButton>
              <ActionButton size="sm" variant="cf-primary" onClick={handleCopyRules}>
                {copiedRules ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedRules ? t.common.copied : t.common.copy}</span>
              </ActionButton>
            </div>
          </div>
        )}

        {/* Mode 3: First-Flight Live Check */}
        {mode === 'first_flight' && (
          <div className="gsc-stage-fade-up space-y-4">
            <p className="text-[13px] text-[var(--gsc-ink-secondary)]">
              {L({
                'zh-CN': `在 ${agentMeta.name} 里随便问一句关于你工作台的问题，或者点击下方直接验证一次实时读取回执：`,
                'zh-TW': `在 ${agentMeta.name} 裡隨便問一句關於你工作台的問題，或者點擊下方直接驗證一次即時讀取回執：`,
                'en-US': `Ask ${agentMeta.name} anything about your workspace, or trigger a live retrieval check below:`,
              })}
            </p>

            <form onSubmit={handleRunFirstFlight} className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={flightQuery}
                onChange={(e) => setFlightQuery(e.target.value)}
                className="cf-input-well flex-1 min-w-[200px] h-9 px-3 rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[13px] focus:outline-none focus:border-[var(--cf-orange)]"
              />
              <ActionButton type="submit" size="sm" variant="cf-primary">
                <Send className="h-3.5 w-3.5" />
                <span>
                  {L({
                    'zh-CN': '试飞一次读取',
                    'zh-TW': '試飛一次讀取',
                    'en-US': 'Run First-Flight Check',
                  })}
                </span>
              </ActionButton>
            </form>

            {latestAgentReceipt ? (
              <div className="cf-panel p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--gsc-emerald)]">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>
                      {L({
                        'zh-CN': '首航读取已跑通',
                        'zh-TW': '首航讀取已跑通',
                        'en-US': 'First-Flight Verified',
                      })}
                    </span>
                  </span>
                  <span className="font-mono-tabular text-[var(--gsc-ink-muted)]">
                    {latestAgentReceipt.latencyMs}ms ·{' '}
                    {formatRelativeTime(latestAgentReceipt.verifiedAt, language)}
                  </span>
                </div>
                <p className="text-[12.5px] text-[var(--gsc-ink-secondary)]">
                  {L({
                    'zh-CN': `查询「${latestAgentReceipt.query}」命中的已整理资料：`,
                    'zh-TW': `查詢「${latestAgentReceipt.query}」命中的已整理資料：`,
                    'en-US': `Curated materials retrieved for "${latestAgentReceipt.query}":`,
                  })}
                </p>
                <ul className="space-y-1 text-[13px] text-[var(--gsc-ink-primary)]">
                  {latestAgentReceipt.matchedItemTitles.map((title) => (
                    <li key={title} className="flex items-start gap-2">
                      <span
                        aria-hidden="true"
                        className="mt-[7px] h-1.5 w-1.5 rounded-full bg-[var(--gsc-emerald)] shrink-0"
                      />
                      <span>{title}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="cf-panel p-4 text-[12.5px] text-[var(--gsc-ink-muted)] flex items-center justify-between gap-3">
                <span>
                  {L({
                    'zh-CN': `还没有 ${agentMeta.name} 的读取回执，点一下右上按钮即可验证。`,
                    'zh-TW': `還沒有 ${agentMeta.name} 的讀取回執，點一下右上按鈕即可驗證。`,
                    'en-US': `No read receipt recorded for ${agentMeta.name} yet.`,
                  })}
                </span>
                <ActionButton size="sm" variant="outline" onClick={() => handleRunFirstFlight()}>
                  <Play className="h-3.5 w-3.5" />
                  <span>{L({ 'zh-CN': '立即试飞', 'zh-TW': '立即試飛', 'en-US': 'Test Now' })}</span>
                </ActionButton>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Collapsible Advanced Raw MCP Endpoints & JSON */}
      <div className="cf-card overflow-hidden">
        <button
          type="button"
          onClick={() => setShowAdvancedMcp((v) => !v)}
          className="w-full flex items-center justify-between gap-3 px-5 py-3.5 text-left hover:bg-[var(--gsc-surface-muted)]/40 transition-colors cursor-pointer"
        >
          <span className="text-[13.5px] font-medium text-[var(--gsc-ink-primary)]">
            {L({
              'zh-CN': '查看底层 MCP 端点、Tool 权限与原始 JSON',
              'zh-TW': '查看底層 MCP 端點、Tool 權限與原始 JSON',
              'en-US': 'Inspect Raw MCP Endpoints, Tool Permissions & JSON',
            })}
          </span>
          {showAdvancedMcp ? (
            <ChevronUp className="h-4 w-4 text-[var(--gsc-ink-muted)] shrink-0" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[var(--gsc-ink-muted)] shrink-0" />
          )}
        </button>

        {showAdvancedMcp && (
          <div className="p-4 pt-2 border-t border-[var(--gsc-border-subtle)]">
            <McpGatewayPanel />
          </div>
        )}
      </div>
    </div>
  );
};
