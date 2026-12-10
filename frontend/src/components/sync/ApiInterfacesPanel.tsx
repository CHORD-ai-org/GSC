import React, { useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  Globe,
  KeyRound,
  Plus,
  Send,
  Trash2,
  Webhook,
} from 'lucide-react';
import { ActionButton, emitTactileToast } from '../ui/Primitives';
import { pickLang, useI18n, type AppLanguage } from '../../i18n/locale';
import { gscActions, useGscStore } from '../../store/store';
import type { ApiScope, WebhookEventType } from '../../types/gsc';
import { formatRelativeTime } from '../../utils/time';

function getApiScopes(language: AppLanguage): Array<{ id: ApiScope; label: string }> {
  return [
    {
      id: 'read',
      label: pickLang(language, {
        'zh-CN': '读取 (read)',
        'zh-TW': '讀取 (read)',
        'en-US': 'Read (read)',
      }),
    },
    {
      id: 'propose',
      label: pickLang(language, {
        'zh-CN': '提交提案 (propose)',
        'zh-TW': '提交提案 (propose)',
        'en-US': 'Propose (propose)',
      }),
    },
    {
      id: 'sync',
      label: pickLang(language, {
        'zh-CN': '写入草稿 (sync)',
        'zh-TW': '寫入草稿 (sync)',
        'en-US': 'Sync drafts (sync)',
      }),
    },
    {
      id: 'export',
      label: pickLang(language, {
        'zh-CN': '导出护照 (export)',
        'zh-TW': '匯出護照 (export)',
        'en-US': 'Export passport (export)',
      }),
    },
  ];
}

const WEBHOOK_EVENTS: Array<{ id: WebhookEventType; label: string }> = [
  { id: 'proposal.created', label: 'proposal.created' },
  { id: 'proposal.accepted', label: 'proposal.accepted' },
  { id: 'item.captured', label: 'item.captured' },
  { id: 'cluster.updated', label: 'cluster.updated' },
];

function getRestEndpoints(language: AppLanguage) {
  return [
    {
      method: 'GET',
      path: '/v1/clusters',
      desc: pickLang(language, {
        'zh-CN': '列出当前用户可见的 Cluster 与已回答能力问题数',
        'zh-TW': '列出當前用戶可見的 Cluster 與已回答能力問題數',
        'en-US': 'List visible Clusters and answered competency question counts',
      }),
    },
    {
      method: 'GET',
      path: '/v1/context/passport?clusterId=cluster_001',
      desc: pickLang(language, {
        'zh-CN': '获取已裁决共识的便携式 Context Passport',
        'zh-TW': '獲取已裁決共識的可攜式 Context Passport',
        'en-US': 'Fetch portable Context Passport of adjudicated consensus',
      }),
    },
    {
      method: 'POST',
      path: '/v1/proposals',
      desc: pickLang(language, {
        'zh-CN': '外部 Agent 提交归组 / 定义 / 画像提案（进入待裁决锁）',
        'zh-TW': '外部 Agent 提交歸組 / 定義 / 畫像提案（進入待裁決鎖）',
        'en-US': 'External Agent submits group / definition / profile proposals (locked as pending)',
      }),
    },
    {
      method: 'POST',
      path: '/v1/items/ingest',
      desc: pickLang(language, {
        'zh-CN': '通过桌面快捷入口或脚本向全局资料库投递原始片段',
        'zh-TW': '透過桌面快捷入口或腳本向全域資料庫投遞原始片段',
        'en-US': 'Ingest raw excerpts into the global library via shortcut or script',
      }),
    },
  ];
}

