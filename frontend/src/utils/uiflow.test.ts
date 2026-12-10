import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkVisibleReferences,
  isSafeFullStringValue,
  parseLineDslToSpec,
  renderSpecToLineDsl,
  validateAndNormalizeUiFlowSpec,
} from './uiflow';
import {
  applyPatchOpsToNodes,
  computePlanDiffPreview,
  computeStateHash,
  parseNaturalLanguagePatch,
} from './planGraph';
import type { PlanNode } from '../types/gsc';

test('D1: full-string anchor rejects HTML/XSS payloads and sanitizes safely', () => {
  assert.equal(isSafeFullStringValue('<img src=x onerror=alert(1)>'), false);
  assert.equal(isSafeFullStringValue('正常文本<script>alert(1)</script>'), false);
  assert.equal(isSafeFullStringValue('javascript:alert(1)'), false);
  assert.equal(isSafeFullStringValue('分体薄垫 · BOM ¥2,380（含主机）'), true);

  const spec = validateAndNormalizeUiFlowSpec({
    title: '安全校验<script>alert(1)</script>',
    nodes: [
      {
        key: 'rev_xss',
        intent: 'review',
        component: 'table.review',
        props: {
          rows: [
            {
              key: 'r1',
              label: '标题',
              value: '测试<img src=x onerror=alert(1)>内容',
              editable: true,
            },
          ],
        },
      },
    ],
  });

  assert.equal(spec.degraded, true);
  assert.ok(spec.degradeReasons.length >= 1);
  assert.equal(spec.title.includes('<script>'), false);
  const revNode = spec.nodes[0];
  assert.equal(revNode.component, 'table.review');
  if (revNode.component === 'table.review') {
    assert.equal(revNode.props.rows[0].value.includes('<img'), false);
    assert.equal(revNode.props.rows[0].value.includes('onerror='), false);
  }
});

test('D2: confirm.write rejects empty args like meta_tag() and sets degraded = true', () => {
  const parsed = parseLineDslToSpec([
    'title: 写前检查',
    'confirm write: meta_tag()',
  ].join('\n'));

  assert.equal(parsed.degraded, true);
  assert.ok(
    parsed.degradeReasons.some((r) => r.includes('缺少必填目标参数')),
    'should explicitly record missing target arg'
  );
  assert.equal(
    parsed.nodes.some((n) => n.component === 'confirm.write'),
    false,
    'invalid confirm.write should degrade to error callout.note'
  );
  assert.equal(parsed.nodes[0]?.component, 'callout.note');
});

test('D3: > 12 options on choice.single/multi sets degraded = true and exposes truncatedCount', () => {
  const options = Array.from({ length: 15 }, (_, i) => ({
    id: `opt_${i + 1}`,
    label: `选项 ${i + 1}`,
  }));

  const spec = validateAndNormalizeUiFlowSpec({
    title: '选项超限测试',
    nodes: [
      {
        key: 'ch_15',
        intent: 'choose',
        component: 'choice.single',
        props: { options, selectedIds: ['opt_14'] },
      },
    ],
  });

  assert.equal(spec.degraded, true);
  assert.ok(spec.degradeReasons.some((r) => r.includes('超出上限 12')));
  const node = spec.nodes[0];
  assert.equal(node.component, 'choice.single');
  if (node.component === 'choice.single') {
    assert.equal(node.props.options.length, 12);
    assert.equal(node.props.truncatedCount, 3);
    assert.deepEqual(node.props.selectedIds, []);
  }
});

test('Unknown component falls back to form.fields + callout.note without losing user value', () => {
  const spec = validateAndNormalizeUiFlowSpec({
    title: '未知组件降级',
    nodes: [
      {
        key: 'custom_widget',
        intent: 'collect',
        component: 'chart.3d_magic',
        props: { value: '保留的输入草稿' },
      },
    ],
  });

  assert.equal(spec.degraded, true);
  assert.ok(spec.nodes.some((n) => n.component === 'form.fields'));
  assert.ok(spec.nodes.some((n) => n.component === 'callout.note'));
  const formNode = spec.nodes.find((n) => n.component === 'form.fields');
  if (formNode?.component === 'form.fields') {
    assert.equal(formNode.props.fields[0]?.value, '保留的输入草稿');
  }
});

test('Line DSL round-trip fidelity & visible reference filtering', () => {
  const dsl = [
    'title: 关键信息确认',
    'review budget | 预算上限 | ¥2,380 | 待定',
    'choose: 分体薄垫 | 一体旗舰',
    'reference: item_004, item_secret_999',
    'confirm write: meta_rename(item_004)',
  ].join('\n');

  const spec = parseLineDslToSpec(dsl, {
    visibleItemIds: new Set(['item_004']),
  });
  assert.equal(spec.degraded, false);

  const refsNode = spec.nodes.find((n) => n.component === 'chips.refs');
  assert.ok(refsNode && refsNode.component === 'chips.refs');
  if (refsNode.component === 'chips.refs') {
    assert.deepEqual(refsNode.props.itemIds, ['item_004']);
    assert.equal(refsNode.props.filteredOutCount, 1);
  }

  const serialized = renderSpecToLineDsl(spec);
  const reparsed = parseLineDslToSpec(serialized, {
    visibleItemIds: new Set(['item_004']),
  });
  assert.equal(reparsed.title, spec.title);
  assert.equal(reparsed.nodes.length, spec.nodes.length);

  const refCheck = checkVisibleReferences(['a', 'b', 'c'], new Set(['b']));
  assert.deepEqual(refCheck, { visibleIds: ['b'], filteredOutCount: 2 });
});

test('V3.1 PlanGraph PATCH: pure addition applies directly while confirmed stage triggers proposal', () => {
  const seedNodes: PlanNode[] = [
    {
      id: 's1',
      phase: 'Phase 1 · 准备',
      kind: 'collect',
      name: '采集依据',
      steps: ['读取已勾选材料'],
      status: 'done',
      reversible: true,
    },
    {
      id: 's2',
      phase: 'Phase 2 · 分析',
      kind: 'synthesize',
      name: '融合分析',
      steps: ['直接合并观点'],
      status: 'pending',
      reversible: true,
    },
  ];

  const addOps = parseNaturalLanguagePatch('补充一个渠道商预算复核环节', seedNodes);
  assert.equal(addOps.length, 1);
  assert.equal(addOps[0].op, 'add_stage');
  assert.equal(addOps[0].requiresProposal, false);

  const afterAdd = applyPatchOpsToNodes(seedNodes, addOps, 'Ceaser', '2026-12-08T00:00:00Z');
  assert.equal(afterAdd.length, 3);

  const doneStageOps = parseNaturalLanguagePatch('这里不该直接融合，先按主题分类', seedNodes, 's1');
  assert.equal(doneStageOps[0].requiresProposal, true);

  const diffs = computePlanDiffPreview(seedNodes, doneStageOps);
  assert.equal(diffs[0].requiresProposal, true);

  assert.equal(computeStateHash(seedNodes), computeStateHash([...seedNodes]));
});
