/**
 * G10 M5 — project export with self-check. Read-only, no new storage.
 *
 * 三个检查项都必须能真的失败，否则导出前的门是装饰：
 *   1. 溯源率：被能力问题引用（answers 边）的材料里，有多少带来源标注（source_label / locator）
 *      —— 不用 origin 兜底，否则「origin:user」会让这项永远绿。
 *   2. CQ 覆盖率：与项目页同源，按 answers 关系的存在性算，不看 done_looks_like 是否填了。
 *   3. 未裁决冲突：本 cluster 成员上还挂着的 association / dedupe 提案。
 */
import type { Database } from '../persistence/client.ts';
import { getCluster } from '../repo/clusters.ts';
import { listItems } from '../repo/items.ts';
import { listProposals } from '../repo/proposals.ts';
import { listRelationsForItems } from '../repo/relations.ts';
import type { BlobStore } from '../storage/store.ts';

export type ExportCheck = { name: string; ok: boolean; detail: string };
export type ProjectExport = {
  project: { id: string; title: string; description: string };
  materials: { id: string; title: string; source: string; excerpt: string; mime: string; image?: string }[];
  competency_questions: { id: string; question: string; answered: boolean; sources: number }[];
  self_check: ExportCheck[];
  ready: boolean;
  markdown: string;
};

const COVERAGE_TARGET = 0.6;
/** 导出的 markdown 要自包含：图片内联；超过这个大小的图不内联（否则一份文档几十 MB）。 */
const INLINE_LIMIT = 500 * 1024;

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
): Promise<ProjectExport | undefined> {
  const cluster = await getCluster(db, clusterId);
  if (!cluster) return undefined;

  const memberIds = (cluster as { member_ids?: string[] }).member_ids ?? [];
  const all = await listItems(db);
  const byId = new Map(all.map((i) => [i.id, i]));
  const members = memberIds.map((id) => byId.get(id)).filter((i): i is NonNullable<typeof i> => Boolean(i));

  const cqItems = members.filter((i) => i.type === 'object.competency_question');
  const materialItems = members.filter((i) => i.type !== 'object.competency_question');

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
  const sourceById = new Map(materials.map((m) => [m.id, m.source]));

  const competency_questions = cqItems.map((i) => {
    const linked = (answersByCq.get(i.id) ?? []).filter((id) => byId.has(id));
    return {
      id: i.id,
      question: String(i.fields?.question ?? i.title),
      answered: linked.length > 0,
      sources: linked.filter((id) => (sourceById.get(id) ?? '').length > 0).length,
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
      ok: answeredCqs.length === 0 ? competency_questions.length === 0 : answeredWithSource === answeredCqs.length,
      detail: competency_questions.length === 0
        ? '没有能力问题：先定义要回答什么再导出'
        : answeredCqs.length === 0
          ? `0/${competency_questions.length} 条能力问题有材料支撑，溯源无从谈起`
          : `${answeredWithSource}/${answeredCqs.length} 条已答问题引用了带来源的材料`,
    },
    {
      name: 'cq_coverage',
      ok: competency_questions.length === 0 ? false : coverage >= COVERAGE_TARGET,
      detail: competency_questions.length === 0
        ? '没有能力问题，覆盖率无法计算'
        : `${answeredCqs.length}/${competency_questions.length} 条已答（目标 ≥ ${Math.round(COVERAGE_TARGET * 100)}%）`,
    },
    {
      name: 'no_unresolved_conflicts',
      ok: conflicts.length === 0,
      detail: conflicts.length ? `${conflicts.length} 条冲突/去重提案仍待裁决` : '没有待裁决的冲突',
    },
  ];

  const ready = self_check.every((c) => c.ok);

  return {
    project: { id: cluster.id, title: cluster.title, description: cluster.description },
    materials,
    competency_questions,
    self_check,
    ready,
    markdown: renderMarkdown({
      project: { title: cluster.title, description: cluster.description },
      materials,
      competency_questions,
      self_check,
      ready,
      exported_at: new Date().toISOString().slice(0, 10),
    }),
  };
}

/** 交接文档：给人读的，按「结论 → 问题 → 材料 → 自检」顺序。 */
function renderMarkdown(input: {
  project: { title: string; description: string };
  materials: { title: string; source: string; excerpt: string; mime?: string; image?: string }[];
  competency_questions: { question: string; answered: boolean; sources: number }[];
  self_check: ExportCheck[];
  ready: boolean;
  exported_at: string;
}): string {
  const answered = input.competency_questions.filter((c) => c.answered).length;
  const total = input.competency_questions.length;
  const lines: string[] = [
    `# ${input.project.title}`,
    '',
    `> 导出于 ${input.exported_at} · 能力问题 ${answered}/${total} 已答 · 自检${input.ready ? '通过' : '未通过'}`,
    '',
  ];
  if (input.project.description.trim()) {
    lines.push('## 一句话', '', input.project.description.trim(), '');
  }
  lines.push('## 能力问题', '');
  if (total === 0) {
    lines.push('_未定义能力问题。_', '');
  } else {
    for (const c of input.competency_questions) {
      lines.push(`- ${c.answered ? '[已答]' : '[未答]'} ${c.question}${c.answered ? `（${c.sources} 条来源）` : ''}`);
    }
    lines.push('');
  }
  lines.push('## 材料', '');
  if (input.materials.length === 0) {
    lines.push('_还没有材料。_', '');
  } else {
    for (const m of input.materials) {
      lines.push(`### ${m.title}`, '', m.source ? `来源：${m.source}` : '来源：未标注', '');
      if (m.image) {
        lines.push(`![${m.title}](${m.image})`, '');
      } else if ((m.mime ?? '').startsWith('image/')) {
        lines.push('_（原图未内联：可能已释放或超过 500KB）_', '');
      }
      if (m.excerpt) lines.push(m.excerpt, '');
    }
  }
  lines.push('## 导出前自检', '');
  for (const c of input.self_check) {
    lines.push(`- ${c.ok ? '✅' : '⚠️'} ${c.name}：${c.detail}`);
  }
  return `${lines.join('\n')}\n`;
}
