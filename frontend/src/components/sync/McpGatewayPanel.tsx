import React, { useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  Lock,
  Plus,
  Server,
  Trash2,
} from 'lucide-react';
import { ActionButton, emitTactileToast } from '../ui/Primitives';
import { pickLang, useI18n, type AppLanguage } from '../../i18n/locale';
import { gscActions, useGscStore } from '../../store/store';
import type { McpServerConfig, McpToolName } from '../../types/gsc';
import { formatRelativeTime } from '../../utils/time';

function getMcpTools(language: AppLanguage): Array<{ id: McpToolName; label: string; desc: string }> {
  return [
    {
      id: 'search_context',
      label: 'search_context',
      desc: pickLang(language, {
        'zh-CN': '语义与关键词检索已勾选材料',
        'zh-TW': '語義與關鍵詞檢索已勾選材料',
        'en-US': 'Semantic and keyword search over checked materials',
      }),
    },
    {
      id: 'read_cluster',
      label: 'read_cluster',
      desc: pickLang(language, {
        'zh-CN': '读取 Cluster 定义与能力问题',
        'zh-TW': '讀取 Cluster 定義與能力問題',
        'en-US': 'Read Cluster definitions and competency questions',
      }),
    },
    {
      id: 'submit_proposal',
      label: 'submit_proposal',
      desc: pickLang(language, {
        'zh-CN': '提交待裁决提案（不直接写回）',
        'zh-TW': '提交待裁決提案（不直接寫回）',
        'en-US': 'Submit pending proposal (no direct writeback)',
      }),
    },
    {
      id: 'read_personal_model',
      label: 'read_personal_model',
      desc: pickLang(language, {
        'zh-CN': '读取已授权的个人模型断言',
        'zh-TW': '讀取已授權的個人模型斷言',
        'en-US': 'Read authorized personal model assertions',
      }),
    },
    {
      id: 'export_passport',
      label: 'export_passport',
      desc: pickLang(language, {
        'zh-CN': '导出便携式 Context Passport',
        'zh-TW': '匯出可攜式 Context Passport',
        'en-US': 'Export portable Context Passport',
      }),
    },
  ];
}

function getClientLabels(language: AppLanguage): Record<McpServerConfig['clientTarget'], string> {
  return {
    claude_desktop: 'Claude Desktop',
    cursor: 'Cursor IDE',
    claude_code: 'Claude Code',
    codex: 'OpenAI Codex',
    custom: pickLang(language, {
      'zh-CN': '自定义 MCP 客户端',
      'zh-TW': '自訂 MCP 客戶端',
      'en-US': 'Custom MCP Client',
    }),
  };
}

function getTransportLabels(language: AppLanguage): Record<McpServerConfig['transport'], string> {
  return {
    stdio: pickLang(language, {
      'zh-CN': 'Stdio 本地进程',
      'zh-TW': 'Stdio 本地行程',
      'en-US': 'Stdio Local Process',
    }),
    streamable_http: 'Streamable HTTP',
    sse: pickLang(language, {
      'zh-CN': 'SSE 远程流',
      'zh-TW': 'SSE 遠端串流',
      'en-US': 'SSE Remote Stream',
    }),
  };
}

