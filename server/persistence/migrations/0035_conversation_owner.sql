-- 0035 · C1 会话与新闻的归属
--
-- 2026-12-06 评估二轮静态门禁抓到：conversations 与 messages/news 都是
-- 「谁都能按 id 读」——没有归属列，任何 rw token 都能读别人的整段对话。
-- 这两张表是产品级隐私面（聊天记录），必须归属。

ALTER TABLE conversations ADD COLUMN IF NOT EXISTS owner_id TEXT;

UPDATE conversations SET owner_id = 'usr_local' WHERE owner_id IS NULL;

CREATE INDEX IF NOT EXISTS conversations_owner_idx ON conversations (owner_id, created_at DESC);