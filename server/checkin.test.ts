import { describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createDatabase } from './persistence/client.ts';
import type { DatabaseHandle } from './persistence/client.ts';
import { migrationSql } from './persistence/migrate.ts';
import {
  addMessage, createConversation, createTask, listMessages, setConversationCheckin, setTaskStatus,
} from './repo/chat.ts';
import { runConversationCheckins } from './agent/checkin.ts';

async function fresh(): Promise<{ handle: DatabaseHandle; dir: string }> {
  const dir = mkdtempSync(path.join(tmpdir(), 'gsc-checkin-'));
  const handle = createDatabase();
  await handle.exec(migrationSql());
  return { handle, dir };
}

describe('V3.3 混合主动 check-in（默认关；静置提醒一次；动作重置）', () => {
  it('未开启（默认 0）→ 不扫描、不提醒', async () => {
    const { handle, dir } = await fresh();
    try {
      const conv = await createConversation(handle.db, 'c');
      const { message } = await addMessage(handle.db, conv.id, 'user', '整理数据', []);
      await createTask(handle.db, { message_id: message.id, title: 'T', goal: 'g', stages: [{ kind: 'collect', name: '查找' }] });
      const r = await runConversationCheckins(handle.db, new Date(Date.now() + 10 * 3600_000));
      expect(r.scanned).toBe(0);
      expect(r.fired).toBe(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('开启后静置超时提醒一次；同窗口不重复；新动作重置后再次提醒', async () => {
    const { handle, dir } = await fresh();
    try {
      const conv = await createConversation(handle.db, 'c');
      const { message } = await addMessage(handle.db, conv.id, 'user', '整理数据', []);
      await createTask(handle.db, { message_id: message.id, title: 'T', goal: 'g', stages: [{ kind: 'collect', name: '查找' }] });
      await setConversationCheckin(handle.db, conv.id, 30);

      const t0 = new Date();
      const after1 = await runConversationCheckins(handle.db, new Date(t0.getTime() + 90 * 60_000));
      expect(after1.fired).toBe(1);
      const notes1 = (await listMessages(handle.db, conv.id)).flatMap((m) => m.content);
      void notes1;
      const blocks = await (await import('./repo/chat.ts')).listBlocks(handle.db, (await listMessages(handle.db, conv.id)).map((m) => m.id));
      expect(blocks.some((b) => b.kind === 'note' && b.content.includes('进度提醒'))).toBe(true);

      // 同窗口 → 不重复
      const again = await runConversationCheckins(handle.db, new Date(t0.getTime() + 91 * 60_000));
      expect(again.fired).toBe(0);

      // 新动作（用户发消息）→ 活动时间刷新；再等超时 → 可再次提醒
      await addMessage(handle.db, conv.id, 'user', '继续', []);
      const reset = await runConversationCheckins(handle.db, new Date(Date.now() + 200 * 60_000));
      expect(reset.fired).toBe(1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('没有未完成任务 → 不提醒', async () => {
    const { handle, dir } = await fresh();
    try {
      const conv = await createConversation(handle.db, 'c');
      const { message } = await addMessage(handle.db, conv.id, 'user', '整理数据', []);
      const { task } = await createTask(handle.db, { message_id: message.id, title: 'T', goal: 'g', stages: [{ kind: 'collect', name: '查找' }] });
      await setTaskStatus(handle.db, task.id, 'done');
      await setConversationCheckin(handle.db, conv.id, 30);
      const r = await runConversationCheckins(handle.db, new Date(Date.now() + 120 * 60_000));
      expect(r.fired).toBe(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
