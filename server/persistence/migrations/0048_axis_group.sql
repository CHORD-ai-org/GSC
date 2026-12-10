-- 0048: G6 INFORMATION_MODEL_V1_PLAN batch B — 四轴显式化（锚点层）。
-- 复用 G5 meta group 设施：一个 `四轴` 组 + 四个轴标签；零新存储、可走既有
-- 提案/筛选（groupId）通道。四轴的投影层仍由 server/agent/projection.ts 现算。

INSERT INTO meta_groups (id, key, name, description, visibility_default, created_at) VALUES
  ('grp_axis', '四轴', '四轴', '画像投影的四轴锚点：事实/历程/方向/立场', 'shared', now())
ON CONFLICT (id) DO NOTHING;

INSERT INTO tag_definitions (id, name, description, created_at) VALUES
  ('tag_axis_info', 'info', 'What it is — 是什么（事实/结论）', now()),
  ('tag_axis_trajectory', 'trajectory', 'How it got here — 何以（历程/试过什么）', now()),
  ('tag_axis_vision', 'vision', 'Where it is going — 何往（方向/下一步）', now()),
  ('tag_axis_position', 'position', 'Stance & boundaries — 立场与边界（不做什么）', now())
ON CONFLICT (id) DO NOTHING;

INSERT INTO meta_tag_groups (tag_id, group_id, created_at) VALUES
  ('tag_axis_info', 'grp_axis', now()),
  ('tag_axis_trajectory', 'grp_axis', now()),
  ('tag_axis_vision', 'grp_axis', now()),
  ('tag_axis_position', 'grp_axis', now())
ON CONFLICT (tag_id, group_id) DO NOTHING;
