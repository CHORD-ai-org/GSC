import { describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { createDatabase } from '../persistence/client.ts';
import { migrationSql } from '../persistence/migrate.ts';
import { usageLedger, users } from '../persistence/schema.ts';
import { readConfig } from '../config.ts';
import { withAcContext } from './ac-context.ts';
import { chatComplete } from './llm.ts';

const USER = 'usr_ac_test';

function llmFetch(model = 'deepseek-v4.1-flash') {
  return (async () => new Response(JSON.stringify({
    id: 'chatcmpl_1', object: 'chat.completion', created: 0, model,
    choices: [{ index: 0, message: { role: 'assistant', content: 'OK' }, finish_reason: 'stop' }],
    usage: { prompt_tokens: 1000, completion_tokens: 200, total_tokens: 1200 },
  }), { status: 200, headers: { 'content-type': 'application/json' } })) as typeof fetch;
}

async function ledger() {
  const handle = createDatabase();
  await handle.exec(migrationSql());
  await handle.db.insert(users).values({ id: USER, name: 'AC fixture', created_at: new Date() });
  return handle;
}

describe('A2 — request-scoped AC metering', () => {
  it('writes one ac row after a billable LLM call', async () => {
    const handle = await ledger();
    const config = readConfig({ GSC_LLM_API_KEY: 'test', GSC_LLM_MODEL: 'deepseek-v4.1-flash', GSC_LLM_BASE_URL: 'https://api.deepseek.com/v1' });
    await withAcContext({ db: handle.db, userId: USER, skip: false }, async () => {
      const result = await chatComplete(config, [{ role: 'user', content: 'hi' }], llmFetch());
      expect(result.content).toBe('OK');
    });
    const rows = await handle.db.select().from(usageLedger).where(eq(usageLedger.user_id, USER));
    expect(rows).toHaveLength(1);
    expect(rows[0].kind).toBe('ac');
    expect(rows[0].amount).toBeGreaterThan(0);
    expect(rows[0].model).toBe('deepseek-v4.1-flash');
  });

  it('does not bill skipped contexts (browser / health probe)', async () => {
    const handle = await ledger();
    const config = readConfig({ GSC_LLM_API_KEY: 'test', GSC_LLM_MODEL: 'deepseek-v4.1-flash', GSC_LLM_BASE_URL: 'https://api.deepseek.com/v1' });
    await withAcContext({ db: handle.db, userId: USER, skip: true }, async () => {
      await chatComplete(config, [{ role: 'user', content: 'ping' }], llmFetch());
    });
    const rows = await handle.db.select().from(usageLedger).where(eq(usageLedger.user_id, USER));
    expect(rows).toHaveLength(0);
  });

  it('does not guess a price for unknown models', async () => {
    const handle = await ledger();
    const config = readConfig({ GSC_LLM_API_KEY: 'test', GSC_LLM_MODEL: 'deepseek-v4.1-flash', GSC_LLM_BASE_URL: 'https://api.deepseek.com/v1' });
    await withAcContext({ db: handle.db, userId: USER, skip: false }, async () => {
      await chatComplete(config, [{ role: 'user', content: 'hi' }], llmFetch('totally-unknown-model'));
    });
    const rows = await handle.db.select().from(usageLedger).where(eq(usageLedger.user_id, USER));
    expect(rows).toHaveLength(0);
  });

  it('does not bill calls outside a request context', async () => {
    const handle = await ledger();
    const config = readConfig({ GSC_LLM_API_KEY: 'test', GSC_LLM_MODEL: 'deepseek-v4.1-flash', GSC_LLM_BASE_URL: 'https://api.deepseek.com/v1' });
    await chatComplete(config, [{ role: 'user', content: 'hi' }], llmFetch());
    const rows = await handle.db.select().from(usageLedger).where(eq(usageLedger.user_id, USER));
    expect(rows).toHaveLength(0);
  });
});
