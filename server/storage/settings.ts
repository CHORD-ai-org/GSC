/**
 * Runtime LLM settings (Settings UI → server). The API key NEVER lives here —
 * it goes to the AES-GCM secret store (D-069) under a per-provider id. This
 * file only holds non-sensitive provider selection (provider + base URL + model).
 *
 * Per-provider keys ("different providers require different keys"): each
 * provider keeps its own key slot so switching providers never wipes another
 * provider's credential. The legacy single-slot id `llm_api_key` doubles as the
 * mimo slot (that is what the single-slot era configured).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Config } from '../config.ts';
import { detectProvider, isProviderId, PROVIDER_IDS, type ProviderId } from '../../src/lib/providers.ts';
import { readSecret, writeSecret } from './secrets.ts';
import { invalidateJsonCache, readJsonFileCached } from './json-cache.ts';

export type LlmSettings = {
  provider?: string;
  base_url?: string;
  model?: string;
};

const SETTINGS_FILE = 'settings.json';
const KEY_SECRET_ID = 'llm_api_key';

/**
 * `scope` = 用户 id。undefined 表示**全局默认**（管理员配的那份，旧安装的数据也在这里）。
 *
 * 为什么要分：原实现只有一个 `settings.json`，所有用户共用 → 用户 B 改设置会覆盖 A 的
 * key，A 下次调用就失败。单用户时不暴露，第二个用户进来立刻出事。
 */
function settingsPath(dataDir: string, scope?: string): string {
  return scope ? path.join(dataDir, `settings.${scope}.json`) : path.join(dataDir, SETTINGS_FILE);
}

/** Secret-store id for a provider's key. `mimo` maps to the legacy single slot. */
function keySecretId(provider: string, scope?: string): string {
  const base = provider === 'mimo' ? KEY_SECRET_ID : `${KEY_SECRET_ID}:${provider}`;
  return scope ? `${base}@${scope}` : base;
}

