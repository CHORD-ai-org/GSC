import type { AppLanguage } from '../../types/gsc';

export type OnboardingStageId = 'connect' | 'synthesize' | 'calibrate' | 'homecoming';

export type OnboardingPlatformId =
  | 'x'
  | 'chatgpt'
  | 'claude'
  | 'substack'
  | 'notion'
  | 'obsidian';

export interface OnboardingPlatformMeta {
  id: OnboardingPlatformId;
  name: string;
  shortHint: string;
  placeholder: string;
  defaultHandle: string;
  primaryGrid: boolean;
  inferredTrait: string;
  inferredTag: string;
}

export interface CalibrationOption {
  id: string;
  label: string;
  detail: string;
  profileLine: string;
  metaTag: string;
  tauReaction: string;
}

export interface CalibrationQuestion {
  id: string;
  index: number;
  prompt: string;
  tauPromptSpeech: string;
  options: CalibrationOption[];
}

export function getOnboardingStages(lang: AppLanguage = 'zh-CN'): Array<{
  id: OnboardingStageId;
  code: string;
  label: string;
}> {
  if (lang === 'en-US') {
    return [
      { id: 'connect', code: '01', label: 'Origins' },
      { id: 'synthesize', code: '02', label: 'Profile & Tau' },
      { id: 'calibrate', code: '03', label: 'Initialize' },
      { id: 'homecoming', code: '04', label: 'Launch' },
    ];
  }
  if (lang === 'zh-TW') {
    return [
      { id: 'connect', code: '01', label: '連接來源' },
      { id: 'synthesize', code: '02', label: '畫像與 Tau' },
      { id: 'calibrate', code: '03', label: '引導校準' },
      { id: 'homecoming', code: '04', label: '開啟工作台' },
    ];
  }
  return [
    { id: 'connect', code: '01', label: '连接来源' },
    { id: 'synthesize', code: '02', label: '画像与 Tau' },
    { id: 'calibrate', code: '03', label: '引导校准' },
    { id: 'homecoming', code: '04', label: '开启工作台' },
  ];
}

