import React from 'react';
import { pickLang, useI18n } from '../../i18n/locale';
import { useGscStore } from '../../store/store';
import { formatRelativeTime } from '../../utils/time';

interface ConnectLiveBoundaryNoteProps {
  pulseKey: number;
  lastUpdatedArea: 'cli' | 'agent' | 'scope' | 'first_flight' | 'extension' | 'sources' | null;
}

export const ConnectLiveBoundaryNote: React.FC<ConnectLiveBoundaryNoteProps> = ({
  pulseKey,
  lastUpdatedArea,
}) => {
  const store = useGscStore();
  const { language } = useI18n();
  const L = (map: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, map);

  const gw = store.integrationsGateway;
  const ext = store.extensionGateway;
  const { pairingSession, detectedClients, scopeMappings, agentRuleConfig, firstFlightReceipts } =
    gw;

  const installedClients = detectedClients.filter((c) => c.installed);
  const activeMappings = scopeMappings.filter((m) => m.enabled);
  const scopedClusters = store.clusters.filter((c) =>
    agentRuleConfig.scopedClusterIds.includes(c.id)
  );
  const latestReceipt = firstFlightReceipts[0];

  const surfaceNames: string[] = [];
  if (pairingSession.status === 'paired') {
    surfaceNames.push(
      L({
        'zh-CN': '本机终端 CLI',
        'zh-TW': '本機終端 CLI',
        'en-US': 'Local CLI',
      })
    );
  }
  installedClients.forEach((c) => {
    if (!surfaceNames.includes(c.name)) surfaceNames.push(c.name);
  });
  if (ext.connectionStatus === 'connected') {
    surfaceNames.push(
      L({
        'zh-CN': '浏览器扩展',
        'zh-TW': '瀏覽器擴充',
        'en-US': 'Browser Extension',
      })
    );
  }

  const writePolicyNote =
    agentRuleConfig.writePolicy === 'read_only'
      ? L({
          'zh-CN': '外部工具当前仅允许检索与读取已整理内容，无法写入新改动。',
          'zh-TW': '外部工具當前僅允許檢索與讀取已整理內容，無法寫入新改動。',
          'en-US': 'Connected tools are strictly read-only over curated context and cannot write new changes.',
        })
      : gw.cli.requireConfirmOnWrite
      ? L({
          'zh-CN': '所有外部工具产生的新结论，都会先暂存为待确认更新，必须经你点头后才会写入正式库。',
          'zh-TW': '所有外部工具產生的新結論，都會先暫存為待確認更新，必須經你點頭後才會寫入正式庫。',
          'en-US': 'New findings from external tools queue as pending updates and wait for your confirmation before entering canonical context.',
        })
      : L({
          'zh-CN': '写入保护处于宽松模式，本地 CLI 与受信任端点可直接提交草稿。',
          'zh-TW': '寫入保護處於寬鬆模式，本地 CLI 與受信任端點可直接提交草稿。',
          'en-US': 'Write protection is relaxed; trusted local endpoints can stage drafts directly.',
        });

  const surfaceLabel = (surface: string) => {
    if (surface === 'claude_code') return 'Claude Code';
    if (surface === 'cursor') return 'Cursor IDE';
    if (surface === 'codex') return 'OpenAI Codex';
    if (surface === 'cli') {
      return L({ 'zh-CN': '本机终端 CLI', 'zh-TW': '本機終端 CLI', 'en-US': 'Local CLI' });
    }
    return L({ 'zh-CN': '浏览器扩展', 'zh-TW': '瀏覽器擴充', 'en-US': 'Extension' });
  };

  return (
    <aside
      aria-label={L({
        'zh-CN': '当前连接边界笔记',
        'zh-TW': '當前連接邊界筆記',
        'en-US': 'Live Connection Boundary Note',
      })}
      className="gsc-nlm-sheet w-full min-h-[460px] p-7 sm:p-8 flex flex-col justify-between text-[var(--gsc-ink-primary)] select-text"
    >
      {pulseKey > 0 && (
        <span key={pulseKey} aria-hidden="true" className="gsc-nlm-write-sweep" />
      )}

      <div className="relative z-10">
        {/* Quiet NotebookLM-style Document Header */}
        <header className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="text-[19px] sm:text-[21px] font-semibold tracking-tight text-[var(--gsc-ink-primary)]">
            {L({
              'zh-CN': '当前连接与权限笔记',
              'zh-TW': '當前連接與權限筆記',
              'en-US': 'Active Access & Boundary Note',
            })}
          </h2>
          <span className="text-[12px] text-[var(--gsc-ink-muted)]">
            {pairingSession.status === 'paired'
              ? L({
                  'zh-CN': `${pairingSession.deviceName} 已配对`,
                  'zh-TW': `${pairingSession.deviceName} 已配對`,
                  'en-US': `${pairingSession.deviceName} paired`,
                })
              : L({
                  'zh-CN': '等待本机设备配对',
                  'zh-TW': '等待本機設備配對',
                  'en-US': 'Awaiting local device link',
                })}
          </span>
        </header>

        {/* Unpartitioned Flowing Prose */}
        <div className="mt-5 space-y-4 text-[14px] leading-[1.8] text-[var(--gsc-ink-primary)]">
          <p
            className={
              (lastUpdatedArea === 'cli' || lastUpdatedArea === 'agent' || lastUpdatedArea === 'extension') &&
              pulseKey > 0
                ? 'gsc-nlm-ink-highlight'
                : undefined
            }
          >
            {surfaceNames.length === 0 ? (
              <span className="text-[var(--gsc-ink-secondary)]">
                {L({
                  'zh-CN': '目前还没有任何外部工具连入你的工作台。在左侧点亮 CLI 或任意 Agent 后，这里会记下它能访问的边界。',
                  'zh-TW': '目前還沒有任何外部工具連入你的工作台。在左側點亮 CLI 或任意 Agent 後，這裡會記下它能訪問的邊界。',
                  'en-US': 'No external tools are linked yet. Connect your local CLI or an Agent on the left to record its exact context boundaries here.',
                })}
              </span>
            ) : (
              <>
                <span>
                  {L({
                    'zh-CN': '现在可以调用你上下文的工具包括 ',
                    'zh-TW': '現在可以調用你上下文的工具包括 ',
                    'en-US': 'Your context is currently reachable from ',
                  })}
                </span>
                {surfaceNames.map((name, idx) => (
                  <React.Fragment key={name}>
                    <span className="gsc-profile-line-enter font-semibold text-[var(--cf-blue)] underline decoration-[var(--cf-blue)]/30 decoration-1 underline-offset-4">
                      {name}
                    </span>
                    {idx < surfaceNames.length - 1 && (
                      <span className="text-[var(--gsc-ink-muted)]">
                        {L({ 'zh-CN': '、', 'zh-TW': '、', 'en-US': ', ' })}
                      </span>
                    )}
                  </React.Fragment>
                ))}
                <span>
                  {L({
                    'zh-CN': '。',
                    'zh-TW': '。',
                    'en-US': '.',
                  })}
                </span>
              </>
            )}
          </p>

          {/* Scoped Clusters & Folder Mappings */}
          <p
            className={
              lastUpdatedArea === 'scope' && pulseKey > 0
                ? 'gsc-nlm-ink-highlight'
                : undefined
            }
          >
            {scopedClusters.length > 0 ? (
              <>
                <span>
                  {L({
                    'zh-CN': '开放检索的专题范围为 ',
                    'zh-TW': '開放檢索的專題範圍為 ',
                    'en-US': 'Scoped Clusters open for retrieval: ',
                  })}
                </span>
                {scopedClusters.map((cluster, idx) => (
                  <React.Fragment key={cluster.id}>
                    <span className="font-medium text-[var(--gsc-ink-primary)] underline decoration-[var(--cf-orange)]/40 decoration-1 underline-offset-4">
                      「{cluster.name}」
                    </span>
                    {idx < scopedClusters.length - 1 && (
                      <span className="text-[var(--gsc-ink-muted)]">
                        {L({ 'zh-CN': '、', 'zh-TW': '、', 'en-US': ', ' })}
                      </span>
                    )}
                  </React.Fragment>
                ))}
                <span>
                  {agentRuleConfig.includePersonalModel
                    ? L({
                        'zh-CN': '，并附带你的核心个人偏好摘要。',
                        'zh-TW': '，並附帶你的核心個人偏好摘要。',
                        'en-US': ', along with your personal context preferences.',
                      })
                    : L({
                        'zh-CN': '，暂不包含个人偏好摘要。',
                        'zh-TW': '，暫不包含個人偏好摘要。',
                        'en-US': ', without sharing personal profile preferences.',
                      })}
                </span>
              </>
            ) : (
              <span className="text-[var(--gsc-ink-secondary)]">
                {L({
                  'zh-CN': '尚未勾选对外开放的 Cluster 范围，外部工具暂时只会看到公开工作台简介。',
                  'zh-TW': '尚未勾選對外開放的 Cluster 範圍，外部工具暫時只會看到公開工作台簡介。',
                  'en-US': 'No Clusters are scoped for external reads yet.',
                })}
              </span>
            )}
          </p>

          {/* Local Directory Mappings written as clean lines */}
          {activeMappings.length > 0 && (
            <ul className="space-y-2 pt-0.5 text-[13.5px]">
              {activeMappings.map((map) => {
                const targetCluster = store.clusters.find((c) => c.id === map.clusterId);
                return (
                  <li key={map.id} className="gsc-profile-line-enter relative pl-4">
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-[9px] h-1.5 w-1.5 rounded-full bg-[var(--cf-orange)]/80"
                    />
                    <span className="font-mono-tabular text-[12.5px] text-[var(--cf-blue)]">
                      {map.localPath}
                    </span>
                    <span className="mx-1.5 text-[var(--gsc-ink-muted)]">↔</span>
                    <span className="font-medium text-[var(--gsc-ink-primary)]">
                      {targetCluster?.name ?? map.clusterId}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Writeback Guardrail Note */}
          <p className="text-[13.5px] text-[var(--gsc-ink-secondary)]">{writePolicyNote}</p>

          {/* Latest First-Flight Verification Receipt */}
          {latestReceipt && (
            <div
              key={latestReceipt.id}
              className={`pt-1 text-[13.5px] ${
                lastUpdatedArea === 'first_flight' && pulseKey > 0
                  ? 'gsc-nlm-ink-highlight'
                  : ''
              }`}
            >
              <p className="text-[var(--gsc-ink-primary)]">
                <span className="font-semibold text-[var(--gsc-emerald)]">
                  {L({
                    'zh-CN': '最近一次读取回执：',
                    'zh-TW': '最近一次讀取回執：',
                    'en-US': 'Latest read receipt: ',
                  })}
                </span>
                <span>
                  {surfaceLabel(latestReceipt.surface)}{' '}
                  {L({
                    'zh-CN': `查询「${latestReceipt.query}」，命中 `,
                    'zh-TW': `查詢「${latestReceipt.query}」，命中 `,
                    'en-US': `queried "${latestReceipt.query}" and retrieved `,
                  })}
                  <span className="font-mono-tabular font-medium">
                    {latestReceipt.matchedItemTitles.length}
                  </span>{' '}
                  {L({
                    'zh-CN': '份已整理材料',
                    'zh-TW': '份已整理材料',
                    'en-US': 'curated items',
                  })}
                  <span className="text-[var(--gsc-ink-muted)] font-mono-tabular ml-1.5 text-[12px]">
                    ({latestReceipt.latencyMs}ms · {formatRelativeTime(latestReceipt.verifiedAt, language)})
                  </span>
                </span>
              </p>
              <p className="mt-1 text-[12.5px] text-[var(--gsc-ink-secondary)]">
                {latestReceipt.matchedItemTitles.join(' · ')}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Quiet Unboxed Footer */}
      <footer className="relative z-10 mt-auto pt-7 flex flex-wrap items-baseline justify-between gap-3 text-[12px] text-[var(--gsc-ink-muted)] font-mono-tabular">
        <span>
          {L({
            'zh-CN': `${installedClients.length} 个客户端已挂载 · ${activeMappings.length} 条目录映射`,
            'zh-TW': `${installedClients.length} 個客戶端已掛載 · ${activeMappings.length} 條目錄映射`,
            'en-US': `${installedClients.length} clients linked · ${activeMappings.length} folder maps`,
          })}
        </span>
        <span>
          {L({
            'zh-CN': `规则文件：${agentRuleConfig.targetFile}`,
            'zh-TW': `規則檔案：${agentRuleConfig.targetFile}`,
            'en-US': `Rules: ${agentRuleConfig.targetFile}`,
          })}
        </span>
      </footer>
    </aside>
  );
};
