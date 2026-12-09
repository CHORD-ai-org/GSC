/**
 * G10 M3 — 项目定义（brief）生成：从项目里的真实材料起草「一句话目标 + 不做什么 + 3 条能力问题」。
 *
 * 立场（PROJECT_GENERATOR_PIPELINE_DESIGN §2）：
 * - 输入是材料，输出是**能力问题**，不是模板填空（CQ4OE）。
 * - 每条问题尽量带 source_ids，指回真实材料；没有来源的标空数组，界面显示「待确认」（NumTrace）。
 * - 只提案不落库：人裁决后才建 CQ（D-042）。
 * - 无 key / 调用失败 → 模板草稿，仍走提案，并在 rationale 里标明来源，绝不假装是模型写的。
 */
import type { Config } from '../config.ts';
import type { Database } from '../persistence/client.ts';
import { createItem, listItems } from '../repo/items.ts';
import { getCluster } from '../repo/clusters.ts';
import { createProposal } from '../repo/proposals.ts';
import { chatComplete, extractJson } from './llm.ts';

export type BriefQuestion = {
  question: string;
  axis: 'info' | 'trajectory' | 'vision' | 'position';
  done_looks_like: string;
  source_ids: string[];
};

export type ProjectBrief = {
  cluster_id: string;
  summary: string;
  boundaries: string[];
  questions: BriefQuestion[];
  generated_by: 'llm' | 'template';
};

const AXES = ['info', 'trajectory', 'vision', 'position'] as const;
export const BRIEF_QUESTION_LIMIT = 3;

/** 项目的「定义卡」锚点：提案要挂在 item 上（proposals.target_id 是 items 外键）。 */
export async function ensureProjectAnchor(db: Database, clusterId: string, clusterTitle: string): Promise<string> {
  const label = `project_def:${clusterId}`;
  const all = await listItems(db);
  const existing = all.find((i) => i.source_label === label);
  if (existing) return existing.id;
  const anchor = await createItem(db, {
    type: 'raw.document',
    title: `${clusterTitle} · 项目定义`,
    domain: 'work',
    origin: 'agent',
    source_label: label,
    fields: { content_text: '' },
  });
  return anchor.id;
}

