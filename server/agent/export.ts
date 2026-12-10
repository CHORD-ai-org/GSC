/**
 * G10 M5 — project export / 项目卷宗 with self-check. Read-only, no new storage.
 *
 * 三个检查项都必须能真的失败，否则导出前的门是装饰：
 *   1. 溯源率：被能力问题引用（answers 边）的材料里，有多少带来源标注（source_label / locator）
 *      —— 不用 origin 兜底，否则「origin:user」会让这项永远绿。
 *   2. CQ 覆盖率：与项目页同源，按 answers 关系的存在性算，不看 done_looks_like 是否填了。
 *   3. 未裁决冲突：本 cluster 成员上还挂着的 association / dedupe 提案。
 *
 * D-166：成文（renderMarkdown）重写为「人读的卷宗」——项目概述（来自定义卡）→ 能力问题逐条
 * （已答给依据原文，未答说清缺什么）→ 关键实体与决策 → 缺口 → 附录。不再把字段平铺成 dump。
 */
import type { Database } from '../persistence/client.ts';
import type { Config } from '../config.ts';
import type { FetchLike } from './llm.ts';
import { getCluster } from '../repo/clusters.ts';
import { listItems } from '../repo/items.ts';
import { listProposals } from '../repo/proposals.ts';
import { listRelationsForItems } from '../repo/relations.ts';
import type { BlobStore } from '../storage/store.ts';
import { writeDossierNarrative, type DossierNarrative } from './dossier.ts';

export type ExportCheck = { name: string; label: string; ok: boolean; detail: string };

export type ExportEntity = { id: string; name: string; kind: string; detail: string; reasoning?: string };
export type ExportRelation = { from: string; to: string; kind: string };
export type ExportCq = {
  id: string; question: string; answered: boolean; sources: number;
  axis: string; done_looks_like: string;
  evidence?: { title: string; quote: string; source: string };
};

export type ProjectExport = {
  project: { id: string; title: string; description: string };
  definition: { summary: string; boundaries: string[] };
  materials: { id: string; title: string; source: string; excerpt: string; mime: string; image?: string }[];
  entities: ExportEntity[];
  relations: ExportRelation[];
  competency_questions: ExportCq[];
  self_check: ExportCheck[];
  ready: boolean;
  /** D-166b：模型据材料撰写的正文（可选；不回退时为空）。 */
  narrative?: DossierNarrative;
  markdown: string;
};

const COVERAGE_TARGET = 0.6;
/** 导出的 markdown 要自包含：图片内联；超过这个大小的图不内联（否则一份文档几十 MB）。 */
const INLINE_LIMIT = 500 * 1024;

const AXIS_LABEL: Record<string, string> = {
  info: '事实', trajectory: '历程', vision: '方向', position: '立场与边界',
};
const REL_VERB: Record<string, string> = {
  supports: '支持', challenges: '挑战', derived_from: '派生自', related_to: '相关于',
};
const CHECK_LABEL: Record<string, string> = {
  source_attribution: '来源可溯',
  cq_coverage: '问题覆盖',
  no_unresolved_conflicts: '无遗留冲突',
};

function axisLabel(axis: string): string {
  return AXIS_LABEL[axis] ?? '问题';
}

