/**
 * D-162 P0: one entry point to run a configured source's sync — used by
 * `POST /api/sources/:id/sync` and by the scheduler (`schedules.kind='source'`).
 * Adapter-backed kinds (web/rss/file/x/notion) go through `runSourceSync`;
 * github/drive/dropbox keep their dedicated connectors. Records last_sync/status.
 */
import type { Database } from '../persistence/client.ts';
import type { Config } from '../config.ts';
import { getSource, markSync } from '../repo/sources.ts';
import { runSourceSync } from './pipeline.ts';
import { runGithubSync } from '../sync/github.ts';
import { runDriveSync } from '../connectors/sync-drive.ts';
import { readSecret } from '../storage/secrets.ts';

export async function syncSourceById(
  db: Database,
  config: Config,
  sourceId: string,
  opts: { secretsDir?: string; ownerId?: string } = {},
): Promise<{ ok: boolean; result?: unknown; message?: string }> {
  const source = await getSource(db, sourceId);
  if (!source) return { ok: false, message: 'Source not found' };
  if (source.status === 'paused') return { ok: false, message: 'Source is paused' };
  /* Agent sources are push-based (data arrives via /api/ingest/batch) — there is
     nothing to pull, so a run is an honest no-op, not an error. */
  if (source.kind === 'agent') {
    await markSync(db, source.id, { ok: true });
    return { ok: true, result: { note: 'agent source is push-based; nothing to pull' } };
  }
  try {
    const result = source.kind === 'drive' || source.kind === 'dropbox'
      ? await runDriveSync(db, config, source, { ownerId: opts.ownerId ?? 'usr_local' })
      : await (async () => {
          const token = opts.secretsDir ? readSecret(opts.secretsDir, source.id) : '';
          return source.kind === 'github'
            ? runGithubSync(db, source, token)
            : runSourceSync(db, config, source, token);
        })();
    await markSync(db, source.id, { ok: true });
    return { ok: true, result };
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Sync failed';
    await markSync(db, source.id, { ok: false, message });
    return { ok: false, message };
  }
}
