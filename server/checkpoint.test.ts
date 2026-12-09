import { describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { readConfig } from './config.ts';
import { createDatabase } from './persistence/client.ts';
import type { DatabaseHandle } from './persistence/client.ts';
import { migrationSql } from './persistence/migrate.ts';
import {
  createConversation, createTask, transitionStage, getTaskWithStages,
  listTaskCheckpoints, rollbackStageToCheckpoint, authorizeTask,
  getConversationSettings, setConversationCheckin,
} from './repo/chat.ts';

async function fresh(): Promise<{ handle: DatabaseHandle; dir: string }> {
  const dir = mkdtempSync(path.join(tmpdir(), 'gsc-ckp-'));
  const handle = createDatabase();
  await handle.exec(migrationSql());
  return { handle, dir };
}

async function seed(handle: DatabaseHandle, reversible = true) {
  const now = new Date();
  await handle.db.insert((await import('./persistence/schema.ts')).conversations)
    .values({ id: 'cnv_c', title: 'c', created_at: now });
  await handle.db.insert((await import('./persistence/schema.ts')).messages)
    .values({ id: 'msg_c', conversation_id: 'cnv_c', role: 'user', content: 'go', created_at: now });
  return createTask(handle.db, {
    message_id: 'msg_c', title: 'T', goal: 'g',
    stages: [{ kind: 'collect', name: '查找数据', reversible }],
  });
}

describe('V3.3 检查点 / 回滚 / 不可逆（D-126）', () => {
  it('状态迁移写检查点；回滚把段恢复为 pending（审计化）', async () => {
    const { handle, dir } = await fresh();
    try {
      const { task, stages } = await seed(handle);
      const st = stages[0];
      await transitionStage(handle.db, st.id, 'running');
      const cps = await listTaskCheckpoints(handle.db, task.id);
      expect(cps.length).toBeGreaterThanOrEqual(1); // 每次状态迁移一行
      expect(cps[0].state_hash).toMatch(/^[0-9a-f]{40}$/);

      await transitionStage(handle.db, st.id, 'failed', { detail: 'boom' });
      const runningCp = (await listTaskCheckpoints(handle.db, task.id)).find((c) => c.action.includes('->running'));
      expect(runningCp).toBeTruthy();
      const rolled = await rollbackStageToCheckpoint(handle.db, task.id, runningCp!.id);
      expect(rolled.status).toBe('pending');

      const { taskEvents } = await import('./persistence/schema.ts');
      const evs = await handle.db.select().from(taskEvents);
      expect(evs.some((e) => e.action === 'stage_rollback')).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('不可逆段标记落库；失败不自动重试（attempts 不涨）', async () => {
    const { handle, dir } = await fresh();
    try {
      const orch = await import('./agent/orchestrator.ts');
      const { task, stages } = await seed(handle, false);
      expect(stages[0].reversible).toBe(0);

      const config = readConfig({ PGLITE_DIR: './.data/_unused', GSC_LLM_API_KEY: 'k' });
      const executor = { execute: async () => { throw new Error('boom'); } };
      await orch.runStages(handle.db, config, task.id, { executor, sleep: async () => {}, backoffMs: [0, 0, 0] });
      const after = (await getTaskWithStages(handle.db, task.id))!;
      const st = after.stages[0];
      expect(st.status).toBe('failed');
      expect(st.attempts).toBe(0); // 不可逆：一次即败，不重试
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('可逆段失败仍重试（attempts ≥1）', async () => {
    const { handle, dir } = await fresh();
    try {
      const orch = await import('./agent/orchestrator.ts');
      const { task } = await seed(handle, true);
      const config = readConfig({ PGLITE_DIR: './.data/_unused', GSC_LLM_API_KEY: 'k' });
      const executor = { execute: async () => { throw new Error('boom'); } };
      await orch.runStages(handle.db, config, task.id, { executor, sleep: async () => {}, backoffMs: [0, 0, 0] });
      const after = (await getTaskWithStages(handle.db, task.id))!;
      expect(after.stages[0].status).toBe('failed');
      expect(after.stages[0].attempts).toBeGreaterThanOrEqual(1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('授权闸门：requires_authorization 落库；authorizeTask 幂等', async () => {
    const { handle, dir } = await fresh();
    try {
      const now = new Date();
      const schema = await import('./persistence/schema.ts');
      await handle.db.insert(schema.conversations).values({ id: 'cnv_a', title: 'a', created_at: now });
      await handle.db.insert(schema.messages).values({ id: 'msg_a', conversation_id: 'cnv_a', role: 'user', content: 'go', created_at: now });
      const { task } = await createTask(handle.db, {
        message_id: 'msg_a', title: 'T', goal: 'g', requires_authorization: true,
        stages: [{ kind: 'collect', name: '查找数据' }],
      });
      expect(task.requires_authorization).toBe(1);
      expect(task.authorized_at).toBeNull();
      const a1 = await authorizeTask(handle.db, task.id);
      expect(a1.authorized_at).toBeTruthy();
      const a2 = await authorizeTask(handle.db, task.id);
      expect(a2.authorized_at).toBe(a1.authorized_at); // 幂等
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('check-in 设置：默认 0；范围钳到 0..1440', async () => {
    const { handle, dir } = await fresh();
    try {
      const conv = await createConversation(handle.db, 's');
      expect((await getConversationSettings(handle.db, conv.id))!.checkin_minutes).toBe(0);
      expect((await setConversationCheckin(handle.db, conv.id, 30))!.checkin_minutes).toBe(30);
      expect((await setConversationCheckin(handle.db, conv.id, 99999))!.checkin_minutes).toBe(1440);
      expect((await setConversationCheckin(handle.db, conv.id, -5))!.checkin_minutes).toBe(0);
      expect(await getConversationSettings(handle.db, 'cnv_none')).toBeUndefined();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
