-- 0021 — 团队协作角色升级（G9 C0 / T0）：view / edit / manage
--
-- 旧模型只有 view 与 add 两档，其中 `add` 的真实语义是「可以给这个分组加成员」，
-- 而不是「可以写内容」——它无法表达团队协作里最常见的「协作者能加条目、提提案」。
-- 这里把 add 升格为 edit（可写），并新增 manage（裁决所有提案 + 管成员）。
-- 读取侧仍兼容 'add'：server/repo/users.ts 的 normalizeShareRole 会把任何遗留的
-- 'add' 当作 'edit'，所以旧数据即使没跑这条迁移也不会失权。

UPDATE cluster_shares SET role = 'edit' WHERE role = 'add';

ALTER TABLE cluster_shares DROP CONSTRAINT IF EXISTS cluster_shares_role_check;
ALTER TABLE cluster_shares ADD CONSTRAINT cluster_shares_role_check
  CHECK (role IN ('view', 'edit', 'manage'));
