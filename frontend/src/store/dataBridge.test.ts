import { describe, expect, it } from 'vitest';
import { mergeHydration, toPersistedWorkspace } from './dataBridge.ts';
import type { GscState } from './store.ts';
import type { Cluster, Item, Proposal, User } from '../types/gsc';

const USERS: User[] = [
  { id: 'u1', name: 'Ceaser', role: 'owner', roleLabel: '所有者', initial: 'C', color: '#111', bio: '' },
];
const CLUSTERS: Cluster[] = [
  {
    id: 'c1', name: '项目A', definition: '', symbol: 'default', tintHex: '#000', darkTintHex: '#000',
    members: [], itemIds: [], selectedSourceIds: [], needsRecompute: false, questions: [],
    sharedPublic: false, lastTouchedAt: '',
  },
];
const ITEMS: Item[] = [
  {
    id: 'i1', title: '条目', category: 'raw', kind: 'document', domain: 'knowledge', sourceName: '',
    sourceType: '文档', summary: '', content: '', tags: [], clusterIds: [], fields: {}, relations: [],
    evidenceItemIds: [], createdAt: '', lastTouchedAt: '', authorId: 'u1',
  },
];
const PROPOSALS: Proposal[] = [
  {
    id: 'p1', type: 'rename', typeLabel: '改名', title: '新标题', reason: '', impactScope: '',
    proposedValue: '新标题', status: 'pending', createdAt: '',
  },
];

function base(): Pick<GscState, 'users' | 'clusters' | 'items' | 'proposals' | 'loggedInUserId'> {
  return { users: USERS, clusters: CLUSTERS, items: ITEMS, proposals: PROPOSALS, loggedInUserId: 'u1' };
}

const fulfilled = <T>(value: T) => ({ status: 'fulfilled' as const, value });
const rejected = (message: string) => ({ status: 'rejected' as const, reason: new Error(message) });

describe('mergeHydration', () => {
  it('replaces every slice and marks all ready on success', () => {
    const { patch, status, errors } = mergeHydration(base(), {
      users: fulfilled([]),
      clusters: fulfilled([]),
      items: fulfilled([]),
      proposals: fulfilled([]),
    });
    expect(patch.users).toEqual([]);
    expect(patch.items).toEqual([]);
    expect(status).toEqual({ users: 'ready', clusters: 'ready', items: 'ready', proposals: 'ready' });
    expect(errors).toEqual([]);
  });

  it('keeps the previous slice when one request fails, and reports the error', () => {
    const current = base();
    const { patch, status, errors } = mergeHydration(current, {
      users: fulfilled(USERS),
      clusters: fulfilled(CLUSTERS),
      items: rejected('HTTP 503'),
      proposals: fulfilled(PROPOSALS),
    });
    expect(patch.items).toBe(current.items);
    expect(status.items).toBe('error');
    expect(status.users).toBe('ready');
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('条目');
    expect(errors[0]).toContain('HTTP 503');
  });

  it('adopts the first loaded user when none is logged in yet', () => {
    const { patch } = mergeHydration(
      { ...base(), users: [], loggedInUserId: '' },
      {
        users: fulfilled(USERS),
        clusters: fulfilled(CLUSTERS),
        items: fulfilled(ITEMS),
        proposals: fulfilled(PROPOSALS),
      },
    );
    expect(patch.loggedInUserId).toBe('u1');
  });

  it('does not overwrite an existing loggedInUserId', () => {
    const { patch } = mergeHydration(
      { ...base(), loggedInUserId: 'u1' },
      {
        users: fulfilled([{ ...USERS[0], id: 'u2', name: 'Moelink' }]),
        clusters: fulfilled(CLUSTERS),
        items: fulfilled(ITEMS),
        proposals: fulfilled(PROPOSALS),
      },
    );
    expect(patch.loggedInUserId).toBe('u1');
  });
});

describe('toPersistedWorkspace', () => {
  it('never persists entity slices or data status', () => {
    const state = {
      ...base(),
      chats: [],
      syncSources: [],
      canvasFragments: [],
      settings: { language: 'zh-CN' },
      subscription: {},
      extensionGateway: {},
      integrationsGateway: {},
      automations: [],
      automationRuns: [],
      onboardingCompleted: true,
      dataStatus: { users: 'ready', items: 'ready', clusters: 'ready', proposals: 'ready', events: 'idle' },
      lastDataError: null,
    } as unknown as GscState;

    const persisted = toPersistedWorkspace(state) as Record<string, unknown>;
    for (const key of ['users', 'items', 'clusters', 'proposals', 'events', 'dataStatus', 'lastDataError']) {
      expect(persisted).not.toHaveProperty(key);
    }
    expect(persisted).toMatchObject({ onboardingCompleted: true, loggedInUserId: 'u1' });
    expect(persisted.settings).toBe(state.settings);
  });
});
