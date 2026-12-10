import React from 'react';
import docsArtwork from '../assets/images/docs_governance_arch_1796205014124.jpg';
import { GSCLogo, GammaSpirit, TauSpirit } from '../components/brand/BrandAssets';
import { CfCornerTicks, CfFramedArtwork } from '../components/brand/CloudflareArt';
import { ActionButton, inertialScrollIntoView } from '../components/ui/Primitives';
import { pickLang, useI18n } from '../i18n/locale';
import { navigate } from '../router';
import { useGscStore } from '../store/store';
import { formatLocalizedNumber } from '../utils/time';

interface DocsPageProps {
  embedded?: boolean;
}

export const DocsPage: React.FC<DocsPageProps> = ({ embedded = false }) => {
  const store = useGscStore();
  const { language } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, m);
  const pendingCount = store.proposals.filter((p) => p.status === 'pending').length;

  const probeLabel =
    store.settings.probeStatus === 'verified'
      ? L({ 'zh-CN': '已验证', 'zh-TW': '已驗證', 'en-US': 'Verified' })
      : store.settings.probeStatus === 'probing'
      ? L({ 'zh-CN': '探测中', 'zh-TW': '探測中', 'en-US': 'Probing' })
      : store.settings.probeStatus === 'failed'
      ? L({ 'zh-CN': '连接受阻', 'zh-TW': '連接受阻', 'en-US': 'Blocked' })
      : L({ 'zh-CN': '已配置未探测', 'zh-TW': '已配置未探測', 'en-US': 'Configured' });

  const jumpTo = (id: string) => {
    const el = document.getElementById(id);
    inertialScrollIntoView(el, 24);
  };

  return (
    <article
      className={`${
        embedded ? 'space-y-6' : 'gsc-page-enter max-w-[780px] space-y-8 pb-12'
      }`}
    >
      <header
        className={`space-y-4 pb-5 border-b border-[var(--gsc-border)] ${
          embedded ? 'cf-card p-6' : ''
        }`}
      >
        <GSCLogo height={22} />
        <h2 className={embedded ? 'text-[20px] font-semibold tracking-tight' : 'text-[28px] font-semibold tracking-tight'}>
          {L({
            'zh-CN': 'Global Shared Context（GSC）产品与接口自述',
            'zh-TW': 'Global Shared Context（GSC）產品與介面自述',
            'en-US': 'Global Shared Context (GSC) Product & Contract Reference',
          })}
        </h2>
        <p className="text-[13.5px] text-[var(--gsc-ink-secondary)]">
          {L({
            'zh-CN': '本文档同时面向人类协作者与协作 Agent，阐明工作台的数据契约与核心裁决边界。',
            'zh-TW': '本文檔同時面向人類協作者與協作 Agent，闡明工作台的資料契約與核心裁決邊界。',
            'en-US': 'Written for both human collaborators and partner Agents, this reference defines the workspace data contract and adjudication boundary.',
          })}
        </p>

        {/* 实时工作台契约摘要 */}
        <div className="cf-panel relative px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-[12px]">
          <CfCornerTicks />
          <div className="flex flex-wrap items-center gap-3 text-[var(--gsc-ink-secondary)] tabular-nums">
            <span>
              {L({
                'zh-CN': '当前引擎：',
                'zh-TW': '當前引擎：',
                'en-US': 'Engine: ',
              })}
              <strong className="text-[var(--gsc-ink-primary)] font-medium">{store.settings.provider}</strong> · {store.settings.modelName}（{probeLabel}）
            </span>
            <span className="text-[var(--gsc-border)]" aria-hidden="true">|</span>
            <span>Cluster {formatLocalizedNumber(store.clusters.length, language)}</span>
            <span>
              {L({
                'zh-CN': `条目 ${formatLocalizedNumber(store.items.length, language)}`,
                'zh-TW': `條目 ${formatLocalizedNumber(store.items.length, language)}`,
                'en-US': `Items ${formatLocalizedNumber(store.items.length, language)}`,
              })}
            </span>
            <span className={pendingCount > 0 ? 'text-[var(--gsc-tau)] font-medium' : ''}>
              {L({
                'zh-CN': `待裁决提案 ${formatLocalizedNumber(pendingCount, language)}`,
                'zh-TW': `待裁決提案 ${formatLocalizedNumber(pendingCount, language)}`,
                'en-US': `Pending proposals ${formatLocalizedNumber(pendingCount, language)}`,
              })}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'doc-sec-1', label: L({ 'zh-CN': '1. 定义', 'zh-TW': '1. 定義', 'en-US': '1. Definition' }) },
              { id: 'doc-sec-2', label: L({ 'zh-CN': '2. 工作流', 'zh-TW': '2. 工作流', 'en-US': '2. Workflow' }) },
              { id: 'doc-sec-3', label: L({ 'zh-CN': '3. 接口契约', 'zh-TW': '3. 介面契約', 'en-US': '3. Contract' }) },
              { id: 'doc-sec-4', label: L({ 'zh-CN': '4. 伴灵分工', 'zh-TW': '4. 伴靈分工', 'en-US': '4. Companions' }) },
            ].map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => jumpTo(sec.id)}
                className="cf-keycap px-2 py-1 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] shadow-[var(--shadow-btn-secondary)] text-[11px] text-[var(--cf-blue)] hover:border-[var(--cf-blue)] transition-all duration-75 cursor-pointer whitespace-nowrap"
              >
                {sec.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <CfFramedArtwork
        src={docsArtwork}
        alt={L({
          'zh-CN': 'GSC 上下文边界与事实棱镜剖面图',
          'zh-TW': 'GSC 上下文邊界與事實稜鏡剖面圖',
          'en-US': 'GSC context boundary and provenance diagram',
        })}
        caption="BOUNDARY CALIBRATION · PROPOSALS STAGED UNTIL CONFIRMED"
        fallbackVariant="adjudication"
        className="aspect-[16/9] max-h-[260px] w-full"
      />

      <section id="doc-sec-1" className="cf-card p-5 space-y-2 scroll-mt-6">
        <h3 className="text-[15.5px] font-semibold">
          {L({
            'zh-CN': '1. 这是什么',
            'zh-TW': '1. 這是什麼',
            'en-US': '1. What this is',
          })}
        </h3>
        <p className="text-[13.5px] text-[var(--gsc-ink-secondary)] leading-relaxed">
          {L({
            'zh-CN': 'GSC 将散落在文档、会议对话与表格中的原始材料，组织为“可执行的 Cluster 上下文”。它不同于自动摘要型聊天机器人——任何自动整理出的内容，在未经你显式确认之前，都会先停留在“待确认”隔离区。',
            'zh-TW': 'GSC 將散落在文件、會議對話與表格中的原始材料，組織為「可執行的 Cluster 上下文」。它不同於自動摘要型聊天機器人——任何自動整理出的內容，在未經你顯式確認之前，都會先停留在「待確認」隔離區。',
            'en-US': 'GSC organizes raw documents, transcripts, and tables into executable Cluster contexts. Unlike auto-summarizing chatbots, any generated suggestion stays isolated in a pending state until you confirm it.',
          })}
        </p>
      </section>

      <section id="doc-sec-2" className="cf-card p-5 space-y-3 scroll-mt-6">
        <h3 className="text-[15.5px] font-semibold">
          {L({
            'zh-CN': '2. 怎么用（核心工作流）',
            'zh-TW': '2. 怎麼用（核心工作流）',
            'en-US': '2. Core workflow',
          })}
        </h3>
        <ol className="list-decimal pl-5 space-y-2 text-[13.5px] text-[var(--gsc-ink-secondary)] leading-relaxed">
          <li>
            <strong className="text-[var(--gsc-ink-primary)] font-medium">
              {L({
                'zh-CN': '划定上下文边界：',
                'zh-TW': '劃定上下文邊界：',
                'en-US': 'Define the context boundary: ',
              })}
            </strong>
            {L({
              'zh-CN': '进入任一「Cluster」三栏详情，左侧勾选框即决定本次推理与对话允许使用哪些材料；勾选一旦改变，中间理解区会提示“上下文已变更”。',
              'zh-TW': '進入任一「Cluster」三欄詳情，左側勾選框即決定本次推理與對話允許使用哪些材料；勾選一旦改變，中間理解區會提示「上下文已變更」。',
              'en-US': 'Open any Cluster workspace and check the materials allowed for reasoning and chat; changing selections immediately flags the understanding pane with a context-changed notice.',
            })}
          </li>
          <li>
            <strong className="text-[var(--gsc-ink-primary)] font-medium">
              {L({
                'zh-CN': '用能力问题检验准备度：',
                'zh-TW': '用能力問題檢驗準備度：',
                'en-US': 'Verify readiness with competency questions: ',
              })}
            </strong>
            {L({
              'zh-CN': '每个 Cluster 围绕 3 条核心能力问题（信息 / 轨迹 / 立场）展开。点开问题可随时挂载或撤下支撑材料，覆盖率实时变化。',
              'zh-TW': '每個 Cluster 圍繞 3 條核心能力問題（資訊 / 軌跡 / 立場）展開。點開問題可隨時掛載或撤下支撐材料，覆蓋率即時變化。',
              'en-US': 'Each Cluster tracks 3 core competency questions (Info / Trajectory / Stance). Attach or detach supporting materials at any time to update coverage live.',
            })}
          </li>
          <li>
            <strong className="text-[var(--gsc-ink-primary)] font-medium">
              {L({
                'zh-CN': '就地确认提案：',
                'zh-TW': '就地確認提案：',
                'en-US': 'Review proposals inline: ',
              })}
            </strong>
            {L({
              'zh-CN': '无论是「概览」行动区、「对话」消息流、「Cluster」右栏产出区，还是「知识台」结构化对象字段建议，所有提案均可通过“采用”或“不用”即时决定去留。',
              'zh-TW': '無論是「概覽」行動區、「對話」訊息流、「Cluster」右欄產出區，還是「知識台」結構化物件欄位建議，所有提案均可透過「採用」或「不用」即時決定去留。',
              'en-US': 'Whether in Overview actions, Chat threads, Cluster outputs, or structured object suggestions, every proposal transitions via Accept or Dismiss.',
            })}
          </li>
        </ol>
      </section>

      <section id="doc-sec-3" className="cf-card p-5 space-y-3 scroll-mt-6">
        <h3 className="text-[15.5px] font-semibold">
          {L({
            'zh-CN': '3. 实体与 Agent 写回约定',
            'zh-TW': '3. 實體與 Agent 寫回約定',
            'en-US': '3. Entities & Agent Write Contract',
          })}
        </h3>
        <div className="cf-panel cf-input-well relative p-4 font-mono-tabular text-[12px] text-[var(--gsc-ink-secondary)] space-y-1.5 overflow-x-auto">
          <CfCornerTicks />
          <div>Item       ::= Raw(document | conversation | file) | Object(concept | decision | hypothesis | cq)</div>
          <div>Cluster    ::= &#123; id, definition, selectedSourceIds[], questions[3], members[], sharedPublic &#125;</div>
          <div>Proposal   ::= &#123; id, type(group|rename|tag|definition), status(pending|accepted|rejected) &#125;</div>
          <div>TraceEvent ::= &#123; id, actorId, narrative, sourceIcon, createdAt &#125;</div>
        </div>
        <p className="text-[12.5px] text-[var(--gsc-ink-muted)]">
          {L({
            'zh-CN': '约束：Agent 仅允许写入 status = "pending" 的 Proposal 载荷，不允许直接覆写 Item.title、Cluster.definition 或 Cluster.itemIds。',
            'zh-TW': '約束：Agent 僅允許寫入 status = "pending" 的 Proposal 載荷，不允許直接覆寫 Item.title、Cluster.definition 或 Cluster.itemIds。',
            'en-US': 'Constraint: Agents may only write Proposal payloads with status = "pending" and may never directly overwrite Item.title, Cluster.definition, or Cluster.itemIds.',
          })}
        </p>
      </section>

      <section id="doc-sec-4" className="cf-card p-5 space-y-3 scroll-mt-6">
        <h3 className="text-[15.5px] font-semibold">
          {L({
            'zh-CN': '4. 伴灵角色分工',
            'zh-TW': '4. 伴靈角色分工',
            'en-US': '4. Companion Division of Roles',
          })}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="cf-panel relative p-4 flex items-start gap-3">
            <CfCornerTicks />
            <TauSpirit size={38} className="shrink-0" />
            <div>
              <div className="text-[13.5px] font-medium">
                {L({
                  'zh-CN': `伴灵 ${store.settings.companionName}（主）`,
                  'zh-TW': `伴靈 ${store.settings.companionName}（主）`,
                  'en-US': `Companion ${store.settings.companionName} (Primary)`,
                })}
              </div>
              <p className="mt-1 text-[12px] text-[var(--gsc-ink-secondary)]">
                {L({
                  'zh-CN': '负责引导、空态陪伴、思考态展示与提案发起；伴灵粉只在“正在发生的事”上出现。',
                  'zh-TW': '負責引導、空態陪伴、思考態展示與提案發起；伴靈粉只在「正在發生的事」上出現。',
                  'en-US': 'Handles onboarding guidance, active thinking indicators, and proposal initiation; companion accents appear only on live activity.',
                })}
              </p>
            </div>
          </div>
          <div className="cf-panel relative p-4 flex items-start gap-3">
            <CfCornerTicks />
            <GammaSpirit size={38} className="shrink-0" />
            <div>
              <div className="text-[13.5px] font-medium">
                {L({
                  'zh-CN': '伴灵 Gamma（备）',
                  'zh-TW': '伴靈 Gamma（備）',
                  'en-US': 'Companion Gamma (Secondary)',
                })}
              </div>
              <p className="mt-1 text-[12px] text-[var(--gsc-ink-secondary)]">
                {L({
                  'zh-CN': '用于在跨文档冲突（如「Agent 架构研究」）或用户画像中提示“另一个视角”。',
                  'zh-TW': '用於在跨文件衝突（如「Agent 架構研究」）或用戶畫像中提示「另一個視角」。',
                  'en-US': 'Surfaces alternative viewpoints during cross-document conflicts or personal model calibration.',
                })}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="pt-2 flex flex-wrap gap-3">
        <ActionButton variant="cf-primary" onClick={() => navigate('/clusters/cluster_001')}>
          {L({
            'zh-CN': '打开核心 Cluster 示例',
            'zh-TW': '打開核心 Cluster 示例',
            'en-US': 'Open Core Cluster Example',
          })}
        </ActionButton>
        <ActionButton variant="outline" onClick={() => navigate('/chat/chat_002')}>
          {L({
            'zh-CN': '前往对话裁决演示',
            'zh-TW': '前往對話裁決演示',
            'en-US': 'Try Chat Verdict Demo',
          })}
        </ActionButton>
      </div>
    </article>
  );
};
