import { resolve } from 'node:path';

function positiveInt(raw: string | undefined, fallback: number): number {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

export type Config = {
  port: number;
  /** LOCAL_SIM: bind host — '127.0.0.1' (bare dev) or '0.0.0.0' (container/cloud). */
  host: string;
  /** DB-1: 'pglite' (embedded default) or 'postgres' (deployment adapter). */
  dbAdapter: 'pglite' | 'postgres';
  pgliteDir: string;
  /** DB-1: DSN for the postgres adapter (DATABASE_URL). */
  pgDsn: string;
  /** LOCAL_SIM: web-crawl provenance archive root (data/crawl volume). */
  crawlDir: string;
  /** SEC-2: production profile gates dev/test escape hatches at startup. */
  env: 'development' | 'production';
  storageDir: string;
  llmBaseUrl: string;
  llmApiKey: string;
  llmModel: string;
  llmTimeoutMs: number;
  llmMaxRetries: number;
  llmRetryBaseMs: number;
  corsOrigins: string[];
  allowPrivateIngest: boolean;
  /** U4: Fish Audio 语音（TTS）——key 缺省=语音功能未配置。 */
  fishAudioKey: string;
  fishModel: string;
  fishVoice: string;
  /** U4: X OAuth——client id 缺省=未配置（状态接口如实上报）。 */
  xClientId: string;
  xClientSecret: string;
  /** PLAN-11：Google Drive 只读连接。缺省=未配置（状态接口如实上报）。 */
  googleClientId: string;
  googleClientSecret: string;
  /** PLAN-11 M3：Dropbox（App key/secret，走 PKCE + offline refresh）。缺省=未配置。 */
  dropboxAppKey: string;
  dropboxAppSecret: string;
  /** PAYMENT_SYSTEM_PLAN: PayPal REST credentials. Empty = billing endpoints report not configured. */
  paypalClientId: string;
  paypalClientSecret: string;
  paypalWebhookId: string;
  paypalEnv: 'sandbox' | 'live';
  authRequired: boolean;
  /** G11 P2: CHORD is the authorization server. Empty = CHORD bearer disabled;
     local PAT channel still works. GSC never mints tokens. */
  chordIssuer: string;
  chordJwksUrl: string;
  chordAudience: string;
  /** 上线：生产由部署步骤单独跑迁移。运行角色只有 DML 权限时必须设 GSC_AUTO_MIGRATE=0，
      否则启动即 `permission denied for schema public` 直接崩。默认开（本地体验不变）。 */
  autoMigrate: boolean;
  /** D-128：默认保留原件（丢弃不可逆）。验证一轮后再关。 */
  keepOriginals: boolean;
};

export function readConfig(env: NodeJS.ProcessEnv): Config {
  const port = Number(env.PORT ?? 8788);
  const portValue = Number.isInteger(port) && port > 0 && port < 65536 ? port : 8788;
  const adapter = env.DB_ADAPTER ?? 'pglite';
  if (adapter !== 'pglite' && adapter !== 'postgres') {
    throw new Error(`Unsupported DB_ADAPTER: ${adapter}. Use 'pglite' (local) or 'postgres' (deployment, D-004).`);
  }
  const pgDsn = env.DATABASE_URL ?? '';
  if (adapter === 'postgres' && !pgDsn) {
    throw new Error('DB_ADAPTER=postgres requires DATABASE_URL (e.g. postgres://user:pass@host:5432/gsc).');
  }
  const runtimeEnv: Config['env'] = env.GSC_ENV === 'production' ? 'production' : 'development';
  // SEC-2: fail fast — dev/test escape hatches must never ship to prod.
  if (runtimeEnv === 'production' && env.GSC_INGEST_ALLOW_PRIVATE === '1') {
    throw new Error('GSC_INGEST_ALLOW_PRIVATE=1 is refused with GSC_ENV=production (dev/test escape hatch only).');
  }
  // F-4 (strict re-audit): a "production" profile with the API unauthenticated
  // is a misconfiguration — refuse instead of serving an open API.
  if (runtimeEnv === 'production' && env.GSC_AUTH_REQUIRED !== '1') {
    throw new Error('GSC_AUTH_REQUIRED=1 is required with GSC_ENV=production (the API would otherwise be unauthenticated).');
  }
  // C1: TLS without certificate verification must never reach production.
  if (runtimeEnv === 'production' && env.GSC_PG_SSL_NO_VERIFY === '1') {
    throw new Error('GSC_PG_SSL_NO_VERIFY=1 is refused with GSC_ENV=production (database TLS must be verified).');
  }
  return {
    port: portValue,
    host: env.HOST ?? '127.0.0.1',
    dbAdapter: adapter,
    pgliteDir: resolve(env.PGLITE_DIR ?? './.data/pglite'),
    pgDsn,
    crawlDir: resolve(env.CRAWL_DIR ?? './data/crawl'),
    env: runtimeEnv,
    storageDir: resolve(env.STORAGE_DIR ?? './data/files'),
    // Xiaomi MiMo Token Plan (OpenAI-compatible, tp- keys) — CN cluster by default.
    // Note: tp-* keys only work on token-plan-* hosts, not api.xiaomimimo.com.
    llmBaseUrl: env.GSC_LLM_BASE_URL ?? 'https://token-plan-cn.xiaomimimo.com/v1',
    llmApiKey: env.GSC_LLM_API_KEY ?? '',
    llmModel: env.GSC_LLM_MODEL ?? 'mimo-v2.6-flash',
    // INTEGRATION_HARDENING P0-A: bound every provider call (no hung requests)
    // and retry transient failures with exponential backoff.
    llmTimeoutMs: positiveInt(env.GSC_LLM_TIMEOUT_MS, 30000),
    llmMaxRetries: positiveInt(env.GSC_LLM_MAX_RETRIES, 2),
    llmRetryBaseMs: positiveInt(env.GSC_LLM_RETRY_BASE_MS, 400),
    // O1-7: explicit CORS allowlist; empty = same-origin only (browser blocks cross-origin)
    corsOrigins: (env.GSC_CORS_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    // O1-3: dev/test escape hatch for loopback ingestion; production must stay off
    allowPrivateIngest: env.GSC_INGEST_ALLOW_PRIVATE === '1',
    fishAudioKey: env.GSC_FISH_AUDIO_KEY ?? '',
    fishModel: env.GSC_FISH_MODEL ?? 's2.1-pro-free',
    fishVoice: env.GSC_FISH_VOICE ?? '',
    xClientId: env.GSC_X_CLIENT_ID ?? '',
    xClientSecret: env.GSC_X_CLIENT_SECRET ?? '',
    googleClientId: env.GSC_GOOGLE_CLIENT_ID ?? '',
    googleClientSecret: env.GSC_GOOGLE_CLIENT_SECRET ?? '',
    dropboxAppKey: env.GSC_DROPBOX_APP_KEY ?? '',
    dropboxAppSecret: env.GSC_DROPBOX_APP_SECRET ?? '',
    paypalClientId: env.GSC_PAYPAL_CLIENT_ID ?? '',
    paypalClientSecret: env.GSC_PAYPAL_CLIENT_SECRET ?? '',
    paypalWebhookId: env.GSC_PAYPAL_WEBHOOK_ID ?? '',
    paypalEnv: env.GSC_PAYPAL_ENV === 'live' ? 'live' : 'sandbox',
    authRequired: env.GSC_AUTH_REQUIRED === '1',
    chordIssuer: (env.GSC_CHORD_ISSUER ?? '').replace(/\/$/, ''),
    chordJwksUrl: env.GSC_CHORD_JWKS_URL ?? '',
    chordAudience: env.GSC_CHORD_AUDIENCE ?? 'gsc',
    autoMigrate: env.GSC_AUTO_MIGRATE !== '0',
    keepOriginals: env.GSC_KEEP_ORIGINALS !== '0',
  };
}
