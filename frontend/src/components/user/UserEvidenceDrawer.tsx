import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ExternalLink,
  MessageSquarePlus,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { pickLang, useI18n } from '../../i18n/locale';
import { navigate } from '../../router';
import { gscActions, useGscStore } from '../../store/store';
import type { AxisType, PortraitFragmentKind, UserCanvasFragment } from '../../types/gsc';
import { formatRelativeTime } from '../../utils/time';
import { MaterialFormatLogo } from '../ui/MaterialFormatLogo';
import {
  ActionButton,
  emitTactileToast,
  SegmentedControl,
  useInertialScroll,
  useOverlayLifecycle,
} from '../ui/Primitives';
import { getAxisLabel } from '../ui/TypeIcon';

interface UserEvidenceDrawerProps {
  fragment: UserCanvasFragment | null;
  onClose: () => void;
}

const AXES: AxisType[] = ['信息', '轨迹', '方向', '立场'];

export const UserEvidenceDrawer: React.FC<UserEvidenceDrawerProps> = ({
  fragment,
  onClose,
}) => {
  const store = useGscStore();
  const { language } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, m);
  const bodyRef = useRef<HTMLDivElement>(null);
  useInertialScroll(bodyRef, { axis: 'y', damping: 5.0 });

  const { mounted, visible } = useOverlayLifecycle(Boolean(fragment), 280);
  const [cachedFragment, setCachedFragment] = useState<UserCanvasFragment | null>(
    fragment
  );

  const [kindDraft, setKindDraft] = useState<PortraitFragmentKind>('trait');
  const [axisDraft, setAxisDraft] = useState<AxisType>('方向');
  const [clusterDraft, setClusterDraft] = useState('');
  const [assertionDraft, setAssertionDraft] = useState('');
  const [evidenceDraft, setEvidenceDraft] = useState('');

  useEffect(() => {
    if (fragment) {
      setCachedFragment(fragment);
      setKindDraft(fragment.kind ?? 'trait');
      setAxisDraft(fragment.axis ?? '方向');
      setClusterDraft(fragment.clusterLabel);
      setAssertionDraft(fragment.assertion);
      setEvidenceDraft(fragment.evidenceItemId ?? '');
    }
  }, [fragment]);

  useEffect(() => {
    if (!fragment) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fragment, onClose]);

  const activeItems = useMemo(
    () =>
      store.items.filter(
        (i) => i.storageMode !== 'ephemeral_pending_purge'
      ),
    [store.items]
  );

  const selectedEvidence = useMemo(
    () =>
      evidenceDraft
        ? activeItems.find((i) => i.id === evidenceDraft)
        : undefined,
    [activeItems, evidenceDraft]
  );

  if (!mounted || !cachedFragment) return null;

  const isDirty =
    kindDraft !== (cachedFragment.kind ?? 'trait') ||
    axisDraft !== (cachedFragment.axis ?? '方向') ||
    clusterDraft.trim() !== cachedFragment.clusterLabel ||
    assertionDraft.trim() !== cachedFragment.assertion ||
    evidenceDraft !== (cachedFragment.evidenceItemId ?? '');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanAssertion = assertionDraft.trim();
    if (!cleanAssertion) return;
    gscActions.updateCanvasFragment(cachedFragment.id, {
      kind: kindDraft,
      axis: axisDraft,
      clusterLabel:
        clusterDraft.trim() ||
        L({
          'zh-CN': '自定义画像断言',
          'zh-TW': '自訂畫像斷言',
          'en-US': 'Custom model assertion',
        }),
      assertion: cleanAssertion,
      evidenceItemId: evidenceDraft || undefined,
      isPlaceholder: false,
    });
    emitTactileToast(
      cachedFragment.isPlaceholder
        ? L({
            'zh-CN': '已补全并写入画像断言',
            'zh-TW': '已補全並寫入畫像斷言',
            'en-US': 'Completed and saved model assertion',
          })
        : L({
            'zh-CN': '已保存画像修改',
            'zh-TW': '已儲存畫像修改',
            'en-US': 'Saved model changes',
          }),
      'success'
    );
    onClose();
  };

  const handleStartChatWithRule = () => {
    const clean = assertionDraft.trim() || cachedFragment.assertion;
    const matchedCluster = store.clusters.find(
      (c) =>
        cachedFragment.clusterLabel.includes(c.name) ||
        c.name.includes(cachedFragment.clusterLabel)
    );
    const mentions = selectedEvidence
      ? [
          {
            id: selectedEvidence.id,
            label: selectedEvidence.title,
            kind: selectedEvidence.category === 'object' ? ('object' as const) : ('raw' as const),
            itemKind: selectedEvidence.kind,
            clusterId: matchedCluster?.id,
          },
        ]
      : [];
    const prompt =
      kindDraft === 'rule'
        ? L({
            'zh-CN': `严格遵守这条 AI 协作边界：「${clean}」，帮我继续推演当前相关任务。`,
            'zh-TW': `嚴格遵守這條 AI 協作邊界：「${clean}」，幫我繼續推演當前相關任務。`,
            'en-US': `Strictly follow this AI collaboration rule: "${clean}", and help me continue reasoning through the current tasks.`,
          })
        : L({
            'zh-CN': `基于我的画像断言「${clean}」（所属：${clusterDraft}），梳理下一步重点判断与待核验线索。`,
            'zh-TW': `基於我的畫像斷言「${clean}」（所屬：${clusterDraft}），梳理下一步重點判斷與待核驗線索。`,
            'en-US': `Based on my profile assertion "${clean}" (${clusterDraft}), outline the next key judgments and leads to verify.`,
          });
    const newId = gscActions.startChatFromPrompt(prompt, matchedCluster?.id, mentions);
    onClose();
    navigate(`/chat/${newId}`);
  };

  const handleDelete = () => {
    gscActions.deleteCanvasFragment(cachedFragment.id);
    emitTactileToast(
      L({
        'zh-CN': '已从用户画像移除该条记录',
        'zh-TW': '已從使用者畫像移除該條記錄',
        'en-US': 'Removed insight from Personal Model',
      }),
      'info'
    );
    onClose();
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex justify-end bg-black/25 backdrop-blur-[1.5px] transition-opacity duration-[280ms] [transition-timing-function:var(--ease-glide)] ${
        visible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={L({
        'zh-CN': '用户画像证据检验抽屉',
        'zh-TW': '使用者畫像證據檢驗抽屜',
        'en-US': 'Personal Model evidence drawer',
      })}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className={`relative flex h-full w-full max-w-[460px] flex-col border-l border-[var(--gsc-border)] bg-[var(--gsc-surface)] transition-transform duration-[380ms] [transition-timing-function:var(--ease-glide-lag)] will-change-transform ${
          visible ? 'translate-x-0' : 'translate-x-full'
        }`}
        style={{ boxShadow: 'var(--shadow-overlay)' }}
      >
        <div className="flex items-center justify-between border-b border-[var(--gsc-border)] px-5 py-3.5 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {kindDraft === 'rule' ? (
              <ShieldAlert
                className="h-4 w-4 text-[var(--cf-orange)] shrink-0"
                strokeWidth={1.8}
              />
            ) : (
              <Sparkles
                className="h-4 w-4 text-[var(--gsc-tau)] shrink-0"
                strokeWidth={1.8}
              />
            )}
            <h2 className="text-[14px] font-semibold text-[var(--gsc-ink-primary)] truncate">
              {cachedFragment.isPlaceholder
                ? L({
                    'zh-CN': '补全认知缺口',
                    'zh-TW': '補全認知缺口',
                    'en-US': 'Complete cognitive gap',
                  })
                : kindDraft === 'rule'
                ? L({
                    'zh-CN': 'AI 协作边界检验',
                    'zh-TW': 'AI 協作邊界檢驗',
                    'en-US': 'Inspect AI collaboration rule',
                  })
                : L({
                    'zh-CN': '画像断言与依据检验',
                    'zh-TW': '畫像斷言與依據檢驗',
                    'en-US': 'Inspect assertion & evidence',
                  })}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={L({
              'zh-CN': '关闭抽屉',
              'zh-TW': '關閉抽屜',
              'en-US': 'Close drawer',
            })}
            className="rounded-[6px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={1.6} />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex-1 flex flex-col min-h-0">
          <div ref={bodyRef} className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
            <div className="space-y-2">
              <div className="text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
                {L({
                  'zh-CN': '条目定位',
                  'zh-TW': '條目定位',
                  'en-US': 'Entry kind',
                })}
              </div>
              <SegmentedControl<PortraitFragmentKind>
                ariaLabel={L({
                  'zh-CN': '画像条目定位',
                  'zh-TW': '畫像條目定位',
                  'en-US': 'Fragment kind',
                })}
                value={kindDraft}
                onChange={setKindDraft}
                options={[
                  {
                    id: 'rule',
                    label: L({
                      'zh-CN': 'AI 协作红线',
                      'zh-TW': 'AI 協作紅線',
                      'en-US': 'AI rule',
                    }),
                  },
                  {
                    id: 'trait',
                    label: L({
                      'zh-CN': '已验证画像断言',
                      'zh-TW': '已驗證畫像斷言',
                      'en-US': 'Verified insight',
                    }),
                  },
                ]}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
                  {L({
                    'zh-CN': '所属 Cluster / 领域',
                    'zh-TW': '所屬 Cluster / 領域',
                    'en-US': 'Cluster / Domain',
                  })}
                </label>
                <input
                  type="text"
                  value={clusterDraft}
                  onChange={(e) => setClusterDraft(e.target.value)}
                  list="drawer-cluster-options"
                  className="cf-input-well w-full h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12.5px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
                />
                <datalist id="drawer-cluster-options">
                  {store.clusters.map((c) => (
                    <option key={c.id} value={c.name} />
                  ))}
                </datalist>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
                  {L({
                    'zh-CN': '四轴认知维度',
                    'zh-TW': '四軸認知維度',
                    'en-US': 'Cognitive axis',
                  })}
                </label>
                <select
                  value={axisDraft}
                  onChange={(e) => setAxisDraft(e.target.value as AxisType)}
                  className="cf-input-well w-full h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12.5px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
                >
                  {AXES.map((ax) => (
                    <option key={ax} value={ax}>
                      {getAxisLabel(ax, language)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
                {kindDraft === 'rule'
                  ? L({
                      'zh-CN': '红线准则内容',
                      'zh-TW': '紅線準則內容',
                      'en-US': 'Rule content',
                    })
                  : L({
                      'zh-CN': '断言正文',
                      'zh-TW': '斷言正文',
                      'en-US': 'Assertion text',
                    })}
              </label>
              <textarea
                rows={3}
                value={assertionDraft}
                onChange={(e) => setAssertionDraft(e.target.value)}
                placeholder={L({
                  'zh-CN': '输入具体、可校验的协作规则或认知偏好…',
                  'zh-TW': '輸入具體、可校驗的協作規則或認知偏好…',
                  'en-US': 'Enter a specific, verifiable collaboration rule or preference…',
                })}
                className="cf-input-well w-full px-3 py-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[13px] leading-relaxed text-[var(--gsc-ink-primary)] resize-none focus:outline-none focus:border-[var(--cf-orange)]"
              />
              {cachedFragment.updatedAt && (
                <div className="text-[11px] text-[var(--gsc-ink-muted)]">
                  {L({
                    'zh-CN': '最近修订：',
                    'zh-TW': '最近修訂：',
                    'en-US': 'Last updated: ',
                  })}
                  {formatRelativeTime(cachedFragment.updatedAt, language)}
                </div>
              )}
            </div>

            <div className="space-y-2.5 pt-2 border-t border-[var(--gsc-border)]">
              <div className="flex items-center justify-between">
                <label className="text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
                  {L({
                    'zh-CN': '绑定底层实证材料',
                    'zh-TW': '綁定底層實證材料',
                    'en-US': 'Linked underlying evidence',
                  })}
                </label>
                {selectedEvidence && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate(
                        selectedEvidence.category === 'object'
                          ? `/knowledge/objects/${selectedEvidence.id}`
                          : `/raw/${selectedEvidence.id}`
                      );
                    }}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--cf-blue)] hover:underline cursor-pointer"
                  >
                    <span>
                      {L({
                        'zh-CN': '查看原文',
                        'zh-TW': '查看原文',
                        'en-US': 'Open source',
                      })}
                    </span>
                    <ExternalLink className="h-3 w-3" strokeWidth={1.6} />
                  </button>
                )}
              </div>

              <select
                value={evidenceDraft}
                onChange={(e) => setEvidenceDraft(e.target.value)}
                className="cf-input-well w-full h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12.5px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
              >
                <option value="">
                  {L({
                    'zh-CN': '暂不绑定底层材料',
                    'zh-TW': '暫不綁定底層材料',
                    'en-US': 'No evidence linked',
                  })}
                </option>
                {activeItems.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.title} ({it.sourceName})
                  </option>
                ))}
              </select>

              {selectedEvidence ? (
                <div className="rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/60 p-3.5 space-y-2">
                  <div className="flex items-start gap-2.5">
                    <MaterialFormatLogo item={selectedEvidence} size={28} />
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-semibold text-[var(--gsc-ink-primary)] leading-snug">
                        {selectedEvidence.title}
                      </div>
                      <div className="mt-0.5 text-[11.5px] text-[var(--gsc-ink-muted)]">
                        {selectedEvidence.sourceName} · {selectedEvidence.domain}
                        {selectedEvidence.axis
                          ? ` · ${getAxisLabel(selectedEvidence.axis, language)}`
                          : ''}
                      </div>
                    </div>
                  </div>
                  <p className="text-[12px] leading-relaxed text-[var(--gsc-ink-secondary)]">
                    {selectedEvidence.summary}
                  </p>
                </div>
              ) : (
                <div className="rounded-[8px] border border-dashed border-[var(--gsc-border-strong)] px-3.5 py-3 text-[12px] text-[var(--gsc-ink-muted)]">
                  {L({
                    'zh-CN': '尚未关联原始材料；可从上方下拉列表挑选对应文档或对话记录作为依据。',
                    'zh-TW': '尚未關聯原始材料；可從上方下拉列表挑選對應文件或對話記錄作為依據。',
                    'en-US': 'No source linked yet; choose a document or conversation from the dropdown above.',
                  })}
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-[var(--gsc-border)] flex flex-wrap items-center justify-between gap-2">
              <ActionButton
                type="button"
                variant="outline"
                size="sm"
                onClick={handleStartChatWithRule}
              >
                <MessageSquarePlus className="h-3.5 w-3.5" strokeWidth={1.6} />
                <span>
                  {L({
                    'zh-CN': '带着此原则起对话',
                    'zh-TW': '帶著此原則起對話',
                    'en-US': 'Start chat with this',
                  })}
                </span>
              </ActionButton>

              <ActionButton
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleDelete}
                className="text-[var(--gsc-crimson)] hover:text-[var(--gsc-crimson)]"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                <span>
                  {L({
                    'zh-CN': '删除条目',
                    'zh-TW': '刪除條目',
                    'en-US': 'Delete',
                  })}
                </span>
              </ActionButton>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/50 px-5 py-3 shrink-0">
            <span className="text-[12px] text-[var(--gsc-ink-muted)]">
              {isDirty
                ? L({
                    'zh-CN': '有未保存修改',
                    'zh-TW': '有未儲存修改',
                    'en-US': 'Unsaved changes',
                  })
                : L({
                    'zh-CN': '已与个人名片导出同步',
                    'zh-TW': '已與個人名片匯出同步',
                    'en-US': 'Synced with Context Passport',
                  })}
            </span>
            <div className="flex items-center gap-2">
              <ActionButton type="button" variant="ghost" size="sm" onClick={onClose}>
                {L({
                  'zh-CN': '取消',
                  'zh-TW': '取消',
                  'en-US': 'Cancel',
                })}
              </ActionButton>
              <ActionButton
                type="submit"
                variant="cf-primary"
                size="sm"
                disabled={!assertionDraft.trim()}
              >
                <Check className="h-3.5 w-3.5" strokeWidth={1.8} />
                <span>
                  {cachedFragment.isPlaceholder
                    ? L({
                        'zh-CN': '补全写入',
                        'zh-TW': '補全寫入',
                        'en-US': 'Complete & save',
                      })
                    : L({
                        'zh-CN': '保存修改',
                        'zh-TW': '儲存修改',
                        'en-US': 'Save changes',
                      })}
                </span>
              </ActionButton>
            </div>
          </div>
        </form>
      </aside>
    </div>
  );
};
