import { beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { createDatabase, setDatabase, type DatabaseHandle } from './client.ts';
import { migrationSql } from './migrate.ts';
import { createItem, listItems } from '../repo/items.ts';
import { createRelation, listRelations } from '../repo/relations.ts';
import { addClusterMember, createCluster, getCluster } from '../repo/clusters.ts';
import { addContextMember, createContext, getContext } from '../repo/contexts.ts';
import { clusterMembers, contextMembers, itemContent, items } from './schema.ts';

let handle: DatabaseHandle;

beforeEach(async () => {
  handle = createDatabase();
  await handle.exec(migrationSql());
  setDatabase(handle);
});

describe('information model invariants', () => {
  it('keeps one identity across two clusters, one context, and a derived relation', async () => {
    const raw = await createItem(handle.db, {
      type: 'raw.document',
      title: 'Source paper',
      domain: 'knowledge',
      origin: 'import',
      source_label: 'p.1',
      fields: { content_text: 'Original source text', author: 'Author' },
    });
    const concept = await createItem(handle.db, {
      type: 'object.concept',
      title: 'Stable concept',
      domain: 'knowledge',
      origin: 'user',
      fields: { definition: 'A concept with one identity', notes: 'n' },
    });

    const relation = await createRelation(handle.db, {
      kind: 'derived_from',
      from_id: concept.id,
      to_id: raw.id,
      note: 'derived from source',
    });
    expect(relation.ok).toBe(true);

    const research = await createCluster(handle.db, { title: 'Research', description: 'first' });
    const project = await createCluster(handle.db, { title: 'Project' });
    const addResearch = await addClusterMember(handle.db, research.id, concept.id);
    const addProject = await addClusterMember(handle.db, project.id, concept.id);
    expect(addResearch.ok).toBe(true);
    expect(addProject.ok).toBe(true);

    const duplicate = await addClusterMember(handle.db, research.id, concept.id);
    expect(duplicate.ok).toBe(false);
    if (!duplicate.ok) expect(duplicate.reason).toBe('conflict');

    const context = await createContext(handle.db, {
      title: 'Knowledge Context',
      subject: 'Model invariants',
      scope: 'domain 01',
      purpose: 'Inspect identity and membership',
    });
    const contextConcept = await addContextMember(handle.db, context.id, concept.id);
    const contextRaw = await addContextMember(handle.db, context.id, raw.id);
    expect(contextConcept.ok).toBe(true);
    expect(contextRaw.ok).toBe(true);

    // The concept remains one item and one content row; membership lives elsewhere.
    const itemRows = await handle.db.select().from(items).where(eq(items.id, concept.id));
    expect(itemRows).toHaveLength(1);
    const contentRows = await handle.db
      .select()
      .from(itemContent)
      .where(eq(itemContent.item_id, concept.id));
    expect(contentRows).toHaveLength(1);
    expect(contentRows[0].definition).toBe('A concept with one identity');

    const allItems = await handle.db.select().from(items);
    expect(allItems).toHaveLength(2);
    const allContent = await handle.db.select().from(itemContent);
    expect(allContent).toHaveLength(2);

    const researchDetail = await getCluster(handle.db, research.id);
    const projectDetail = await getCluster(handle.db, project.id);
    expect(researchDetail?.member_ids).toEqual([concept.id]);
    expect(projectDetail?.member_ids).toEqual([concept.id]);

    const contextDetail = await getContext(handle.db, context.id);
    expect([...(contextDetail?.member_ids ?? [])].sort()).toEqual([concept.id, raw.id].sort());

    const clusterLinks = await handle.db
      .select()
      .from(clusterMembers)
      .where(eq(clusterMembers.item_id, concept.id));
    expect(clusterLinks).toHaveLength(2);
    const contextLinks = await handle.db
      .select()
      .from(contextMembers)
      .where(eq(contextMembers.item_id, concept.id));
    expect(contextLinks).toHaveLength(1);

    const relations = await listRelations(handle.db, concept.id);
    expect(relations.outgoing.some((edge) => edge.kind === 'derived_from' && edge.to_id === raw.id)).toBe(true);
    const rawRelations = await listRelations(handle.db, raw.id);
    expect(rawRelations.incoming.some((edge) => edge.kind === 'derived_from' && edge.from_id === concept.id)).toBe(true);

    // Search returns the original identity, not a copy created by membership.
    const found = await listItems(handle.db, { q: 'Stable concept' });
    expect(found).toHaveLength(1);
    expect(found[0].id).toBe(concept.id);
  });
});