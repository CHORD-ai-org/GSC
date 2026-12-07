import { afterEach, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDatabase, type DatabaseHandle } from './client.ts';
import { migrationSql } from './migrate.ts';
import { createItem, getItem } from '../repo/items.ts';
import { createRelation, listRelations } from '../repo/relations.ts';
import { listEvents } from '../repo/events.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
let tempRoot: string | undefined;
let original: DatabaseHandle | undefined;
let restored: DatabaseHandle | undefined;

afterEach(async () => {
  await original?.close();
  await restored?.close();
  original = undefined;
  restored = undefined;
  if (tempRoot) rmSync(tempRoot, { recursive: true, force: true });
  tempRoot = undefined;
});

function runScript(script: string, backupDir: string, dataDir: string, storageDir: string, restore = false) {
  execFileSync(process.execPath, [script, backupDir], {
    cwd: root,
    env: {
      ...process.env,
      PGLITE_DIR: dataDir,
      STORAGE_DIR: storageDir,
      ...(restore ? { GSC_RESTORE_CONFIRM: '1' } : {}),
    },
    stdio: 'pipe',
  });
}

describe('backup and restore drill', () => {
  it('restores items, relations, content and events after a simulated loss', async () => {
    tempRoot = mkdtempSync(path.join(os.tmpdir(), 'gsc-backup-'));
    const dataDir = path.join(tempRoot, 'pglite');
    const storageDir = path.join(tempRoot, 'files');
    const backupDir = path.join(tempRoot, 'backup');

    original = createDatabase({ dataDir });
    await original.exec(migrationSql());

    const raw = await createItem(original.db, {
      type: 'raw.document',
      title: 'Backup source',
      domain: 'knowledge',
      origin: 'import',
      fields: { content_text: 'Original content' },
    });
    const concept = await createItem(original.db, {
      type: 'object.concept',
      title: 'Backup concept',
      domain: 'knowledge',
      origin: 'user',
      fields: { definition: 'A concept' },
    });
    const edge = await createRelation(original.db, {
      kind: 'derived_from',
      from_id: concept.id,
      to_id: raw.id,
      note: 'backup relation',
    });
    expect(edge.ok).toBe(true);
    const beforeEvents = await listEvents(original.db, concept.id);
    expect(beforeEvents.length).toBeGreaterThan(0);
    await original.close();
    original = undefined;

    runScript('scripts/db-backup.mjs', backupDir, dataDir, storageDir);
    expect(existsSync(path.join(backupDir, 'pglite'))).toBe(true);
    expect(existsSync(path.join(backupDir, 'manifest.json'))).toBe(true);

    // Simulate loss of the live database, then restore from the backup.
    rmSync(dataDir, { recursive: true, force: true });
    runScript('scripts/db-restore.mjs', backupDir, dataDir, storageDir, true);

    restored = createDatabase({ dataDir });

    const restoredRaw = await getItem(restored.db, raw.id);
    expect(restoredRaw?.fields.content_text).toBe('Original content');
    const restoredConcept = await getItem(restored.db, concept.id);
    expect(restoredConcept?.fields.definition).toBe('A concept');

    const restoredRelations = await listRelations(restored.db, concept.id);
    expect(restoredRelations.outgoing.some((relation) => relation.kind === 'derived_from' && relation.to_id === raw.id)).toBe(true);

    const restoredEvents = await listEvents(restored.db, concept.id);
    expect(restoredEvents.length).toBeGreaterThan(0);
    expect(restoredEvents.some((event) => event.action === 'created')).toBe(true);
  }, 60_000);
});