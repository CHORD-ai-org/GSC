import React, { useMemo, useState } from 'react';
import { Check, Copy, Play, Terminal } from 'lucide-react';
import { ActionButton, emitTactileToast, SegmentedControl } from '../ui/Primitives';
import { pickLang, useI18n, type AppLanguage } from '../../i18n/locale';
import { gscActions, useGscStore } from '../../store/store';
import type { CliGatewayConfig } from '../../types/gsc';
import { formatRelativeTime } from '../../utils/time';

function getInstallSnippets(language: AppLanguage) {
  return [
    { id: 'npm', label: 'npm / npx', cmd: 'npm install -g @gsc/cli' },
    { id: 'brew', label: 'Homebrew', cmd: 'brew install ceaserzhao/tap/gsc' },
    {
      id: 'curl',
      label: pickLang(language, {
        'zh-CN': 'Shell 脚本',
        'zh-TW': 'Shell 腳本',
        'en-US': 'Shell Script',
      }),
      cmd: 'curl -fsSL https://get.gsc.local/install.sh | sh',
    },
  ] as const;
}

export const CliGatewayPanel: React.FC = () => {
  const store = useGscStore();
  const { language, t } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, m);
  const cli = store.integrationsGateway.cli;
  const installSnippets = useMemo(() => getInstallSnippets(language), [language]);

  const [installMethod, setInstallMethod] = useState<'npm' | 'brew' | 'curl'>('npm');
  const [copiedInstall, setCopiedInstall] = useState(false);
  const [commandInput, setCommandInput] = useState(
    cli.lastRunCommand || `gsc status --cluster ${cli.defaultClusterId}`
  );
  const [terminalOutput, setTerminalOutput] = useState<string>(() =>
    [
      `$ ${cli.lastRunCommand || `gsc status --cluster ${cli.defaultClusterId}`}`,
      `GSC CLI (${cli.version}) · Local Context Ready`,
      `Active Cluster: ${store.clusters.find((c) => c.id === cli.defaultClusterId)?.name ?? cli.defaultClusterId}`,
      `Pending Proposals: ${store.proposals.filter((p) => p.status === 'pending').length}`,
    ].join('\n')
  );

  const installCmd = useMemo(
    () => installSnippets.find((s) => s.id === installMethod)?.cmd ?? installSnippets[0].cmd,
    [installMethod, installSnippets]
  );

  const presetCommands = useMemo(
    () => [
      {
        label: pickLang(language, {
          'zh-CN': '查看工作台状态',
          'zh-TW': '查看工作台狀態',
          'en-US': 'Check workspace status',
        }),
        cmd: `gsc status --cluster ${cli.defaultClusterId}`,
      },
      {
        label: pickLang(language, {
          'zh-CN': '拉取已勾选材料索引',
          'zh-TW': '拉取已勾選材料索引',
          'en-US': 'Pull checked materials',
        }),
        cmd: `gsc pull --cluster ${cli.defaultClusterId} --format ${cli.outputFormat}`,
      },
      {
        label: pickLang(language, {
          'zh-CN': '提交待裁决提案',
          'zh-TW': '提交待裁決提案',
          'en-US': 'Submit pending proposal',
        }),
        cmd: `gsc propose --cluster ${cli.defaultClusterId} --title "Supplement engineering evidence"`,
      },
      {
        label: pickLang(language, {
          'zh-CN': '导出 Context Passport',
          'zh-TW': '匯出 Context Passport',
          'en-US': 'Export Context Passport',
        }),
        cmd: `gsc export --passport --cluster ${cli.defaultClusterId}`,
      },
      {
        label: pickLang(language, {
          'zh-CN': '检查 MCP 与本地端口',
          'zh-TW': '檢查 MCP 與本地埠',
          'en-US': 'Check MCP & local ports',
        }),
        cmd: 'gsc doctor --check-mcp',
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
    const pendingCount = store.proposals.filter((p) => p.status === 'pending').length;
    const enabledMcp = store.integrationsGateway.mcpServers.filter((s) => s.enabled).length;

    let lines: string[] = [];
    if (cmd.includes('doctor')) {
      lines = [
        `$ ${cmd}`,
        `[ok] ${cli.version} found at ${cli.binaryPath}`,
        `[ok] Extension Gateway: ${store.extensionGateway.connectionStatus}`,
        `[ok] Active MCP Endpoints: ${enabledMcp} / ${store.integrationsGateway.mcpServers.length}`,
        `[ok] Proposal State Lock: ${cli.requireConfirmOnWrite ? 'ENABLED (confirmation required)' : 'RELAXED'}`,
      ];
    } else if (cmd.includes('export')) {
      lines = [
        `$ ${cmd}`,
        `Generated portable Context Passport for ${targetCluster?.name ?? 'All Clusters'}`,
        `Included materials: ${targetCluster?.selectedSourceIds.length ?? 0} verified sources`,
        `Excluded unverified proposals: ${pendingCount} pending`,
        `Output saved to ./gsc-passport.md`,
      ];
    } else if (cmd.includes('propose')) {
      lines = [
        `$ ${cmd}`,
        `Target Cluster: ${targetCluster?.name ?? cli.defaultClusterId}`,
        `Safety Gate: ${cli.requireConfirmOnWrite ? 'Queued as PENDING proposal (requires UI verdict)' : 'Draft created'}`,
        `Proposal ID: prop_cli_${Math.random().toString(16).slice(2, 6)}`,
      ];
    } else if (cmd.includes('pull')) {
      const clusterItems = targetCluster
        ? store.items.filter((i) => targetCluster.selectedSourceIds.includes(i.id))
        : store.items.slice(0, 3);
      lines = [
        `$ ${cmd}`,
        `Fetched ${clusterItems.length} verified materials (${cli.outputFormat}):`,
        ...clusterItems.slice(0, 4).map((it) => `  - [${it.id}] ${it.title}`),
      ];
    } else {
      lines = [
        `$ ${cmd}`,
        `Workspace: ${store.extensionGateway.boundAccount.workspaceName}`,
        `Default Cluster: ${targetCluster?.name ?? 'All'} (${targetCluster?.itemIds.length ?? 0} items)`,
        `Pending Proposals: ${pendingCount} · Personal Model Nodes: ${store.canvasFragments.length}`,
      ];
    }

    setTerminalOutput(lines.join('\n'));
    emitTactileToast(
      L({
        'zh-CN': '已执行 CLI 命令演示',
        'zh-TW': '已執行 CLI 命令演示',
        'en-US': 'Executed CLI dry-run',
      }),
      'success'
    );
  };

  const handleCopyInstall = async () => {
    try {
      await navigator.clipboard.writeText(installCmd);
      setCopiedInstall(true);
      window.setTimeout(() => setCopiedInstall(false), 1600);
      emitTactileToast(
        L({
          'zh-CN': '已复制 CLI 安装命令',
          'zh-TW': '已複製 CLI 安裝命令',
          'en-US': 'Copied CLI install command',
        }),
        'success'
      );
    } catch {
      emitTactileToast(
        L({
          'zh-CN': '复制失败，请手动复制',
          'zh-TW': '複製失敗，請手動複製',
          'en-US': 'Copy failed; please copy manually',
        }),
        'info'
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* CLI Overview & Installation */}
      <section className="cf-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-[var(--cf-orange)] shrink-0" strokeWidth={1.8} />
              <h2 className="text-[16px] font-semibold text-[var(--gsc-ink-primary)]">
                {L({
                  'zh-CN': 'GSC CLI 命令行工具管理',
                  'zh-TW': 'GSC CLI 命令列工具管理',
                  'en-US': 'GSC CLI Tooling',
                })}
              </h2>
            </div>
            <p className="text-[12.5px] text-[var(--gsc-ink-secondary)] tabular-nums">
              {L({
                'zh-CN': `版本 ${cli.version} · 二进制路径 ${cli.binaryPath}`,
                'zh-TW': `版本 ${cli.version} · 二進位路徑 ${cli.binaryPath}`,
                'en-US': `Version ${cli.version} · Binary ${cli.binaryPath}`,
              })}
              {cli.lastRunAt
                ? ` · ${L({
                    'zh-CN': '最近执行 ',
                    'zh-TW': '最近執行 ',
                    'en-US': 'Last run ',
                  })}${formatRelativeTime(cli.lastRunAt, language)}`
                : ''}
            </p>
          </div>

          <SegmentedControl<'npm' | 'brew' | 'curl'>
            size="xs"
            tone="orange"
            ariaLabel={L({
              'zh-CN': 'CLI 安装方式',
              'zh-TW': 'CLI 安裝方式',
              'en-US': 'CLI install method',
            })}
            value={installMethod}
            onChange={setInstallMethod}
            options={[
              { id: 'npm', label: 'npm' },
              { id: 'brew', label: 'Homebrew' },
              { id: 'curl', label: 'Shell' },
            ]}
          />
        </div>

        <div className="cf-panel cf-input-well flex items-center justify-between gap-3 px-3.5 py-2.5">
          <code className="font-mono-tabular text-[12.5px] text-[var(--gsc-ink-primary)] truncate">
            {installCmd}
          </code>
          <ActionButton size="sm" variant="outline" onClick={handleCopyInstall}>
            {copiedInstall ? (
              <Check className="h-3.5 w-3.5 text-[var(--cf-orange)]" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copiedInstall ? t.common.copied : t.common.copy}</span>
          </ActionButton>
        </div>
      </section>

      {/* Default CLI Preferences */}
      <section className="cf-card p-5 space-y-4">
        <h3 className="text-[15px] font-semibold text-[var(--gsc-ink-primary)]">
          {L({
            'zh-CN': '默认执行环境与写入护栏',
            'zh-TW': '預設執行環境與寫入護欄',
            'en-US': 'Default Environment & Write Guardrails',
          })}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label className="text-[12px] text-[var(--gsc-ink-muted)]">
              {L({
                'zh-CN': '默认目标 Cluster',
                'zh-TW': '預設目標 Cluster',
                'en-US': 'Default Target Cluster',
              })}
            </label>
            <select
              value={cli.defaultClusterId}
              onChange={(e) =>
                gscActions.updateCliConfig({ defaultClusterId: e.target.value })
              }
              className="cf-input-well w-full h-9 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12.5px] focus:outline-none focus:border-[var(--cf-orange)]"
            >
              {store.clusters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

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
              ariaLabel={L({
                'zh-CN': 'CLI 输出格式',
                'zh-TW': 'CLI 輸出格式',
                'en-US': 'CLI output format',
              })}
              value={cli.outputFormat}
              onChange={(fmt) => gscActions.updateCliConfig({ outputFormat: fmt })}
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
                'zh-CN': '写入操作强制生成待裁决提案',
                'zh-TW': '寫入操作強制生成待裁決提案',
                'en-US': 'Force writes into pending proposals',
              })}
            </span>
            <input
              type="checkbox"
              checked={cli.requireConfirmOnWrite}
              onChange={() =>
                gscActions.updateCliConfig({
                  requireConfirmOnWrite: !cli.requireConfirmOnWrite,
                })
              }
              className="h-4 w-4 accent-[var(--cf-orange)] cursor-pointer shrink-0"
            />
          </label>
        </div>
      </section>

      {/* Interactive CLI Command Builder & Simulator */}
      <section className="cf-card p-5 space-y-4">
        <div className="space-y-1">
          <h3 className="text-[15px] font-semibold text-[var(--gsc-ink-primary)]">
            {L({
              'zh-CN': '命令构建与在线试跑',
              'zh-TW': '命令建構與線上試跑',
              'en-US': 'Command Builder & Dry-Run Simulator',
            })}
          </h3>
          <p className="text-[12px] text-[var(--gsc-ink-muted)]">
            {L({
              'zh-CN': '选择常用子命令或自定义参数，即时核对当前工作区输出结构。',
              'zh-TW': '選擇常用子命令或自訂參數，即時核對當前工作區輸出結構。',
              'en-US': 'Pick common subcommands or customize arguments to preview workspace output.',
            })}
          </p>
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
            <Play className="h-3.5 w-3.5" strokeWidth={1.8} />
            <span>
              {L({
                'zh-CN': '模拟执行',
                'zh-TW': '模擬執行',
                'en-US': 'Simulate Run',
              })}
            </span>
          </ActionButton>
        </form>

        <pre className="cf-panel cf-input-well overflow-x-auto p-4 text-[12px] font-mono-tabular text-[var(--gsc-ink-secondary)] whitespace-pre-wrap leading-relaxed">
          {terminalOutput}
        </pre>
      </section>
    </div>
  );
};
