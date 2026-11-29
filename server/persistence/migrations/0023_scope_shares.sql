-- 0023 — 共享单元泛化（G9 C0）：cluster_shares → shares(scope_type, scope_id)
--
-- 项目只是第一类可共享的东西，以后还有主题库、客户档案、课程。若每个类别各建一张
-- shares 表，加第二类时就要把权限、成员、审计、UI 再抄一遍。这里统一成一张表，
-- 用 scope_type 区分类别；新增类别只需要在 server/scopes.ts 注册一行。
--
-- 数据搬迁：cluster_shares 里的 'add' 在 0021 已升为 'edit'，这里再兜一次，
-- 防止中途回滚重跑时留下旧值。

CREATE TABLE IF NOT EXISTS shares (
  scope_type text NOT NULL,
  scope_id   text NOT NULL,
  user_id    text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role       text NOT NULL DEFAULT 'view' CHECK (role IN ('view', 'edit', 'manage')),
  created_at timestamptz NOT NULL,
  PRIMARY KEY (scope_type, scope_id, user_id)
);

CREATE INDEX IF NOT EXISTS shares_user_idx ON shares (user_id);

INSERT INTO shares (scope_type, scope_id, user_id, role, created_at)
SELECT 'cluster', cluster_id, user_id,
       CASE WHEN role = 'add' THEN 'edit' ELSE role END,
       created_at
FROM cluster_shares
ON CONFLICT DO NOTHING;

DROP TABLE IF EXISTS cluster_shares;
