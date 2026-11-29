import { describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { readConfig } from '../config.ts';
import {
  currentProviderId,
  llmPublicConfig,
  markLlmVerified,
  resolveLlmConfig,
  writeLlmApiKey,
  writeLlmSettings,
  writeLocalUserId,
} from './settings.ts';

function tmpDir(): string {
  return mkdtempSync(path.join(tmpdir(), 'gsc-settings-'));
}

describe('LLM settings — per-provider keys + safe merge writes', () => {
  it('writeLlmSettings merges: unrelated keys (local_user_id) survive a settings save', () => {
    const dir = tmpDir();
    writeLocalUserId(dir, 'usr_abc');
    writeLlmSettings(dir, { base_url: 'https://api.deepseek.com/v1', model: 'deepseek-chat' });
    const raw = JSON.parse(readFileSync(path.join(dir, 'settings.json'), 'utf8')) as Record<string, unknown>;
    expect(raw.local_user_id).toBe('usr_abc');
    expect(raw.base_url).toBe('https://api.deepseek.com/v1');
    expect(raw.model).toBe('deepseek-chat');
  });

  it('keeps a separate key slot per provider — switching never wipes another credential', () => {
    const dir = tmpDir();
    writeLlmApiKey(dir, 'mimo-key', 'mimo');
    writeLlmApiKey(dir, 'claude-key', 'claude');
    writeLlmSettings(dir, { provider: 'claude', base_url: 'https://api.anthropic.com/v1' });
    expect(resolveLlmConfig(readConfig({}), dir).llmApiKey).toBe('claude-key');
    writeLlmSettings(dir, { provider: 'mimo', base_url: 'https://token-plan-cn.xiaomimimo.com/v1' });
    expect(resolveLlmConfig(readConfig({}), dir).llmApiKey).toBe('mimo-key');
  });

  it('reports provider + key status through llmPublicConfig and detects provider from the URL', () => {
    const dir = tmpDir();
    writeLlmApiKey(dir, 'sk-ant-secret', 'claude');
    writeLlmSettings(dir, { base_url: 'https://api.anthropic.com/v1', model: 'claude-sonnet-4-5' });
    expect(currentProviderId(dir)).toBe('claude');
    const pub = llmPublicConfig(readConfig({}), dir);
    expect(pub.provider).toBe('claude');
    expect(pub.key_set).toBe(true);
    expect(pub.key_hint.startsWith('sk-a')).toBe(true);
    // The claude key must not leak into another provider's effective config.
    writeLlmSettings(dir, { provider: 'openai', base_url: 'https://api.openai.com/v1' });
    expect(llmPublicConfig(readConfig({}), dir)).toMatchObject({ provider: 'openai', key_set: false });
  });

  it('the legacy single-slot key acts as the mimo key (single-slot era migration)', () => {
    const dir = tmpDir();
    writeLlmApiKey(dir, 'legacy-key', 'mimo');
    writeLlmSettings(dir, { base_url: 'https://token-plan-cn.xiaomimimo.com/v1' });
    expect(resolveLlmConfig(readConfig({}), dir).llmApiKey).toBe('legacy-key');
  });
});

describe('E1 — single effective config + generation cache + verified state', () => {
  it('invalidates the cache on key and settings writes', () => {
    const dir = tmpDir();
    writeLlmSettings(dir, { provider: 'deepseek', base_url: 'https://api.deepseek.com/v1' });
    writeLlmApiKey(dir, 'first-key', 'deepseek');
    expect(resolveLlmConfig(readConfig({}), dir).llmApiKey).toBe('first-key');
    writeLlmApiKey(dir, 'second-key', 'deepseek');
    expect(resolveLlmConfig(readConfig({}), dir).llmApiKey).toBe('second-key');
    writeLlmSettings(dir, { model: 'deepseek-reasoner' });
    expect(resolveLlmConfig(readConfig({}), dir).llmModel).toBe('deepseek-reasoner');
  });

  it('keeps key_set and key_verified distinct', () => {
    const dir = tmpDir();
    writeLlmApiKey(dir, 'sk-secret-code', 'deepseek');
    writeLlmSettings(dir, { provider: 'deepseek', base_url: 'https://api.deepseek.com/v1' });
    const base = readConfig({});
    expect(llmPublicConfig(base, dir)).toMatchObject({ key_set: true, key_verified: false });
    markLlmVerified('deepseek', true);
    const verified = llmPublicConfig(base, dir);
    expect(verified.key_verified).toBe(true);
    expect(verified.verified_at).toMatch(/^\d{4}-/);
    markLlmVerified('deepseek', false);
    expect(llmPublicConfig(base, dir).key_verified).toBe(false);
  });
});

describe('E1 — provider inference includes env fallback', () => {
  it('reports the env provider when settings have no explicit provider', () => {
    const dir = tmpDir();
    const base = readConfig({ GSC_LLM_BASE_URL: 'https://api.deepseek.com/v1' });
    expect(llmPublicConfig(base, dir).provider).toBe('deepseek');
  });
});

describe('E1 — cache isolation across base configs', () => {
  it('does not leak allowPrivateIngest between two routers on the same dataDir', () => {
    const dir = tmpDir();
    const strict = readConfig({});
    const loose = readConfig({ GSC_INGEST_ALLOW_PRIVATE: '1' });
    expect(resolveLlmConfig(strict, dir).allowPrivateIngest).toBe(false);
    expect(resolveLlmConfig(loose, dir).allowPrivateIngest).toBe(true);
    expect(resolveLlmConfig(strict, dir).allowPrivateIngest).toBe(false);
  });
});
