-- 0033 · C3 性能索引（依据 docs/BACKEND_PERF_BASELINE_10K.md 与授权热路径）
--
-- 授权谓词（authz.visibleItemPredicate）每次列表/搜索/聚合都要问两件事：
--   1) 这条目属于谁      → items.owner_id
--   2) 它在哪个分组、那个分组共享给了谁 → cluster_members(item_id) → shares(scope_type, scope_id, user_id)
-- cluster_members 的主键是 (cluster_id, item_id)，按 item 反查用不上 → 顺序扫描。

CREATE INDEX IF NOT EXISTS cluster_members_item_idx ON cluster_members (item_id);

CREATE INDEX IF NOT EXISTS items_owner_idx ON items (owner_id);

-- 画像初始化判定（C1）与按来源筛选：owner + source_label 一起用。
CREATE INDEX IF NOT EXISTS items_owner_source_idx ON items (owner_id, source_label);

-- listProposals('pending') 是详情页每开一次都要跑的查询（outline pending 标注）。
CREATE INDEX IF NOT EXISTS proposals_status_idx ON proposals (status, created_at DESC);

-- 搜索/事件按条目批量取事件（hEventsGet、activityCountsByItem）走 item_id 已有索引；
-- 这里补的是「按时间取最近事件」的复合形态。
CREATE INDEX IF NOT EXISTS events_item_at_idx ON events (item_id, at DESC);
