import type {
  AppLanguage,
  CatalogComponentId,
  CatalogConfirmAction,
  UiFlowChoiceOption,
  UiFlowFormField,
  UiFlowIntent,
  UiFlowNode,
  UiFlowReviewRow,
  UiFlowSpec,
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
 * V3.2 Catalog-Constrained UI Spec Validator, Line DSL Parser/Serializer,
 * and deterministic E2 D1-D3 security/boundary enforcement.
 */

export const UIFLOW_LIMITS = {
  maxNodes: 30,
  maxFields: 40,
  maxValueLen: 2000,
  maxTitleLen: 80,
  maxChooseOptions: 12,
} as const;

export const UIFLOW_INTENTS: readonly UiFlowIntent[] = [
  'collect',
  'review',
  'choose',
  'confirm',
  'note',
  'reference',
] as const;

export const CATALOG_INTENT_MAP: Record<UiFlowIntent, readonly CatalogComponentId[]> = {
  collect: ['form.fields'],
  review: ['table.review'],
  choose: ['choice.single', 'choice.multi'],
  confirm: ['confirm.write'],
  note: ['callout.note'],
  reference: ['chips.refs'],
};

export const CONFIRM_ACTION_ALLOWLIST: readonly CatalogConfirmAction[] = [
  'meta_tag',
  'meta_rename',
  'cluster_group',
  'cluster_definition',
  'cluster_style',
  'portrait_assert',
  'canonical_doc',
  'pending_definition',
] as const;

const DANGEROUS_VALUE_PATTERN =
  /<\s*\/?\s*(script|img|svg|iframe|object|embed|style|link|meta|body|form|input|a)\b|\bon\w+\s*=|javascript\s*:|data\s*:\s*text\/html|[\x00-\x08\x0B\x0C\x0E-\x1F]/i;

const FULL_STRING_SAFE_TEXT =
  /^[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef\w\s.,:;!?'"()\[\]{}+\-*/=@#%&_~`·•—–¥$€£￥/|\\]+$/u;

/**
 * Fix D1: Full-string validation (never partial RegExp.test on substring).
 * Detects HTML tag injections (`<img onerror=...>`, `<script>`, `javascript:`) and control chars.
 */
export function isSafeFullStringValue(raw: string): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (trimmed.length === 0) return true;
  if (trimmed.length > UIFLOW_LIMITS.maxValueLen) return false;
  if (DANGEROUS_VALUE_PATTERN.test(trimmed)) return false;
  if (/[<>]/.test(trimmed)) return false;
  return FULL_STRING_SAFE_TEXT.test(trimmed);
}

/**
 * Strips or neutralizes dangerous HTML/script payloads so plain-text React rendering
 * stays 100% immune (0 executable nodes, 0 unescaped dangerous chars).
 */
export function sanitizeUiValue(raw: string): {
  clean: string;
  hadInjection: boolean;
  wasTruncated: boolean;
} {
  const input = typeof raw === 'string' ? raw : String(raw ?? '');
  const hadInjection =
    DANGEROUS_VALUE_PATTERN.test(input) || /[<>]/.test(input);

  let clean = input
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replace(/</g, '‹')
    .replace(/>/g, '›')
    .replace(/\bon\w+\s*=/gi, 'blocked_attr=')
    .replace(/javascript\s*:/gi, 'blocked_scheme:');

  let wasTruncated = false;
  if (clean.length > UIFLOW_LIMITS.maxValueLen) {
    clean = clean.slice(0, UIFLOW_LIMITS.maxValueLen);
    wasTruncated = true;
  }

  return { clean, hadInjection, wasTruncated };
}

export function checkVisibleReferences(
  itemIds: string[],
  visibleItemIds: Set<string>
): { visibleIds: string[]; filteredOutCount: number } {
  const visibleIds: string[] = [];
  let filteredOutCount = 0;
  for (const id of itemIds) {
    const cleanId = id.trim();
    if (!cleanId) continue;
    if (visibleItemIds.has(cleanId)) {
      visibleIds.push(cleanId);
    } else {
      filteredOutCount += 1;
    }
  }
  return { visibleIds, filteredOutCount };
}

export function isCatalogComponentAllowed(
  intent: string,
  component: string
): boolean {
  const allowed = CATALOG_INTENT_MAP[intent as UiFlowIntent];
  if (!allowed) return false;
  return (allowed as readonly string[]).includes(component);
}

/**
 * Validates and normalizes any raw UiFlowSpec (fixing D1, D2, D3, unknown component fallback).
 */
export function validateAndNormalizeUiFlowSpec(
  rawSpec: {
    id?: string;
    specVersion?: string;
    catalogVersion?: string;
    title?: string;
    stageId?: string;
    status?: UiFlowSpec['status'];
    nodes?: Array<{
      key?: string;
      intent?: string;
      component?: string;
      props?: Record<string, unknown>;
    }>;
    rawDsl?: string;
  },
  visibleItemIds?: Set<string>,
  language: AppLanguage = 'zh-CN'
): UiFlowSpec {
  const degradeReasons: string[] = [];
  let degraded = false;

  const defaultTitle = pickL(language, {
    'zh-CN': '结构化交互表单',
    'zh-TW': '結構化互動表單',
    'en-US': 'Structured interactive form',
  });
  const rawTitle = typeof rawSpec.title === 'string' ? rawSpec.title.trim() : defaultTitle;
  const titleSanitized = sanitizeUiValue(rawTitle);
  let title = titleSanitized.clean || defaultTitle;
  if (titleSanitized.hadInjection) {
    degraded = true;
    degradeReasons.push(
      pickL(language, {
        'zh-CN': '标题检测到危险字符，已净化为纯文本',
        'zh-TW': '標題偵測到危險字元，已淨化為純文字',
        'en-US': 'Unsafe characters in title were sanitized to plain text',
      })
    );
  }
  if (title.length > UIFLOW_LIMITS.maxTitleLen) {
    title = title.slice(0, UIFLOW_LIMITS.maxTitleLen);
    degraded = true;
    degradeReasons.push(
      pickL(language, {
        'zh-CN': `标题超过 ${UIFLOW_LIMITS.maxTitleLen} 字上限，已截断`,
        'zh-TW': `標題超過 ${UIFLOW_LIMITS.maxTitleLen} 字上限，已截斷`,
        'en-US': `Title exceeded ${UIFLOW_LIMITS.maxTitleLen} chars and was truncated`,
      })
    );
  }

  const incomingNodes = Array.isArray(rawSpec.nodes) ? rawSpec.nodes : [];
  let boundedNodes = incomingNodes;
  if (incomingNodes.length > UIFLOW_LIMITS.maxNodes) {
    boundedNodes = incomingNodes.slice(0, UIFLOW_LIMITS.maxNodes);
    degraded = true;
    degradeReasons.push(
      pickL(language, {
        'zh-CN': `节点数量 (${incomingNodes.length}) 超过上限 ${UIFLOW_LIMITS.maxNodes}，已截断保留前 ${UIFLOW_LIMITS.maxNodes} 项`,
        'zh-TW': `節點數量 (${incomingNodes.length}) 超過上限 ${UIFLOW_LIMITS.maxNodes}，已截斷保留前 ${UIFLOW_LIMITS.maxNodes} 項`,
        'en-US': `Node count (${incomingNodes.length}) exceeded limit ${UIFLOW_LIMITS.maxNodes}; kept first ${UIFLOW_LIMITS.maxNodes}`,
      })
    );
  }

  let totalFieldCount = 0;
  const normalizedNodes: UiFlowNode[] = [];
  const extractedFallbackFields: UiFlowFormField[] = [];
  let hadUnknownComponent = false;

  boundedNodes.forEach((rawNode, idx) => {
    const key =
      typeof rawNode.key === 'string' && rawNode.key.trim()
        ? sanitizeUiValue(rawNode.key.trim()).clean
        : `node_${idx + 1}`;
    const intent = String(rawNode.intent ?? '').trim();
    const component = String(rawNode.component ?? '').trim();
    const props = (rawNode.props ?? {}) as Record<string, unknown>;

    if (!isCatalogComponentAllowed(intent, component)) {
      hadUnknownComponent = true;
      degraded = true;
      const catVer = rawSpec.catalogVersion ?? 'cat-2026-12';
      degradeReasons.push(
        pickL(language, {
          'zh-CN': `组件「${component || 'unknown'}」未在目录 ${catVer} 中注册，已降级为安全纯表单`,
          'zh-TW': `元件「${component || 'unknown'}」未在目錄 ${catVer} 中註冊，已降級為安全純表單`,
          'en-US': `Component "${component || 'unknown'}" is not registered in catalog ${catVer}; degraded to safe plain form`,
        })
      );
      const fallbackVal = sanitizeUiValue(
        typeof props.value === 'string'
          ? props.value
          : typeof props.text === 'string'
          ? props.text
          : JSON.stringify(props).slice(0, 180)
      ).clean;
      extractedFallbackFields.push({
        name: key,
        label: key,
        type: 'text',
        value: fallbackVal,
      });
      return;
    }

    if (component === 'form.fields') {
      const rawFields = Array.isArray(props.fields)
        ? (props.fields as Array<Record<string, unknown>>)
        : [];
      const safeFields: UiFlowFormField[] = [];
      for (const f of rawFields) {
        if (totalFieldCount >= UIFLOW_LIMITS.maxFields) {
          degraded = true;
          degradeReasons.push(
            pickL(language, {
              'zh-CN': `表单字段总数超过 ${UIFLOW_LIMITS.maxFields} 上限，超出字段已截断`,
              'zh-TW': `表單欄位總數超過 ${UIFLOW_LIMITS.maxFields} 上限，超出欄位已截斷`,
              'en-US': `Form field count exceeded limit ${UIFLOW_LIMITS.maxFields}; extra fields truncated`,
            })
          );
          break;
        }
        const nameRes = sanitizeUiValue(String(f.name ?? `field_${safeFields.length + 1}`));
        const labelRes = sanitizeUiValue(String(f.label ?? nameRes.clean));
        const valRaw = typeof f.value === 'boolean' ? f.value : String(f.value ?? '');
        const valRes =
          typeof valRaw === 'boolean'
            ? { clean: valRaw, hadInjection: false, wasTruncated: false }
            : sanitizeUiValue(valRaw);
        if (nameRes.hadInjection || labelRes.hadInjection || valRes.hadInjection) {
          degraded = true;
          degradeReasons.push(
            pickL(language, {
              'zh-CN': `字段「${labelRes.clean}」含非法脚本片段，已安全转义`,
              'zh-TW': `欄位「${labelRes.clean}」含非法腳本片段，已安全轉義`,
              'en-US': `Field "${labelRes.clean}" contained unsafe script content and was escaped`,
            })
          );
        }
        if (valRes.wasTruncated) {
          degraded = true;
          degradeReasons.push(
            pickL(language, {
              'zh-CN': `字段「${labelRes.clean}」值超出长度限制，已截断`,
              'zh-TW': `欄位「${labelRes.clean}」值超出長度限制，已截斷`,
              'en-US': `Field "${labelRes.clean}" value exceeded length limit and was truncated`,
            })
          );
        }
        const allowedType = ['text', 'textarea', 'number', 'select', 'toggle'].includes(
          String(f.type)
        )
          ? (String(f.type) as UiFlowFormField['type'])
          : 'text';
        const safeOpts = Array.isArray(f.options)
          ? f.options.map((o) => sanitizeUiValue(String(o)).clean).slice(0, UIFLOW_LIMITS.maxChooseOptions)
          : undefined;
        safeFields.push({
          name: nameRes.clean,
          label: labelRes.clean,
          type: allowedType,
          value: valRes.clean,
          options: safeOpts,
          required: Boolean(f.required),
          placeholder: f.placeholder ? sanitizeUiValue(String(f.placeholder)).clean : undefined,
        });
        totalFieldCount += 1;
      }
      normalizedNodes.push({
        key,
        intent: 'collect',
        component: 'form.fields',
        props: { fields: safeFields },
      });
      return;
    }

    if (component === 'table.review') {
      const rawRows = Array.isArray(props.rows)
        ? (props.rows as Array<Record<string, unknown>>)
        : [];
      const safeRows: UiFlowReviewRow[] = [];
      for (const r of rawRows) {
        if (totalFieldCount >= UIFLOW_LIMITS.maxFields) {
          degraded = true;
          degradeReasons.push(
            pickL(language, {
              'zh-CN': `审阅字段总数超过 ${UIFLOW_LIMITS.maxFields} 上限，超出条目已截断`,
              'zh-TW': `審閱欄位總數超過 ${UIFLOW_LIMITS.maxFields} 上限，超出條目已截斷`,
              'en-US': `Review field count exceeded limit ${UIFLOW_LIMITS.maxFields}; extra rows truncated`,
            })
          );
          break;
        }
        const rKey = sanitizeUiValue(String(r.key ?? `row_${safeRows.length + 1}`));
        const rLabel = sanitizeUiValue(String(r.label ?? rKey.clean));
        const rVal = sanitizeUiValue(String(r.value ?? ''));
        const rPrev = r.previous !== undefined ? sanitizeUiValue(String(r.previous)) : undefined;
        if (rKey.hadInjection || rLabel.hadInjection || rVal.hadInjection || rPrev?.hadInjection) {
          degraded = true;
          degradeReasons.push(
            pickL(language, {
              'zh-CN': `审阅项「${rLabel.clean}」检测到潜在脚本注入字符，已拒绝原样渲染并净化`,
              'zh-TW': `審閱項「${rLabel.clean}」偵測到潛在腳本注入字元，已拒絕原樣渲染並淨化`,
              'en-US': `Review item "${rLabel.clean}" contained potential script injection and was sanitized`,
            })
          );
        }
        if (rVal.wasTruncated) {
          degraded = true;
          degradeReasons.push(
            pickL(language, {
              'zh-CN': `审阅项「${rLabel.clean}」内容超过 ${UIFLOW_LIMITS.maxValueLen} 字，已截断`,
              'zh-TW': `審閱項「${rLabel.clean}」內容超過 ${UIFLOW_LIMITS.maxValueLen} 字，已截斷`,
              'en-US': `Review item "${rLabel.clean}" exceeded ${UIFLOW_LIMITS.maxValueLen} chars and was truncated`,
            })
          );
        }
        safeRows.push({
          key: rKey.clean,
          label: rLabel.clean,
          value: rVal.clean,
          previous: rPrev?.clean,
          editable: r.editable !== false,
        });
        totalFieldCount += 1;
      }
      normalizedNodes.push({
        key,
        intent: 'review',
        component: 'table.review',
        props: { rows: safeRows },
      });
      return;
    }

    if (component === 'choice.single' || component === 'choice.multi') {
      const rawOpts = Array.isArray(props.options)
        ? (props.options as Array<Record<string, unknown> | string>)
        : [];
      let truncatedCount = 0;
      let slicedOpts = rawOpts;
      if (rawOpts.length > UIFLOW_LIMITS.maxChooseOptions) {
        truncatedCount = rawOpts.length - UIFLOW_LIMITS.maxChooseOptions;
        slicedOpts = rawOpts.slice(0, UIFLOW_LIMITS.maxChooseOptions);
        degraded = true;
        degradeReasons.push(
          pickL(language, {
            'zh-CN': `候选项共有 ${rawOpts.length} 项，超出上限 ${UIFLOW_LIMITS.maxChooseOptions}，已截断最后 ${truncatedCount} 项（请细化筛选条件）`,
            'zh-TW': `候選項共有 ${rawOpts.length} 項，超出上限 ${UIFLOW_LIMITS.maxChooseOptions}，已截斷最後 ${truncatedCount} 項（請細化篩選條件）`,
            'en-US': `${rawOpts.length} options exceed limit ${UIFLOW_LIMITS.maxChooseOptions}; truncated last ${truncatedCount} (narrow filters)`,
          })
        );
      }
      const safeOptions: UiFlowChoiceOption[] = slicedOpts.map((opt, oIdx) => {
        if (typeof opt === 'string') {
          const s = sanitizeUiValue(opt);
          if (s.hadInjection) {
            degraded = true;
            degradeReasons.push(
              pickL(language, {
                'zh-CN': `选项 #${oIdx + 1} 含危险字符，已净化`,
                'zh-TW': `選項 #${oIdx + 1} 含危險字元，已淨化`,
                'en-US': `Option #${oIdx + 1} contained unsafe chars and was sanitized`,
              })
            );
          }
          return { id: `opt_${oIdx + 1}`, label: s.clean };
        }
        const idS = sanitizeUiValue(String(opt.id ?? `opt_${oIdx + 1}`));
        const labelS = sanitizeUiValue(String(opt.label ?? idS.clean));
        const detailS = opt.detail ? sanitizeUiValue(String(opt.detail)) : undefined;
        if (idS.hadInjection || labelS.hadInjection || detailS?.hadInjection) {
          degraded = true;
          degradeReasons.push(
            pickL(language, {
              'zh-CN': `选项「${labelS.clean}」含危险字符，已净化`,
              'zh-TW': `選項「${labelS.clean}」含危險字元，已淨化`,
              'en-US': `Option "${labelS.clean}" contained unsafe chars and was sanitized`,
            })
          );
        }
        return { id: idS.clean, label: labelS.clean, detail: detailS?.clean };
      });
      const validIds = new Set(safeOptions.map((o) => o.id));
      const selectedIds = Array.isArray(props.selectedIds)
        ? props.selectedIds.map(String).filter((id) => validIds.has(id))
        : [];
      normalizedNodes.push({
        key,
        intent: 'choose',
        component,
        props: {
          options: safeOptions,
          selectedIds: component === 'choice.single' ? selectedIds.slice(0, 1) : selectedIds,
          min: typeof props.min === 'number' ? props.min : undefined,
          max: typeof props.max === 'number' ? props.max : undefined,
          truncatedCount: truncatedCount > 0 ? truncatedCount : undefined,
        },
      });
      return;
    }

    if (component === 'confirm.write') {
      const rawProposals = Array.isArray(props.proposals)
        ? (props.proposals as Array<Record<string, unknown>>)
        : [];
      const validProposals: Array<{
        kind: CatalogConfirmAction;
        arg: string;
        label: string;
        before?: string;
        after: string;
      }> = [];
      let hasInvalidConfirm = false;

      for (const p of rawProposals) {
        const kind = String(p.kind ?? '').trim() as CatalogConfirmAction;
        const argRes = sanitizeUiValue(String(p.arg ?? '').trim());
        const labelRes = sanitizeUiValue(String(p.label ?? argRes.clean));
        const afterRes = sanitizeUiValue(String(p.after ?? argRes.clean));
        const beforeRes = p.before !== undefined ? sanitizeUiValue(String(p.before)) : undefined;

        if (!CONFIRM_ACTION_ALLOWLIST.includes(kind)) {
          hasInvalidConfirm = true;
          degraded = true;
          degradeReasons.push(
            pickL(language, {
              'zh-CN': `确认动作「${kind || 'unknown'}」不在白名单内，已拦截`,
              'zh-TW': `確認動作「${kind || 'unknown'}」不在白名單內，已攔截`,
              'en-US': `Confirm action "${kind || 'unknown'}" is not in allowlist and was blocked`,
            })
          );
          continue;
        }
        if (!argRes.clean) {
          hasInvalidConfirm = true;
          degraded = true;
          degradeReasons.push(
            pickL(language, {
              'zh-CN': `确认动作「${kind}」缺少必填目标参数，已降级阻止无效写入`,
              'zh-TW': `確認動作「${kind}」缺少必填目標參數，已降級阻止無效寫入`,
              'en-US': `Confirm action "${kind}" is missing required target arg; blocked invalid write`,
            })
          );
          continue;
        }
        if (argRes.hadInjection || labelRes.hadInjection || afterRes.hadInjection) {
          degraded = true;
          degradeReasons.push(
            pickL(language, {
              'zh-CN': `确认参数「${kind}」检测到脚本注入片段，已净化`,
              'zh-TW': `確認參數「${kind}」偵測到腳本注入片段，已淨化`,
              'en-US': `Confirm args for "${kind}" contained script injection and were sanitized`,
            })
          );
        }
        validProposals.push({
          kind,
          arg: argRes.clean,
          label: labelRes.clean || `${kind}(${argRes.clean})`,
          before: beforeRes?.clean,
          after: afterRes.clean,
        });
      }

      if (validProposals.length === 0 || hasInvalidConfirm) {
        degraded = true;
        if (validProposals.length === 0) {
          normalizedNodes.push({
            key,
            intent: 'note',
            component: 'callout.note',
            props: {
              text: pickL(language, {
                'zh-CN': '当前写前确认规格因缺少合法目标参数已被安全降级，未生成任何可执行写入提案。',
                'zh-TW': '當前寫前確認規格因缺少合法目標參數已被安全降級，未生成任何可執行寫入提案。',
                'en-US': 'This pre-write confirmation lacked valid target arguments and was safely degraded without generating executable write proposals.',
              }),
              tone: 'error',
            },
          });
          return;
        }
      }

      const diffSummaryRes = props.diffSummary
        ? sanitizeUiValue(String(props.diffSummary))
        : undefined;

      normalizedNodes.push({
        key,
        intent: 'confirm',
        component: 'confirm.write',
        props: {
          proposals: validProposals,
          diffSummary: diffSummaryRes?.clean,
          acknowledged: Boolean(props.acknowledged),
          reversible: props.reversible !== false,
          submitted: Boolean(props.submitted),
        },
      });
      return;
    }

    if (component === 'callout.note') {
      const textRes = sanitizeUiValue(String(props.text ?? ''));
      if (textRes.hadInjection) {
        degraded = true;
        degradeReasons.push(
          pickL(language, {
            'zh-CN': '播报文本检测到注入字符，已按纯文本安全转义',
            'zh-TW': '播報文字偵測到注入字元，已按純文字安全轉義',
            'en-US': 'Callout text contained unsafe characters and was escaped as plain text',
          })
        );
      }
      const tone = ['info', 'warn', 'error', 'checkin'].includes(String(props.tone))
        ? (String(props.tone) as 'info' | 'warn' | 'error' | 'checkin')
        : 'info';
      const actions = Array.isArray(props.actions)
        ? (props.actions as Array<{ id: 'continue' | 'review' | 'stop'; label: string }>).map(
            (a) => ({
              id: a.id,
              label: sanitizeUiValue(String(a.label)).clean,
            })
          )
        : undefined;
      normalizedNodes.push({
        key,
        intent: 'note',
        component: 'callout.note',
        props: {
          text: textRes.clean,
          tone,
          actions,
          resolvedAction: props.resolvedAction as 'continue' | 'review' | 'stop' | undefined,
        },
      });
      return;
    }

    if (component === 'chips.refs') {
      const rawIds = Array.isArray(props.itemIds)
        ? props.itemIds.map((id) => sanitizeUiValue(String(id)).clean)
        : [];
      if (visibleItemIds) {
        const { visibleIds, filteredOutCount } = checkVisibleReferences(rawIds, visibleItemIds);
        normalizedNodes.push({
          key,
          intent: 'reference',
          component: 'chips.refs',
          props: {
            itemIds: visibleIds,
            filteredOutCount: filteredOutCount > 0 ? filteredOutCount : undefined,
          },
        });
      } else {
        normalizedNodes.push({
          key,
          intent: 'reference',
          component: 'chips.refs',
          props: {
            itemIds: rawIds,
            filteredOutCount:
              typeof props.filteredOutCount === 'number' && props.filteredOutCount > 0
                ? props.filteredOutCount
                : undefined,
          },
        });
      }
    }
  });

  if (hadUnknownComponent) {
    const finalNodes: UiFlowNode[] = [];
    if (extractedFallbackFields.length > 0) {
      finalNodes.push({
        key: 'fallback_form',
        intent: 'collect',
        component: 'form.fields',
        props: { fields: extractedFallbackFields },
      });
    }
    finalNodes.push({
      key: 'fallback_note',
      intent: 'note',
      component: 'callout.note',
      props: {
        text: pickL(language, {
          'zh-CN': '部分界面组件不在白名单目录内，已安全降级为纯表单 + 说明卡（保留输入不丢失）。',
          'zh-TW': '部分介面元件不在白名單目錄內，已安全降級為純表單 + 說明卡（保留輸入不遺失）。',
          'en-US': 'Some components are outside the allowlist catalog and were degraded to a plain form + note (inputs preserved).',
        }),
        tone: 'warn',
      },
    });
    const spec: UiFlowSpec = {
      id: rawSpec.id || `uiflow_${Date.now().toString(36)}`,
      specVersion: 'ui-v1',
      catalogVersion: 'cat-2026-12',
      title,
      stageId: rawSpec.stageId,
      status: rawSpec.status ?? 'active',
      degraded: true,
      degradeReasons,
      nodes: [...normalizedNodes, ...finalNodes],
      rawDsl: rawSpec.rawDsl,
    };
    spec.rawDsl = spec.rawDsl ?? renderSpecToLineDsl(spec);
    return spec;
  }

  const spec: UiFlowSpec = {
    id: rawSpec.id || `uiflow_${Date.now().toString(36)}`,
    specVersion: 'ui-v1',
    catalogVersion: 'cat-2026-12',
    title,
    stageId: rawSpec.stageId,
    status: rawSpec.status ?? 'active',
    degraded,
    degradeReasons,
    nodes: normalizedNodes,
    rawDsl: rawSpec.rawDsl,
  };
  spec.rawDsl = spec.rawDsl ?? renderSpecToLineDsl(spec);
  return spec;
}

/**
 * Legacy line DSL parser -> Catalog UiFlowSpec (fixes D1, D2, D3 during parsing too).
 */
export function parseLineDslToSpec(
  dslText: string,
  opts?: {
    id?: string;
    stageId?: string;
    visibleItemIds?: Set<string>;
    language?: AppLanguage;
  }
): UiFlowSpec {
  const language = opts?.language ?? 'zh-CN';
  const lines = dslText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('//'));

  let title = pickL(language, {
    'zh-CN': '界面交互规格',
    'zh-TW': '介面互動規格',
    'en-US': 'Interactive UI spec',
  });
  const rawNodes: Array<{
    key?: string;
    intent?: string;
    component?: string;
    props?: Record<string, unknown>;
  }> = [];

  const collectFields: UiFlowFormField[] = [];
  const reviewRows: UiFlowReviewRow[] = [];
  const extraDegradeReasons: string[] = [];
  let forceDegraded = false;

  lines.forEach((line, idx) => {
    if (/^title\s*:/i.test(line)) {
      title = line.replace(/^title\s*:/i, '').trim() || title;
      return;
    }

    if (/^collect\s+/i.test(line)) {
      const rest = line.replace(/^collect\s+/i, '').trim();
      const [left, valPart] = rest.split('=').map((s) => s.trim());
      const segments = left.split('|').map((s) => s.trim());
      const name = segments[0] || `field_${idx}`;
      const label = segments[1] || name;
      const type = (segments[2] as UiFlowFormField['type']) || 'text';
      if (valPart && !isSafeFullStringValue(valPart)) {
        forceDegraded = true;
        extraDegradeReasons.push(
          pickL(language, {
            'zh-CN': 'collect 行值含不安全字符，已安全转义',
            'zh-TW': 'collect 行值含不安全字元，已安全轉義',
            'en-US': 'collect line value contained unsafe characters and was escaped',
          })
        );
      }
      collectFields.push({
        name,
        label,
        type,
        value: valPart ?? '',
        required: rest.includes('*'),
      });
      return;
    }

    if (/^review\s+/i.test(line)) {
      const rest = line.replace(/^review\s+/i, '').trim();
      const segments = rest.split('|').map((s) => s.trim());
      const key = segments[0] || `rev_${idx}`;
      const label = segments[1] || key;
      const val = segments[2] ?? '';
      const prev = segments[3];
      if (!isSafeFullStringValue(val)) {
        forceDegraded = true;
        extraDegradeReasons.push(
          pickL(language, {
            'zh-CN': `review 字段「${label}」检测到危险值载荷，已净化为纯文本`,
            'zh-TW': `review 欄位「${label}」偵測到危險值載荷，已淨化為純文字`,
            'en-US': `review field "${label}" contained unsafe payload and was sanitized`,
          })
        );
      }
      reviewRows.push({
        key,
        label,
        value: val,
        previous: prev,
        editable: true,
      });
      return;
    }

    if (/^choose(\.multi)?\s*:/i.test(line)) {
      const isMulti = /^choose\.multi/i.test(line);
      const rest = line.replace(/^choose(\.multi)?\s*:/i, '').trim();
      const parts = rest
        .split('|')
        .map((s) => s.trim())
        .filter(Boolean);
      rawNodes.push({
        key: `choose_${idx}`,
        intent: 'choose',
        component: isMulti ? 'choice.multi' : 'choice.single',
        props: {
          options: parts.map((label, oIdx) => ({ id: `opt_${oIdx + 1}`, label })),
          selectedIds: [],
        },
      });
      return;
    }

    if (/^confirm\s+write\s*:/i.test(line)) {
      const rest = line.replace(/^confirm\s+write\s*:/i, '').trim();
      const match = /^([a-z_]+)\s*\(([^)]*)\)$/i.exec(rest);
      if (!match) {
        forceDegraded = true;
        const cleanRest = sanitizeUiValue(rest).clean;
        extraDegradeReasons.push(
          pickL(language, {
            'zh-CN': `confirm 语法异常「${cleanRest}」，已拦截`,
            'zh-TW': `confirm 語法異常「${cleanRest}」，已攔截`,
            'en-US': `Invalid confirm syntax "${cleanRest}" was blocked`,
          })
        );
        rawNodes.push({
          key: `note_err_${idx}`,
          intent: 'note',
          component: 'callout.note',
          props: {
            text: pickL(language, {
              'zh-CN': `非法 confirm 指令已降级拦截：${cleanRest}`,
              'zh-TW': `非法 confirm 指令已降級攔截：${cleanRest}`,
              'en-US': `Invalid confirm directive degraded and blocked: ${cleanRest}`,
            }),
            tone: 'error',
          },
        });
        return;
      }
      const action = match[1].trim() as CatalogConfirmAction;
      const arg = match[2].trim();
      rawNodes.push({
        key: `confirm_${idx}`,
        intent: 'confirm',
        component: 'confirm.write',
        props: {
          proposals: [
            {
              kind: action,
              arg,
              label: `${action}(${arg})`,
              after: arg,
            },
          ],
          acknowledged: false,
          reversible: true,
        },
      });
      return;
    }

    if (/^note\s*:/i.test(line)) {
      const rest = line.replace(/^note\s*:/i, '').trim();
      rawNodes.push({
        key: `note_${idx}`,
        intent: 'note',
        component: 'callout.note',
        props: {
          text: rest,
          tone: 'info',
        },
      });
      return;
    }

    if (/^reference\s*:/i.test(line)) {
      const rest = line.replace(/^reference\s*:/i, '').trim();
      const itemIds = rest
        .split(/[,，]/)
        .map((s) => s.trim())
        .filter(Boolean);
      rawNodes.push({
        key: `ref_${idx}`,
        intent: 'reference',
        component: 'chips.refs',
        props: { itemIds },
      });
      return;
    }

    forceDegraded = true;
    extraDegradeReasons.push(
      pickL(language, {
        'zh-CN': '未识别或含注入特征的行已安全降级为只读文本提示',
        'zh-TW': '未識別或含注入特徵的行已安全降級為唯讀文字提示',
        'en-US': 'Unrecognized or unsafe line was degraded to a read-only note',
      })
    );
    rawNodes.push({
      key: `degraded_line_${idx}`,
      intent: 'note',
      component: 'callout.note',
      props: {
        text: sanitizeUiValue(line).clean,
        tone: 'warn',
      },
    });
  });

  if (collectFields.length > 0) {
    rawNodes.unshift({
      key: 'collect_group',
      intent: 'collect',
      component: 'form.fields',
      props: { fields: collectFields },
    });
  }
  if (reviewRows.length > 0) {
    rawNodes.unshift({
      key: 'review_group',
      intent: 'review',
      component: 'table.review',
      props: { rows: reviewRows },
    });
  }

  const normalized = validateAndNormalizeUiFlowSpec(
    {
      id: opts?.id,
      title,
      stageId: opts?.stageId,
      nodes: rawNodes,
      rawDsl: dslText,
    },
    opts?.visibleItemIds,
    language
  );

  if (forceDegraded) {
    normalized.degraded = true;
    normalized.degradeReasons = Array.from(
      new Set([...extraDegradeReasons, ...normalized.degradeReasons])
    );
  }
  return normalized;
}

