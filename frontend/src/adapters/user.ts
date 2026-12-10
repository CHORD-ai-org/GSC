/**
 * adapters/user.ts — `UserDTO` → 前端 `User`（FI-2b）。
 *
 * 后端 `UserDTO` 只有 `{id,name,created_at}`；角色是按共享（shares）而非全局，
 * 所以前端展示用的 `role/roleLabel/initial/color/bio` 多为派生。
 */
import type { UserDTO } from '../api/contracts';
import type { User } from '../types/gsc';
import { pickFrom } from './util.ts';

const AVATAR_COLORS = ['#4F7DFF', '#7C63FF', '#17C3C3', '#EC4899', '#F5A623', '#2FBF71'] as const;

export function userFromDto(dto: UserDTO): User {
  const name = dto.name?.trim() || dto.id;
  return {
    id: dto.id,
    name,
    role: 'editor',
    roleLabel: '成员',
    initial: (name[0] ?? 'U').toUpperCase(),
    color: pickFrom(AVATAR_COLORS, dto.id),
    bio: '',
  };
}
