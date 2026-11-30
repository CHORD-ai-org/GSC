import { describe, expect, it } from 'vitest';
import { createDatabase } from './persistence/client.ts';
import { migrationSql } from './persistence/migrate.ts';
import { createItem, getItem } from './repo/items.ts';
import { requiredFieldsFor } from '../src/lib/items.ts';

/**
 * G10 M1：能力问题（object.competency_question）是新加的对象类型，
 * 这里钉住「三个字段能存能读」——它是项目生成器后面所有判定的输入，不能悄悄丢字段。
 */
describe('competency questions (G10 M1)', () => {
  it('round-trips question / axis / done_looks_like', async () => {
    const handle = createDatabase();
    await handle.exec(migrationSql());

    const created = await createItem(handle.db, {
      type: 'object.competency_question',
      title: '为什么三个月没拿到付费用户？',
      domain: 'knowledge',
      origin: 'user',
      fields: {
        question: '这个项目为什么在三个月内没有拿到第一批付费用户？',
        axis: 'trajectory',
        done_looks_like: '能列出三个原因，每个都有材料支撑',
      },
    });

    const read = await getItem(handle.db, created.id);
    expect(read?.type).toBe('object.competency_question');
    expect(read?.fields.question).toContain('第一批付费用户');
    expect(read?.fields.axis).toBe('trajectory');
    expect(read?.fields.done_looks_like).toContain('材料支撑');
  });

  it('declares question as the only required field (contract layer enforces it)', () => {
    /* 必填校验在 router 的 validateCreateItemBody（服务层），repo 不做——
       所以这里钉住声明本身，避免以后有人把 question 从必填里去掉。 */
    expect(requiredFieldsFor('object.competency_question')).toEqual(['question']);
  });
});