function clip(text: string, max: number): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max)}…` : flat;
}

/** 无 key 或模型失败时的兜底：从材料标题套出可判定的问题，明确标成模板草稿。 */
function templateBrief(clusterTitle: string, materials: { id: string; title: string }[]): ProjectBrief {
  const first = materials[0];
  const pick = (i: number) => materials[i]?.title ?? clusterTitle;
  return {
    cluster_id: '',
    summary: `把「${clusterTitle}」散在 ${materials.length} 份材料里的东西收拢成一份能直接交给同事的项目卷宗：说清在做什么、边界在哪、还差什么。`,
    boundaries: ['不写材料里没有的事实', '不在这里定排期和人力'],
    questions: [
      {
        question: `看「${clip(pick(0), 24)}」这份材料，这个项目到底在解决什么问题？`,
        axis: 'info',
        done_looks_like: '能用一两句人话说清，并指回具体材料',
        source_ids: first ? [first.id] : [],
      },
      {
        question: `一路走来，试过又放弃的方向都有哪些？各自因为什么被否？`,
        axis: 'trajectory',
        done_looks_like: '能列出至少两个方向及放弃理由',
        source_ids: materials[1] ? [materials[1].id] : [],
      },
      {
        question: `如果只能留一条证据说明它值得做，是哪一条、为什么？`,
        axis: 'position',
        done_looks_like: '能指出一条材料并说明它为什么最关键',
        source_ids: materials[2] ? [materials[2].id] : [],
      },
    ],
    generated_by: 'template',
  };
}

function buildPrompt(clusterTitle: string, materials: { id: string; title: string; excerpt: string }[]): string {
  const list = materials
    .map((m, i) => `${i + 1}. id=${m.id}｜${m.title}\n   ${clip(m.excerpt, 240)}`)
    .join('\n');
  return [
    `项目名：${clusterTitle}`,
    '材料：',
    list,
    '',
    '请为这个项目写一份定义，只输出 JSON：',
    '{"summary":"一句话说明这个项目在做什么、要给谁交付什么",',
    ' "boundaries":["这个项目不做什么（最多3条）"],',
    ` "questions":[{"question":"项目要能回答的具体问题","axis":"info|trajectory|vision|position","done_looks_like":"答出来长什么样","source_ids":["支撑它的材料 id"]}]}`,
    '要求：',
    '0. 说人话：像跟同事口头交接那样写，具体、有信息量，别用「赋能/闭环/抓手」这类空词。',
    `1. questions 恰好 ${BRIEF_QUESTION_LIMIT} 条，必须能从上面材料里找到线索，不要编造。`,
    '2. 问题必须可判定——不要写「了解项目背景」这种答完也不知道算不算答完的问题。',
    '3. source_ids 只能填上面出现过的 id；如果这条问题没有直接支撑，填空数组。',
    '4. summary 30–60 字，落在「做什么 + 交付什么」上；boundaries 每条 ≤ 20 字，写清楚不做的那件事。',
  ].join('\n');
}

function sanitize(raw: unknown, clusterId: string, validIds: Set<string>): ProjectBrief | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const o = raw as Record<string, unknown>;
  const summary = typeof o.summary === 'string' ? clip(o.summary, 120) : '';
  const boundaries = Array.isArray(o.boundaries)
    ? o.boundaries.filter((b): b is string => typeof b === 'string' && b.trim().length > 0).slice(0, 3).map((b) => clip(b, 40))
    : [];
  const questionsRaw = Array.isArray(o.questions) ? o.questions : [];
  const questions: BriefQuestion[] = [];
  for (const q of questionsRaw) {
    if (typeof q !== 'object' || q === null) continue;
    const item = q as Record<string, unknown>;
    if (typeof item.question !== 'string' || item.question.trim().length === 0) continue;
    const axis = AXES.includes(item.axis as (typeof AXES)[number]) ? (item.axis as BriefQuestion['axis']) : 'info';
    const ids = Array.isArray(item.source_ids)
      ? item.source_ids.filter((id): id is string => typeof id === 'string' && validIds.has(id))
      : [];
    questions.push({
      question: clip(item.question, 120),
      axis,
      done_looks_like: typeof item.done_looks_like === 'string' ? clip(item.done_looks_like, 120) : '',
      source_ids: ids,
    });
    if (questions.length >= BRIEF_QUESTION_LIMIT) break;
  }
  if (questions.length === 0) return null;
  return { cluster_id: clusterId, summary, boundaries, questions, generated_by: 'llm' };
}

export type ProposeBriefResult =
  | { ok: true; proposal_id: string; brief: ProjectBrief }
  | { ok: false; reason: 'not_found' | 'empty_project' | 'llm_failed'; message: string };

/**
 * 生成一条 project_brief 提案。材料取自项目的成员条目（排除能力问题本身）。
 * 模型不可用时降级为模板草稿——仍然走提案，只是 rationale 里写明不是模型产出。
 */
export async function proposeProjectBrief(
  config: Config,
  db: Database,
  clusterId: string,
  clusterTitle: string,
): Promise<ProposeBriefResult> {
  const memberIds = (await getCluster(db, clusterId))?.member_ids ?? [];
  const all = await listItems(db);
  const byId = new Map(all.map((i) => [i.id, i]));
  const materials = memberIds
    .map((id) => byId.get(id))
    .filter((i): i is NonNullable<typeof i> => Boolean(i) && i!.type !== 'object.competency_question')
    .map((i) => ({
      id: i.id,
      title: i.title,
      excerpt: String(i.fields.content_text ?? i.fields.definition ?? i.fields.claim ?? ''),
    }));

  if (materials.length === 0) {
    return { ok: false, reason: 'empty_project', message: '项目里还没有材料，先放几份文档再生成定义' };
  }

  const validIds = new Set(materials.map((m) => m.id));
  let brief: ProjectBrief | null = null;

  if (config.llmApiKey) {
    try {
      const result = await chatComplete(config, [
        { role: 'system', content: '你是一名严谨的项目定义助手，只输出 JSON，不输出解释。' },
        { role: 'user', content: buildPrompt(clusterTitle, materials) },
      ]);
      brief = sanitize(extractJson(result.content), clusterId, validIds);
    } catch {
      brief = null; // 落到模板草稿
    }
  }

  const generatedBy = brief ? 'llm' : 'template';
  if (!brief) brief = templateBrief(clusterTitle, materials);
  brief.cluster_id = clusterId;

  const anchorId = await ensureProjectAnchor(db, clusterId, clusterTitle);
  const proposal = await createProposal(db, {
    kind: 'project_brief',
    target_id: anchorId,
    proposed_value: JSON.stringify(brief),
    rationale: generatedBy === 'llm'
      ? `基于 ${materials.length} 份材料生成 · ${brief.questions.length} 条能力问题`
      : `模板草稿（模型不可用）· 基于 ${materials.length} 份材料`,
    source: 'agent',
  });

  return { ok: true, proposal_id: proposal.id, brief };
}
