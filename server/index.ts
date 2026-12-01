import { createServer } from 'node:http';
import { dirname } from 'node:path';
import { readConfig } from './config.ts';
import { getDatabase } from './persistence/client.ts';
import { applyPendingMigrations } from './persistence/migrate.ts';
import { createApiRouter } from './router.ts';
import { runCaptureWorker } from './intel/pipeline.ts';
import { runDueSchedules } from './intel/scheduler.ts';
import { startSyncScheduler } from './sync/scheduler.ts';

const config = readConfig(process.env);
const handle = await getDatabase({ dataDir: config.pgliteDir, adapter: config.dbAdapter, dsn: config.pgDsn });
// 生产由部署步骤跑迁移（用有 DDL 权限的角色）；运行时角色只有 DML，自动迁移会崩。
if (config.autoMigrate) await applyPendingMigrations(handle);
const router = createApiRouter(config, handle.db);

// Background workers run in-process only for bare dev convenience. The
// cloud-isomorphic topology (compose) sets GSC_WORKERS=off here and runs them
// in the dedicated worker container/process (server/worker.ts).
const workersInProcess = process.env.GSC_WORKERS !== 'off';
if (workersInProcess) {
  // Capture worker (Web Intelligence §6.3): background drain + interruption recovery.
  // Runs every 3s — reclaims stale tasks and processes any queued captures
  // independently of the request lifecycle. Idempotent, so overlap is harmless.
  setInterval(() => {
    void runCaptureWorker(handle.db, config).catch((e) => {
      process.stderr.write(`[gsc-api] capture worker error: ${e instanceof Error ? e.message : e}\n`);
    });
  }, 3_000);

  // Source sync scheduler (T402): honours source.frequency (daily) and syncs due
  // sources every 5 min without user action. 'manual' sources are never auto-run.
  startSyncScheduler(handle.db, config, dirname(config.pgliteDir));

  // LOCAL_SIM schedules (folder/crawl) — same tick the worker runs.
  setInterval(() => {
    void runDueSchedules(handle.db, config).catch(() => undefined);
  }, 60_000);
}

createServer((req, res) =>
  router(req, res, () => {
    res.statusCode = 404;
    res.end('Not found');
  }),
).listen(config.port, config.host, () => {
  const store = config.dbAdapter === 'pglite' ? `pglite ${config.pgliteDir}` : 'postgres';
  process.stdout.write(`[gsc-api] http://${config.host}:${config.port} · ${store} · automigrate ${config.autoMigrate}\n`);
});