export const ApiInterfacesPanel: React.FC = () => {
  const store = useGscStore();
  const { language, t } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, m);
  const gw = store.integrationsGateway;
  const apiScopes = getApiScopes(language);
  const restEndpoints = getRestEndpoints(language);

  const [baseUrlInput, setBaseUrlInput] = useState(gw.restBaseUrl);
  const [copiedCurl, setCopiedCurl] = useState(false);

  // Token creation
  const [tokenOpen, setTokenOpen] = useState(false);
  const [tokenName, setTokenName] = useState('');
  const [tokenScopes, setTokenScopes] = useState<ApiScope[]>(['read', 'propose']);
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);

  // Webhook creation
  const [hookOpen, setHookOpen] = useState(false);
  const [hookName, setHookName] = useState('');
  const [hookUrl, setHookUrl] = useState('');
  const [hookEvents, setHookEvents] = useState<WebhookEventType[]>([
    'proposal.accepted',
  ]);

  const curlSample = `curl -sS "${gw.restBaseUrl}/context/passport?clusterId=cluster_001" \\\n  -H "Authorization: Bearer ${gw.apiTokens[0]?.maskedToken ?? 'gsc_live_your_token'}"`;

  const handleCopyCurl = async () => {
    try {
      await navigator.clipboard.writeText(curlSample);
      setCopiedCurl(true);
      window.setTimeout(() => setCopiedCurl(false), 1600);
      emitTactileToast(
        L({
          'zh-CN': '已复制 REST API cURL 示例',
          'zh-TW': '已複製 REST API cURL 示例',
          'en-US': 'Copied REST API cURL example',
        }),
        'success'
      );
    } catch {
      emitTactileToast(
        L({
          'zh-CN': '剪贴板受限',
          'zh-TW': '剪貼簿受限',
          'en-US': 'Clipboard restricted',
        }),
        'info'
      );
    }
  };

  const handleCreateToken = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenName.trim()) {
      emitTactileToast(
        L({
          'zh-CN': '请输入令牌用途名称',
          'zh-TW': '請輸入權杖用途名稱',
          'en-US': 'Please enter a token name',
        }),
        'info'
      );
      return;
    }
    const { rawSecret } = gscActions.createApiToken(tokenName, tokenScopes);
    setCreatedSecret(rawSecret);
    setTokenName('');
    setTokenOpen(false);
    emitTactileToast(
      L({
        'zh-CN': '已签发新 API 访问令牌',
        'zh-TW': '已簽發新 API 存取權杖',
        'en-US': 'Issued new API access token',
      }),
      'success'
    );
  };

  const handleAddWebhook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hookUrl.trim()) {
      emitTactileToast(
        L({
          'zh-CN': '请填写 Webhook 接收 URL',
          'zh-TW': '請填寫 Webhook 接收 URL',
          'en-US': 'Please enter a Webhook endpoint URL',
        }),
        'info'
      );
      return;
    }
    gscActions.addWebhookEndpoint(
      hookName ||
        L({
          'zh-CN': '新 Webhook 订阅',
          'zh-TW': '新 Webhook 訂閱',
          'en-US': 'New Webhook Subscription',
        }),
      hookUrl,
      hookEvents
    );
    setHookName('');
    setHookUrl('');
    setHookOpen(false);
    emitTactileToast(
      L({
        'zh-CN': '已添加 Webhook 订阅',
        'zh-TW': '已新增 Webhook 訂閱',
        'en-US': 'Added Webhook subscription',
      }),
      'success'
    );
  };

  return (
    <div className="space-y-6">
      {/* 1. 第三方生态接口连接器 */}
      <section className="cf-card p-5 space-y-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-[var(--cf-orange)] shrink-0" strokeWidth={1.8} />
            <h2 className="text-[16px] font-semibold text-[var(--gsc-ink-primary)]">
              {L({
                'zh-CN': '生态接口与双向桥接器',
                'zh-TW': '生態介面與雙向橋接器',
                'en-US': 'Ecosystem Connectors & Bridges',
              })}
            </h2>
          </div>
          <p className="text-[12.5px] text-[var(--gsc-ink-secondary)]">
            {L({
              'zh-CN': '统一管理 Obsidian、GitHub、Raycast 及入站自动化脚本与 GSC 的接口通道。',
              'zh-TW': '統一管理 Obsidian、GitHub、Raycast 及入站自動化腳本與 GSC 的介面通道。',
              'en-US': 'Manage bidirectional channels between Obsidian, GitHub, Raycast, inbound scripts, and GSC.',
            })}
          </p>
        </div>

        <div className="divide-y divide-[var(--gsc-border)]">
          {gw.connectors.map((conn) => (
            <div
              key={conn.id}
              className="flex flex-wrap items-center justify-between gap-4 py-3.5 first:pt-1 last:pb-1"
            >
              <div className="space-y-0.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[14px] font-semibold text-[var(--gsc-ink-primary)]">
                    {conn.name}
                  </span>
                  <span className="text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                    {conn.protocol}
                  </span>
                </div>
                <p className="text-[12px] text-[var(--gsc-ink-secondary)]">
                  {conn.description}
                </p>
                <div className="text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)] truncate">
                  {conn.endpoint}
                  {conn.lastSyncedAt
                    ? ` · ${L({
                        'zh-CN': '最近通讯 ',
                        'zh-TW': '最近通訊 ',
                        'en-US': 'Last contact ',
                      })}${formatRelativeTime(conn.lastSyncedAt, language)}`
                    : L({
                        'zh-CN': ' · 尚未激活',
                        'zh-TW': ' · 尚未啟用',
                        'en-US': ' · Inactive',
                      })}
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <ActionButton
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    gscActions.pingConnectorInterface(conn.id);
                    emitTactileToast(
                      L({
                        'zh-CN': `「${conn.name}」接口连通正常`,
                        'zh-TW': `「${conn.name}」介面連通正常`,
                        'en-US': `"${conn.name}" interface reachable`,
                      }),
                      'success'
                    );
                  }}
                >
                  <Activity className="h-3.5 w-3.5" strokeWidth={1.6} />
                  <span>
                    {L({ 'zh-CN': '测通', 'zh-TW': '測通', 'en-US': 'Ping' })}
                  </span>
                </ActionButton>

                <button
                  type="button"
                  role="switch"
                  aria-checked={conn.enabled}
                  aria-label={L({
                    'zh-CN': `切换 ${conn.name}`,
                    'zh-TW': `切換 ${conn.name}`,
                    'en-US': `Toggle ${conn.name}`,
                  })}
                  onClick={() => gscActions.toggleConnectorInterface(conn.id)}
                  className={`relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                    conn.enabled
                      ? 'bg-[var(--cf-orange)] border-[var(--cf-orange)]'
                      : 'bg-[var(--gsc-surface-muted)] border-[var(--gsc-border-strong)]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                      conn.enabled ? 'translate-x-[18px]' : 'translate-x-[2px]'
                    }`}
                  />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. REST HTTP API 网关与访问令牌 */}
      <section className="cf-card p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[var(--cf-orange)] shrink-0" strokeWidth={1.8} />
              <h2 className="text-[16px] font-semibold text-[var(--gsc-ink-primary)]">
                {L({
                  'zh-CN': 'REST API 接口与访问令牌',
                  'zh-TW': 'REST API 介面與存取權杖',
                  'en-US': 'REST API & Access Tokens',
                })}
              </h2>
            </div>
            <p className="text-[12.5px] text-[var(--gsc-ink-secondary)]">
              {L({
                'zh-CN': '签发作用域受限的 Bearer Token，供外部脚本、Agent 或自动化流程读写上下文。',
                'zh-TW': '簽發作用域受限的 Bearer Token，供外部腳本、Agent 或自動化流程讀寫上下文。',
                'en-US': 'Issue scoped Bearer tokens for external scripts, Agents, or automations to read and propose context.',
              })}
            </p>
          </div>

          <ActionButton
            size="sm"
            variant="cf-primary"
            onClick={() => setTokenOpen((v) => !v)}
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.8} />
            <span>
              {L({
                'zh-CN': '签发新 Token',
                'zh-TW': '簽發新 Token',
                'en-US': 'Issue New Token',
              })}
            </span>
          </ActionButton>
        </div>

        {/* Base URL & Endpoints */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-6 space-y-2.5">
            <div className="flex items-center gap-2">
              <input
                type="text"
                aria-label="REST API Base URL"
                value={baseUrlInput}
                onChange={(e) => setBaseUrlInput(e.target.value)}
                className="cf-input-well flex-1 h-8 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] font-mono-tabular focus:outline-none focus:border-[var(--cf-orange)]"
              />
              <ActionButton
                size="sm"
                variant="outline"
                onClick={() => {
                  gscActions.updateRestBaseUrl(baseUrlInput);
                  emitTactileToast(
                    L({
                      'zh-CN': '已保存 API 网关基址',
                      'zh-TW': '已儲存 API 閘道基址',
                      'en-US': 'Saved API gateway base URL',
                    }),
                    'success'
                  );
                }}
              >
                {L({
                  'zh-CN': '保存基址',
                  'zh-TW': '儲存基址',
                  'en-US': 'Save URL',
                })}
              </ActionButton>
            </div>

            <div className="cf-panel p-3 space-y-2">
              {restEndpoints.map((ep) => (
                <div
                  key={ep.path}
                  className="text-[11.5px] flex items-start gap-2 leading-snug"
                >
                  <span className="font-mono-tabular font-semibold text-[var(--cf-orange)] w-10 shrink-0">
                    {ep.method}
                  </span>
                  <div className="min-w-0">
                    <div className="font-mono-tabular text-[var(--gsc-ink-primary)] truncate">
                      {ep.path}
                    </div>
                    <div className="text-[var(--gsc-ink-muted)]">{ep.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 flex flex-col justify-between cf-panel p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
                {L({
                  'zh-CN': '快捷调用示例（cURL）',
                  'zh-TW': '快捷呼叫示例（cURL）',
                  'en-US': 'Quick cURL Example',
                })}
              </span>
              <ActionButton size="sm" variant="outline" onClick={handleCopyCurl}>
                {copiedCurl ? (
                  <Check className="h-3.5 w-3.5 text-[var(--cf-orange)]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>
                  {copiedCurl
                    ? t.common.copied
                    : t.common.copy}
                </span>
              </ActionButton>
            </div>
            <pre className="overflow-x-auto text-[11.5px] font-mono-tabular text-[var(--gsc-ink-secondary)] whitespace-pre-wrap leading-relaxed">
              {curlSample}
            </pre>
          </div>
        </div>

        {/* New Token Form */}
        {tokenOpen && (
          <form
            onSubmit={handleCreateToken}
            className="cf-panel p-4 space-y-3 border border-[var(--gsc-border)]"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                  {L({
                    'zh-CN': '令牌名称 / 用途',
                    'zh-TW': '權杖名稱 / 用途',
                    'en-US': 'Token Name / Purpose',
                  })}
                </label>
                <input
                  type="text"
                  value={tokenName}
                  onChange={(e) => setTokenName(e.target.value)}
                  placeholder={L({
                    'zh-CN': '例如：Claude Code 外部工作区接入',
                    'zh-TW': '例如：Claude Code 外部工作區接入',
                    'en-US': 'e.g., Claude Code external workspace',
                  })}
                  className="cf-input-well w-full h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12.5px] focus:outline-none focus:border-[var(--cf-orange)]"
                />
              </div>

              <div className="space-y-1">
                <span className="block text-[11.5px] text-[var(--gsc-ink-muted)]">
                  {L({
                    'zh-CN': '授权作用域 (Scopes)',
                    'zh-TW': '授權作用域 (Scopes)',
                    'en-US': 'Authorized Scopes',
                  })}
                </span>
                <div className="flex flex-wrap items-center gap-3 pt-1.5">
                  {apiScopes.map((sc) => (
                    <label
                      key={sc.id}
                      className="inline-flex items-center gap-1.5 text-[12px] text-[var(--gsc-ink-primary)] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={tokenScopes.includes(sc.id)}
                        onChange={() =>
                          setTokenScopes((prev) =>
                            prev.includes(sc.id)
                              ? prev.filter((x) => x !== sc.id)
                              : [...prev, sc.id]
                          )
                        }
                        className="h-3.5 w-3.5 accent-[var(--cf-orange)] cursor-pointer"
                      />
                      <span>{sc.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <ActionButton
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setTokenOpen(false)}
              >
                {t.common.cancel}
              </ActionButton>
              <ActionButton type="submit" size="sm" variant="cf-primary">
                {L({
                  'zh-CN': '生成令牌',
                  'zh-TW': '生成權杖',
                  'en-US': 'Generate Token',
                })}
              </ActionButton>
            </div>
          </form>
        )}

        {/* Newly generated one-time secret */}
        {createdSecret && (
          <div className="rounded-[8px] border border-[var(--cf-orange)]/45 bg-[var(--cf-orange)]/10 p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <div className="text-[12px] font-semibold text-[var(--gsc-ink-primary)]">
                {L({
                  'zh-CN': '请立即复制新签发的密钥（仅完整展示这一次）',
                  'zh-TW': '請立即複製新簽發的金鑰（僅完整展示這一次）',
                  'en-US': 'Copy your new secret now (shown only once)',
                })}
              </div>
              <div className="font-mono-tabular text-[12.5px] text-[var(--gsc-ink-secondary)] break-all">
                {createdSecret}
              </div>
            </div>
            <ActionButton
              size="sm"
              variant="outline"
              onClick={() => {
                navigator.clipboard?.writeText(createdSecret).catch(() => {});
                setCopiedSecret(true);
                window.setTimeout(() => setCopiedSecret(false), 1600);
              }}
            >
              {copiedSecret ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>
                {copiedSecret
                  ? t.common.copied
                  : L({
                      'zh-CN': '复制密钥',
                      'zh-TW': '複製金鑰',
                      'en-US': 'Copy Secret',
                    })}
              </span>
            </ActionButton>
          </div>
        )}

        {/* Existing Tokens */}
        <div className="divide-y divide-[var(--gsc-border)]">
          {gw.apiTokens.map((tok) => (
            <div
              key={tok.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2 text-[13.5px] font-medium text-[var(--gsc-ink-primary)]">
                  <span>{tok.name}</span>
                  <span className="font-mono-tabular text-[12px] text-[var(--gsc-ink-muted)]">
                    {tok.maskedToken}
                  </span>
                </div>
                <div className="text-[11.5px] text-[var(--gsc-ink-muted)] tabular-nums">
                  {L({
                    'zh-CN': `作用域：${tok.scopes.join(' / ')} · 创建于 `,
                    'zh-TW': `作用域：${tok.scopes.join(' / ')} · 建立於 `,
                    'en-US': `Scopes: ${tok.scopes.join(' / ')} · Created `,
                  })}
                  {formatRelativeTime(tok.createdAt, language)}
                  {tok.lastUsedAt
                    ? ` · ${L({
                        'zh-CN': '最近调用 ',
                        'zh-TW': '最近呼叫 ',
                        'en-US': 'Last used ',
                      })}${formatRelativeTime(tok.lastUsedAt, language)}`
                    : ''}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <ActionButton
                  size="sm"
                  variant="outline"
                  onClick={() => gscActions.toggleApiToken(tok.id)}
                >
                  {tok.enabled
                    ? L({ 'zh-CN': '暂停', 'zh-TW': '暫停', 'en-US': 'Pause' })
                    : L({ 'zh-CN': '启用', 'zh-TW': '啟用', 'en-US': 'Enable' })}
                </ActionButton>
                <button
                  type="button"
                  onClick={() => {
                    gscActions.revokeApiToken(tok.id);
                    emitTactileToast(
                      L({
                        'zh-CN': `已吊销令牌「${tok.name}」`,
                        'zh-TW': `已吊銷權杖「${tok.name}」`,
                        'en-US': `Revoked token "${tok.name}"`,
                      }),
                      'info'
                    );
                  }}
                  aria-label={L({
                    'zh-CN': `吊销 ${tok.name}`,
                    'zh-TW': `吊銷 ${tok.name}`,
                    'en-US': `Revoke ${tok.name}`,
                  })}
                  className="p-1.5 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-crimson)] cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.6} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Outbound Webhooks */}
      <section className="cf-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Webhook className="h-4 w-4 text-[var(--cf-orange)] shrink-0" strokeWidth={1.8} />
              <h2 className="text-[16px] font-semibold text-[var(--gsc-ink-primary)]">
                {L({
                  'zh-CN': 'Webhook 事件回调推送',
                  'zh-TW': 'Webhook 事件回呼推送',
                  'en-US': 'Outbound Webhooks',
                })}
              </h2>
            </div>
            <p className="text-[12.5px] text-[var(--gsc-ink-secondary)]">
              {L({
                'zh-CN': '当提案获确认、新增捕获或 Cluster 定义变更时，向外部分发实时 JSON 通知。',
                'zh-TW': '當提案獲確認、新增捕獲或 Cluster 定義變更時，向外部發送即時 JSON 通知。',
                'en-US': 'Deliver real-time JSON callbacks when proposals are reviewed, captures arrive, or Cluster definitions change.',
              })}
            </p>
          </div>

          <ActionButton
            size="sm"
            variant="outline"
            onClick={() => setHookOpen((v) => !v)}
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.8} />
            <span>
              {L({
                'zh-CN': '新增 Webhook',
                'zh-TW': '新增 Webhook',
                'en-US': 'Add Webhook',
              })}
            </span>
          </ActionButton>
        </div>

        {hookOpen && (
          <form
            onSubmit={handleAddWebhook}
            className="cf-panel p-4 space-y-3 border border-[var(--gsc-border)]"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                  {L({
                    'zh-CN': '订阅名称',
                    'zh-TW': '訂閱名稱',
                    'en-US': 'Subscription Name',
                  })}
                </label>
                <input
                  type="text"
                  value={hookName}
                  onChange={(e) => setHookName(e.target.value)}
                  placeholder={L({
                    'zh-CN': '例如：Slack 架构变更播报',
                    'zh-TW': '例如：Slack 架構變更播報',
                    'en-US': 'e.g., Slack architecture alerts',
                  })}
                  className="cf-input-well w-full h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12.5px] focus:outline-none focus:border-[var(--cf-orange)]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                  {L({
                    'zh-CN': '接收 Endpoint URL',
                    'zh-TW': '接收 Endpoint URL',
                    'en-US': 'Endpoint URL',
                  })}
                </label>
                <input
                  type="url"
                  value={hookUrl}
                  onChange={(e) => setHookUrl(e.target.value)}
                  placeholder="https://hooks.example.com/gsc"
                  className="cf-input-well w-full h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12.5px] font-mono-tabular focus:outline-none focus:border-[var(--cf-orange)]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <span className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                {L({
                  'zh-CN': '订阅事件：',
                  'zh-TW': '訂閱事件：',
                  'en-US': 'Events:',
                })}
              </span>
              {WEBHOOK_EVENTS.map((ev) => (
                <label
                  key={ev.id}
                  className="inline-flex items-center gap-1.5 text-[12px] font-mono-tabular text-[var(--gsc-ink-primary)] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={hookEvents.includes(ev.id)}
                    onChange={() =>
                      setHookEvents((prev) =>
                        prev.includes(ev.id)
                          ? prev.filter((x) => x !== ev.id)
                          : [...prev, ev.id]
                      )
                    }
                    className="h-3.5 w-3.5 accent-[var(--cf-orange)] cursor-pointer"
                  />
                  <span>{ev.label}</span>
                </label>
              ))}
            </div>

            <div className="flex justify-end gap-2">
              <ActionButton
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setHookOpen(false)}
              >
                {t.common.cancel}
              </ActionButton>
              <ActionButton type="submit" size="sm" variant="cf-primary">
                {L({
                  'zh-CN': '保存 Webhook',
                  'zh-TW': '儲存 Webhook',
                  'en-US': 'Save Webhook',
                })}
              </ActionButton>
            </div>
          </form>
        )}

        <div className="divide-y divide-[var(--gsc-border)]">
          {gw.webhooks.map((wh) => (
            <div
              key={wh.id}
              className="flex flex-wrap items-center justify-between gap-4 py-3"
            >
              <div className="space-y-0.5 min-w-0 flex-1">
                <div className="text-[13.5px] font-semibold text-[var(--gsc-ink-primary)]">
                  {wh.name}
                </div>
                <div className="font-mono-tabular text-[12px] text-[var(--gsc-ink-secondary)] truncate">
                  {wh.url}
                </div>
                <div className="text-[11.5px] text-[var(--gsc-ink-muted)] tabular-nums">
                  {L({
                    'zh-CN': `触发事件：${wh.events.join(' · ')}`,
                    'zh-TW': `觸發事件：${wh.events.join(' · ')}`,
                    'en-US': `Events: ${wh.events.join(' · ')}`,
                  })}
                  {wh.lastTriggeredAt
                    ? ` · ${L({
                        'zh-CN': `最近推送 HTTP ${wh.lastStatusCode ?? 200} (${formatRelativeTime(wh.lastTriggeredAt, language)})`,
                        'zh-TW': `最近推送 HTTP ${wh.lastStatusCode ?? 200} (${formatRelativeTime(wh.lastTriggeredAt, language)})`,
                        'en-US': `Last delivery HTTP ${wh.lastStatusCode ?? 200} (${formatRelativeTime(wh.lastTriggeredAt, language)})`,
                      })}`
                    : ''}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <ActionButton
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    gscActions.testWebhookEndpoint(wh.id);
                    emitTactileToast(
                      L({
                        'zh-CN': `已向「${wh.name}」发送测试负载 (HTTP 200)`,
                        'zh-TW': `已向「${wh.name}」發送測試負載 (HTTP 200)`,
                        'en-US': `Sent test payload to "${wh.name}" (HTTP 200)`,
                      }),
                      'success'
                    );
                  }}
                >
                  <Send className="h-3.5 w-3.5" strokeWidth={1.6} />
                  <span>
                    {L({
                      'zh-CN': '测试推送',
                      'zh-TW': '測試推送',
                      'en-US': 'Test Delivery',
                    })}
                  </span>
                </ActionButton>

                <button
                  type="button"
                  role="switch"
                  aria-checked={wh.enabled}
                  aria-label={L({
                    'zh-CN': `切换 ${wh.name}`,
                    'zh-TW': `切換 ${wh.name}`,
                    'en-US': `Toggle ${wh.name}`,
                  })}
                  onClick={() => gscActions.toggleWebhookEndpoint(wh.id)}
                  className={`relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                    wh.enabled
                      ? 'bg-[var(--cf-orange)] border-[var(--cf-orange)]'
                      : 'bg-[var(--gsc-surface-muted)] border-[var(--gsc-border-strong)]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                      wh.enabled ? 'translate-x-[18px]' : 'translate-x-[2px]'
                    }`}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => gscActions.removeWebhookEndpoint(wh.id)}
                  aria-label={L({
                    'zh-CN': `删除 ${wh.name}`,
                    'zh-TW': `刪除 ${wh.name}`,
                    'en-US': `Remove ${wh.name}`,
                  })}
                  className="p-1.5 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-crimson)] cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.6} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
