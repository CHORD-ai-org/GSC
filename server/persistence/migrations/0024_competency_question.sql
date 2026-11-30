-- 0024 — 能力问题（G10 M1）：object.competency_question
--
-- 项目生成器以「这个项目要能回答哪些问题」为入口（CQ4OE），CQ 本身是可寻址、可被材料
-- 回答的信息单元，因此按 DOMAIN_MODEL 的 chunk 定义落成 item，而不是另建表。
-- 三个字段：question（问题本体）、axis（归属哪条轴）、done_looks_like（答出来长什么样）。

ALTER TABLE item_content ADD COLUMN IF NOT EXISTS question text;
ALTER TABLE item_content ADD COLUMN IF NOT EXISTS axis text;
ALTER TABLE item_content ADD COLUMN IF NOT EXISTS done_looks_like text;
