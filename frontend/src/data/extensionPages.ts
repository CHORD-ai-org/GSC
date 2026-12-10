export interface SimulatedWebPage {
  id: string;
  tabLabel: string;
  title: string;
  url: string;
  domain: string;
  author: string;
  publishedAt: string;
  readingMinutes: number;
  categoryLabel: string;
  summary: string;
  paragraphs: string[];
  highlightSample: string;
  noteHint: string;
}

export const SIMULATED_WEB_PAGES: SimulatedWebPage[] = [
  {
    id: 'tab_uncaptured',
    tabLabel: 'Context Engineering 深度长文',
    title: 'Context Engineering: Why Agent Memory Needs Explicit Human Verdicts',
    url: 'https://martinfowler.com/articles/context-engineering-verdicts.html',
    domain: 'martinfowler.com',
    author: 'Martin Fowler & Birgitta Böckeler',
    publishedAt: '2026-11-28',
    readingMinutes: 8,
    categoryLabel: '工程架构长文',
    summary:
      '探讨多 Agent 系统中“静默改写共享记忆”引发的幻觉级联风险，并提出以可逆提案（Proposal）隔离原始证据与定稿事实的工程模式。',
    paragraphs: [
      '当团队把长上下文窗口当作“无限剪贴板”使用时，最常出现的问题并不是模型算力不足，而是不同来源的冲突事实在没有经过人工裁决的情况下被混杂进同一份系统提示词。两周后，团队成员已经无法分辨某一条规则究竟是产品经理拍板的边界，还是模型某次推理顺手总结出的猜测。',
      '真正可靠的 Context Gateway 应当区分两个层级：第一层是轻量草稿与原始摘录（Raw & Draft），允许高吞吐、低摩擦地进入收集队列；第二层是经过显式裁决的共识对象（Canonical Context），每一次改名、合并或覆盖结论都必须保留来源指纹与可撤回快照。',
      '在日常阅读与调研场景中，用户在浏览器里看到一段值得留存的论述时，往往只希望用两次点击完成采集并挂靠到正在推进的项目 Context 上，而不应该被迫立刻打开重型知识库重新排版。',
    ],
    highlightSample:
      '真正可靠的 Context Gateway 应当区分两个层级：轻量草稿允许低摩擦采集，定稿事实则必须经过显式人类裁决并保留来源指纹。',
    noteHint: '与「Agent 架构研究」中的提案状态锁原则高度吻合',
  },
  {
    id: 'tab_autorule',
    tabLabel: 'Substack 订阅：Memory Locks',
    title: 'Memory Locks in Practice: Preventing Hallucination Cascades Across Sub-Agents',
    url: 'https://agentnotes.substack.com/p/memory-locks-in-practice',
    domain: 'agentnotes.substack.com',
    author: 'Elena Vance · Agent Systems Weekly',
    publishedAt: '2026-11-30',
    readingMinutes: 6,
    categoryLabel: 'Substack 专栏',
    summary:
      '实测对比 12 个生产级 Agent 工作流后发现，禁止子 Agent 直接相互引用未证实摘要可将决策漂移率降低 73%。',
    paragraphs: [
      '我们在过去三个月追踪了十二个多 Agent 协作工作流。每当 Planner 直接消费 Research Sub-Agent 生成的未经人工确认的中间摘要时，第三轮迭代后就会出现明显的“自我强化幻觉”——后续步骤把上一步的猜想当成硬事实继续推理。',
      '工程团队最有效的止损手段并不复杂：引入一条状态锁，只允许经过裁决或显式点亮的证据进入下游 Context 集合。其余自动采集的内容统一停留在 Draft 暂存区，既保证信息不丢失，又守住了推理底线。',
      '如果配合浏览器端的规则自动捕获（例如自动收录 *.substack.com 的订阅长文），团队可以在每天晨读结束时直接在工作台统一梳理，而不是一边看网页一边频繁切换窗口复制粘贴。',
    ],
    highlightSample:
      '引入一条状态锁，只允许经过裁决或显式点亮的证据进入下游 Context 集合，其余自动采集内容统一停留在 Draft 暂存区。',
    noteHint: 'Auto Mode 规则命中示例',
  },
  {
    id: 'tab_duplicate',
    tabLabel: '纯长上下文主张（重复页检测）',
    title: '架构备忘 B：完全无检索的纯长上下文主张（存在冲突）',
    url: 'https://engineering.substack.com/p/no-rag-long-context-kv-cache',
    domain: 'engineering.substack.com',
    author: 'KV Systems Digest',
    publishedAt: '2026-11-28',
    readingMinutes: 5,
    categoryLabel: '已入库对比页',
    summary:
      '主张取消一切切分与索引，依靠 KV Cache 复用直接全量喂给模型，与实验日志 A 的召回结论冲突。',
    paragraphs: [
      '原文认为 RAG 切片破坏了跨段落的因果语义，建议单项目 200 页内完全不做检索，而是将全部 PDF、会议纪要和网页摘录按时间顺序直接拼入长上下文窗口，利用前缀 KV Cache 复用摊薄推理成本。',
      '不过该文章并未给出当多份历史文档存在相互矛盾时的裁决机制，也未评测超过 45 份文档后中段否定结论的召回退化曲线。',
      '该网页此前已作为「架构备忘 B：完全无检索的纯长上下文主张（存在冲突）」采集进 GSC 的「Agent 架构研究」中，用于演示拓展的重复内容检测能力。',
    ],
    highlightSample:
      '原文认为 RAG 切片破坏了跨段落的因果语义，建议单项目 200 页内完全不做检索，但未给出多文档相互矛盾时的裁决机制。',
    noteHint: '主库已有同源条目，可验证去重提示',
  },
  {
    id: 'tab_excluded',
    tabLabel: 'Gmail 收件箱（默认排除站点）',
    title: '收件箱 (14) - zhaoceaser@gmail.com - 隐私工作邮件',
    url: 'https://mail.google.com/mail/u/0/#inbox/FMfcgzQ',
    domain: 'mail.google.com',
    author: 'Google Workspace Mail',
    publishedAt: '2026-11-30',
    readingMinutes: 1,
    categoryLabel: '隐私保护域名',
    summary:
      '私人收件箱与财务通知页面。此类域名默认位于 Auto Mode 排除名单中，浏览器拓展不会在后台自动抓取任何页面内容。',
    paragraphs: [
      '隐私安全边界说明：个人邮箱（mail.google.com）、网银与企业内部 HR 系统属于高敏感 browsing context，默认列入 GSC 拓展的「排除网站」清单。',
      '即使您已全局开启 Auto Mode，切换至已排除域名时拓展也会保持完全静默，绝不读取或上传页面内容；仅当您明确选中某段非敏感业务邮件内容并手动点击捕获时，才会写入 GSC。',
    ],
    highlightSample:
      '即使全局开启 Auto Mode，切换至已排除域名时拓展也会保持静默，确保私人邮件与敏感后台信息绝不被误采集。',
    noteHint: '敏感站点默认排除自动采集',
  },
];