/** 把一段正文压成一句「人话」：去 markdown/空白，取到第一个句末或上限。 */
function cleanExcerpt(text: string, max = 160): string {
  const flat = String(text ?? '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^#{1,6}\s.*$/gm, ' ')
    .replace(/[*_>`~\[\]()!-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max);
  const stop = Math.max(cut.lastIndexOf('。'), cut.lastIndexOf('；'), cut.lastIndexOf('.'), cut.lastIndexOf(';'));
  return `${stop > 40 ? cut.slice(0, stop + 1) : cut}…`;
}

/** 从「项目定义卡」正文里解析一句话目标与边界（brief accept 写入的格式）。 */
function parseDefinition(text: string): { summary: string; boundaries: string[] } {
  const boundaries: string[] = [];
  const summary: string[] = [];
  for (const raw of String(text ?? '').split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('不做：') || line.startsWith('不做:')) boundaries.push(line.replace(/^不做[：:]\s*/, ''));
    else if (!boundaries.length) summary.push(line);
  }
  return { summary: summary.join(' ').trim(), boundaries };
}

/** 未答问题时，用「答出来长什么样」生成一句自然的缺口说明。 */
function gapHint(cq: ExportCq): string {
  return cq.done_looks_like
    ? `还缺能「${cq.done_looks_like}」的材料`
    : '还缺标了来源、能回答它的材料';
}

async function inlineImage(store: BlobStore | undefined, ref: string, mime: string): Promise<string | undefined> {
  if (!store || !ref || !mime.startsWith('image/')) return undefined;
  try {
    const { bytes } = await store.get(ref);
    if (bytes.length > INLINE_LIMIT) return undefined;
    return `data:${mime};base64,${bytes.toString('base64')}`;
  } catch {
    return undefined; /* 原件已释放或丢失：不内联，文档里如实说明 */
  }
}

export async function buildProjectExport(
  db: Database,
  clusterId: string,
  assetStore?: BlobStore,
  opts: { config?: Config; narrative?: boolean; fetchImpl?: FetchLike } = {},
): Promise<ProjectExport | undefined> {
  const cluster = await getCluster(db, clusterId);
  if (!cluster) return undefined;

  const memberIds = (cluster as { member_ids?: string[] }).member_ids ?? [];
  const all = await listItems(db);
  const byId = new Map(all.map((i) => [i.id, i]));
  const members = memberIds.map((id) => byId.get(id)).filter((i): i is NonNullable<typeof i> => Boolean(i));

  const cqItems = members.filter((i) => i.type === 'object.competency_question');
  /* 项目定义卡：brief accept 把目标/边界写进锚点条目（source_label = project_def:<clusterId>）。 */
  const defItem = all.find((i) => i.source_label === `project_def:${clusterId}`);
  const definition = parseDefinition(String(defItem?.fields?.content_text ?? ''));
  /* 实体 = concept/decision 成员；材料 = 其余 raw 成员。两者不再混在一起 dump。 */
  const entityItems = members.filter((i) => i.type === 'object.concept' || i.type === 'object.decision');
  const materialItems = members.filter((i) => i.type !== 'object.competency_question' && i.type !== 'object.concept' && i.type !== 'object.decision');

  /* answers 边是覆盖率的唯一口径（与项目页一致）；顺带拿到「被引用材料」用于溯源率。 */
  const rels = cqItems.length ? await listRelationsForItems(db, cqItems.map((i) => i.id)) : [];
  const answersByCq = new Map<string, string[]>();
  for (const r of rels) {
    if (r.kind !== 'answers') continue;
    const list = answersByCq.get(r.from_id) ?? [];
    list.push(r.to_id);
    answersByCq.set(r.from_id, list);
  }

  /* D-128 · P5：视觉资产把原图内联进 markdown（base64），导出的文档才能脱离本机打开。 */
  const materials = await Promise.all(materialItems.map(async (i) => {
    const label = String(i.source_label ?? '').trim();
    const locator = String(i.fields?.locator ?? '').trim();
    const mime = String(i.fields?.mime_type ?? '');
    const image = await inlineImage(assetStore, String(i.fields?.storage_ref ?? ''), mime);
    return {
      id: i.id,
      title: i.title,
      source: label || locator || '',
      excerpt: String(i.fields?.content_text ?? i.fields?.definition ?? '').slice(0, 400),
      mime,
      ...(image ? { image } : {}),
    };
  }));
  const materialById = new Map(materials.map((m) => [m.id, m]));

  const entities: ExportEntity[] = entityItems.map((i) => {
    const isDecision = i.type === 'object.decision';
    return {
      id: i.id,
      name: i.title,
      kind: isDecision ? 'decision' : String(i.fields?.entity_kind || 'concept'),
      detail: String(i.fields?.definition ?? i.fields?.statement ?? '').trim(),
      ...(isDecision && i.fields?.reasoning ? { reasoning: String(i.fields.reasoning) } : {}),
    };
  });

  /* 实体之间的关系（支持/挑战/派生）——只在实体集合内部取，读起来像一句话。 */
  const entityIds = new Set(entityItems.map((i) => i.id));
  const entRels = entityItems.length ? await listRelationsForItems(db, entityItems.map((i) => i.id)) : [];
  const nameOf = new Map(entityItems.map((i) => [i.id, i.title]));
  const relations: ExportRelation[] = entRels
    .filter((r) => r.kind in REL_VERB && entityIds.has(r.from_id) && entityIds.has(r.to_id))
    .map((r) => ({ from: nameOf.get(r.from_id) ?? r.from_id, to: nameOf.get(r.to_id) ?? r.to_id, kind: r.kind }));

  const competency_questions: ExportCq[] = cqItems.map((i) => {
    const linked = (answersByCq.get(i.id) ?? []).filter((id) => byId.has(id));
    const withSource = linked.find((id) => (materialById.get(id)?.source ?? '').length > 0);
    const evidence = withSource
      ? { title: materialById.get(withSource)!.title, quote: cleanExcerpt(materialById.get(withSource)!.excerpt), source: materialById.get(withSource)!.source }
      : undefined;
    return {
      id: i.id,
      question: String(i.fields?.question ?? i.title),
      answered: linked.length > 0,
      sources: linked.filter((id) => (materialById.get(id)?.source ?? '').length > 0).length,
      axis: String(i.fields?.axis ?? 'info'),
      done_looks_like: String(i.fields?.done_looks_like ?? ''),
      ...(evidence ? { evidence } : {}),
    };
  });

  const pending = await listProposals(db, 'pending');
  const conflicts = pending
    .filter((p) => p.kind === 'association' || p.kind === 'dedupe')
    .filter((p) => memberIds.includes(p.target_id) || (p.related_id ? memberIds.includes(p.related_id) : false));

  const answeredCqs = competency_questions.filter((c) => c.answered);
  const answeredWithSource = answeredCqs.filter((c) => c.sources > 0).length;
  const coverage = competency_questions.length ? answeredCqs.length / competency_questions.length : 0;

  const self_check: ExportCheck[] = [
    {
      name: 'source_attribution',
      label: CHECK_LABEL.source_attribution,
      ok: answeredCqs.length === 0 ? competency_questions.length === 0 : answeredWithSource === answeredCqs.length,
      detail: competency_questions.length === 0
        ? '没有能力问题：先定义要回答什么再导出'
        : answeredCqs.length === 0
          ? `0/${competency_questions.length} 条能力问题有材料支撑，溯源无从谈起`
          : `${answeredWithSource}/${answeredCqs.length} 条已答问题引用了带来源的材料`,
    },
    {
      name: 'cq_coverage',
      label: CHECK_LABEL.cq_coverage,
      ok: competency_questions.length === 0 ? false : coverage >= COVERAGE_TARGET,
      detail: competency_questions.length === 0
        ? '没有能力问题，覆盖率无法计算'
        : `${answeredCqs.length}/${competency_questions.length} 条已答（目标 ≥ ${Math.round(COVERAGE_TARGET * 100)}%）`,
    },
    {
      name: 'no_unresolved_conflicts',
      label: CHECK_LABEL.no_unresolved_conflicts,
      ok: conflicts.length === 0,
      detail: conflicts.length ? `${conflicts.length} 条冲突/去重提案仍待裁决` : '没有待裁决的冲突',
    },
  ];

  const ready = self_check.every((c) => c.ok);

  /* D-166b：可选模型成文。失败（无 key / 输出不可用）→ null，退回确定性成文。 */
  let narrative: DossierNarrative | null = null;
  if (opts.narrative && opts.config) {
    narrative = await writeDossierNarrative(opts.config, {
      projectTitle: cluster.title,
      summary: definition.summary,
      boundaries: definition.boundaries,
      materials: materials.map((m) => ({ id: m.id, title: m.title, source: m.source, excerpt: m.excerpt })),
      questions: competency_questions.map((c) => ({
        id: c.id, question: c.question, answered: c.answered,
        ...(c.evidence ? { evidence: c.evidence } : {}),
      })),
      entities: entities.map((e) => ({ name: e.name, kind: e.kind, detail: e.detail })),
    }, opts.fetchImpl);
  }

  return {
    project: { id: cluster.id, title: cluster.title, description: cluster.description },
    definition,
    materials,
    entities,
    relations,
    competency_questions,
    self_check,
    ready,
    ...(narrative ? { narrative } : {}),
    markdown: renderMarkdown({
      project: { title: cluster.title, description: cluster.description },
      definition,
      materials,
      entities,
      relations,
      competency_questions,
      self_check,
      ready,
      exported_at: new Date().toISOString().slice(0, 10),
      ...(narrative ? { narrative } : {}),
    }),
  };
}

/** 项目卷宗：给人读的。概述 → 要回答的问题（逐条给依据/缺口）→ 实体与决策 → 缺口 → 附录。 */
function renderMarkdown(input: {
  project: { title: string; description: string };
  definition: { summary: string; boundaries: string[] };
  materials: { title: string; source: string; excerpt: string; mime?: string; image?: string }[];
  entities: ExportEntity[];
  relations: ExportRelation[];
  competency_questions: ExportCq[];
  self_check: ExportCheck[];
  ready: boolean;
  exported_at: string;
  narrative?: DossierNarrative;
}): string {
  const answered = input.competency_questions.filter((c) => c.answered).length;
  const total = input.competency_questions.length;
  const summary = input.definition.summary || input.project.description.trim();
  const overview = input.narrative?.overview || summary || '_（还没有项目定义：在项目页用材料起草一份，采用后这里就有话说了）_';
  const unanswered = input.competency_questions.filter((c) => !c.answered);

  const lines: string[] = [
    `# ${input.project.title} · 项目卷宗`,
    '',
    `> 导出于 ${input.exported_at} ｜ 能力问题 ${answered}/${total} 已答 ｜ 导出前自检${input.ready ? '通过' : '未通过'}`,
  ];
  if (input.narrative) lines.push('>', '> 正文由模型据材料撰写，请过目；每条结论都指回了来源。');
  lines.push('');

  lines.push('## 项目概述', '');
  lines.push(overview, '');
  if (input.definition.boundaries.length) {
    lines.push('**这个项目不做什么**', '');
    for (const b of input.definition.boundaries) lines.push(`- ${b}`);
    lines.push('');
  }

  lines.push('## 这个项目要回答什么', '');
  if (total === 0) {
    lines.push('_还没有能力问题。_', '');
  } else {
    input.competency_questions.forEach((c, i) => {
      lines.push(`### ${i + 1}. ${c.question}　${c.answered ? '`已答`' : '`未答`'}`, '');
      lines.push(`<sub>${axisLabel(c.axis)}</sub>`, '');
      const written = input.narrative?.conclusions[c.id];
      if (written) lines.push(written, '');
      if (c.answered && c.evidence) {
        lines.push(`**依据**：《${c.evidence.title}》${c.evidence.source ? `（来源：${c.evidence.source}）` : ''}`, '');
        if (c.evidence.quote) lines.push(`> ${c.evidence.quote}`, '');
      } else if (c.answered) {
        lines.push('**依据**：已有材料挂上来，但还没有带来源的引用可展示。', '');
      } else if (!written) {
        lines.push(`**${gapHint(c)}。**`, '');
      }
    });
  }

  lines.push('## 关键实体与决策', '');
  if (input.entities.length === 0) {
    lines.push('_还没有实体地图。在项目页点「生成实体地图」可抽取人/系统/概念/决策。_', '');
  } else {
    const KIND_LABEL: Record<string, string> = { person: '人', system: '系统', concept: '概念', decision: '决策' };
    for (const e of input.entities) {
      const kind = KIND_LABEL[e.kind] ?? '概念';
      const tail = e.reasoning ? `（理由：${cleanExcerpt(e.reasoning, 80)}）` : '';
      lines.push(`- **${e.name}**（${kind}）：${cleanExcerpt(e.detail, 200) || '—'}${tail}`);
    }
    lines.push('');
    if (input.relations.length) {
      lines.push('**它们之间**', '');
      for (const r of input.relations) lines.push(`- ${r.from} ${REL_VERB[r.kind] ?? r.kind} ${r.to}`);
      lines.push('');
    }
  }

  lines.push('## 缺口与下一步', '');
  if (unanswered.length === 0) {
    lines.push('- 能力问题都已有材料支撑，可以接着补实体与决策的细节。', '');
  } else {
    for (const c of unanswered) lines.push(`- **${c.question}** —— ${gapHint(c)}。`);
    lines.push('');
  }

  lines.push('## 附录 · 材料与来源', '');
  if (input.materials.length === 0) {
    lines.push('_还没有材料。_', '');
  } else {
    for (const m of input.materials) {
      lines.push(`### ${m.title}`, '', m.source ? `来源：${m.source}` : '来源：未标注', '');
      if (m.image) lines.push(`![${m.title}](${m.image})`, '');
      else if ((m.mime ?? '').startsWith('image/')) lines.push('_（原图未内联：可能已释放或超过 500KB）_', '');
      const quote = cleanExcerpt(m.excerpt, 200);
      if (quote) lines.push(quote, '');
    }
  }

  lines.push('## 导出前自检', '');
  for (const c of input.self_check) lines.push(`- ${c.ok ? '✅' : '⚠️'} ${c.label}（${c.name}）：${c.detail}`);
  return `${lines.join('\n')}\n`;
}
