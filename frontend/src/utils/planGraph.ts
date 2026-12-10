import type {
  AppLanguage,
  PlanDiffEntry,
  PlanNode,
  PlanPatchOp,
  PlanStageKind,
  PlanStageStatus,
  PlanStep,
} from '../types/gsc';

function pickL(
  language: AppLanguage = 'zh-CN',
  m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }
): string {
  if (language === 'en-US') return m['en-US'];
  if (language === 'zh-TW') return m['zh-TW'];
  return m['zh-CN'];
}

/**
 * V3.1 Hierarchical Plan Graph helpers:
 * - Max 3 phases, 1-12 stages, depth <= 2 (phase -> stage, steps are plain text <= 8)
 * - Natural language PATCH parsing (stage comment & card-level add-stage input)
 * - Node-level + field-level Diff computation
 * - Deterministic state hash for checkpoints & idempotent opHash
 */

export function computeStateHash(input: unknown): string {
  const str = typeof input === 'string' ? input : JSON.stringify(input);
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function mapLegacyStepStatus(status: PlanStep['status']): PlanStageStatus {
  if (status === 'done') return 'done';
  if (status === 'active') return 'awaiting_user';
  if (status === 'undone') return 'failed';
  return 'pending';
}

export function inferStageKindFromText(text: string): PlanStageKind {
  if (/(确认|裁决|写入|发布|删除|confirm|verdict|publish|delete|onboarding)/i.test(text))
    return 'confirm';
  if (/(对比|融合|分析|分类|冲突|检视|synthesize|compare|merge|analyz|conflict|review)/i.test(text))
    return 'synthesize';
  if (/(草拟|撰写|组装|简报|护照|compose|draft|assemble|brief|passport)/i.test(text))
    return 'compose';
  return 'collect';
}

export function upgradeLegacyStepsToPlanNodes(
  steps: PlanStep[] = [],
  existingNodes?: PlanNode[],
  language: AppLanguage = 'zh-CN'
): PlanNode[] {
  if (existingNodes && existingNodes.length > 0) {
    return existingNodes;
  }
  if (steps.length === 0) return [];

  return steps.slice(0, 12).map((step, idx) => {
    const kind = inferStageKindFromText(`${step.title} ${step.detail}`);
    const phase =
      idx === 0
        ? pickL(language, {
            'zh-CN': 'Phase 1 · 上下文检索',
            'zh-TW': 'Phase 1 · 上下文檢索',
            'en-US': 'Phase 1 · Context retrieval',
          })
        : kind === 'confirm' || idx === steps.length - 1
        ? pickL(language, {
            'zh-CN': 'Phase 3 · 审阅与裁决',
            'zh-TW': 'Phase 3 · 審閱與裁決',
            'en-US': 'Phase 3 · Review & verdict',
          })
        : pickL(language, {
            'zh-CN': 'Phase 2 · 分析与组装',
            'zh-TW': 'Phase 2 · 分析與組裝',
            'en-US': 'Phase 2 · Analysis & assembly',
          });

    const assumption =
      kind === 'collect'
        ? pickL(language, {
            'zh-CN': '假设当前已勾选的 Cluster 材料即代表本轮完整检索边界。',
            'zh-TW': '假設當前已勾選的 Cluster 材料即代表本輪完整檢索邊界。',
            'en-US': 'Assumes currently selected Cluster materials define the complete retrieval boundary.',
          })
        : kind === 'synthesize'
        ? pickL(language, {
            'zh-CN': '假设多份材料之间的指标可直接对齐比较，暂不强制跨区二次抽样。',
            'zh-TW': '假設多份材料之間的指標可直接對齊比較，暫不強制跨區二次抽樣。',
            'en-US': 'Assumes metrics across sources can be aligned directly without cross-region re-sampling.',
          })
        : kind === 'compose'
        ? pickL(language, {
            'zh-CN': '假设仅引用已确认事实与当前会话内审阅结果即可生成交付摘要。',
            'zh-TW': '假設僅引用已確認事實與當前會話內審閱結果即可生成交付摘要。',
            'en-US': 'Assumes only confirmed facts and current thread reviews are needed to draft the summary.',
          })
        : pickL(language, {
            'zh-CN': '假设写入或状态变更前必须经人工逐项核对，不静默覆盖既有条目。',
            'zh-TW': '假設寫入或狀態變更前必須經人工逐項核對，不靜默覆蓋既有條目。',
            'en-US': 'Assumes human item-by-item verification is required before writes; no silent overwrites.',
          });

    const acceptance =
      kind === 'collect'
        ? pickL(language, {
            'zh-CN': '返回可溯源引用列表且无越权读取未勾选域。',
            'zh-TW': '返回可溯源引用列表且無越權讀取未勾選域。',
            'en-US': 'Returns traceable citations without unauthorized reads from unchecked scopes.',
          })
        : kind === 'synthesize'
        ? pickL(language, {
            'zh-CN': '明确标出共识项与分歧出处，不折中抹平反方证据。',
            'zh-TW': '明確標出共識項與分歧出處，不折中抹平反方證據。',
            'en-US': 'Clearly marks agreements and divergences with sources without smoothing counter-evidence.',
          })
        : kind === 'compose'
        ? pickL(language, {
            'zh-CN': '产出结构化草稿或交互界面，并支持原地编辑修改。',
            'zh-TW': '產出結構化草稿或交互介面，並支援原地編輯修改。',
            'en-US': 'Produces a structured draft or interactive UI supporting inline edits.',
          })
        : pickL(language, {
            'zh-CN': '呈现写入前后字段 Diff，由用户勾选并点击确认后才落库。',
            'zh-TW': '呈現寫入前後欄位 Diff，由使用者勾選並點擊確認後才落庫。',
            'en-US': 'Presents before/after field diffs and commits only after explicit user confirmation.',
          });

    return {
      id: step.id,
      phase,
      kind,
      name: step.title.slice(0, 24),
      steps: [step.detail],
      assumption,
      acceptance,
      acceptanceChecked: step.status === 'done',
      status: mapLegacyStepStatus(step.status),
      reversible: kind !== 'confirm',
    };
  });
}

/**
 * Normalizes phase ordering while enforcing <= 3 distinct phases and 1-12 stages.
 */
export function enforcePlanGraphConstraints(
  nodes: PlanNode[],
  language: AppLanguage = 'zh-CN'
): PlanNode[] {
  const limited = nodes.slice(0, 12);
  const seenPhases: string[] = [];
  return limited.map((n) => {
    let phase =
      n.phase.trim() ||
      pickL(language, {
        'zh-CN': 'Phase 1 · 准备与收集',
        'zh-TW': 'Phase 1 · 準備與收集',
        'en-US': 'Phase 1 · Prep & collect',
      });
    if (!seenPhases.includes(phase)) {
      if (seenPhases.length < 3) {
        seenPhases.push(phase);
      } else {
        phase = seenPhases[seenPhases.length - 1];
      }
    }
    return {
      ...n,
      phase,
      name:
        n.name.trim().slice(0, 28) ||
        pickL(language, {
          'zh-CN': '未命名阶段',
          'zh-TW': '未命名階段',
          'en-US': 'Untitled stage',
        }),
      steps: (n.steps ?? []).slice(0, 8).map((s) => s.slice(0, 120)),
    };
  });
}

/**
 * Parses natural-language stage comments or card-level add-stage input
 * into deterministic PlanPatchOp items.
 */
export function parseNaturalLanguagePatch(
  rawText: string,
  nodes: PlanNode[],
  targetStageId?: string,
  language: AppLanguage = 'zh-CN'
): PlanPatchOp[] {
  const clean = rawText.trim();
  if (!clean) return [];

  const targetNode = targetStageId
    ? nodes.find((n) => n.id === targetStageId)
    : nodes.find((n) => /第二|第2|stage\s*2/i.test(clean)) ??
      nodes.find((n) => /onboarding|确认|最後|最后|confirm|last/i.test(clean) && n.kind === 'confirm') ??
      nodes[Math.min(1, Math.max(0, nodes.length - 1))];

  const ops: PlanPatchOp[] = [];
  const baseStamp = clean.toLowerCase();

  // Case 1: Remove / skip stage
  if (/(删除|刪除|去掉|移除|不需要|跳过此步|跳過此步|跳过这步|跳過這步|remove|skip|delete)/i.test(clean) && targetNode) {
    const op: Omit<PlanPatchOp, 'opHash'> = {
      id: `op_${Date.now().toString(36)}_rm`,
      op: 'remove_stage',
      targetStageId: targetNode.id,
      phase: targetNode.phase,
      sourceComment: clean,
      summary: pickL(language, {
        'zh-CN': `移除阶段「${targetNode.name}」`,
        'zh-TW': `移除階段「${targetNode.name}」`,
        'en-US': `Remove stage "${targetNode.name}"`,
      }),
      requiresProposal: targetNode.status === 'done' || targetNode.status === 'awaiting_user',
    };
    ops.push({ ...op, opHash: computeStateHash({ ...op, baseStamp }) });
    return ops;
  }

  // Case 2: Reorder / move stage
  if (/(提前|上移|放到前面|先.*再|后移|後移|下移|move|earlier|later)/i.test(clean) && targetNode) {
    const dir = /(后移|後移|下移|延后|延後|later|down)/i.test(clean) ? 'down' : 'up';
    const op: Omit<PlanPatchOp, 'opHash'> = {
      id: `op_${Date.now().toString(36)}_mv`,
      op: 'move_stage',
      targetStageId: targetNode.id,
      phase: targetNode.phase,
      moveDirection: dir,
      sourceComment: clean,
      summary:
        dir === 'up'
          ? pickL(language, {
              'zh-CN': `将阶段「${targetNode.name}」前移优先级`,
              'zh-TW': `將階段「${targetNode.name}」前移優先級`,
              'en-US': `Move stage "${targetNode.name}" earlier`,
            })
          : pickL(language, {
              'zh-CN': `将阶段「${targetNode.name}」后移顺序`,
              'zh-TW': `將階段「${targetNode.name}」後移順序`,
              'en-US': `Move stage "${targetNode.name}" later`,
            }),
      requiresProposal: targetNode.status === 'done',
    };
    ops.push({ ...op, opHash: computeStateHash({ ...op, baseStamp }) });
    if (/(不该|不該|改为|改為|先按|分类|分類|拆分|group|split|shouldn)/i.test(clean)) {
      const opUpd: Omit<PlanPatchOp, 'opHash'> = {
        id: `op_${Date.now().toString(36)}_upd`,
        op: 'update_stage',
        targetStageId: targetNode.id,
        phase: targetNode.phase,
        name: /(分类|分類|group)/i.test(clean)
          ? pickL(language, {
              'zh-CN': '先按主题聚类分类',
              'zh-TW': '先按主題聚類分類',
              'en-US': 'Group by theme first',
            })
          : pickL(language, {
              'zh-CN': `${targetNode.name}（已修订）`,
              'zh-TW': `${targetNode.name}（已修訂）`,
              'en-US': `${targetNode.name} (revised)`,
            }),
        assumption: pickL(language, {
          'zh-CN': `根据反馈修订假设：${clean.slice(0, 80)}`,
          'zh-TW': `根據反饋修訂假設：${clean.slice(0, 80)}`,
          'en-US': `Revised assumption per feedback: ${clean.slice(0, 80)}`,
        }),
        steps: [
          ...(targetNode.steps ?? []).slice(0, 6),
          pickL(language, {
            'zh-CN': `修订执行要点：${clean.slice(0, 72)}`,
            'zh-TW': `修訂執行要點：${clean.slice(0, 72)}`,
            'en-US': `Revised execution note: ${clean.slice(0, 72)}`,
          }),
        ],
        sourceComment: clean,
        summary: pickL(language, {
          'zh-CN': `更新「${targetNode.name}」的假设与执行策略`,
          'zh-TW': `更新「${targetNode.name}」的假設與執行策略`,
          'en-US': `Update assumption & strategy for "${targetNode.name}"`,
        }),
        requiresProposal: targetNode.status === 'done' || targetNode.status === 'awaiting_user',
      };
      ops.push({ ...opUpd, opHash: computeStateHash({ ...opUpd, baseStamp }) });
    }
    return ops;
  }

  // Case 3: Pure add stage or targeted node edit
  if (!targetStageId || /(增加|添加|新增|补充一个|補充一個|加一步|加一阶段|加一階段|plus|add)/i.test(clean)) {
    if (
      targetStageId &&
      !/(增加|添加|新增|加一步|加一阶段|加一階段|add stage)/i.test(clean) &&
      targetNode
    ) {
      const isAssumption = /(假设|假設|前提|不该|不該|应该|應該|先|分类|分類|assume|assumption|should)/i.test(
        clean
      );
      const isAcceptance = /(验收|驗收|标准|標準|完成|条件|條件|检查|檢查|accept|criteria|check)/i.test(
        clean
      );
      const op: Omit<PlanPatchOp, 'opHash'> = {
        id: `op_${Date.now().toString(36)}_upd`,
        op: 'update_stage',
        targetStageId: targetNode.id,
        phase: targetNode.phase,
        name: /(分类|分類)/i.test(clean)
          ? pickL(language, {
              'zh-CN': '先按主题分类再分析',
              'zh-TW': '先按主題分類再分析',
              'en-US': 'Classify by theme before analysis',
            })
          : clean.length <= 16 && !isAssumption && !isAcceptance
          ? clean
          : undefined,
        assumption: isAssumption
          ? pickL(language, {
              'zh-CN': `已按审阅意见修正：${clean.slice(0, 96)}`,
              'zh-TW': `已按審閱意見修正：${clean.slice(0, 96)}`,
              'en-US': `Updated per review feedback: ${clean.slice(0, 96)}`,
            })
          : undefined,
        acceptance: isAcceptance ? clean.slice(0, 96) : undefined,
        steps:
          !isAssumption && !isAcceptance
            ? [...(targetNode.steps ?? []).slice(0, 6), clean.slice(0, 96)]
            : undefined,
        sourceComment: clean,
        summary: pickL(language, {
          'zh-CN': `修订阶段「${targetNode.name}」`,
          'zh-TW': `修訂階段「${targetNode.name}」`,
          'en-US': `Revise stage "${targetNode.name}"`,
        }),
        requiresProposal: targetNode.status === 'done' || targetNode.status === 'awaiting_user',
      };
      ops.push({ ...op, opHash: computeStateHash({ ...op, baseStamp }) });
      return ops;
    }

    const inferredKind = inferStageKindFromText(clean);
    const lastPhase =
      inferredKind === 'confirm'
        ? nodes[nodes.length - 1]?.phase ??
          pickL(language, {
            'zh-CN': 'Phase 3 · 审阅与裁决',
            'zh-TW': 'Phase 3 · 審閱與裁決',
            'en-US': 'Phase 3 · Review & verdict',
          })
        : nodes[Math.min(1, Math.max(0, nodes.length - 1))]?.phase ??
          pickL(language, {
            'zh-CN': 'Phase 2 · 分析与组装',
            'zh-TW': 'Phase 2 · 分析與組裝',
            'en-US': 'Phase 2 · Analysis & assembly',
          });
    const shortName =
      clean
        .replace(/^(请|請|帮我|幫我|再|额外|額外)?(增加|添加|新增|补充|補充|加上)(一个|一個|一条|一條|一步)?/g, '')
        .replace(/^(please\s+|add\s+(a|an)\s+stage\s*(for\s*)?)/i, '')
        .trim()
        .slice(0, 24) ||
      pickL(language, {
        'zh-CN': '补充审阅核验阶段',
        'zh-TW': '補充審閱核驗階段',
        'en-US': 'Additional review stage',
      });

    const op: Omit<PlanPatchOp, 'opHash'> = {
      id: `op_${Date.now().toString(36)}_add`,
      op: 'add_stage',
      phase: lastPhase,
      kind: inferredKind,
      name: shortName,
      assumption: pickL(language, {
        'zh-CN': `响应补充需求「${clean.slice(0, 60)}」，假定在当前上下文边界内执行。`,
        'zh-TW': `回應補充需求「${clean.slice(0, 60)}」，假定在當前上下文邊界內執行。`,
        'en-US': `Addresses added requirement "${clean.slice(0, 60)}" within current context boundary.`,
      }),
      acceptance: pickL(language, {
        'zh-CN': '完成该新增环节并向对话流汇报结构化结果。',
        'zh-TW': '完成該新增環節並向對話流彙報結構化結果。',
        'en-US': 'Complete this added stage and report structured results in the thread.',
      }),
      steps: [clean.slice(0, 110)],
      sourceComment: clean,
      summary: pickL(language, {
        'zh-CN': `新增阶段「${shortName}」`,
        'zh-TW': `新增階段「${shortName}」`,
        'en-US': `Add stage "${shortName}"`,
      }),
      requiresProposal: false,
    };
    ops.push({ ...op, opHash: computeStateHash({ ...op, baseStamp }) });
    return ops;
  }

  // Case 4: Targeted stage update from in-node comment box
  if (targetNode) {
    const op: Omit<PlanPatchOp, 'opHash'> = {
      id: `op_${Date.now().toString(36)}_upd`,
      op: 'update_stage',
      targetStageId: targetNode.id,
      phase: targetNode.phase,
      assumption: pickL(language, {
        'zh-CN': `审阅修订：${clean.slice(0, 96)}`,
        'zh-TW': `審閱修訂：${clean.slice(0, 96)}`,
        'en-US': `Review revision: ${clean.slice(0, 96)}`,
      }),
      steps: [
        ...(targetNode.steps ?? []).slice(0, 6),
        pickL(language, {
          'zh-CN': `人工补充要求：${clean.slice(0, 90)}`,
          'zh-TW': `人工補充要求：${clean.slice(0, 90)}`,
          'en-US': `Added requirement: ${clean.slice(0, 90)}`,
        }),
      ],
      sourceComment: clean,
      summary: pickL(language, {
        'zh-CN': `更新阶段「${targetNode.name}」假设与执行细则`,
        'zh-TW': `更新階段「${targetNode.name}」假設與執行細則`,
        'en-US': `Update assumption & steps for "${targetNode.name}"`,
      }),
      requiresProposal: targetNode.status === 'done' || targetNode.status === 'awaiting_user',
    };
    ops.push({ ...op, opHash: computeStateHash({ ...op, baseStamp }) });
  }

  return ops;
}

export function computePlanDiffPreview(
  nodes: PlanNode[],
  ops: PlanPatchOp[],
  language: AppLanguage = 'zh-CN'
): PlanDiffEntry[] {
  return ops.map((op) => {
    const existing = op.targetStageId
      ? nodes.find((n) => n.id === op.targetStageId)
      : undefined;

    if (op.op === 'add_stage') {
      const addedTitle = pickL(language, {
        'zh-CN': '新增阶段',
        'zh-TW': '新增階段',
        'en-US': 'New stage',
      });
      return {
        opId: op.id,
        op: op.op,
        stageName: op.name ?? addedTitle,
        phase:
          op.phase ??
          pickL(language, {
            'zh-CN': 'Phase 2 · 分析与组装',
            'zh-TW': 'Phase 2 · 分析與組裝',
            'en-US': 'Phase 2 · Analysis & assembly',
          }),
        fieldChanges: [
          {
            field: pickL(language, {
              'zh-CN': '阶段名称',
              'zh-TW': '階段名稱',
              'en-US': 'Stage name',
            }),
            after: op.name ?? addedTitle,
          },
          ...(op.assumption
            ? [
                {
                  field: pickL(language, {
                    'zh-CN': '前置假设',
                    'zh-TW': '前置假設',
                    'en-US': 'Assumption',
                  }),
                  after: op.assumption,
                },
              ]
            : []),
          ...(op.acceptance
            ? [
                {
                  field: pickL(language, {
                    'zh-CN': '验收标准',
                    'zh-TW': '驗收標準',
                    'en-US': 'Acceptance',
                  }),
                  after: op.acceptance,
                },
              ]
            : []),
        ],
        requiresProposal: Boolean(op.requiresProposal),
        applied: false,
      };
    }

    if (op.op === 'remove_stage' && existing) {
      return {
        opId: op.id,
        op: op.op,
        stageId: existing.id,
        stageName: existing.name,
        phase: existing.phase,
        fieldChanges: [
          {
            field: pickL(language, {
              'zh-CN': '阶段移除',
              'zh-TW': '階段移除',
              'en-US': 'Remove stage',
            }),
            before: `${existing.name} (${existing.status})`,
          },
        ],
        requiresProposal: Boolean(op.requiresProposal),
        applied: false,
      };
    }

    if (op.op === 'move_stage' && existing) {
      const idx = nodes.findIndex((n) => n.id === existing.id);
      const targetIdx =
        op.moveDirection === 'up'
          ? Math.max(0, idx - 1)
          : Math.min(nodes.length - 1, idx + 1);
      return {
        opId: op.id,
        op: op.op,
        stageId: existing.id,
        stageName: existing.name,
        phase: existing.phase,
        fieldChanges: [
          {
            field: pickL(language, {
              'zh-CN': '执行次序',
              'zh-TW': '執行次序',
              'en-US': 'Execution order',
            }),
            before: pickL(language, {
              'zh-CN': `第 ${idx + 1} 步`,
              'zh-TW': `第 ${idx + 1} 步`,
              'en-US': `Step ${idx + 1}`,
            }),
            after: pickL(language, {
              'zh-CN': `调整至第 ${targetIdx + 1} 步`,
              'zh-TW': `調整至第 ${targetIdx + 1} 步`,
              'en-US': `Move to step ${targetIdx + 1}`,
            }),
          },
        ],
        requiresProposal: Boolean(op.requiresProposal),
        applied: false,
      };
    }

    const fieldChanges: PlanDiffEntry['fieldChanges'] = [];
    if (existing) {
      if (op.name && op.name !== existing.name) {
        fieldChanges.push({
          field: pickL(language, {
            'zh-CN': '阶段名称',
            'zh-TW': '階段名稱',
            'en-US': 'Stage name',
          }),
          before: existing.name,
          after: op.name,
        });
      }
      if (op.assumption && op.assumption !== existing.assumption) {
        fieldChanges.push({
          field: pickL(language, {
            'zh-CN': '前置假设',
            'zh-TW': '前置假設',
            'en-US': 'Assumption',
          }),
          before:
            existing.assumption ??
            pickL(language, {
              'zh-CN': '（无显式假设）',
              'zh-TW': '（無顯式假設）',
              'en-US': '(No explicit assumption)',
            }),
          after: op.assumption,
        });
      }
      if (op.acceptance && op.acceptance !== existing.acceptance) {
        fieldChanges.push({
          field: pickL(language, {
            'zh-CN': '验收标准',
            'zh-TW': '驗收標準',
            'en-US': 'Acceptance',
          }),
          before:
            existing.acceptance ??
            pickL(language, {
              'zh-CN': '（无）',
              'zh-TW': '（無）',
              'en-US': '(None)',
            }),
          after: op.acceptance,
        });
      }
      if (op.steps && op.steps.length > 0) {
        const lastNew = op.steps[op.steps.length - 1];
        if (!existing.steps.includes(lastNew)) {
          fieldChanges.push({
            field: pickL(language, {
              'zh-CN': '新增执行要点',
              'zh-TW': '新增執行要點',
              'en-US': 'Added step',
            }),
            after: lastNew,
          });
        }
      }
    }

    return {
      opId: op.id,
      op: op.op,
      stageId: existing?.id,
      stageName:
        existing?.name ??
        op.name ??
        pickL(language, {
          'zh-CN': '阶段更新',
          'zh-TW': '階段更新',
          'en-US': 'Stage update',
        }),
      phase: existing?.phase ?? op.phase ?? 'Phase 2',
      fieldChanges:
        fieldChanges.length > 0
          ? fieldChanges
          : [
              {
                field: pickL(language, {
                  'zh-CN': '审阅批注',
                  'zh-TW': '審閱批註',
                  'en-US': 'Review comment',
                }),
                after: op.sourceComment ?? op.summary,
              },
            ],
      requiresProposal: Boolean(op.requiresProposal),
      applied: false,
    };
  });
}

export function applyPatchOpsToNodes(
  nodes: PlanNode[],
  ops: PlanPatchOp[],
  actorName: string,
  nowIso: string,
  language: AppLanguage = 'zh-CN'
): PlanNode[] {
  let next = [...nodes];

  for (const op of ops) {
    if (op.op === 'add_stage') {
      const newStage: PlanNode = {
        id: `ps_${computeStateHash(op.opHash).slice(0, 6)}`,
        phase:
          op.phase ??
          next[next.length - 1]?.phase ??
          pickL(language, {
            'zh-CN': 'Phase 2 · 分析与组装',
            'zh-TW': 'Phase 2 · 分析與組裝',
            'en-US': 'Phase 2 · Analysis & assembly',
          }),
        kind: op.kind ?? 'synthesize',
        name:
          op.name ??
          pickL(language, {
            'zh-CN': '新增阶段',
            'zh-TW': '新增階段',
            'en-US': 'New stage',
          }),
        steps:
          op.steps ??
          [
            pickL(language, {
              'zh-CN': '按补充需求执行梳理',
              'zh-TW': '按補充需求執行梳理',
              'en-US': 'Execute according to added requirement',
            }),
          ],
        assumption: op.assumption,
        acceptance: op.acceptance,
        acceptanceChecked: false,
        status: 'pending',
        reversible: (op.kind ?? 'synthesize') !== 'confirm',
        updatedBy: actorName,
        updatedAt: nowIso,
      };
      const confirmIdx = next.findIndex((n) => n.kind === 'confirm' && n.status === 'pending');
      if (newStage.kind !== 'confirm' && confirmIdx !== -1) {
        next.splice(confirmIdx, 0, newStage);
      } else {
        next.push(newStage);
      }
    } else if (op.op === 'remove_stage' && op.targetStageId) {
      next = next.filter((n) => n.id !== op.targetStageId);
    } else if (op.op === 'move_stage' && op.targetStageId) {
      const idx = next.findIndex((n) => n.id === op.targetStageId);
      if (idx !== -1) {
        const targetIdx =
          op.moveDirection === 'up'
            ? Math.max(0, idx - 1)
            : Math.min(next.length - 1, idx + 1);
        if (targetIdx !== idx) {
          const [item] = next.splice(idx, 1);
          next.splice(targetIdx, 0, { ...item, updatedBy: actorName, updatedAt: nowIso });
        }
      }
    } else if (op.op === 'update_stage' && op.targetStageId) {
      next = next.map((n) => {
        if (n.id !== op.targetStageId) return n;
        return {
          ...n,
          name: op.name ?? n.name,
          assumption: op.assumption ?? n.assumption,
          acceptance: op.acceptance ?? n.acceptance,
          steps: op.steps ?? n.steps,
          updatedBy: actorName,
          updatedAt: nowIso,
        };
      });
    }
  }

  return enforcePlanGraphConstraints(next, language);
}
