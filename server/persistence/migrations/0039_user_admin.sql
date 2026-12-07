-- 0039 · C7 用户管理员标记（ops 面的显式判据）
--
-- 现在「运维面」的判据是 viewerId === 'usr_local'（单机默认用户），这只在
-- GSC_AUTH_REQUIRED=0 时成立；一旦开鉴权，就没人能管用户/token 了。
-- 显式 is_admin 把「谁是管理员」变成一个可查的事实，而不是从配置推断。

ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT FALSE;

-- 单机默认用户视作管理员（与 GSC_AUTH_REQUIRED=0 时的既有语义一致）；
-- 已存在的 usr_local 行补上，避免升级后本地开发失去运维面。
UPDATE users SET is_admin = TRUE WHERE id = 'usr_local';