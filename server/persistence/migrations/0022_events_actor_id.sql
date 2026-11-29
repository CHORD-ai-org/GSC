-- 0022 — 事件归属到人（G9 C0）：events.actor_id
--
-- 现在 events.actor 只有 'user' / 'agent' / 'system' 三个粗粒度值，界面上只能写
-- 「用户更新了 X」，分不出是张三还是李四。团队协作里「谁做了什么」是核心，
-- 所以补一个可空外键；老事件没有这个值就保持 NULL，展示时退化为「有人」。

ALTER TABLE events ADD COLUMN IF NOT EXISTS actor_id text;
CREATE INDEX IF NOT EXISTS events_actor_idx ON events (actor_id);
