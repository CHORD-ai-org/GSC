import { describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createDatabase } from './persistence/client.ts';
import { migrationSql } from './persistence/migrate.ts';
import { createItem } from './repo/items.ts';
import { createTagDefinition, listMetaGroups, createTagValue, setTagValueConfirmed } from './repo/tags.ts';
import { createUser } from './repo/users.ts';
import { buildProfileFragments } from './agent/fragments.ts';

async function fresh() {
  const dir = mkdtempSync(path.join(tmpdir(), 'gsc-frag-'));
  const handle = createDatabase();
  await handle.exec(migrationSql());
  return { handle, dir };
}

describe('G4A-1：画像碎片装配', () => {
  it('confirmed 断言→trait/experience/expertise 分派；未 confirmed 被过滤', async () => {
    const { handle, dir } = await fresh();
    try {
      const groups = await listMetaGroups(handle.db);
      const gp = groups.find((g) => g.key === '用户画像')!;
      const ge = groups.find((g) => g.key === '个人经历')!;
      const dTrait = await createTagDefinition(handle.db, { name: '工具链偏好', group_ids: [gp.id] });
      const dExp = await createTagDefinition(handle.db, { name: '教育经历', group_ids: [ge.id] });
      const dExp2 = await createTagDefinition(handle.db, { name: '专长领域', group_ids: [gp.id] });
      const user = await createUser(handle.db, 'Ceaser');
      const item = await createItem(handle.db, { type: 'raw.document', title: '我', domain: 'user', origin: 'user', fields: {} });
      const add = async (definition_id: string, value: string, confirmed: boolean) => {
        const r = await createTagValue(handle.db, { definition_id, item_id: item.id, value }, user.id);
        if (r.ok && confirmed) await setTagValueConfirmed(handle.db, r.value.id, true, user.id);
      };
      await add(dTrait.id, 'TypeScript 终端流', true);
      await add(dExp.id, '2024 转向 AI', true);
      await add(dExp2.id, '系统设计', true);
      await add(dTrait.id, '未确认草稿', false);

      const { fragments } = await buildProfileFragments(handle.db);
      const kinds = new Set(fragments.map((f) => f.kind));
      expect(kinds.has('trait')).toBe(true);
      expect(kinds.has('experience')).toBe(true);
      expect(kinds.has('expertise')).toBe(true);
      expect(kinds.has('ask')).toBe(true); // 四问卡必在
      expect(fragments.some((f) => f.conclusion === '未确认草稿')).toBe(false); // confirmed 过滤
      expect(fragments.some((f) => f.kind === 'placeholder')).toBe(false); // 两组都有值→无占位
      const trait = fragments.find((f) => f.kind === 'trait')!;
      expect(trait.source_ids).toContain(item.id); // G4B：证据链来源条目
      expect(fragments.find((f) => f.id === 'ask_info')!.source_ids.length).toBeGreaterThan(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('维度组零 confirmed → placeholder 虚线占位（诚实设计）', async () => {
    const { handle, dir } = await fresh();
    try {
      const { fragments } = await buildProfileFragments(handle.db);
      const placeholders = fragments.filter((f) => f.kind === 'placeholder');
      expect(placeholders.length).toBe(2); // 用户画像+个人经历均空
      expect(placeholders.map((p) => p.dimension).sort()).toEqual(['个人经历', '用户画像']);
      expect(placeholders.every((p) => p.source_ids.length === 0)).toBe(true);
      expect(fragments.filter((f) => f.kind === 'ask')).toHaveLength(4); // 四问卡
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('vision=inferred 标注严格', async () => {
    const { handle, dir } = await fresh();
    try {
      const { fragments } = await buildProfileFragments(handle.db);
      const vision = fragments.find((f) => f.id === 'ask_vision')!;
      expect(vision.confidence).toBe('inferred');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
