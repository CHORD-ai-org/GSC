import { describe, expect, it } from 'vitest';
import { ITEM_TYPES, PROPOSAL_KINDS } from '../api/contracts';
import type { EventDTO, ItemDTO, ProposalDTO, RelationDTO, UserDTO, ItemType } from '../api/contracts';
import {
  itemFromDto,
  itemToCreateBody,
  itemToUpdateBody,
  kindToType,
  typeToKind,
  typeCategory,
  toBackendDomain,
  contentKeyFor,
  KIND_TO_TYPE,
} from './item.ts';
import { itemRelationToCreateBody, relationFromDto } from './relation.ts';
import { clusterFromDto, clusterToUpdateBody, shareRoleToUserRole } from './cluster.ts';
import { proposalFromDto, proposalKindToType, proposalTypeToKind } from './proposal.ts';
import { eventFromDto, describeEvent } from './event.ts';
import { userFromDto } from './user.ts';

function makeItemDto(type: ItemType, overrides: Partial<ItemDTO> = {}): ItemDTO {
  return {
    id: 'item_1',
    type,
    title: '标题',
    domain: 'knowledge',
    origin: 'user',
    source_label: 'Notion',
    status: 'active',
    version: 1,
    created_at: '2026-11-30T00:00:00.000Z',
    updated_at: '2026-11-30T01:00:00.000Z',
    fields: { [contentKeyFor(type)]: '第一行内容\n第二行' },
    ...overrides,
  };
}

describe('item kind ↔ type bijection', () => {
  it('maps every backend type to a distinct frontend kind and back', () => {
    const kinds = new Set<string>();
    for (const type of ITEM_TYPES) {
      const kind = typeToKind(type);
      kinds.add(kind);
      expect(kindToType(kind)).toBe(type);
    }
    // 10 types → 10 distinct kinds（无碰撞，无损）
    expect(kinds.size).toBe(ITEM_TYPES.length);
    expect(new Set(Object.values(KIND_TO_TYPE)).size).toBe(ITEM_TYPES.length);
  });

  it('derives category from the type prefix', () => {
    expect(typeCategory('raw.document')).toBe('raw');
    expect(typeCategory('object.decision')).toBe('object');
  });
});

describe('item round-trip (dto → domain → create body)', () => {
  it('reproduces type/title/domain/content/fields for every item type', () => {
    for (const type of ITEM_TYPES) {
      const dto = makeItemDto(type);
      const item = itemFromDto(dto, { tags: ['t1'], clusterIds: ['c1'] });
      const body = itemToCreateBody(item);
      expect(body.type).toBe(dto.type);
      expect(body.title).toBe(dto.title);
      expect(body.domain).toBe(dto.domain);
      expect(body.source_label).toBe(dto.source_label);
      // 正文写回该类型的「主文本」字段（不是一律 content_text）
      expect(body.fields?.[contentKeyFor(type)]).toBe(dto.fields[contentKeyFor(type)]);
    }
  });

  it('keeps non-content fields verbatim (backend english keys preserved)', () => {
    const dto = makeItemDto('object.decision', {
      fields: { statement: '采用薄垫', reasoning: '成本', content_text: '不该出现的键' },
    });
    const item = itemFromDto(dto);
    expect(item.content).toBe('采用薄垫');
    expect(item.fields).toEqual({ reasoning: '成本' });
    const body = itemToUpdateBody(item);
    expect(body.fields).toMatchObject({ statement: '采用薄垫', reasoning: '成本' });
    expect(body.fields?.content_text).toBeUndefined();
  });

  it('derives a one-line summary from content and carries the CQ axis', () => {
    const dto = makeItemDto('object.competency_question', {
      fields: { question: '判定标准：区分三层', axis: '立场' },
    });
    const item = itemFromDto(dto);
    expect(item.summary).toBe('判定标准：区分三层');
    expect(item.axis).toBe('立场');
    const body = itemToCreateBody(item);
    expect(body.fields).toMatchObject({ question: '判定标准：区分三层', axis: '立场' });
  });

  it('coerces a free-text domain to a controlled enum on write', () => {
    const dto = makeItemDto('raw.document');
    const item = itemFromDto(dto);
    expect(toBackendDomain('产品策略')).toBe('knowledge');
    expect(toBackendDomain('work')).toBe('work');
    const body = itemToCreateBody({ ...item, domain: '产品策略' });
    expect(body.domain).toBe('knowledge');
  });
});

describe('relation adapter', () => {
  it('round-trips kind / endpoints / note', () => {
    const dto: RelationDTO = {
      id: 'rel_1',
      kind: 'supports',
      from_id: 'item_a',
      to_id: 'item_b',
      note: '支撑决策',
      created_at: '2026-11-30T00:00:00.000Z',
      created_by: 'user',
    };
    const rela = relationFromDto(dto);
    expect(rela).toEqual({ targetId: 'item_b', label: '支撑决策', kind: 'supports' });
    const body = itemRelationToCreateBody('item_a', rela);
    expect(body).toMatchObject({ kind: 'supports', from_id: 'item_a', to_id: 'item_b', note: '支撑决策' });
  });

  it('views the relation from the other end with perspective="to"', () => {
    const dto: RelationDTO = {
      id: 'rel_1', kind: 'derived_from', from_id: 'a', to_id: 'b', note: '', created_at: '', created_by: 'agent',
    };
    expect(relationFromDto(dto, 'to').targetId).toBe('a');
    // empty note falls back to the kind label
    expect(relationFromDto(dto, 'to').label).toBe('源自');
  });
});

