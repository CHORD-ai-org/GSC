/**
 * LLM 设置的**用户隔离**测试。
 *
 * 要证明的是三件事，缺一条这个改动就没有意义：
 *  1. 用户 A 配的 key / model 不会出现在 B 的解析结果里；
 *  2. 用户什么都没配时，回落到**全局默认**（管理员配的），再回落到**环境变量**；
 *  3. `key_source` 能说清这份 key 是谁的（界面要据此显示「用平台默认」还是「用自己的」）。
 */
import { describe, expect, it } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { readConfig } from '../config.ts';
import { llmPublicConfig, resolveLlmConfig, writeLlmApiKey, writeLlmSettings } from './settings.ts';

function tmpDir(): string {
  return mkdtempSync(path.join(tmpdir(), 'gsc-scope-'));
}

const A = 'usr_aaaaaaaa';
const B = 'usr_bbbbbbbb';

describe('LLM settings — per-user isolation', () => {
  it('A writes its own key: A sees it, B does not', () => {
    const dir = tmpDir();
    writeLlmApiKey(dir, 'key-of-a', 'deepseek', A);
    writeLlmSettings(dir, { provider: 'deepseek', base_url: 'https://api.deepseek.com/v1', model: 'deepseek-chat' }, A);

    expect(resolveLlmConfig(readConfig({}), dir, A).llmApiKey).toBe('key-of-a');
    expect(resolveLlmConfig(readConfig({}), dir, B).llmApiKey).toBe('');
  });

  it('B writing its own key never clobbers A (the bug this change exists to fix)', () => {
    const dir = tmpDir();
    writeLlmApiKey(dir, 'key-of-a', 'deepseek', A);
    writeLlmSettings(dir, { provider: 'deepseek', base_url: 'https://api.deepseek.com/v1', model: 'deepseek-chat' }, A);

    writeLlmApiKey(dir, 'key-of-b', 'deepseek', B);
    writeLlmSettings(dir, { provider: 'deepseek', base_url: 'https://api.deepseek.com/v1', model: 'deepseek-reasoner' }, B);

    expect(resolveLlmConfig(readConfig({}), dir, A).llmApiKey).toBe('key-of-a');
    expect(resolveLlmConfig(readConfig({}), dir, A).llmModel).toBe('deepseek-chat');
    expect(resolveLlmConfig(readConfig({}), dir, B).llmApiKey).toBe('key-of-b');
    expect(resolveLlmConfig(readConfig({}), dir, B).llmModel).toBe('deepseek-reasoner');
  });

  it('falls back to the admin default (global) when the user has none', () => {
    const dir = tmpDir();
    /* 管理员：写全局（scope 省略） */
    writeLlmApiKey(dir, 'platform-key', 'deepseek');
    writeLlmSettings(dir, { provider: 'deepseek', base_url: 'https://api.deepseek.com/v1', model: 'deepseek-chat' });

    /* 新用户什么都没配 → 直接用平台的 */
    const cfg = resolveLlmConfig(readConfig({}), dir, A);
    expect(cfg.llmApiKey).toBe('platform-key');
    expect(cfg.llmModel).toBe('deepseek-chat');
  });

  it('user key beats the platform default', () => {
    const dir = tmpDir();
    writeLlmApiKey(dir, 'platform-key', 'deepseek');
    writeLlmSettings(dir, { provider: 'deepseek', base_url: 'https://api.deepseek.com/v1' });
    writeLlmApiKey(dir, 'key-of-a', 'deepseek', A);

    expect(resolveLlmConfig(readConfig({}), dir, A).llmApiKey).toBe('key-of-a');
    expect(resolveLlmConfig(readConfig({}), dir, B).llmApiKey).toBe('platform-key');
  });

  it('env var is the last resort when neither user nor global key exists', () => {
    const dir = tmpDir();
    const envCfg = readConfig({ GSC_LLM_API_KEY: 'env-key', GSC_LLM_BASE_URL: 'https://api.deepseek.com/v1' });
    /* 没有任何文件配置 → 落到 base（即环境变量读出来的 Config） */
    expect(resolveLlmConfig(envCfg, dir, A).llmApiKey).toBe('env-key');
  });

  it('reports key_source so the UI can say "platform default" vs "yours"', () => {
    const dir = tmpDir();
    writeLlmApiKey(dir, 'platform-key', 'deepseek');
    writeLlmSettings(dir, { provider: 'deepseek', base_url: 'https://api.deepseek.com/v1' });

    expect(llmPublicConfig(readConfig({}), dir, A).key_source).toBe('platform');

    writeLlmApiKey(dir, 'key-of-a', 'deepseek', A);
    expect(llmPublicConfig(readConfig({}), dir, A).key_source).toBe('user');

    const empty = tmpDir();
    expect(llmPublicConfig(readConfig({}), empty, A).key_source).toBe('none');
  });

  it('a scoped write does not leak into the global file', () => {
    const dir = tmpDir();
    writeLlmSettings(dir, { model: 'global-model' });
    writeLlmSettings(dir, { model: 'a-model' }, A);

    expect(resolveLlmConfig(readConfig({}), dir, undefined).llmModel).toBe('global-model');
    expect(resolveLlmConfig(readConfig({}), dir, A).llmModel).toBe('a-model');
    /* 没配的用户继承全局，而不是 A 的 */
    expect(resolveLlmConfig(readConfig({}), dir, B).llmModel).toBe('global-model');
  });
});
