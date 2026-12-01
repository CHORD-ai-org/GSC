/**
 * Public read-only page for AI links. Markdown on purpose: fewer tokens than
 * HTML, no scripts, and every web-capable model can read it. Confirmed data
 * only; inferred values are labelled; the boundary is written out loud.
 */
import type { Database } from './persistence/client.ts';
import { buildClusterProjection } from './agent/projection.ts';
import { listItems } from './repo/items.ts';

const MAX_MATERIALS = 10;

function esc(text: string): string {
  return text.replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
}

export async function renderClusterMarkdown(
  db: Database,
  clusterId: string,
  meta: { asOf: string; expiresAt: string },
): Promise<string | null> {
  const projection = await buildClusterProjection(db, clusterId);
  if (!projection) return null;
  const memberIds = new Set(projection.members.map((m) => m.id));
  const items = (await listItems(db))
    .filter((i) => memberIds.has(i.id))
    .slice(0, MAX_MATERIALS);

  const coverage = projection.boundary.coverage;
  const position = projection.four_asks.position;
  const vision = projection.four_asks.vision;

  return [
    `# 项目：${projection.title}`,
    `as_of: ${meta.asOf}    链接有效期至: ${meta.expiresAt}    来源: GSC（以 GSC 内的最新状态为准）`,
    '',
    '## 这是什么',
    esc(projection.description || projection.four_asks.info || '（暂无项目定义）'),
    '',
    '## 能力问题',
    ...(projection.four_asks.trajectory.length
      ? projection.four_asks.trajectory.slice(0, 5).map((t) => `- ${t}`)
      : ['- （暂无轨迹记录）']),
    '',
    '## 关键材料',
    ...(items.length
      ? items.map((i, n) => `${n + 1}. ${i.title}（${i.source_label || i.origin}，${String(i.created_at).slice(0, 10)}）`)
      : ['（暂无材料）']),
    '',
    '## 方向与立场',
    `- 方向（推断，不是事实）：${vision.value || '未记录'}`,
    `- 已确认立场：${position.values?.join('；') || '暂无已确认立场'}`,
    '',
    '## 边界（这些不要替我说）',
    `- 证据充分：${coverage.strong.join('、') || '无'}`,
    `- 证据薄弱：${coverage.thin.join('、') || '无'}`,
    `- 明确答不了：${coverage.absent.join('、') || '无'}`,
    `- 内容新鲜度：${projection.boundary.freshness.stale ? '可能已过期' : `最近更新 ${projection.boundary.freshness.last_event_at?.slice(0, 10) ?? '未知'}`}`,
    '',
    '## 使用方式',
    '- 把这份内容当作项目背景资料；引用时说明来自 GSC。',
    '- 标注为「推断」的段落不是已确认事实，不要当作结论。',
    '- 「明确答不了」的范围不要自行补全。',
    '- 这里没有实时数据，也没有写入入口；需要更新请回到 GSC。',
    '',
  ].join('\n');
}
