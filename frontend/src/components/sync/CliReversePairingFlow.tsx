import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FolderPlus,
  Laptop,
  Play,
  RefreshCw,
  Terminal,
  Trash2,
  Unlink,
  Wifi,
} from 'lucide-react';
import { TauSpirit } from '../brand/BrandAssets';
import { ActionButton, SegmentedControl, emitTactileToast } from '../ui/Primitives';
import { pickLang, useI18n } from '../../i18n/locale';
import { gscActions, useGscStore } from '../../store/store';
import type { CliGatewayConfig } from '../../types/gsc';
import { formatRelativeTime } from '../../utils/time';
import { ConnectSurfaceLogo, type ConnectSurfaceId } from './ConnectSurfaceLogo';

interface CliReversePairingFlowProps {
  onMutate: (area: 'cli' | 'scope' | 'agent' | 'first_flight') => void;
}

export const CliReversePairingFlow: React.FC<CliReversePairingFlowProps> = ({ onMutate }) => {
  const store = useGscStore();
  const { language, t } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, m);

  const gw = store.integrationsGateway;
  const cli = gw.cli;
  const pairing = gw.pairingSession;

  const [copiedPairCmd, setCopiedPairCmd] = useState(false);
  const [probingLocal, setProbingLocal] = useState(false);
  const [probeFallbackTip, setProbeFallbackTip] = useState(false);

  // Scope mapper draft
  const [newLocalPath, setNewLocalPath] = useState('~/projects/notes');
  const [newClusterId, setNewClusterId] = useState(
    store.clusters[0]?.id ?? 'cluster_001'
  );

  // Collapsible sandbox & settings
  const [showSandbox, setShowSandbox] = useState(false);
  const [commandInput, setCommandInput] = useState(
    cli.lastRunCommand || `gsc status --cluster ${cli.defaultClusterId}`
  );
  const [terminalOutput, setTerminalOutput] = useState<string>(() =>
    [
      `$ ${cli.lastRunCommand || `gsc status --cluster ${cli.defaultClusterId}`}`,
      `GSC CLI (${cli.version}) · Local Context Ready`,
      `Paired Host: ${pairing.deviceName}`,
      `Active Cluster: ${store.clusters.find((c) => c.id === cli.defaultClusterId)?.name ?? cli.defaultClusterId}`,
    ].join('\n')
  );

  const pairCommand = `npx @gsc/cli link ${pairing.code}`;

  const handleCopyPairCmd = async () => {
    try {
      await navigator.clipboard.writeText(pairCommand);
      setCopiedPairCmd(true);
      window.setTimeout(() => setCopiedPairCmd(false), 1600);
      emitTactileToast(
        L({
          'zh-CN': '已复制配对命令，去终端回车即可完成握手',
          'zh-TW': '已複製配對命令，去終端回車即可完成握手',
          'en-US': 'Copied pairing command; run it in your terminal to link',
        }),
        'success'
      );
    } catch {
      emitTactileToast(
        L({
          'zh-CN': '剪贴板受限，请手动复制指令',
          'zh-TW': '剪貼簿受限，請手動複製指令',
          'en-US': 'Clipboard restricted; please copy manually',
        }),
        'info'
      );
    }
  };

  const handleTriggerHandshake = async (mode: 'simulate' | 'local_probe') => {
    setProbingLocal(true);
    setProbeFallbackTip(false);
    const res = await gscActions.triggerCliHandshake(mode);
    setProbingLocal(false);
    if (res.ok) {
      onMutate('cli');
      emitTactileToast(
        L({
          'zh-CN': `已成功配对 ${pairing.deviceName} 并完成本机环境嗅探`,
          'zh-TW': `已成功配對 ${pairing.deviceName} 並完成本機環境嗅探`,
          'en-US': `Paired ${pairing.deviceName} and refreshed local tools`,
        }),
        'success'
      );
    } else {
      setProbeFallbackTip(true);
    }
  };

  const handleInstallClient = (clientId: string, clientName: string, alreadyInstalled: boolean) => {
    gscActions.toggleDetectedLocalClient(clientId);
    onMutate('cli');
    emitTactileToast(
      alreadyInstalled
        ? L({
            'zh-CN': `已暂停 ${clientName} 的本地配置挂载`,
            'zh-TW': `已暫停 ${clientName} 的本地配置掛載`,
            'en-US': `Paused local mount for ${clientName}`,
          })
        : L({
            'zh-CN': `已将 GSC 配置写入 ${clientName}`,
            'zh-TW': `已將 GSC 配置寫入 ${clientName}`,
            'en-US': `Mounted GSC config into ${clientName}`,
          }),
      alreadyInstalled ? 'info' : 'success'
    );
  };

  const handleAddScopeMapping = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLocalPath.trim() || !newClusterId) return;
    gscActions.addScopeMapping(newLocalPath, newClusterId);
    setNewLocalPath('');
    onMutate('scope');
    emitTactileToast(
      L({
        'zh-CN': '已添加本地目录与 Cluster 映射',
        'zh-TW': '已新增本地目錄與 Cluster 映射',
        'en-US': 'Added folder to Cluster scope mapping',
      }),
      'success'
    );
  };

  const presetCommands = useMemo(
    () => [
      {
        label: L({ 'zh-CN': '状态自检', 'zh-TW': '狀態自檢', 'en-US': 'gsc doctor' }),
        cmd: 'gsc doctor --check-mcp',
      },
      {
        label: L({ 'zh-CN': '查看状态', 'zh-TW': '查看狀態', 'en-US': 'gsc status' }),
        cmd: `gsc status --cluster ${cli.defaultClusterId}`,
      },
      {
        label: L({ 'zh-CN': '拉取资料', 'zh-TW': '拉取資料', 'en-US': 'gsc pull' }),
        cmd: `gsc pull --cluster ${cli.defaultClusterId} --format ${cli.outputFormat}`,
      },
      {
        label: L({ 'zh-CN': '导出 Passport', 'zh-TW': '匯出 Passport', 'en-US': 'gsc export' }),
        cmd: `gsc export --passport --cluster ${cli.defaultClusterId}`,
      },
    ],
    [cli.defaultClusterId, cli.outputFormat, language]
  );

  const executeDryRun = (rawCmd: string) => {
    const cmd = rawCmd.trim() || `gsc status --cluster ${cli.defaultClusterId}`;
    setCommandInput(cmd);
    gscActions.recordCliCommand(cmd);
    const targetCluster =
      store.clusters.find((c) => cmd.includes(c.id)) ??
      store.clusters.find((c) => c.id === cli.defaultClusterId) ??
      store.clusters[0];
    const enabledClients = gw.detectedClients.filter((c) => c.installed);

    let lines: string[] = [];
    if (cmd.includes('doctor')) {
      lines = [
        `$ ${cmd}`,
        `[ok] ${cli.version} · Paired device: ${pairing.deviceName}`,
        `[ok] Linked clients: ${enabledClients.map((c) => c.name).join(', ') || 'none'}`,
        `[ok] Folder mappings: ${gw.scopeMappings.filter((m) => m.enabled).length} active`,
        `[ok] Write protection: ${cli.requireConfirmOnWrite ? 'Confirm before write' : 'Direct draft'}`,
      ];
    } else if (cmd.includes('export')) {
      lines = [
        `$ ${cmd}`,
        `Exported Context Passport for "${targetCluster?.name ?? 'Workspace'}"`,
        `Verified items included: ${targetCluster?.selectedSourceIds.length ?? 0}`,
        `Saved to ./gsc-passport.md`,
      ];
    } else if (cmd.includes('pull')) {
      const clusterItems = targetCluster
        ? store.items.filter((i) => targetCluster.selectedSourceIds.includes(i.id))
        : store.items.slice(0, 3);
      lines = [
        `$ ${cmd}`,
        `Fetched ${clusterItems.length} curated items (${cli.outputFormat}):`,
        ...clusterItems.slice(0, 4).map((it) => `  - ${it.title}`),
      ];
    } else {
      lines = [
        `$ ${cmd}`,
        `Host: ${pairing.deviceName} (${pairing.hostPath})`,
        `Active Cluster: ${targetCluster?.name ?? 'All'} (${targetCluster?.itemIds.length ?? 0} items)`,
        `Mounted clients: ${enabledClients.length} · First-flight checks: ${gw.firstFlightReceipts.length}`,
      ];
    }
    setTerminalOutput(lines.join('\n'));
    onMutate('cli');
  };

  return (
    <div className="space-y-5">
      {/* Step 1: Reverse Pairing Handshake */}
      <section className="cf-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-[var(--cf-orange)] shrink-0" />
              <h3 className="text-[15.5px] font-semibold text-[var(--gsc-ink-primary)]">
                {L({
                  'zh-CN': '本地终端反向配对',
                  'zh-TW': '本地終端反向配對',
                  'en-US': 'Local Terminal Reverse Pairing',
                })}
              </h3>
            </div>
            <p className="text-[12.5px] text-[var(--gsc-ink-secondary)]">
              {L({
                'zh-CN': '不用手改环境变量。在终端运行这一行配对口令，浏览器会自动接收回执并探测本机工具。',
                'zh-TW': '不用手改環境變數。在終端執行這一行配對口令，瀏覽器會自動接收回執並探測本機工具。',
                'en-US': 'Skip manual env vars. Run this one-line handshake in your terminal to link your device and detect local tools.',
              })}
            </p>
          </div>

          <span
            className={`text-[12px] font-medium font-mono-tabular whitespace-nowrap shrink-0 ${
              pairing.status === 'paired'
                ? 'text-[var(--gsc-emerald)]'
                : 'text-[var(--gsc-ink-muted)]'
            }`}
          >
            {pairing.status === 'paired'
              ? L({ 'zh-CN': '已握手配对', 'zh-TW': '已握手配對', 'en-US': 'Paired' })
              : L({ 'zh-CN': '等待终端响应', 'zh-TW': '等待終端回應', 'en-US': 'Awaiting link' })}
          </span>
        </div>

        {/* One-line Pairing Command Well */}
        <div className="cf-panel cf-input-well flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5">
          <code className="font-mono-tabular text-[13px] text-[var(--gsc-ink-primary)] truncate">
            {pairCommand}
          </code>
          <div className="flex items-center gap-2 shrink-0">
            <ActionButton
              size="sm"
              variant="ghost"
              onClick={() => {
                gscActions.regenerateCliPairingCode();
                onMutate('cli');
              }}
              title={L({
                'zh-CN': '刷新配对码',
                'zh-TW': '刷新配對碼',
                'en-US': 'Refresh pairing code',
              })}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{L({ 'zh-CN': '换一个码', 'zh-TW': '換一個碼', 'en-US': 'New code' })}</span>
            </ActionButton>
            <ActionButton size="sm" variant="outline" onClick={handleCopyPairCmd}>
              {copiedPairCmd ? (
                <Check className="h-3.5 w-3.5 text-[var(--gsc-emerald)]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copiedPairCmd ? t.common.copied : t.common.copy}</span>
            </ActionButton>
          </div>
        </div>

        {/* Live Handshake Actions & Paired Host Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          {pairing.status === 'paired' ? (
            <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-[var(--gsc-ink-secondary)]">
              <Laptop className="h-4 w-4 text-[var(--cf-blue)] shrink-0" />
              <span className="font-medium text-[var(--gsc-ink-primary)]">
                {pairing.deviceName}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular text-[12px]">{pairing.hostPath}</span>
              {pairing.pairedAt && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[12px] text-[var(--gsc-ink-muted)]">
                    {formatRelativeTime(pairing.pairedAt, language)}
                  </span>
                </>
              )}
            </div>
          ) : (
            <span className="text-[12.5px] text-[var(--gsc-ink-muted)]">
              {L({
                'zh-CN': '在终端跑完命令，或直接点击右侧按钮连接本机 / 体验握手回执。',
                'zh-TW': '在終端跑完命令，或直接點擊右側按鈕連接本機 / 體驗握手回執。',
                'en-US': 'Run the command in your terminal, or test local daemon / simulated handshake.',
              })}
            </span>
          )}

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <ActionButton
              size="sm"
              variant="outline"
              disabled={probingLocal}
              onClick={() => handleTriggerHandshake('local_probe')}
            >
              <Wifi className="h-3.5 w-3.5" />
              <span>
                {probingLocal
                  ? L({ 'zh-CN': '探测中…', 'zh-TW': '探測中…', 'en-US': 'Probing…' })
                  : L({ 'zh-CN': '探测本机端口', 'zh-TW': '探測本機埠', 'en-US': 'Probe Localhost' })}
              </span>
            </ActionButton>

            {pairing.status === 'paired' ? (
              <ActionButton
                size="sm"
                variant="ghost"
                onClick={() => {
                  gscActions.disconnectCliDevice();
                  onMutate('cli');
                }}
              >
                <Unlink className="h-3.5 w-3.5" />
                <span>{L({ 'zh-CN': '断开配对', 'zh-TW': '斷開配對', 'en-US': 'Unlink' })}</span>
              </ActionButton>
            ) : (
              <ActionButton
                size="sm"
                variant="cf-primary"
                onClick={() => handleTriggerHandshake('simulate')}
              >
                <Check className="h-3.5 w-3.5" />
                <span>
                  {L({
                    'zh-CN': '完成握手演练',
                    'zh-TW': '完成握手演練',
                    'en-US': 'Complete Handshake',
                  })}
                </span>
              </ActionButton>
            )}
          </div>
        </div>

        {/* Tau Friendly Troubleshooting Tip if local probe is offline */}
        {probeFallbackTip && (
          <div className="gsc-stage-fade-up flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--gsc-tau-soft)]/70 px-3.5 py-2.5 text-[12.5px]">
            <div className="flex items-center gap-2.5 min-w-0">
              <TauSpirit size={20} />
              <span className="text-[var(--gsc-ink-primary)]">
                {L({
                  'zh-CN': 'Tau：暂未检测到 127.0.0.1:3840 后台守护进程。先在终端跑一次配对命令，或者直接用“完成握手演练”体验后续流程。',
                  'zh-TW': 'Tau：暫未檢測到 127.0.0.1:3840 後台守護行程。先在終端跑一次配對命令，或者直接用「完成握手演練」體驗後續流程。',
                  'en-US': 'Tau: Local daemon on 127.0.0.1:3840 is not running yet. Run the link command in terminal or test the simulated handshake.',
                })}
              </span>
            </div>
            <ActionButton
              size="sm"
              variant="outline"
              onClick={() => {
                setProbeFallbackTip(false);
                handleTriggerHandshake('simulate');
              }}
            >
              <span>{L({ 'zh-CN': '演练配对', 'zh-TW': '演練配對', 'en-US': 'Simulate Link' })}</span>
            </ActionButton>
          </div>
        )}
      </section>

      {/* Step 2: Local Environment Sniffer */}
      <section className="cf-card p-5 space-y-3.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="text-[15px] font-semibold text-[var(--gsc-ink-primary)]">
              {L({
                'zh-CN': '本机工具嗅探与一键挂载',
                'zh-TW': '本機工具嗅探與一鍵掛載',
                'en-US': 'Detected Local Tools',
              })}
            </h3>
            <p className="text-[12.5px] text-[var(--gsc-ink-secondary)]">
              {L({
                'zh-CN': '自动扫描本机已安装的 Agent 与笔记库配置路径，无需手动复制 JSON。',
                'zh-TW': '自動掃描本機已安裝的 Agent 與筆記庫配置路徑，無需手動複製 JSON。',
                'en-US': 'Automatically scans config paths on your machine so you can mount GSC in one click.',
              })}
            </p>
          </div>
          <span className="font-mono-tabular text-[12px] text-[var(--gsc-ink-muted)]">
            {gw.detectedClients.filter((c) => c.installed).length} / {gw.detectedClients.length}
          </span>
        </div>

        <div className="divide-y divide-[var(--gsc-border)]">
          {gw.detectedClients.map((client) => (
            <div
              key={client.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="h-9 w-9 rounded-lg border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/60 flex items-center justify-center shrink-0">
                  <ConnectSurfaceLogo id={client.target as ConnectSurfaceId} size={18} />
                </div>
                <div className="min-w-0">
                  <div className="text-[13.5px] font-medium text-[var(--gsc-ink-primary)] truncate">
                    {client.name}
                  </div>
                  <div className="text-[12px] font-mono-tabular text-[var(--gsc-ink-muted)] truncate">
                    {client.configPath}
                  </div>
                </div>
              </div>

              <ActionButton
                size="sm"
                variant={client.installed ? 'outline' : 'cf-primary'}
                onClick={() => handleInstallClient(client.id, client.name, client.installed)}
              >
                {client.installed ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[var(--gsc-emerald)]" />
                    <span>{L({ 'zh-CN': '已挂载', 'zh-TW': '已掛載', 'en-US': 'Mounted' })}</span>
                  </>
                ) : (
                  <span>
                    {L({
                      'zh-CN': '一键写入配置',
                      'zh-TW': '一鍵寫入配置',
                      'en-US': 'Mount Config',
                    })}
                  </span>
                )}
              </ActionButton>
            </div>
          ))}
        </div>
      </section>

      {/* Step 3: Local Directory <-> Cluster Scope Mapper */}
      <section className="cf-card p-5 space-y-3.5">
        <div className="space-y-0.5">
          <h3 className="text-[15px] font-semibold text-[var(--gsc-ink-primary)]">
            {L({
              'zh-CN': '本地目录与 Cluster 作用域映射',
              'zh-TW': '本地目錄與 Cluster 作用域映射',
              'en-US': 'Folder-to-Cluster Scope Mapping',
            })}
          </h3>
          <p className="text-[12.5px] text-[var(--gsc-ink-secondary)]">
            {L({
              'zh-CN': '绑定电脑目录后，你在该文件夹里唤醒终端或 Agent 时会自动切到对应 Cluster，不必再敲 --cluster。',
              'zh-TW': '綁定電腦目錄後，你在該資料夾裡喚醒終端或 Agent 時會自動切到對應 Cluster，不必再敲 --cluster。',
              'en-US': 'Bind a local directory so invoking CLI or an Agent there automatically scopes to the right Cluster.',
            })}
          </p>
        </div>

        <div className="divide-y divide-[var(--gsc-border)]">
          {gw.scopeMappings.map((map) => (
            <div
              key={map.id}
              className="flex flex-wrap items-center justify-between gap-3 py-2.5"
            >
              <label className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={map.enabled}
                  onChange={() => {
                    gscActions.toggleScopeMapping(map.id);
                    onMutate('scope');
                  }}
                  className="h-4 w-4 accent-[var(--cf-orange)] cursor-pointer shrink-0"
                />
                <span className="font-mono-tabular text-[12.5px] text-[var(--gsc-ink-primary)] truncate">
                  {map.localPath}
                </span>
                <span aria-hidden="true" className="text-[var(--gsc-ink-muted)] shrink-0">
                  ↔
                </span>
                <span className="text-[13px] font-medium text-[var(--cf-blue)] truncate">
                  {store.clusters.find((c) => c.id === map.clusterId)?.name ?? map.clusterId}
                </span>
              </label>

              <button
                type="button"
                onClick={() => {
                  gscActions.removeScopeMapping(map.id);
                  onMutate('scope');
                }}
                aria-label={L({
                  'zh-CN': '移除映射',
                  'zh-TW': '移除映射',
                  'en-US': 'Remove mapping',
                })}
                className="p-1.5 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-crimson)] cursor-pointer transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={handleAddScopeMapping} className="flex flex-wrap items-center gap-2 pt-1">
          <input
            type="text"
            value={newLocalPath}
            onChange={(e) => setNewLocalPath(e.target.value)}
            placeholder="~/projects/my-workspace"
            className="cf-input-well flex-1 min-w-[160px] h-9 px-3 rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12.5px] font-mono-tabular focus:outline-none focus:border-[var(--cf-orange)]"
          />
          <select
            value={newClusterId}
            onChange={(e) => setNewClusterId(e.target.value)}
            aria-label={L({
              'zh-CN': '选择映射 Cluster',
              'zh-TW': '選擇映射 Cluster',
              'en-US': 'Select target Cluster',
            })}
            className="cf-input-well h-9 px-2.5 rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12.5px] focus:outline-none focus:border-[var(--cf-orange)]"
          >
            {store.clusters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <ActionButton type="submit" size="sm" variant="outline">
            <FolderPlus className="h-3.5 w-3.5" />
            <span>{L({ 'zh-CN': '绑定目录', 'zh-TW': '綁定目錄', 'en-US': 'Bind Folder' })}</span>
          </ActionButton>
        </form>
      </section>

      {/* Collapsible CLI Options & Interactive Sandbox */}
      <div className="cf-card overflow-hidden">
        <button
          type="button"
          onClick={() => setShowSandbox((v) => !v)}
          className="w-full flex items-center justify-between gap-3 px-5 py-3.5 text-left hover:bg-[var(--gsc-surface-muted)]/40 transition-colors cursor-pointer"
        >
          <span className="text-[13.5px] font-medium text-[var(--gsc-ink-primary)]">
            {L({
              'zh-CN': 'CLI 参数偏好与命令试跑沙盒',
              'zh-TW': 'CLI 參數偏好與命令試跑沙盒',
              'en-US': 'CLI Preferences & Interactive Sandbox',
            })}
          </span>
          {showSandbox ? (
            <ChevronUp className="h-4 w-4 text-[var(--gsc-ink-muted)] shrink-0" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[var(--gsc-ink-muted)] shrink-0" />
          )}
        </button>

        {showSandbox && (
          <div className="px-5 pb-5 pt-2 space-y-4 border-t border-[var(--gsc-border-subtle)]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[12px] text-[var(--gsc-ink-muted)]">
                  {L({
                    'zh-CN': '默认输出格式',
                    'zh-TW': '預設輸出格式',
                    'en-US': 'Default Output Format',
                  })}
                </label>
                <SegmentedControl<CliGatewayConfig['outputFormat']>
                  size="sm"
                  tone="orange"
                  ariaLabel="CLI format"
                  value={cli.outputFormat}
                  onChange={(fmt) => {
                    gscActions.updateCliConfig({ outputFormat: fmt });
                    onMutate('cli');
                  }}
                  options={[
                    { id: 'json', label: 'JSON' },
                    { id: 'markdown', label: 'Markdown' },
                    { id: 'table', label: 'Table' },
                  ]}
                />
              </div>

              <label className="flex items-center justify-between gap-3 rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/45 px-3 py-2 cursor-pointer self-end h-9">
                <span className="text-[12px] font-medium text-[var(--gsc-ink-primary)] truncate">
                  {L({
                    'zh-CN': '写入前先生成待确认更新',
                    'zh-TW': '寫入前先生成待確認更新',
                    'en-US': 'Confirm before writing changes',
                  })}
                </span>
                <input
                  type="checkbox"
                  checked={cli.requireConfirmOnWrite}
                  onChange={() => {
                    gscActions.updateCliConfig({
                      requireConfirmOnWrite: !cli.requireConfirmOnWrite,
                    });
                    onMutate('scope');
                  }}
                  className="h-4 w-4 accent-[var(--cf-orange)] cursor-pointer shrink-0"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {presetCommands.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => executeDryRun(preset.cmd)}
                  className="rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/55 px-2.5 py-1.5 text-[12px] font-medium text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border-strong)] hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-colors whitespace-nowrap"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                executeDryRun(commandInput);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={commandInput}
                onChange={(e) => setCommandInput(e.target.value)}
                className="cf-input-well flex-1 h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12.5px] font-mono-tabular focus:outline-none focus:border-[var(--cf-orange)]"
              />
              <ActionButton type="submit" size="sm" variant="cf-primary">
                <Play className="h-3.5 w-3.5" />
                <span>{L({ 'zh-CN': '试跑', 'zh-TW': '試跑', 'en-US': 'Run' })}</span>
              </ActionButton>
            </form>

            <pre className="cf-panel cf-input-well overflow-x-auto p-3.5 text-[12px] font-mono-tabular text-[var(--gsc-ink-secondary)] whitespace-pre-wrap leading-relaxed">
              {terminalOutput}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
};
