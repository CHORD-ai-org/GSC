import { createServer } from 'node:http';
import { dirname } from 'node:path';
import { readConfig } from './config.ts';
import { getDatabase } from './persistence/client.ts';
import { applyPendingMigrations } from './persistence/migrate.ts';
import { createApiRouter, ROUTES } from './router.ts';
import { serveStatic } from './static.ts';
import { assertRouteAccessDeclared } from './pipeline.ts';
import { sweepStaleIdempotencyHolders } from './idempotency.ts';
import { runCaptureWorker } from './intel/pipeline.ts';
import { runDueSchedules } from './intel/scheduler.ts';
import { startSyncScheduler } from './sync/scheduler.ts';
import { runConversationCheckins } from './agent/checkin.ts';

const config = readConfig(process.env);
const handle = await getDatabase({ dataDir: config.pgliteDir, adapter: config.dbAdapter, dsn: config.pgDsn });
// 生产由部署步骤跑迁移（用有 DDL 权限的角色）；运行时角色只有 DML，自动迁移会崩。
if (config.autoMigrate) await applyPendingMigrations(handle);
/* C7：启动 fail-closed——任何一条路由没声明 access，进程拒绝启动。 */
assertRouteAccessDeclared(ROUTES);
const router = createApiRouter(config, handle.db);

/* C7(A-9)：清掉「占位后进程崩溃」的幂等残留，启动一次 + 每 10 分钟一次。
   不做的话那些 stored_key 会永远停在 status IS NULL，同键请求永久 409。 */
void sweepStaleIdempotencyHolders(handle.db).catch(() => undefined);
setInterval(() => {
  void sweepStaleIdempotencyHolders(handle.db).catch(() => undefined);
}, 10 * 60_000);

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

  // V3.3 idle check-ins (default off).
  setInterval(() => {
    void runConversationCheckins(handle.db).catch(() => undefined);
  }, 60_000);
}

/* 生产由同一进程托管前端产物（同域免 CORS）。开发态没有 dist/ → 保持原 404。 */
const staticFiles = serveStatic(process.env.GSC_DIST_DIR ?? 'dist');

createServer((req, res) =>
  router(req, res, () => {
    if (staticFiles && staticFiles(req, res)) return;
    res.statusCode = 404;
    res.end('Not found');
  }),
).listen(config.port, config.host, () => {
  const store = config.dbAdapter === 'pglite' ? `pglite ${config.pgliteDir}` : 'postgres';
  process.stdout.write(`[gsc-api] http://${config.host}:${config.port} · ${store} · automigrate ${config.autoMigrate}\n`);
});
