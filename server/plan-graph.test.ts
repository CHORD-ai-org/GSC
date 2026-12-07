import { describe, expect, it } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createDatabase, type DatabaseHandle } from './persistence/client.ts';
import { migrationSql } from './persistence/migrate.ts';
import { conversations, messages, tasks, taskStages } from './persistence/schema.ts';
import {
  createTask, getTaskWithStages, patchTask, commentToPatch, previewStageDiff,
  listStageComments, addBlock, listTaskPatches,
} from './repo/chat.ts';

async function fresh(): Promise<DatabaseHandle> {
  const handle = createDatabase();
  await handle.exec(migrationSql());
  const now = new Date();
  await handle.db.insert(conversations).values({ id: 'cnv_pg', title: 'plan', created_at: now });
  await handle.db.insert(messages).values({ id: 'msg_pg', conversation_id: 'cnv_pg', role: 'user', content: 'go', created_at: now });
  return handle;
}

describe('V3.1 — plan graph', () => {
  it('migration defaults keep legacy plans unchanged (plan_version=1, empty fields)', async () => {
    const handle = await fresh();
    const proj = await createTask(handle.db, {
      message_id: 'msg_pg', title: 'legacy', goal: 'g',
      stages: [{ kind: 'collect', name: 'one' }],
    });
    expect(proj.task.plan_version).toBe(1);
    expect(proj.stages[0].phase).toBe('');
    expect(proj.stages[0].assumption).toBe('');
    expect(proj.stages[0].acceptance).toBe('');
    const read = await getTaskWithStages(handle.db, proj.task.id);
    expect(read?.stages[0].steps).toEqual([]);
  });

  it('persists new stage fields via PATCH and previews a node-scoped diff', async () => {
    const handle = await fresh();
    const proj = await createTask(handle.db, {
      message_id: 'msg_pg', title: 'graph', goal: 'g',
      stages: [{ kind: 'collect', name: 'collect', phase: 'discover', assumption: 'A', acceptance: 'B' }],
    });
    const stageId = proj.stages[0].id;
    const op = commentToPatch(stageId, '先分类，不要直接融合');
    const diff = await previewStageDiff(handle.db, proj.task.id, [op]);
    expect(diff).toHaveLength(1);
    expect(diff[0].changes[0].field).toBe('assumption');
    expect(diff[0].changes[0].before).toBe('A');
    expect(diff[0].changes[0].after).toBe('先分类，不要直接融合');

    await patchTask(handle.db, proj.task.id, [op as never], proj.task.version);
    const read = await getTaskWithStages(handle.db, proj.task.id);
    expect(read?.stages[0].assumption).toBe('先分类，不要直接融合');
    expect(read?.stages[0].phase).toBe('discover');
  });

  it('comment -> PATCH is idempotent (op_hash replay, one event)', async () => {
    const handle = await fresh();
    const proj = await createTask(handle.db, {
      message_id: 'msg_pg', title: 'idem', goal: 'g',
      stages: [{ kind: 'collect', name: 'collect' }],
    });
    const op = commentToPatch(proj.stages[0].id, '同一条评论');
    const first = await patchTask(handle.db, proj.task.id, [op as never], proj.task.version);
    const second = await patchTask(handle.db, proj.task.id, [op as never], first.applied.length ? proj.task.version + 1 : proj.task.version);
    expect(first.applied).toHaveLength(1);
    expect(second.replayed).toBe(1);
    expect(second.applied).toHaveLength(0);
  });

  it('stage comments reuse message_blocks(ref_id=stage_id) and are listed back', async () => {
    const handle = await fresh();
    const proj = await createTask(handle.db, {
      message_id: 'msg_pg', title: 'comments', goal: 'g',
      stages: [{ kind: 'confirm', name: 'onboarding' }],
    });
    await addBlock(handle.db, 'msg_pg', {
      kind: 'note', ref_id: proj.stages[0].id, content: '这个阶段的假设要改',
    });
    const comments = await listStageComments(handle.db, proj.task.id);
    expect(comments).toHaveLength(1);
    expect(comments[0].ref_id).toBe(proj.stages[0].id);
    expect(comments[0].content).toBe('这个阶段的假设要改');
  });
});
