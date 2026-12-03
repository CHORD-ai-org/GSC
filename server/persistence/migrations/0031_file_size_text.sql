-- D-128：file_size 改用 TEXT。字段体系（ItemFields）是字符串映射，integer 列会让
-- 写入被静默丢弃（实测：INSERT 带 '3452' 进 int 列，读回为 null）。大小只用于展示，用文本存。
ALTER TABLE item_content ALTER COLUMN file_size TYPE TEXT USING file_size::text;