export function getOnboardingPlatforms(
  lang: AppLanguage = 'zh-CN'
): OnboardingPlatformMeta[] {
  if (lang === 'en-US') {
    return [
      {
        id: 'x',
        name: 'X (Twitter)',
        shortHint: 'Public posts, threads & bookmarks',
        placeholder: '@handle or profile URL',
        defaultHandle: '@ceaser_build',
        primaryGrid: true,
        inferredTrait: 'Captures live thinking threads and public discourse bookmarks from X.',
        inferredTag: 'Live Signals',
      },
      {
        id: 'chatgpt',
        name: 'ChatGPT',
        shortHint: 'Shared threads & personal custom context',
        placeholder: 'chatgpt.com/share/... or email',
        defaultHandle: 'OpenAI Workspace Export',
        primaryGrid: true,
        inferredTrait: 'Carries recurring exploratory prompts and preferred reasoning depth from ChatGPT.',
        inferredTag: 'Cross-Model Memory',
      },
      {
        id: 'claude',
        name: 'Claude',
        shortHint: 'Projects, long-form drafts & MCP memory',
        placeholder: 'claude.ai/project/... or account',
        defaultHandle: 'Claude Projects Bridge',
        primaryGrid: true,
        inferredTrait: 'Retains structured synthesis habits and long-context critique workflows from Claude.',
        inferredTag: 'Structured Reasoning',
      },
      {
        id: 'substack',
        name: 'Substack',
        shortHint: 'Newsletters, essays & saved highlights',
        placeholder: 'yourname.substack.com',
        defaultHandle: 'ceaser.substack.com',
        primaryGrid: true,
        inferredTrait: 'Grounds long-horizon perspective in curated Substack essays and editorial reads.',
        inferredTag: 'Long-Form Reading',
      },
      {
        id: 'notion',
        name: 'Notion',
        shortHint: 'Research pages & living wikis',
        placeholder: 'notion.so/your-workspace',
        defaultHandle: 'notion.so/ceaser-context-lab',
        primaryGrid: false,
        inferredTrait: 'Links structured project specs and team decision records from Notion.',
        inferredTag: 'Living Wiki',
      },
      {
        id: 'obsidian',
        name: 'Obsidian',
        shortHint: 'Local Markdown vault & bi-directional notes',
        placeholder: '~/Documents/ObsidianVault',
        defaultHandle: '~/Documents/ObsidianVault/GSC',
        primaryGrid: false,
        inferredTrait: 'Anchors local-first permanent notes and bi-directional vault topology.',
        inferredTag: 'Local Vault',
      },
    ];
  }

  if (lang === 'zh-TW') {
    return [
      {
        id: 'x',
        name: 'X (Twitter)',
        shortHint: '公開貼文脈絡與靈感書籤',
        placeholder: '@handle 或主頁連結',
        defaultHandle: '@ceaser_build',
        primaryGrid: true,
        inferredTrait: '從 X 持續匯入即時思考脈絡與高訊號書籤記錄。',
        inferredTag: '即時公開訊號',
      },
      {
        id: 'chatgpt',
        name: 'ChatGPT',
        shortHint: '歷史對話脈絡與個人偏好記憶',
        placeholder: 'chatgpt.com/share/... 或帳號信箱',
        defaultHandle: 'OpenAI 對話脈絡匯入',
        primaryGrid: true,
        inferredTrait: '延續在 ChatGPT 累積的高頻提問習慣與分析展開深度。',
        inferredTag: '跨模型記憶遷移',
      },
      {
        id: 'claude',
        name: 'Claude',
        shortHint: 'Projects 長文檔與協作上下文',
        placeholder: 'claude.ai/project/... 或帳號',
        defaultHandle: 'Claude Projects 橋接',
        primaryGrid: true,
        inferredTrait: '保留在 Claude 中的結構化長文推演與嚴謹對照風格。',
        inferredTag: '結構化深度推演',
      },
      {
        id: 'substack',
        name: 'Substack',
        shortHint: '深度專欄通訊與長文訂閱筆記',
        placeholder: 'yourname.substack.com',
        defaultHandle: 'ceaser.substack.com',
        primaryGrid: true,
        inferredTrait: '以長期精讀的 Substack 專欄內容作為判斷背景與視角基線。',
        inferredTag: '長文精讀沉澱',
      },
      {
        id: 'notion',
        name: 'Notion',
        shortHint: '研究檔案庫與團隊 Wiki',
        placeholder: 'notion.so/your-workspace',
        defaultHandle: 'notion.so/ceaser-context-lab',
        primaryGrid: false,
        inferredTrait: '對齊 Notion 中的專案規格與歷史決策文件。',
        inferredTag: '專案知識檔案',
      },
      {
        id: 'obsidian',
        name: 'Obsidian',
        shortHint: '本機雙向連結 Markdown 筆記庫',
        placeholder: '~/Documents/ObsidianVault',
        defaultHandle: '~/Documents/ObsidianVault/GSC',
        primaryGrid: false,
        inferredTrait: '錨定本機優先的永久筆記拓撲與一手研究摘錄。',
        inferredTag: '本機雙向圖譜',
      },
    ];
  }

  return [
    {
      id: 'x',
      name: 'X (Twitter)',
      shortHint: '公开思考脉络与书签收藏',
      placeholder: '@handle 或主页链接',
      defaultHandle: '@ceaser_build',
      primaryGrid: true,
      inferredTrait: '从 X 持续吸纳即时公开思考脉络与高信号书签记录。',
      inferredTag: '即时公开信号',
    },
    {
      id: 'chatgpt',
      name: 'ChatGPT',
      shortHint: '历史对话记忆与惯用提示风格',
      placeholder: 'chatgpt.com/share/... 或账号邮箱',
      defaultHandle: 'OpenAI 对话脉络导入',
      primaryGrid: true,
      inferredTrait: '延续你在 ChatGPT 沉淀的高频提问习惯与展开深度。',
      inferredTag: '跨模型记忆迁移',
    },
    {
      id: 'claude',
      name: 'Claude',
      shortHint: 'Projects 长文协作与代码上下文',
      placeholder: 'claude.ai/project/... 或账号',
      defaultHandle: 'Claude Projects 桥接',
      primaryGrid: true,
      inferredTrait: '保留你在 Claude 中的结构化长文推演与严谨对照风格。',
      inferredTag: '结构化深度推演',
    },
    {
      id: 'substack',
      name: 'Substack',
      shortHint: '深度通讯订阅与专栏精读',
      placeholder: 'yourname.substack.com',
      defaultHandle: 'ceaser.substack.com',
      primaryGrid: true,
      inferredTrait: '以长期精读的 Substack 专栏文章作为行业判断背景基线。',
      inferredTag: '长文精读沉淀',
    },
    {
      id: 'notion',
      name: 'Notion',
      shortHint: '研究档案与团队 Wiki 文档',
      placeholder: 'notion.so/your-workspace',
      defaultHandle: 'notion.so/ceaser-context-lab',
      primaryGrid: false,
      inferredTrait: '同步 Notion 中的项目定义与跨阶段决策留痕。',
      inferredTag: '项目知识档案',
    },
    {
      id: 'obsidian',
      name: 'Obsidian',
      shortHint: '本地双链 Markdown 笔记库',
      placeholder: '~/Documents/ObsidianVault',
      defaultHandle: '~/Documents/ObsidianVault/GSC',
      primaryGrid: false,
      inferredTrait: '锚定本地优先的永久笔记拓扑与一手研究原话。',
      inferredTag: '本地双链图谱',
    },
  ];
}

