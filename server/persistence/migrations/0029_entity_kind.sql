-- G10 M4：实体地图落到 object.concept 时用它区分人 / 系统 / 概念（不新建类型）。
ALTER TABLE item_content ADD COLUMN IF NOT EXISTS entity_kind TEXT;