/** Raw settings record — preserves unknown keys (e.g. local_user_id). */
function readRaw(dataDir: string, scope?: string): Record<string, unknown> {
  try {
    return JSON.parse(readFileSync(settingsPath(dataDir, scope), 'utf8')) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export function readLlmSettings(dataDir: string, scope?: string): LlmSettings {
  const globalRaw = readRaw(dataDir);
  const parsed = scope ? { ...globalRaw, ...readRaw(dataDir, scope) } : globalRaw;
  return {
    provider: typeof parsed.provider === 'string' && parsed.provider ? parsed.provider : undefined,
    base_url: typeof parsed.base_url === 'string' && parsed.base_url ? parsed.base_url : undefined,
    model: typeof parsed.model === 'string' && parsed.model ? parsed.model : undefined,
  };
}

/** Merge-write: only patched fields change; every other key in settings.json survives. */
export function writeLlmSettings(dataDir: string, patch: LlmSettings, scope?: string): LlmSettings {
  mkdirSync(dataDir, { recursive: true });
  /* 只合并**该 scope 自己的**文件和全局默认，不把别的用户的设置带进来 */
  const current = readLlmSettings(dataDir, scope);
  const next: LlmSettings = {
    provider: patch.provider !== undefined ? patch.provider : current.provider,
    base_url: patch.base_url !== undefined ? patch.base_url : current.base_url,
    model: patch.model !== undefined ? patch.model : current.model,
  };
  const merged = { ...readRaw(dataDir, scope), ...next };
  writeFileSync(settingsPath(dataDir, scope), JSON.stringify(merged, null, 2), 'utf8');
  invalidateJsonCache(settingsPath(dataDir, scope));
  bumpLlmGeneration();
  return next;
}

/** The provider currently selected in settings (explicit choice wins; else URL sniffing). */
export function currentProviderId(dataDir: string, scope?: string): ProviderId {
  const settings = readLlmSettings(dataDir, scope);
  return isProviderId(settings.provider) ? settings.provider : detectProvider(settings.base_url ?? '');
}

/** E1: one provider inference for both resolution and UI — env base_url is the final fallback. */
export function effectiveProviderId(base: Config, dataDir: string, scope?: string): ProviderId {
  const settings = readLlmSettings(dataDir, scope);
  return isProviderId(settings.provider)
    ? settings.provider
    : detectProvider(settings.base_url ?? base.llmBaseUrl);
}

export function hasLlmApiKey(dataDir: string, provider?: string, scope?: string): boolean {
  const resolved = provider ?? currentProviderId(dataDir, scope);
  /* 用户自己的 key 或全局 key 任一存在即视作「已配置」 */
  return Boolean(
    readSecret(dataDir, keySecretId(resolved, scope)) || readSecret(dataDir, keySecretId(resolved)),
  );
}

export function writeLlmApiKey(dataDir: string, key: string, provider?: string, scope?: string): void {
  writeSecret(dataDir, keySecretId(provider ?? currentProviderId(dataDir, scope), scope), key);
  bumpLlmGeneration();
}

/* E1 modern config: one effective config per request, generation-based cache.
   Writes bump the generation, so no TTL staleness and no stale-key race. */
type CacheEntry = { generation: number; dir: string; baseKey: string; scope: string; config: Config };
let configCache: CacheEntry | null = null;

/** E1: cache must be keyed by the base config too — two routers with different
    env (e.g. allowPrivateIngest) over the same dataDir must never share the
    resolved object. */
function baseKeyOf(base: Config): string {
  return [base.llmBaseUrl, base.llmModel, base.llmApiKey, base.allowPrivateIngest ? '1' : '0'].join('|');
}
let generation = 0;
/** Per-provider verification state from the last LLM check (never a key). */
const verification = new Map<string, { verified: boolean; at: string | null }>();

export function bumpLlmGeneration(): void {
  generation += 1;
  configCache = null;
}

export function markLlmVerified(provider: string, ok: boolean): void {
  verification.set(provider, { verified: ok, at: new Date().toISOString() });
}

/** Effective provider config: env defaults overlaid with Settings-UI values. */
/**
 * 三级兜底：**用户专属 → 全局默认（管理员配的 / 旧安装数据）→ 环境变量**。
 * 这是「用户注册完输入东西就能用 AI」的关键：管理员在环境变量里配一次，
 * 所有新用户开箱即用；用户想换自己的模型再覆盖，不影响别人。
 */
export function resolveLlmConfig(base: Config, dataDir: string, scope?: string): Config {
  const baseKey = baseKeyOf(base);
  const scopeKey = scope ?? '';
  if (
    configCache && configCache.dir === dataDir && configCache.generation === generation
    && configCache.baseKey === baseKey && configCache.scope === scopeKey
  ) {
    return configCache.config;
  }
  const settings = readLlmSettings(dataDir, scope);
  const provider = effectiveProviderId(base, dataDir, scope);
  const effective: Config = {
    ...base,
    llmBaseUrl: settings.base_url ?? base.llmBaseUrl,
    llmModel: settings.model ?? base.llmModel,
    llmApiKey:
      readSecret(dataDir, keySecretId(provider, scope))   // 用户自己的
      || readSecret(dataDir, keySecretId(provider))       // 管理员全局
      || base.llmApiKey,                                  // 环境变量
  };
  configCache = { generation, dir: dataDir, baseKey, scope: scopeKey, config: effective };
  return effective;
}

/** Public shape for the Settings UI — the key itself is never returned. */
export function llmPublicConfig(base: Config, dataDir: string, scope?: string): {
  provider: string;
  base_url: string;
  model: string;
  key_set: boolean;
  key_hint: string;
  /** Which providers have a stored key (booleans only — no key material). */
  key_status: Record<string, boolean>;
  /** explicit: a stored key is not the same as a verified-working key. */
  key_verified: boolean;
  verified_at: string | null;
  /** `user` = 该用户自己配的；`platform` = 用了全局/环境变量默认；`none` = 都没有 */
  key_source: 'user' | 'platform' | 'none';
} {
  const effective = resolveLlmConfig(base, dataDir, scope);
  const key = effective.llmApiKey;
  const key_status: Record<string, boolean> = {};
  /* 「有没有 key」按**该用户 + 全局**判断：只要任一级有，界面就显示已配置 */
  for (const id of PROVIDER_IDS) key_status[id] = hasLlmApiKey(dataDir, id, scope);
  const provider = effectiveProviderId(base, dataDir, scope);
  const v = verification.get(provider);
  return {
    provider,
    base_url: effective.llmBaseUrl,
    model: effective.llmModel,
    key_set: Boolean(key),
    key_hint: key ? `${key.slice(0, 4)}…${key.slice(-4)}` : '',
    key_status,
    key_verified: Boolean(key && v?.verified),
    verified_at: v?.at ?? null,
    key_source: !key
      ? 'none'
      : readSecret(dataDir, keySecretId(provider, scope))
        ? 'user'
        : 'platform',
  };
}

/* T103 local account: the first created user is bound as the local account.
   owner_id on writes resolves through this binding instead of DEFAULT_USER_ID. */
export function readLocalUserId(dataDir: string): string | undefined {
  /* C2：请求主路径每请求调一次，走缓存（同进程写入会立即失效）。 */
  const parsed = readJsonFileCached<Record<string, unknown>>(settingsPath(dataDir), {});
  return typeof parsed.local_user_id === 'string' && parsed.local_user_id ? parsed.local_user_id : undefined;
}

export function writeLocalUserId(dataDir: string, userId: string): void {
  mkdirSync(dataDir, { recursive: true });
  let parsed: Record<string, unknown> = {};
  try { parsed = JSON.parse(readFileSync(settingsPath(dataDir), 'utf8')) as Record<string, unknown>; } catch { /* fresh */ }
  parsed.local_user_id = userId;
  writeFileSync(settingsPath(dataDir), JSON.stringify(parsed, null, 2));
  invalidateJsonCache(settingsPath(dataDir));
}

export function clearLocalUserId(dataDir: string): void {
  try {
    const parsed = JSON.parse(readFileSync(settingsPath(dataDir), 'utf8')) as Record<string, unknown>;
    delete parsed.local_user_id;
    writeFileSync(settingsPath(dataDir), JSON.stringify(parsed, null, 2));
  } catch { /* nothing to clear */ }
  invalidateJsonCache(settingsPath(dataDir));
}
