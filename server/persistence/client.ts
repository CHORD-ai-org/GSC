import { PGlite } from '@electric-sql/pglite';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { log } from '../log.ts';
import { schema } from './schema.ts';
import type { PgliteDatabase } from 'drizzle-orm/pglite';

export type DatabaseOptions = {
  dataDir?: string;
  /** DB-1: 'pglite' (embedded default) or 'postgres' (deployment adapter). */
  adapter?: 'pglite' | 'postgres';
  /** postgres adapter DSN (DATABASE_URL). */
  dsn?: string;
};

/** exec() result shape: one entry per statement, each with its rows. */
export type ExecRows = { rows: Record<string, unknown>[] }[];

/**
 * The single Database type callers program against. Both adapters surface the
 * same drizzle pg-core surface for the operations this codebase uses; the
 * postgres adapter casts at this seam (BACKEND_OPTIMIZATION_PLAN DB-1) so repo
 * code stays adapter-agnostic.
 */
export type Database = PgliteDatabase<typeof schema>;

export type DatabaseHandle = {
  kind: 'pglite' | 'postgres';
  db: Database;
  close: () => Promise<void>;
  exec: (sql: string) => Promise<ExecRows>;
};

function wrapPglite(client: PGlite): DatabaseHandle {
  const db = drizzlePglite(client, { schema });
  return {
    kind: 'pglite',
    db,
    close: () => client.close(),
    exec: async (sql: string) => {
      const results = await client.exec(sql);
      return results.map((r) => ({ rows: (r.rows ?? []) as Record<string, unknown>[] }));
    },
  };
}

function wrapPg(pool: pg.Pool): DatabaseHandle {
  // F-3 (strict re-audit): an idle-client error without a listener is an
  // unhandled 'error' event and kills the process.
  pool.on('error', (err: Error) => {
    log('warn', 'postgres pool error', { error: err?.message ?? String(err) });
  });
  const db = drizzlePg(pool, { schema }) as unknown as Database;
  return {
    kind: 'postgres',
    db,
    close: () => pool.end(),
    exec: async (sql: string) => {
      const result = await pool.query(sql);
      const results = (Array.isArray(result) ? result : [result]) as pg.QueryResult[];
      return results.map((r) => ({ rows: (r.rows ?? []) as Record<string, unknown>[] }));
    },
  };
}

function openFromOptions(options: DatabaseOptions): DatabaseHandle {
  if ((options.adapter ?? 'pglite') === 'postgres') {
    if (!options.dsn) throw new Error('postgres adapter requires a DSN (DATABASE_URL)');
    /* Supavisor 会回收长时间空闲的连接；没有 keepAlive 时复用到死连接会 ECONNRESET。
       idleTimeoutMillis 让池主动丢弃老连接，比拿到死连接再重试便宜。 */
    /* Supabase/Supavisor 只接受 TLS：不显式开 ssl 时会卡在握手直到超时（实测 20s 后失败）。
       本地 docker PG 通常无 TLS，所以只对非本地 DSN 强制。
       C1：默认校验证书。自签/中间盒环境用 GSC_PG_SSL_NO_VERIFY=1 显式降级，
       该开关在 GSC_ENV=production 下被 config.ts 拒启。 */
    const isLocal = /(^|@)(localhost|127\.0\.0\.1|::1)(:\d+)?\//.test(options.dsn);
    const rejectUnauthorized = process.env.GSC_PG_SSL_NO_VERIFY !== '1';
    /* Supabase 的 pooler 只发 leaf 证书，链不完整 → Node 报 SELF_SIGNED_CERT_IN_CHAIN。
       生产禁止 NO_VERIFY 降级，正路是喂 CA：GSC_PG_SSL_CA=/app/certs/supabase-ca.crt */
    const caPath = process.env.GSC_PG_SSL_CA;
    let ca: string | undefined;
    if (caPath) {
      try {
        ca = readFileSync(caPath, 'utf8');
      } catch {
        throw new Error(`GSC_PG_SSL_CA 指向的文件读不到：${caPath}`);
      }
    }
    return wrapPg(new pg.Pool({
      connectionString: options.dsn,
      max: 5,
      keepAlive: true,
      idleTimeoutMillis: 8_000,
      connectionTimeoutMillis: 10_000,
      ...(isLocal ? {} : { ssl: { rejectUnauthorized, ...(ca ? { ca } : {}) } }),
    }));
  }
  return wrapPglite(options.dataDir ? new PGlite(options.dataDir) : new PGlite());
}

export function createDatabase(options: DatabaseOptions = {}): DatabaseHandle {
  return openFromOptions({ adapter: 'pglite', ...options });
}

export async function openDatabase(options: DatabaseOptions = {}): Promise<DatabaseHandle> {
  if ((options.adapter ?? 'pglite') === 'postgres') {
    return openFromOptions(options);
  }
  const client = options.dataDir
    ? await PGlite.create(options.dataDir)
    : await PGlite.create();
  return wrapPglite(client);
}

let shared: DatabaseHandle | undefined;

export async function getDatabase(dataDirOrOptions?: string | DatabaseOptions): Promise<DatabaseHandle> {
  const options: DatabaseOptions = typeof dataDirOrOptions === 'string'
    ? { dataDir: dataDirOrOptions }
    : (dataDirOrOptions ?? {});
  if (!shared) shared = await openDatabase(options);
  return shared;
}

export function setDatabase(handle: DatabaseHandle): void {
  shared = handle;
}
