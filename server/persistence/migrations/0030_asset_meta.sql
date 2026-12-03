-- D-128：资产条目的存储元信息。原料在磁盘，这里只记大小与原件状态。
-- 不加 asset_kind：类型由 registry 按 mime 派生，避免字段与注册表两处真相。
ALTER TABLE item_content ADD COLUMN IF NOT EXISTS file_size TEXT;
ALTER TABLE item_content ADD COLUMN IF NOT EXISTS original_state TEXT;
