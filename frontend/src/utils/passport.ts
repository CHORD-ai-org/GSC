import { pickLang, type AppLanguage } from '../i18n/locale';
import type { GscState } from '../store/store';

export type PassportFormat = 'prompt' | 'markdown' | 'mcp';

export function buildContextPassport(
  state: GscState,
  options: {
    scopeClusterId?: string;
    format: PassportFormat;
    language?: AppLanguage;
  }
): {
  content: string;
  confirmedItemsCount: number;
  excludedPendingCount: number;
  clusterCount: number;
} {
  const language: AppLanguage = options.language ?? 'zh-CN';
  const L = (map: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, map);

  const user = state.users.find((u) => u.id === state.loggedInUserId) ?? state.users[0];
  const companionName = state.settings.companionName || 'Tau';
  const scopedClusters =
    options.scopeClusterId && options.scopeClusterId !== 'all'
      ? state.clusters.filter((c) => c.id === options.scopeClusterId)
      : state.clusters;

  const activeFragments = state.canvasFragments.filter((f) => !f.isPlaceholder);
  const collaborationRules = activeFragments
    .filter((f) => f.kind === 'rule')
    .map((f) => f.assertion);
  const cognitiveTraits = activeFragments
    .filter((f) => f.kind !== 'rule')
    .map((f) => f.assertion);
  const activeAssertions = [...collaborationRules, ...cognitiveTraits];

  const confirmedObjects = state.items.filter(
    (i) =>
      i.category === 'object' &&
      !i.isDraft &&
      i.storageMode !== 'ephemeral_pending_purge' &&
      (options.scopeClusterId && options.scopeClusterId !== 'all'
        ? i.clusterIds.includes(options.scopeClusterId)
        : true)
  );

  const confirmedMaterialsCount = state.items.filter(
    (i) =>
      !i.isDraft &&
      i.storageMode !== 'ephemeral_pending_purge' &&
      (options.scopeClusterId && options.scopeClusterId !== 'all'
        ? i.clusterIds.includes(options.scopeClusterId)
        : true)
  ).length;

  const excludedPendingCount = state.proposals.filter((p) => {
    if (p.status !== 'pending') return false;
    if (options.scopeClusterId && options.scopeClusterId !== 'all') {
      return p.targetClusterId === options.scopeClusterId;
    }
    return true;
  }).length;

  if (options.format === 'mcp') {
    const payload = {
      protocol: 'gsc-context-passport/v1',
      owner: user?.name ?? 'Ceaser',
      companion: companionName,
      scope:
        options.scopeClusterId && options.scopeClusterId !== 'all'
          ? scopedClusters[0]?.name ?? options.scopeClusterId
          : 'personal_workspace',
      governance: {
        excludedPendingProposals: excludedPendingCount,
        rule: 'Only human-adjudicated facts are exported; pending proposals remain isolated.',
      },
      collaborationBoundaries: collaborationRules,
      userProfileAssertions: cognitiveTraits.slice(0, 6),
      clusters: scopedClusters.map((c) => ({
        id: c.id,
        name: c.name,
        definition: c.definition,
        answeredQuestions: c.questions
          .filter((q) => q.supportingItemIds.length > 0)
          .map((q) => ({
            dimension: q.axis,
            question: q.prompt,
            summary:
              q.answerSummary ||
              L({
                'zh-CN': '已挂载实证材料',
                'zh-TW': '已掛載實證材料',
                'en-US': 'Supporting materials attached',
              }),
          })),
      })),
      structuredObjects: confirmedObjects.slice(0, 6).map((o) => ({
        title: o.title,
        kind: o.kind,
        summary: o.summary,
      })),
    };
    return {
      content: JSON.stringify(payload, null, 2),
      confirmedItemsCount: confirmedMaterialsCount,
      excludedPendingCount,
      clusterCount: scopedClusters.length,
    };
  }

  if (options.format === 'markdown') {
    const lines = [
      L({
        'zh-CN': `# ${user?.name ?? 'Ceaser'} 的 GSC Context Passport`,
        'zh-TW': `# ${user?.name ?? 'Ceaser'} 的 GSC Context Passport`,
        'en-US': `# ${user?.name ?? 'Ceaser'}'s GSC Context Passport`,
      }),
      '',
      L({
        'zh-CN': `> 由伴灵「${companionName}」按人工已裁决事实编译（已自动隔离 ${excludedPendingCount} 条未确认提案）`,
        'zh-TW': `> 由伴靈「${companionName}」按人工已裁決事實編譯（已自動隔離 ${excludedPendingCount} 條未確認提案）`,
        'en-US': `> Compiled by companion "${companionName}" from human-verified facts (${excludedPendingCount} unverified proposals isolated)`,
      }),
      '',
      L({
        'zh-CN': '## AI 协作边界与红线准则',
        'zh-TW': '## AI 協作邊界與紅線準則',
        'en-US': '## AI Collaboration Boundaries & Guardrails',
      }),
      ...(collaborationRules.length > 0
        ? collaborationRules.map((r) => `- ${r}`)
        : [
            L({
              'zh-CN': '- 尚未设定协作红线',
              'zh-TW': '- 尚未設定協作紅線',
              'en-US': '- No collaboration guardrails configured yet',
            }),
          ]),
      '',
      L({
        'zh-CN': '## 已验证认知画像断言',
        'zh-TW': '## 已驗證認知畫像斷言',
        'en-US': '## Verified Cognitive Profile Assertions',
      }),
      ...(cognitiveTraits.length > 0
        ? cognitiveTraits.slice(0, 6).map((a) => `- ${a}`)
        : [
            L({
              'zh-CN': '- 尚未录入画像断言',
              'zh-TW': '- 尚未錄入畫像斷言',
              'en-US': '- No profile assertions recorded yet',
            }),
          ]),
      '',
      L({
        'zh-CN': `## 当前共享 Cluster（${scopedClusters.length}）`,
        'zh-TW': `## 目前共享 Cluster（${scopedClusters.length}）`,
        'en-US': `## Shared Clusters (${scopedClusters.length})`,
      }),
      ...scopedClusters.flatMap((c) => {
        const answered = c.questions.filter((q) => q.supportingItemIds.length > 0);
        return [
          `### ${c.name}`,
          L({
            'zh-CN': `- 一句话定义：${c.definition}`,
            'zh-TW': `- 一句話定義：${c.definition}`,
            'en-US': `- Definition: ${c.definition}`,
          }),
          L({
            'zh-CN': `- 已确认支撑要点：${
              answered.length > 0
                ? answered.map((q) => `[${q.axis}] ${q.answerSummary || q.prompt}`).join('；')
                : '待补充材料'
            }`,
            'zh-TW': `- 已確認支撐要點：${
              answered.length > 0
                ? answered.map((q) => `[${q.axis}] ${q.answerSummary || q.prompt}`).join('；')
                : '待補充材料'
            }`,
            'en-US': `- Verified evidence: ${
              answered.length > 0
                ? answered.map((q) => `[${q.axis}] ${q.answerSummary || q.prompt}`).join('; ')
                : 'Pending supporting materials'
            }`,
          }),
          '',
        ];
      }),
    ];
    return {
      content: lines.join('\n'),
      confirmedItemsCount: confirmedMaterialsCount,
      excludedPendingCount,
      clusterCount: scopedClusters.length,
    };
  }

  const promptLines = [
    L({
      'zh-CN': `[GSC Context Passport · 请先读懂我的背景与协作边界再开始协作]`,
      'zh-TW': `[GSC Context Passport · 請先讀懂我的背景與協作邊界再開始協作]`,
      'en-US': `[GSC Context Passport · Read my context and collaboration guardrails before assisting]`,
    }),
    L({
      'zh-CN': `我是 ${user?.name ?? 'Ceaser'}。以下是我经过人工确认的长期画像与协作红线（已自动剔除未裁决猜测）：`,
      'zh-TW': `我是 ${user?.name ?? 'Ceaser'}。以下是我經過人工確認的長期畫像與協作紅線（已自動剔除未裁決猜測）：`,
      'en-US': `I am ${user?.name ?? 'Ceaser'}. Below are my human-verified profile assertions and collaboration guardrails (unverified proposals excluded):`,
    }),
    '',
    L({
      'zh-CN': `1. AI 协作边界与红线准则（务必遵守）：`,
      'zh-TW': `1. AI 協作邊界與紅線準則（務必遵守）：`,
      'en-US': `1. AI Collaboration Boundaries & Guardrails (must follow):`,
    }),
    ...(collaborationRules.length > 0
      ? collaborationRules.map((r) => `   - ${r}`)
      : [
          L({
            'zh-CN': '   - 注重事实依据与可追溯决策，未证实猜测必须显式标为待裁决',
            'zh-TW': '   - 注重事實依據與可追溯決策，未證實猜測必須顯式標為待裁決',
            'en-US': '   - Ground conclusions in evidence and mark unverified guesses as pending verdict',
          }),
        ]),
    '',
    L({
      'zh-CN': `2. 我的核心关注与认知断言：`,
      'zh-TW': `2. 我的核心關注與認知斷言：`,
      'en-US': `2. Core Focus & Cognitive Assertions:`,
    }),
    ...(activeAssertions.length > 0
      ? (cognitiveTraits.length > 0 ? cognitiveTraits : activeAssertions)
          .slice(0, 5)
          .map((a) => `   - ${a}`)
      : [
          L({
            'zh-CN': '   - 注重事实依据与可追溯决策',
            'zh-TW': '   - 注重事實依據與可追溯決策',
            'en-US': '   - Prioritize evidence-backed, traceable decisions',
          }),
        ]),
    '',
    L({
      'zh-CN': `3. 当前正在推进的 Cluster 背景：`,
      'zh-TW': `3. 目前正在推進的 Cluster 背景：`,
      'en-US': `3. Active Cluster Context:`,
    }),
    ...scopedClusters.slice(0, 4).map((c) => {
      const topSummary = c.questions
        .filter((q) => q.supportingItemIds.length > 0 && q.answerSummary)
        .slice(0, 2)
        .map((q) => q.answerSummary)
        .join(language === 'en-US' ? '; ' : '；');
      return L({
        'zh-CN': `   - 「${c.name}」：${c.definition}${topSummary ? `（已确认结论：${topSummary}）` : ''}`,
        'zh-TW': `   - 「${c.name}」：${c.definition}${topSummary ? `（已確認結論：${topSummary}）` : ''}`,
        'en-US': `   - "${c.name}": ${c.definition}${topSummary ? ` (Verified takeaway: ${topSummary})` : ''}`,
      });
    }),
    '',
    confirmedObjects.length > 0
      ? L({
          'zh-CN': `4. 关键已定调原则/决策：${confirmedObjects
            .slice(0, 4)
            .map((o) => o.title)
            .join('、')}`,
          'zh-TW': `4. 關鍵已定調原則/決策：${confirmedObjects
            .slice(0, 4)
            .map((o) => o.title)
            .join('、')}`,
          'en-US': `4. Key Verified Principles / Decisions: ${confirmedObjects
            .slice(0, 4)
            .map((o) => o.title)
            .join(', ')}`,
        })
      : '',
    '',
    L({
      'zh-CN': `协作约束：如果发现新线索或冲突观点，请用「建议待确认」方式提出，不要直接篡改以上既定事实。`,
      'zh-TW': `協作約束：如果發現新線索或衝突觀點，請用「建議待確認」方式提出，不要直接篡改以上既定事實。`,
      'en-US': `Collaboration rule: If you discover new leads or conflicts, propose them for verification rather than overwriting established facts above.`,
    }),
  ].filter((line) => line !== '');

  return {
    content: promptLines.join('\n'),
    confirmedItemsCount: confirmedMaterialsCount,
    excludedPendingCount,
    clusterCount: scopedClusters.length,
  };
}