/**
 * Serializes a Catalog UiFlowSpec back to human-readable Line DSL for audit & round-trip fidelity.
 */
export function renderSpecToLineDsl(spec: UiFlowSpec): string {
  const lines: string[] = [`title: ${spec.title}`];
  for (const node of spec.nodes) {
    if (node.component === 'form.fields') {
      for (const f of node.props.fields) {
        lines.push(`collect ${f.name} | ${f.label} | ${f.type} = ${String(f.value)}`);
      }
    } else if (node.component === 'table.review') {
      for (const r of node.props.rows) {
        lines.push(
          `review ${r.key} | ${r.label} | ${r.value}${r.previous ? ` | ${r.previous}` : ''}`
        );
      }
    } else if (node.component === 'choice.single' || node.component === 'choice.multi') {
      const prefix = node.component === 'choice.multi' ? 'choose.multi' : 'choose';
      lines.push(`${prefix}: ${node.props.options.map((o) => o.label).join(' | ')}`);
    } else if (node.component === 'confirm.write') {
      for (const p of node.props.proposals) {
        lines.push(`confirm write: ${p.kind}(${p.arg})`);
      }
    } else if (node.component === 'callout.note') {
      lines.push(`note: ${node.props.text}`);
    } else if (node.component === 'chips.refs' && node.props.itemIds.length > 0) {
      lines.push(`reference: ${node.props.itemIds.join(', ')}`);
    }
  }
  return lines.join('\n');
}
