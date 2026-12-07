-- 0038 · C5 webhook 事件记录 user_id（重投时能认出这笔付给谁）
--
-- handler 现在区分 processed / failed / 新事件三态：失败允许重试，processed 才算真重复。
-- 要把「重试成功后归属谁」说清楚，事件行需要记下解析出的 userId。

ALTER TABLE payment_webhook_events ADD COLUMN IF NOT EXISTS user_id TEXT;