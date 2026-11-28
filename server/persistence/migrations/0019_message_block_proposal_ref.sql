-- COMPOSER_AT AT-3：提案引用块（对话内就地裁决）——扩展 message_blocks.kind 约束
ALTER TABLE message_blocks DROP CONSTRAINT IF EXISTS message_blocks_kind_check;
ALTER TABLE message_blocks ADD CONSTRAINT message_blocks_kind_check
  CHECK (kind IN ('text', 'operation', 'flow', 'reference', 'note', 'proposal_ref'));