describe('cluster adapter', () => {
  it('maps title/description/member_ids and derives stable symbol/tint', () => {
    const c = clusterFromDto(
      { id: 'cluster_001', title: '项目A', description: '定义', owner_id: 'usr_local', created_at: '', updated_at: 't', member_ids: ['item_1', 'item_2'] },
      { members: [{ userId: 'usr_local', role: 'owner' }] },
    );
    expect(c.name).toBe('项目A');
    expect(c.definition).toBe('定义');
    expect(c.itemIds).toEqual(['item_1', 'item_2']);
    expect(c.members).toEqual([{ userId: 'usr_local', role: 'owner' }]);
    // deterministic
    const again = clusterFromDto({ id: 'cluster_001', title: 'x', description: '', owner_id: '', created_at: '', updated_at: '', member_ids: [] });
    expect(again.symbol).toBe(c.symbol);
    expect(again.tintHex).toBe(c.tintHex);
  });

  it('maps share roles to frontend user roles', () => {
    expect(shareRoleToUserRole('view')).toBe('viewer');
    expect(shareRoleToUserRole('edit')).toBe('editor');
    expect(shareRoleToUserRole('manage')).toBe('editor');
  });

  it('writes only title/description back', () => {
    const c = clusterFromDto({ id: 'c', title: 'T', description: 'D', owner_id: '', created_at: '', updated_at: '', member_ids: [] });
    expect(clusterToUpdateBody(c)).toEqual({ title: 'T', description: 'D' });
  });
});

describe('proposal adapter', () => {
  it('maps every backend kind to a frontend type', () => {
    for (const kind of PROPOSAL_KINDS) {
      expect(proposalKindToType(kind)).toBeTruthy();
    }
  });

  it('has a canonical kind for the writeable frontend types and null for the rest', () => {
    expect(proposalTypeToKind('rename')).toBe('semantic_name');
    expect(proposalTypeToKind('tag')).toBe('meta_tag');
    expect(proposalTypeToKind('group')).toBe('association');
    expect(proposalTypeToKind('definition')).toBe('project_brief');
    expect(proposalTypeToKind('style')).toBeNull();
    expect(proposalTypeToKind('pipeline_doc')).toBeNull();
    expect(proposalTypeToKind('portrait')).toBeNull();
    expect(proposalTypeToKind('plan_patch')).toBeNull();
  });

  it('round-trips the canonical kinds', () => {
    for (const kind of ['semantic_name', 'meta_tag', 'association', 'project_brief'] as const) {
      expect(proposalTypeToKind(proposalKindToType(kind))).toBe(kind);
    }
  });

  it('projects a DTO into a domain proposal', () => {
    const dto: ProposalDTO = {
      id: 'p1', kind: 'semantic_name', target_id: 'item_1', related_id: '',
      proposed_value: '更好的标题', rationale: '更清晰', source: 'agent',
      status: 'pending', created_at: 't', resolved_at: '',
    };
    const p = proposalFromDto(dto);
    expect(p.type).toBe('rename');
    expect(p.title).toBe('更好的标题');
    expect(p.reason).toBe('更清晰');
    expect(p.targetItemId).toBe('item_1');
    expect(p.status).toBe('pending');
  });
});

describe('event adapter', () => {
  it('humanizes each action', () => {
    const base = { id: 'e', item_id: 'i', at: 't', actor: 'user' as const, action: 'created' as const, detail: '' };
    expect(describeEvent(base)).toBe('新建了条目');
    expect(describeEvent({ ...base, action: 'updated', detail: 'title,fields.claim' })).toBe('更新了 title,fields.claim');
    expect(describeEvent({ ...base, action: 'proposed', detail: 'x | via proposal p_1' })).toBe('提出了一条建议（经提案）');
  });

  it('maps to a TraceEvent with side data', () => {
    const dto: EventDTO = { id: 'e1', item_id: 'i1', at: '2026-11-30T00:00:00.000Z', actor: 'agent', actor_id: 'agent_1', action: 'updated', detail: 'title' };
    const t = eventFromDto(dto, { actorName: 'Tau', sourceIcon: 'concept', clusterId: 'c1' });
    expect(t).toMatchObject({ id: 'e1', itemId: 'i1', actorId: 'agent_1', actorName: 'Tau', sourceIcon: 'concept', clusterId: 'c1' });
  });
});

describe('user adapter', () => {
  it('derives initial and a stable color', () => {
    const dto: UserDTO = { id: 'usr_local', name: 'Ceaser', created_at: 't' };
    const u = userFromDto(dto);
    expect(u).toMatchObject({ id: 'usr_local', name: 'Ceaser', initial: 'C' });
    expect(userFromDto(dto).color).toBe(u.color);
  });
});