export const McpGatewayPanel: React.FC = () => {
  const store = useGscStore();
  const { language, t } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, m);
  const servers = store.integrationsGateway.mcpServers;
  const mcpTools = useMemo(() => getMcpTools(language), [language]);
  const clientLabels = useMemo(() => getClientLabels(language), [language]);
  const transportLabels = useMemo(() => getTransportLabels(language), [language]);

  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [clientTarget, setClientTarget] =
    useState<McpServerConfig['clientTarget']>('claude_code');
  const [transport, setTransport] =
    useState<McpServerConfig['transport']>('stdio');
  const [endpoint, setEndpoint] = useState(
    'npx -y @gsc/mcp-server --workspace default'
  );
  const [selectedConfigId, setSelectedConfigId] = useState<string>(
    servers[0]?.id ?? ''
  );
  const [copiedConfig, setCopiedConfig] = useState(false);

  const activeConfigServer = useMemo(
    () => servers.find((s) => s.id === selectedConfigId) ?? servers[0],
    [servers, selectedConfigId]
  );

  const generatedSnippet = useMemo(() => {
    if (!activeConfigServer) return '{}';
    if (activeConfigServer.transport === 'stdio') {
      const parts = activeConfigServer.endpoint.trim().split(/\s+/);
      const command = parts[0] || 'npx';
      const args = parts.slice(1);
      return JSON.stringify(
        {
          mcpServers: {
            gsc: {
              command,
              args,
              env: {
                GSC_PROPOSAL_LOCK: activeConfigServer.readOnlyMode ? 'strict' : 'standard',
                GSC_ALLOWED_TOOLS: activeConfigServer.allowedTools.join(','),
              },
            },
          },
        },
        null,
        2
      );
    }
    return JSON.stringify(
      {
        mcpServers: {
          gsc: {
            transport: activeConfigServer.transport,
            url: activeConfigServer.endpoint,
            headers: {
              Authorization: 'Bearer gsc_live_••••••••',
              'X-GSC-Proposal-Lock': activeConfigServer.readOnlyMode ? 'strict' : 'standard',
            },
          },
        },
      },
      null,
      2
    );
  }, [activeConfigServer]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    gscActions.addMcpServer({
      name: name || `${clientLabels[clientTarget]} MCP`,
      clientTarget,
      transport,
      endpoint,
    });
    setName('');
    setAdding(false);
    emitTactileToast(
      L({
        'zh-CN': '已新增 MCP 服务配置',
        'zh-TW': '已新增 MCP 服務配置',
        'en-US': 'Added MCP server endpoint',
      }),
      'success'
    );
  };

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(generatedSnippet);
      setCopiedConfig(true);
      window.setTimeout(() => setCopiedConfig(false), 1600);
      emitTactileToast(
        L({
          'zh-CN': '已复制 MCP 客户端配置 JSON',
          'zh-TW': '已複製 MCP 客戶端配置 JSON',
          'en-US': 'Copied MCP client JSON snippet',
        }),
        'success'
      );
    } catch {
      emitTactileToast(
        L({
          'zh-CN': '剪贴板受限，请手动选择复制',
          'zh-TW': '剪貼簿受限，請手動選擇複製',
          'en-US': 'Clipboard restricted; please copy manually',
        }),
        'info'
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Strip */}
      <div className="cf-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2">
            <Server className="h-4 w-4 text-[var(--cf-orange)] shrink-0" strokeWidth={1.8} />
            <h2 className="text-[16px] font-semibold text-[var(--gsc-ink-primary)]">
              {L({
                'zh-CN': 'MCP（Model Context Protocol）服务管理',
                'zh-TW': 'MCP（Model Context Protocol）服務管理',
                'en-US': 'MCP (Model Context Protocol) Servers',
              })}
            </h2>
          </div>
          <p className="text-[12.5px] text-[var(--gsc-ink-secondary)]">
            {L({
              'zh-CN': '为 Claude Code、Cursor、Claude Desktop 与 Codex 暴露受控的上下文读取与提案提交端点；开启状态锁后，外部 Agent 无法静默覆写已确认事实。',
              'zh-TW': '為 Claude Code、Cursor、Claude Desktop 與 Codex 暴露受控的上下文讀取與提案提交端點；開啟狀態鎖後，外部 Agent 無法靜默覆寫已確認事實。',
              'en-US': 'Expose controlled context read and proposal endpoints for Claude Code, Cursor, Claude Desktop, and Codex; Proposal Lock prevents silent overwrites.',
            })}
          </p>
        </div>

        <ActionButton
          size="sm"
          variant="cf-primary"
          onClick={() => setAdding((v) => !v)}
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={1.8} />
          <span>
            {L({
              'zh-CN': '新增 MCP 端点',
              'zh-TW': '新增 MCP 端點',
              'en-US': 'Add MCP Endpoint',
            })}
          </span>
        </ActionButton>
      </div>

      {/* Add Server Form */}
      {adding && (
        <form onSubmit={handleAdd} className="cf-card p-5 space-y-4">
          <div className="text-[14px] font-semibold text-[var(--gsc-ink-primary)]">
            {L({
              'zh-CN': '注册新 MCP 接入端点',
              'zh-TW': '註冊新 MCP 接入端點',
              'en-US': 'Register New MCP Endpoint',
            })}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                {L({
                  'zh-CN': '服务名称',
                  'zh-TW': '服務名稱',
                  'en-US': 'Server Name',
                })}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={L({
                  'zh-CN': '例如：Claude Code 本地仓库桥接',
                  'zh-TW': '例如：Claude Code 本地倉庫橋接',
                  'en-US': 'e.g., Claude Code local bridge',
                })}
                className="cf-input-well w-full h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12.5px] focus:outline-none focus:border-[var(--cf-orange)]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                {L({
                  'zh-CN': '目标客户端',
                  'zh-TW': '目標客戶端',
                  'en-US': 'Target Client',
                })}
              </label>
              <select
                value={clientTarget}
                onChange={(e) =>
                  setClientTarget(e.target.value as McpServerConfig['clientTarget'])
                }
                className="cf-input-well w-full h-9 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12.5px] focus:outline-none focus:border-[var(--cf-orange)]"
              >
                {Object.entries(clientLabels).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                {L({
                  'zh-CN': '传输协议',
                  'zh-TW': '傳輸協議',
                  'en-US': 'Transport',
                })}
              </label>
              <select
                value={transport}
                onChange={(e) => {
                  const next = e.target.value as McpServerConfig['transport'];
                  setTransport(next);
                  setEndpoint(
                    next === 'stdio'
                      ? 'npx -y @gsc/mcp-server --workspace default'
                      : next === 'streamable_http'
                      ? 'http://127.0.0.1:3840/mcp'
                      : 'https://gateway.gsc.local/mcp/sse'
                  );
                }}
                className="cf-input-well w-full h-9 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12.5px] focus:outline-none focus:border-[var(--cf-orange)]"
              >
                {Object.entries(transportLabels).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11.5px] text-[var(--gsc-ink-muted)]">
              {L({
                'zh-CN': '启动命令或端点 URL',
                'zh-TW': '啟動命令或端點 URL',
                'en-US': 'Launch Command or Endpoint URL',
              })}
            </label>
            <input
              type="text"
              value={endpoint}
              onChange={(e) => setEndpoint(e.target.value)}
              className="cf-input-well w-full h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12.5px] font-mono-tabular focus:outline-none focus:border-[var(--cf-orange)]"
            />
          </div>

          <div className="flex justify-end gap-2">
            <ActionButton
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setAdding(false)}
            >
              {t.common.cancel}
            </ActionButton>
            <ActionButton type="submit" size="sm" variant="cf-primary">
              {L({
                'zh-CN': '保存端点',
                'zh-TW': '儲存端點',
                'en-US': 'Save Endpoint',
              })}
            </ActionButton>
          </div>
        </form>
      )}

      {/* Server Cards */}
      <div className="space-y-4">
        {servers.map((srv) => (
          <section key={srv.id} className="cf-card p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-[15px] font-semibold text-[var(--gsc-ink-primary)]">
                    {srv.name}
                  </h3>
                  <span className="text-[12px] text-[var(--gsc-ink-muted)]">
                    {clientLabels[srv.clientTarget]} · {transportLabels[srv.transport]}
                  </span>
                </div>
                <div className="font-mono-tabular text-[12px] text-[var(--gsc-ink-secondary)] break-all">
                  {srv.endpoint}
                </div>
                <div className="text-[11.5px] text-[var(--gsc-ink-muted)] tabular-nums">
                  {srv.enabled
                    ? L({ 'zh-CN': '运行中', 'zh-TW': '運行中', 'en-US': 'Running' })
                    : L({ 'zh-CN': '已停用', 'zh-TW': '已停用', 'en-US': 'Disabled' })}
                  {' · '}
                  {srv.readOnlyMode
                    ? L({
                        'zh-CN': '提案状态锁已启用（只读 + 提交提案）',
                        'zh-TW': '提案狀態鎖已啟用（唯讀 + 提交提案）',
                        'en-US': 'Proposal lock active (read + submit proposal)',
                      })
                    : L({
                        'zh-CN': '标准写回',
                        'zh-TW': '標準寫回',
                        'en-US': 'Standard writeback',
                      })}
                  {srv.pingLatencyMs !== undefined && srv.lastPingAt
                    ? ` · ${L({
                        'zh-CN': '握手',
                        'zh-TW': '握手',
                        'en-US': 'Ping',
                      })} ${srv.pingLatencyMs}ms (${formatRelativeTime(srv.lastPingAt, language)})`
                    : ''}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <ActionButton
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const ms = gscActions.pingMcpServer(srv.id);
                    setSelectedConfigId(srv.id);
                    emitTactileToast(
                      L({
                        'zh-CN': `MCP 握手通过 · ${ms}ms`,
                        'zh-TW': `MCP 握手通過 · ${ms}ms`,
                        'en-US': `MCP handshake ok · ${ms}ms`,
                      }),
                      'success'
                    );
                  }}
                >
                  <Activity className="h-3.5 w-3.5" strokeWidth={1.6} />
                  <span>
                    {L({
                      'zh-CN': '测试握手',
                      'zh-TW': '測試握手',
                      'en-US': 'Test Ping',
                    })}
                  </span>
                </ActionButton>

                <ActionButton
                  size="sm"
                  variant="outline"
                  onClick={() => setSelectedConfigId(srv.id)}
                >
                  {L({
                    'zh-CN': '生成配置',
                    'zh-TW': '生成配置',
                    'en-US': 'Snippet',
                  })}
                </ActionButton>

                <button
                  type="button"
                  role="switch"
                  aria-checked={srv.enabled}
                  aria-label={L({
                    'zh-CN': `切换 ${srv.name}`,
                    'zh-TW': `切換 ${srv.name}`,
                    'en-US': `Toggle ${srv.name}`,
                  })}
                  onClick={() => gscActions.toggleMcpServer(srv.id)}
                  className={`relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                    srv.enabled
                      ? 'bg-[var(--cf-orange)] border-[var(--cf-orange)]'
                      : 'bg-[var(--gsc-surface-muted)] border-[var(--gsc-border-strong)]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                      srv.enabled ? 'translate-x-[18px]' : 'translate-x-[2px]'
                    }`}
                  />
                </button>

                {servers.length > 1 && (
                  <button
                    type="button"
                    onClick={() => gscActions.removeMcpServer(srv.id)}
                    aria-label={L({
                      'zh-CN': `移除 ${srv.name}`,
                      'zh-TW': `移除 ${srv.name}`,
                      'en-US': `Remove ${srv.name}`,
                    })}
                    className="p-1.5 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-crimson)] cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.6} />
                  </button>
                )}
              </div>
            </div>

            {/* Tool Permissions & Safety Lock */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 border-t border-[var(--gsc-border)] pt-3.5">
              <div className="md:col-span-8 space-y-2">
                <div className="text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
                  {L({
                    'zh-CN': `授权暴露的 MCP Tools（${srv.allowedTools.length} / ${mcpTools.length}）`,
                    'zh-TW': `授權暴露的 MCP Tools（${srv.allowedTools.length} / ${mcpTools.length}）`,
                    'en-US': `Authorized MCP Tools (${srv.allowedTools.length} / ${mcpTools.length})`,
                  })}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {mcpTools.map((tool) => {
                    const checked = srv.allowedTools.includes(tool.id);
                    return (
                      <label
                        key={tool.id}
                        className="flex items-start gap-2 rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/45 px-2.5 py-2 cursor-pointer hover:border-[var(--gsc-border-strong)] transition-colors"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => gscActions.toggleMcpTool(srv.id, tool.id)}
                          className="mt-0.5 h-3.5 w-3.5 accent-[var(--cf-orange)] cursor-pointer"
                        />
                        <span className="min-w-0">
                          <span className="block font-mono-tabular text-[12px] font-medium text-[var(--gsc-ink-primary)]">
                            {tool.label}
                          </span>
                          <span className="block text-[11px] text-[var(--gsc-ink-muted)]">
                            {tool.desc}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="md:col-span-4 space-y-3">
                <div className="space-y-1.5">
                  <div className="text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
                    {L({
                      'zh-CN': '上下文边界限制',
                      'zh-TW': '上下文邊界限制',
                      'en-US': 'Context Scope Limit',
                    })}
                  </div>
                  <select
                    aria-label={L({
                      'zh-CN': `${srv.name} 上下文范围`,
                      'zh-TW': `${srv.name} 上下文範圍`,
                      'en-US': `${srv.name} context scope`,
                    })}
                    value={srv.scopedClusterIds[0] ?? 'all'}
                    onChange={(e) => {
                      const val = e.target.value;
                      gscActions.updateMcpServer(srv.id, {
                        scopedClusterIds: val === 'all' ? [] : [val],
                      });
                    }}
                    className="cf-input-well w-full h-9 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
                  >
                    <option value="all">
                      {L({
                        'zh-CN': `全部授权 Cluster（${store.clusters.length}）`,
                        'zh-TW': `全部授權 Cluster（${store.clusters.length}）`,
                        'en-US': `All authorized Clusters (${store.clusters.length})`,
                      })}
                    </option>
                    {store.clusters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {L({
                          'zh-CN': `仅限 ${c.name}`,
                          'zh-TW': `僅限 ${c.name}`,
                          'en-US': `Only ${c.name}`,
                        })}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex items-start justify-between gap-2.5 rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/45 p-2.5 cursor-pointer">
                  <span className="space-y-0.5">
                    <span className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--gsc-ink-primary)]">
                      <Lock className="h-3.5 w-3.5 text-[var(--cf-orange)]" strokeWidth={1.8} />
                      <span>
                        {L({
                          'zh-CN': '强制状态锁模式',
                          'zh-TW': '強制狀態鎖模式',
                          'en-US': 'Strict Proposal Lock',
                        })}
                      </span>
                    </span>
                    <span className="block text-[11px] text-[var(--gsc-ink-muted)]">
                      {L({
                        'zh-CN': '外部写操作强制进入待确认队列',
                        'zh-TW': '外部寫操作強制進入待確認佇列',
                        'en-US': 'All external writes require confirmation',
                      })}
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={srv.readOnlyMode}
                    onChange={() =>
                      gscActions.updateMcpServer(srv.id, {
                        readOnlyMode: !srv.readOnlyMode,
                      })
                    }
                    className="mt-0.5 h-4 w-4 accent-[var(--cf-orange)] cursor-pointer"
                  />
                </label>
              </div>
            </div>
          </section>
        ))}
      </div>

      {/* Generated Client Snippet */}
      {activeConfigServer && (
        <section className="cf-card p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-[14px] font-semibold text-[var(--gsc-ink-primary)]">
                {L({
                  'zh-CN': `客户端配置片段 · ${activeConfigServer.name}`,
                  'zh-TW': `客戶端配置片段 · ${activeConfigServer.name}`,
                  'en-US': `Client Config Snippet · ${activeConfigServer.name}`,
                })}
              </h3>
              <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                {L({
                  'zh-CN': '可直接粘贴至 claude_desktop_config.json、.cursor/mcp.json 或 Claude Code MCP 配置。',
                  'zh-TW': '可直接貼上至 claude_desktop_config.json、.cursor/mcp.json 或 Claude Code MCP 配置。',
                  'en-US': 'Paste into claude_desktop_config.json, .cursor/mcp.json, or Claude Code MCP settings.',
                })}
              </p>
            </div>
            <ActionButton size="sm" variant="outline" onClick={handleCopySnippet}>
              {copiedConfig ? (
                <Check className="h-3.5 w-3.5 text-[var(--cf-orange)]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>
                {copiedConfig
                  ? t.common.copied
                  : L({
                      'zh-CN': '复制配置 JSON',
                      'zh-TW': '複製配置 JSON',
                      'en-US': 'Copy Config JSON',
                    })}
              </span>
            </ActionButton>
          </div>

          <pre className="cf-panel cf-input-well overflow-x-auto p-4 text-[12px] font-mono-tabular text-[var(--gsc-ink-secondary)] leading-relaxed">
            {generatedSnippet}
          </pre>
        </section>
      )}
    </div>
  );
};