export function getQuickCoordinatePresets(
  lang: AppLanguage = 'zh-CN'
): Array<{ label: string; value: string }> {
  if (lang === 'en-US') {
    return [
      {
        label: 'Personal garden site (notes.ceaser.studio)',
        value: 'https://notes.ceaser.studio/now',
      },
      {
        label: 'GitHub public profile (github.com/ceaserzhao)',
        value: 'https://github.com/ceaserzhao',
      },
      {
        label: 'Local Markdown directory (~/Notes/GSC)',
        value: '~/Notes/GSC',
      },
    ];
  }
  if (lang === 'zh-TW') {
    return [
      {
        label: '個人數位花園（notes.ceaser.studio）',
        value: 'https://notes.ceaser.studio/now',
      },
      {
        label: 'GitHub 公開主頁（github.com/ceaserzhao）',
        value: 'https://github.com/ceaserzhao',
      },
      {
        label: '本機 Markdown 資料夾（~/Notes/GSC）',
        value: '~/Notes/GSC',
      },
    ];
  }
  return [
    {
      label: '个人数字花园（notes.ceaser.studio）',
      value: 'https://notes.ceaser.studio/now',
    },
    {
      label: 'GitHub 公开主页（github.com/ceaserzhao）',
      value: 'https://github.com/ceaserzhao',
    },
    {
      label: '本地 Markdown 文件夹（~/Notes/GSC）',
      value: '~/Notes/GSC',
    },
  ];
}

