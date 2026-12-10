/**
 * D-166b — 卷宗成文（模型据材料撰写，非模板）。守设计 §2「无源不进」：
 * 只允许用给定材料事实，逐条给来源；未答的问题不许编结论，只能说清还缺什么。
 *
 * 产出结构化 JSON（overview + 每条问题的结论），由 export.ts 组装进卷宗的确定性骨架上——
 * 模型负责「像人话」的措辞，骨架/引用/自检仍由确定性代码保证，绝不让模型自由发挥结构。
 */
import type { Config } from '../config.ts';
import { chatComplete, extractJson } from './llm.ts';
import type { FetchLike } from './llm.ts';

export type DossierNarrativeInput = {
  projectTitle: string;
  summary: string;
  boundaries: string[];
  materials: { id: string; title: string; source: string; excerpt: string }[];
  questions: { id: string; question: string; answered: boolean; evidence?: { title: string; quote: string; source: string } }[];
  entities: { name: string; kind: string; detail: string }[];
};

export type DossierNarrative = { overview: string; conclusions: Record<string, string>; generated: true };

const SYS = [
  '你是一名资深技术写作者，为一份「项目卷宗」写正文。',
  '铁律：只能用我给你的材料事实，不得编造任何数字、结论或未出现的东西；每提到一个具体结论，尽量用《材料名》指出来源。',
  '文风：中文，说人话，像跟同事口头交接那样具体、克制；不要用「赋能/闭环/抓手/生态」这类空词，不要写套话，不要用「综上所述」。',
  '未答的问题绝不许编答案——只说清还缺什么样的材料。',
].join('\n');

function buildPrompt(input: DossierNarrativeInput): string {
  const mats = input.materials
    .map((m) => `- 《${m.title}》${m.source ? `（来源：${m.source}）` : ''}：${m.excerpt.slice(0, 300).replace(/\s+/g, ' ')}`)
    .join('\n');
  const qs = input.questions
    .map((q) => `- id=${q.id}｜${q.question}｜${q.answered ? `已挂材料：《${q.evidence?.title ?? ''}》${q.evidence?.source ? `（来源：${q.evidence.source}）` : ''}` : '尚无材料'}`)
    .join('\n');
  const ents = input.entities.length
    ? input.entities.map((e) => `- ${e.name}（${e.kind}）：${e.detail.slice(0, 120)}`).join('\n')
    : '（暂无）';
  return [
    `项目名：${input.projectTitle}`,
    input.summary ? `已定义的目标：${input.summary}` : '',
    input.boundaries.length ? `已声明的边界：${input.boundaries.join('；')}` : '',
    '',
    '材料：',
    mats || '（无）',
    '',
    '能力问题：',
    qs || '（无）',
    '',
    '已识别的实体/决策：',
    ents,
    '',
    '请只输出 JSON：',
    '{"overview":"3–5 句，说清这个项目在做什么、给谁交付什么、现在处在什么状态（写在做什么，不写形容词堆砌）",',
    ' "conclusions":[{"id":"<上面某条问题的 id>","text":"这条问题的结论，1–2 句；已答的要说清结论并指出来源《材料名》；未答的直接说还缺什么材料"}]}',
    '要求：overview 必须紧扣材料，不要泛泛而谈；conclusions 覆盖上面每一条问题；不要输出 markdown 标题或代码块。',
  ].filter(Boolean).join('\n');
}

/** 返回 null = 模型不可用/输出不可用 → 调用方退回确定性成文。 */
export async function writeDossierNarrative(
  config: Config,
  input: DossierNarrativeInput,
  fetchImpl?: FetchLike,
): Promise<DossierNarrative | null> {
  if (!config.llmApiKey) return null;
  type NarrativeReply = { overview?: unknown; conclusions?: unknown };
  let parsed: NarrativeReply | null = null;
  try {
    const res = await chatComplete(config, [
      { role: 'system', content: SYS },
      { role: 'user', content: buildPrompt(input) },
    ], fetchImpl);
    parsed = extractJson(res.content) as NarrativeReply | null;
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object') return null;
  const overview = typeof parsed.overview === 'string' ? parsed.overview.trim() : '';
  const conclusions: Record<string, string> = {};
  const valid = new Set(input.questions.map((q) => q.id));
  if (Array.isArray(parsed.conclusions)) {
    for (const c of parsed.conclusions) {
      if (typeof c !== 'object' || c === null) continue;
      const o = c as Record<string, unknown>;
      const id = typeof o.id === 'string' ? o.id : '';
      const text = typeof o.text === 'string' ? o.text.trim() : '';
      if (id && text && valid.has(id)) conclusions[id] = text;
    }
  }
  if (!overview && Object.keys(conclusions).length === 0) return null;
  return { overview, conclusions, generated: true };
}