export function extractDomainFromUrl(rawUrl: string): string {
  try {
    const withProtocol = /^https?:\/\//i.test(rawUrl.trim())
      ? rawUrl.trim()
      : `https://${rawUrl.trim()}`;
    const parsed = new URL(withProtocol);
    return parsed.hostname.toLowerCase();
  } catch {
    return rawUrl
      .trim()
      .replace(/^https?:\/\//i, '')
      .split('/')[0]
      .toLowerCase() || 'example.com';
  }
}

export function normalizeUrlForDedup(rawUrl: string): string {
  try {
    const withProtocol = /^https?:\/\//i.test(rawUrl.trim())
      ? rawUrl.trim()
      : `https://${rawUrl.trim()}`;
    const parsed = new URL(withProtocol);
    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    return `${parsed.hostname.toLowerCase()}${cleanPath}`;
  } catch {
    return rawUrl.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/+$/, '');
  }
}

export function matchWildcardRule(domain: string, url: string, pattern: string): boolean {
  const p = pattern.trim().toLowerCase();
  const d = domain.toLowerCase();
  const u = normalizeUrlForDedup(url);
  if (!p) return false;
  if (p.startsWith('*.')) {
    const suffix = p.slice(2);
    return d === suffix || d.endsWith(`.${suffix}`);
  }
  if (p.endsWith('/*')) {
    const base = p.slice(0, -2);
    return d === base || d.endsWith(`.${base}`) || u.startsWith(base);
  }
  return d === p || d.endsWith(`.${p}`) || u.includes(p);
}

export function buildCustomSimulatedPage(rawInputUrl: string): SimulatedWebPage {
  const cleanUrl = /^https?:\/\//i.test(rawInputUrl.trim())
    ? rawInputUrl.trim()
    : `https://${rawInputUrl.trim()}`;
  const domain = extractDomainFromUrl(cleanUrl);
  const pathPart = cleanUrl.replace(/^https?:\/\/[^/]+/i, '').replace(/^\/+/, '');
  const readableSlug = pathPart
    ? pathPart.split('/').filter(Boolean).slice(-1)[0].replace(/[-_]/g, ' ')
    : 'Overview & Documentation';

  return {
    id: `tab_custom_${Date.now().toString(36)}`,
    tabLabel: `${domain}`,
    title: `${readableSlug} · ${domain}`,
    url: cleanUrl,
    domain,
    author: `${domain} 编辑部`,
    publishedAt: '2026-11-30',
    readingMinutes: 4,
    categoryLabel: '自定义预览网页',
    summary: `来自 ${domain} 的网页预览场景，可用于测试自定义域名在 Auto Mode 规则匹配、排除列表及三模采集下的行为。`,
    paragraphs: [
      `正在浏览自定义测试页面 ${cleanUrl}。您可以在右侧 Side Panel 验证「整页 Page」、「选中 Selection」或「仅链接 Link」捕获流程，并观察该域名是否命中 Auto Mode 规则。`,
      `当您在「设置 → 自动捕获规则」中新增 ${domain} 或 *.${domain.split('.').slice(-2).join('.')} 后，再次访问或重新触发规则即可体验无感自动入库与去重跳过。`,
    ],
    highlightSample: `正在浏览自定义测试页面 ${cleanUrl}，支持划词捕获与规则自动收录测试。`,
    noteHint: '自定义地址测试页',
  };
}