export function getCalibrationQuestions(
  lang: AppLanguage = 'zh-CN',
  companionName = 'Tau'
): CalibrationQuestion[] {
  const partner = companionName.trim() || 'Tau';

  if (lang === 'en-US') {
    return [
      {
        id: 'q1_focus',
        index: 1,
        prompt: 'What kind of thread do you want GSC to organize for you first?',
        tauPromptSpeech: `This is exciting! First, tell ${partner} what kind of thinking thread we should organize together.`,
        options: [
          {
            id: 'opt_research',
            label: 'Long-term research & cross-source evidence',
            detail: 'Preserve primary quotes, conflicting views, and provenance links',
            profileLine: 'Prioritizes traceable primary evidence before drawing conclusions.',
            metaTag: 'Evidence Provenance',
            tauReaction: 'Got it — I will always surface original quotes alongside my syntheses.',
          },
          {
            id: 'opt_build',
            label: 'Product decisions, architecture & shipping logs',
            detail: 'Turn scattered specs and chats into clear milestone memory',
            profileLine: 'Organizes workspace memory around active product bets and engineering trade-offs.',
            metaTag: 'Decision Trace',
            tauReaction: 'Clean and decisive. I will keep every trade-off crisp and portable.',
          },
          {
            id: 'opt_writing',
            label: 'Long-form writing, essays & creative sparks',
            detail: 'Connect fleeting notes into evolving arguments over months',
            profileLine: 'Evolves recurring motifs and sharp counter-arguments across writing sessions.',
            metaTag: 'Editorial Synthesis',
            tauReaction: 'Love that rhythm — I will watch for recurring threads across your notes.',
          },
        ],
      },
      {
        id: 'q2_style',
        index: 2,
        prompt: `How should ${partner} challenge or refine your ideas?`,
        tauPromptSpeech: 'Second question — when we spot ambiguity or drift, how direct would you like me to be?',
        options: [
          {
            id: 'opt_gamma',
            label: 'Point out blind spots and counter-arguments upfront',
            detail: 'Bring alternative hypotheses early before conclusions harden',
            profileLine: 'Welcomes proactive counter-evidence and structured devil’s-advocate checks.',
            metaTag: 'Counter-View First',
            tauReaction: 'Noted! Gamma and I will surface opposing angles before anything locks in.',
          },
          {
            id: 'opt_concise',
            label: 'Stay concise — suggest clean edits for my quick confirmation',
            detail: 'Keep noise low and leave final calls in my hands',
            profileLine: 'Prefers brief, scannable suggestions where final choices stay in your hands.',
            metaTag: 'Concise Suggestions',
            tauReaction: 'Crystal clear. Short notes, zero fluff, always waiting for your go-ahead.',
          },
          {
            id: 'opt_exploratory',
            label: 'Connect unexpected dots across distant materials',
            detail: 'Suggest latent patterns and cross-domain analogies',
            profileLine: 'Appreciates lateral cross-cluster connections with clear source citations.',
            metaTag: 'Cross-Cluster Links',
            tauReaction: 'Wonderful — connecting unexpected dots is my favorite part!',
          },
        ],
      },
      {
        id: 'q3_rhythm',
        index: 3,
        prompt: 'Where will your portable Context Passport travel most often?',
        tauPromptSpeech: 'Last beat! Where will you take your portable Context Passport most frequently?',
        options: [
          {
            id: 'opt_multi_ai',
            label: 'Switching smoothly between ChatGPT, Claude & Cursor',
            detail: 'Zero re-explaining your background across every AI client',
            profileLine: 'Carries unified context across external AI assistants and local coding agents.',
            metaTag: 'Multi-Agent Sync',
            tauReaction: 'All packed! Wherever you switch models, your home context travels with you.',
          },
          {
            id: 'opt_browser',
            label: 'Capturing highlights while reading across the web',
            detail: 'Turn daily reading into structured workspace context automatically',
            profileLine: 'Builds memory incrementally from live web reading and highlighted passages.',
            metaTag: 'Web Capture Flow',
            tauReaction: 'Everything is aligned — your web highlights will flow right into home base.',
          },
          {
            id: 'opt_deep_focus',
            label: 'Quiet personal reflection & private knowledge refinement',
            detail: 'Local-first clarity with strict boundary hygiene',
            profileLine: 'Maintains a calm, high-signal personal model with deliberate boundaries.',
            metaTag: 'High-Signal Focus',
            tauReaction: 'Quiet, grounded, and entirely yours. Initialization is complete!',
          },
        ],
      },
    ];
  }

  if (lang === 'zh-TW') {
    return [
      {
        id: 'q1_focus',
        index: 1,
        prompt: '你希望 GSC 最先幫你理順哪一類思考脈絡？',
        tauPromptSpeech: `太令人興奮了！先告訴 ${partner}，我們從哪類思考脈絡開始整理？`,
        options: [
          {
            id: 'opt_research',
            label: '長期研究與跨來源一手實證對照',
            detail: '保留原話依據、衝突觀點與可追溯出處',
            profileLine: '習慣先核對可追溯的一手原話與實證依據，再收斂判斷結論。',
            metaTag: '一手實證溯源',
            tauReaction: '收到！我整理脈絡時一定會附上原始依據，絕不憑空臆測。',
          },
          {
            id: 'opt_build',
            label: '產品決策、系統架構與推進留痕',
            detail: '把分散的討論與規格收斂為清晰的里程碑記憶',
            profileLine: '圍繞核心產品路線與工程權衡來沉澱工作台長期記憶。',
            metaTag: '決策權衡留痕',
            tauReaction: '乾脆俐落！每次關鍵取捨我都會幫你記錄得清清楚楚。',
          },
          {
            id: 'opt_writing',
            label: '深度寫作、專欄長文與靈感串聯',
            detail: '將日常碎片筆記跨月編織成逐步演進的觀點結構',
            profileLine: '持續追蹤跨時期反覆出現的母題，並整理可延展的論證結構。',
            metaTag: '觀點寫作演化',
            tauReaction: '很棒的節奏！我會特別留意筆記之間重複浮現的靈感線索。',
          },
        ],
      },
      {
        id: 'q2_style',
        index: 2,
        prompt: `當觀點出現分歧或盲區時，你希望 ${partner} 怎麼配合你？`,
        tauPromptSpeech: '第二個小問題——遇到資訊歧義或盲區時，希望我用什麼方式提醒你？',
        options: [
          {
            id: 'opt_gamma',
            label: '主動拋出反方視角與潛在盲區',
            detail: '在結論定型之前，先對照另一種可能假說',
            profileLine: '偏好在形成定論前主動檢視反方證據與對照假說。',
            metaTag: '反方視角對照',
            tauReaction: '記下來了！我和 Gamma 會提前把反面線索遞到你手邊。',
          },
          {
            id: 'opt_concise',
            label: '保持精簡俐落，給出可一鍵裁決的提案',
            detail: '少打擾、低噪音，把最終判斷權始終交給你',
            profileLine: '偏愛結構精煉的提案草稿，由人來做最後的輕快裁決。',
            metaTag: '極簡人機裁決',
            tauReaction: '明白，短句直給、不囉嗦，永遠等你點頭才寫入事實。',
          },
          {
            id: 'opt_exploratory',
            label: '幫我聯想跨領域、意想不到的隱藏關聯',
            detail: '在看似無關的材料之間發掘結構相似性',
            profileLine: '重視跨領域資料間的結構類比與意外連結提示。',
            metaTag: '跨界靈感關聯',
            tauReaction: '太有趣了——幫你在不同筆記叢集間牽線搭橋正是我的強項！',
          },
        ],
      },
      {
        id: 'q3_rhythm',
        index: 3,
        prompt: '你的 Context Passport 最常隨你前往哪裡？',
        tauPromptSpeech: '最後一步啦！你的隨身上下文護照平時最常帶去哪裡使用？',
        options: [
          {
            id: 'opt_multi_ai',
            label: '在 ChatGPT、Claude 與 Cursor 間無縫切換',
            detail: '再也不用每次重頭介紹自己的背景與偏好',
            profileLine: '高頻跨多款 AI 助手與程式設計工具切換，需要一致的随行背景記憶。',
            metaTag: '多模型無縫漫遊',
            tauReaction: '全部打包妥當！之後無論切換哪個工具，都像回到自己主場。',
          },
          {
            id: 'opt_browser',
            label: '邊瀏覽網頁長文邊劃詞擷取重點',
            detail: '讓日常閱讀自然流進結構化的工作台脈絡',
            profileLine: '透過網頁閱讀劃詞持續餵養並更新個人長期關注焦點。',
            metaTag: '網頁劃詞擷取',
            tauReaction: '已經對齊好啦，你隨時擷取的每段靈感都會穩穩彙整進來。',
          },
          {
            id: 'opt_deep_focus',
            label: '安靜沉澱個人知識體系與私密筆記',
            detail: '低噪音、高訊號密度，保持清晰邊界',
            profileLine: '注重安靜私密的高訊號知識整理與嚴格可控的資訊邊界。',
            metaTag: '高訊號個人沉澱',
            tauReaction: '安靜、純粹，完全屬於你自己。初始畫像校準完成啦！',
          },
        ],
      },
    ];
  }

  return [
    {
      id: 'q1_focus',
      index: 1,
      prompt: '你希望 GSC 最先帮你理顺哪一类思考脉络？',
      tauPromptSpeech: `太令人激动了！先告诉 ${partner}，我们从哪类思考脉络开始整理？`,
      options: [
        {
          id: 'opt_research',
          label: '长期研究与跨来源一手实证对照',
          detail: '保留原话依据、冲突观点与可追溯出处',
          profileLine: '习惯先核对可追溯的一手原话与实证依据，再收敛判断结论。',
          metaTag: '一手实证溯源',
          tauReaction: '收到！我整理脉络时一定会附上原始依据，绝不凭空臆测。',
        },
        {
          id: 'opt_build',
          label: '产品决策、系统架构与推进留痕',
          detail: '把分散的讨论与规格收敛为清晰的里程碑记忆',
          profileLine: '围绕核心产品路线与工程权衡来沉淀工作台长期记忆。',
          metaTag: '决策权衡留痕',
          tauReaction: '干脆利落！每次关键取舍我都会帮你记录得清清楚楚。',
        },
        {
          id: 'opt_writing',
          label: '深度写作、专栏长文与灵感串联',
          detail: '将日常碎片笔记跨月编织成逐步演进的观点结构',
          profileLine: '持续追踪跨时期反复出现的母题，并整理可延展的论证结构。',
          metaTag: '观点写作演化',
          tauReaction: '很棒的节奏！我会特别留意笔记之间重复浮现的灵感线索。',
        },
      ],
    },
    {
      id: 'q2_style',
      index: 2,
      prompt: `当观点出现分歧或盲区时，你希望 ${partner} 怎么配合你？`,
      tauPromptSpeech: '第二个小问题——遇到信息歧义或盲区时，希望我用什么方式提醒你？',
      options: [
        {
          id: 'opt_gamma',
          label: '主动抛出反方视角与潜在盲区',
          detail: '在结论定型之前，先对照另一种可能假说',
          profileLine: '偏好在形成定论前主动检视反方证据与对照假说。',
          metaTag: '反方视角对照',
          tauReaction: '记下来了！我和 Gamma 会提前把反面线索递到你手边。',
        },
        {
          id: 'opt_concise',
          label: '保持精简利落，给出可一键裁决的提案',
          detail: '少打扰、低噪音，把最终判断权始终交给你',
          profileLine: '偏爱结构精炼的提案草稿，由人来做最后的轻快裁决。',
          metaTag: '极简人机裁决',
          tauReaction: '明白，短句直给、不啰嗦，永远等你点头才写入事实。',
        },
        {
          id: 'opt_exploratory',
          label: '帮我联想跨领域、意想不到的隐藏关联',
          detail: '在看似无关的材料之间发掘结构相似性',
          profileLine: '重视跨领域资料间的结构类比与意外连接提示。',
          metaTag: '跨界灵感关联',
          tauReaction: '太有趣了——帮你在不同笔记簇之间牵线搭桥正是我的强项！',
        },
      ],
    },
    {
      id: 'q3_rhythm',
      index: 3,
      prompt: '你的 Context Passport 最常随你前往哪里？',
      tauPromptSpeech: '最后一步啦！你的随身上下文护照平时最常带去哪里使用？',
      options: [
        {
          id: 'opt_multi_ai',
          label: '在 ChatGPT、Claude 与 Cursor 间无缝切换',
          detail: '再也不用每次重头介绍自己的背景与偏好',
          profileLine: '高频跨多款 AI 助手与编程工具切换，需要一致的随行背景记忆。',
          metaTag: '多模型无缝漫游',
          tauReaction: '全部打包妥当！之后无论切换哪个工具，都像回到自己主场。',
        },
        {
          id: 'opt_browser',
          label: '边浏览网页长文边划词采集重点',
          detail: '让日常阅读自然流进结构化的工作台脉络',
          profileLine: '通过网页阅读划词持续喂养并更新个人长期关注焦点。',
          metaTag: '网页划词采集',
          tauReaction: '已经对齐好啦，你随时采集的每段灵感都会稳稳汇整进来。',
        },
        {
          id: 'opt_deep_focus',
          label: '安静沉淀个人知识体系与私密笔记',
          detail: '低噪音、高信号密度，保持清晰边界',
          profileLine: '注重安静私密的高信号知识整理与严格可控的信息边界。',
          metaTag: '高信号个人沉淀',
          tauReaction: '安静、纯粹，完全属于你自己。初始画像校准完成啦！',
        },
      ],
    },
  ];
}
