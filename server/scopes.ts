/**
 * 共享单元类别注册表（G9 C0）。
 *
 * 产品里能「共享给同事」的东西不止项目：以后还有主题库、客户档案、课程、团队空间。
 * 每加一个类别都要复制一遍权限、成员、审计、UI 是最容易烂的地方，所以这里只允许
 * 每个类别声明三件事——能不能共享、有哪些角色、承不承载条目——其余全部复用：
 *
 *   - 存储：一张 `shares(scope_type, scope_id, user_id, role)`（0023 迁移）
 *   - 判定：authz.scopeRole(scopeType, scopeId)（权限代码不分类别）
 *   - 痕迹：events.actor_id + scope 归属（0022 迁移）
 *
 * 新增类别 = 下面加一行 + 一个入口页；不需要碰 authz、不需要新建共享表。
 */

/** G9：view 只读 / edit 可写内容 / manage 裁决提案并管成员。 */
export type ShareRole = 'view' | 'edit' | 'manage';

/**
 * 旧值兼容：`add` 是 edit 的前身（0021 迁移升格）。读到遗留的 `add` 一律按
 * `edit` 处理；未知值降级为 `view`，脏数据绝不因此拿到写权限。
 */
export function normalizeShareRole(raw: string): ShareRole {
  if (raw === 'manage') return 'manage';
  if (raw === 'edit' || raw === 'add') return 'edit';
  return 'view';
}

export type ScopeType = 'cluster' | 'context';

export type ScopeSpec = {
  /** 给界面用的中文名 */
  label: string;
  /** 能不能共享给他人（false → 私有，邀请入口不出现） */
  shareable: boolean;
  /** 该类别允许的角色集 */
  roles: readonly ShareRole[];
  /** 是否承载条目（false → 只是视图，往里写要被 403） */
  carriesItems: boolean;
};

export const SCOPES: Record<ScopeType, ScopeSpec> = {
  cluster: {
    label: '项目 / 关联组',
    shareable: true,
    roles: ['view', 'edit', 'manage'],
    carriesItems: true,
  },
  /* RD-04-004：Context 是独立共享单元——Cluster share 不会自动授予 Context 访问。 */
  context: {
    label: '上下文',
    shareable: true,
    roles: ['view', 'edit', 'manage'],
    carriesItems: false,
  },
};

export function scopeSpec(scopeType: string): ScopeSpec | undefined {
  return (SCOPES as Record<string, ScopeSpec | undefined>)[scopeType];
}

export function isShareable(scopeType: string): boolean {
  return scopeSpec(scopeType)?.shareable === true;
}

/** 该类别是否接受这个角色（注册表里没声明角色集就按默认三档）。 */
export function roleAllowed(scopeType: string, role: ShareRole): boolean {
  const spec = scopeSpec(scopeType);
  return (spec?.roles ?? ['view', 'edit', 'manage']).includes(role);
}
