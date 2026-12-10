import React, { useEffect, useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { pickLang, useI18n } from '../../i18n/locale';
import { gscActions, useGscStore } from '../../store/store';
import type {
  AxisType,
  PersonalOrigin,
  PersonalTopicCategory,
  PortraitFragmentKind,
} from '../../types/gsc';
import {
  ActionButton,
  emitTactileToast,
  SegmentedControl,
  useOverlayLifecycle,
} from '../ui/Primitives';
import { getAxisLabel } from '../ui/TypeIcon';
import { getPersonalTopicCategories } from './personalModelHelpers';

interface UserCreateAssertionModalProps {
  open: boolean;
  defaultKind?: PortraitFragmentKind;
  defaultTopicCategory?: PersonalTopicCategory;
  defaultClusterLabel?: string;
  onClose: () => void;
  onCreated?: (fragmentId: string) => void;
}

const AXES: AxisType[] = ['信息', '轨迹', '方向', '立场'];

export const UserCreateAssertionModal: React.FC<UserCreateAssertionModalProps> = ({
  open,
  defaultKind = 'trait',
  defaultTopicCategory = 'interests',
  defaultClusterLabel,
  onClose,
  onCreated,
}) => {
  const store = useGscStore();
  const { language } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, m);
  const { mounted, visible } = useOverlayLifecycle(open, 240);

  const topicCategories = useMemo(
    () => getPersonalTopicCategories(language),
    [language]
  );

  const defaultClusterFallback = L({
    'zh-CN': '个人理解模型',
    'zh-TW': '個人理解模型',
    'en-US': 'Personal Model',
  });

  const [kind, setKind] = useState<PortraitFragmentKind>(defaultKind);
  const [topicCategory, setTopicCategory] =
    useState<PersonalTopicCategory>(defaultTopicCategory);
  const [origin, setOrigin] = useState<PersonalOrigin>('explicit');
  const [axis, setAxis] = useState<AxisType>('方向');
  const [clusterLabel, setClusterLabel] = useState(
    defaultClusterLabel || store.clusters[0]?.name || defaultClusterFallback
  );
  const [title, setTitle] = useState('');
  const [assertion, setAssertion] = useState('');
  const [whyUnderstood, setWhyUnderstood] = useState('');
  const [evidenceId, setEvidenceId] = useState('');

  useEffect(() => {
    if (open) {
      setKind(defaultKind);
      setTopicCategory(defaultTopicCategory);
      setOrigin('explicit');
      setAxis(defaultKind === 'rule' ? '立场' : '方向');
      setClusterLabel(
        defaultClusterLabel || store.clusters[0]?.name || defaultClusterFallback
      );
      setTitle('');
      setAssertion('');
      setWhyUnderstood('');
      setEvidenceId('');
    }
  }, [
    open,
    defaultKind,
    defaultTopicCategory,
    defaultClusterLabel,
    store.clusters,
    defaultClusterFallback,
  ]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const evidenceOptions = useMemo(
    () =>
      store.items.filter(
        (i) => i.storageMode !== 'ephemeral_pending_purge'
      ),
    [store.items]
  );

  if (!mounted) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assertion.trim()) return;
    const newId = gscActions.addCanvasFragment({
      kind,
      topicCategory,
      origin,
      status: 'confirmed',
      axis,
      clusterLabel,
      title: title.trim() || assertion.trim().slice(0, 20),
      assertion,
      whyUnderstood: whyUnderstood.trim() || undefined,
      evidenceItemId: evidenceId || undefined,
      evidenceItemIds: evidenceId ? [evidenceId] : [],
    });
    emitTactileToast(
      kind === 'rule'
        ? L({
            'zh-CN': '已新增协作边界红线',
            'zh-TW': '已新增協作邊界紅線',
            'en-US': 'Added collaboration rule',
          })
        : L({
            'zh-CN': '已写入 Personal Model',
            'zh-TW': '已寫入 Personal Model',
            'en-US': 'Saved to Personal Model',
          }),
      'success'
    );
    if (newId && onCreated) {
      onCreated(newId);
    }
    onClose();
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-[2px] px-4 py-6 transition-opacity duration-[260ms] [transition-timing-function:var(--ease-glide)] ${
        visible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={L({
        'zh-CN': '新增 Personal Model 节点',
        'zh-TW': '新增 Personal Model 節點',
        'en-US': 'Add Personal Model node',
      })}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className={`cf-card w-full max-w-[520px] p-5 space-y-4 transition-all duration-[360ms] [transition-timing-function:var(--ease-glide-lag)] will-change-transform ${
          visible
            ? 'opacity-100 translate-y-0 scale-100'
            : 'opacity-0 translate-y-5 scale-[0.96]'
        }`}
        style={{ boxShadow: 'var(--shadow-overlay)' }}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[15px] font-bold text-[var(--gsc-ink-primary)]">
            {kind === 'rule'
              ? L({
                  'zh-CN': '新增协作边界与红线',
                  'zh-TW': '新增協作邊界與紅線',
                  'en-US': 'Add collaboration rule',
                })
              : L({
                  'zh-CN': '新增 Personal Model 理解节点',
                  'zh-TW': '新增 Personal Model 理解節點',
                  'en-US': 'Add Personal Model insight',
                })}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={L({
              'zh-CN': '关闭弹窗',
              'zh-TW': '關閉彈窗',
              'en-US': 'Close dialog',
            })}
            className="rounded-[6px] p-1 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={1.6} />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="block text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
              {L({
                'zh-CN': '模型主题分区',
                'zh-TW': '模型主題分區',
                'en-US': 'Topic section',
              })}
            </label>
            <select
              value={topicCategory}
              onChange={(e) => setTopicCategory(e.target.value as PersonalTopicCategory)}
              className="cf-input-well w-full h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12.5px] focus:outline-none focus:border-[var(--cf-orange)]"
            >
              {topicCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.index} · {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
              {L({
                'zh-CN': '节点性质',
                'zh-TW': '節點性質',
                'en-US': 'Node kind',
              })}
            </label>
            <SegmentedControl<PortraitFragmentKind>
              ariaLabel={L({
                'zh-CN': '选择画像条目类型',
                'zh-TW': '選擇畫像條目類型',
                'en-US': 'Select fragment kind',
              })}
              value={kind}
              onChange={(next) => {
                setKind(next);
                if (next === 'rule') setTopicCategory('preferences');
              }}
              options={[
                {
                  id: 'trait',
                  label: L({
                    'zh-CN': '个人理解',
                    'zh-TW': '個人理解',
                    'en-US': 'Insight',
                  }),
                },
                {
                  id: 'rule',
                  label: L({
                    'zh-CN': '协作红线',
                    'zh-TW': '協作紅線',
                    'en-US': 'Rule',
                  }),
                },
              ]}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
            {L({
              'zh-CN': '简短标题（用于画布节点与列表检索）',
              'zh-TW': '簡短標題（用於畫布節點與列表檢索）',
              'en-US': 'Short title (for canvas node & search)',
            })}
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={L({
              'zh-CN': '例如：低沉没成本硬件准则 / 先看反证再给结论',
              'zh-TW': '例如：低沉沒成本硬體準則 / 先看反證再給結論',
              'en-US': 'e.g., Check counter-evidence before concluding',
            })}
            className="cf-input-well w-full h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12.5px] focus:outline-none focus:border-[var(--cf-orange)]"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
            {kind === 'rule'
              ? L({
                  'zh-CN': '协作边界正文',
                  'zh-TW': '協作邊界正文',
                  'en-US': 'Rule description',
                })
              : L({
                  'zh-CN': 'GSC 应当如何理解这件事',
                  'zh-TW': 'GSC 應當如何理解這件事',
                  'en-US': 'How GSC should understand this',
                })}
          </label>
          <textarea
            rows={3}
            value={assertion}
            onChange={(e) => setAssertion(e.target.value)}
            placeholder={
              kind === 'rule'
                ? L({
                    'zh-CN': '例如：高风险架构改动前必须先列出至少两个可逆回退方案…',
                    'zh-TW': '例如：高風險架構改動前必須先列出至少兩個可逆回退方案…',
                    'en-US': 'e.g., Always list at least two rollback plans before risky changes…',
                  })
                : L({
                    'zh-CN': '例如：复盘渠道转化时优先核对退货与售后周期，不单看首日点击率…',
                    'zh-TW': '例如：復盤渠道轉化時優先核對退貨與售後週期，不單看首日點擊率…',
                    'en-US': 'e.g., Verify refund cycles alongside day-one CTR when evaluating channels…',
                  })
            }
            className="cf-input-well w-full px-3 py-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[13px] leading-relaxed resize-none focus:outline-none focus:border-[var(--cf-orange)]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <label className="block text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
              {L({
                'zh-CN': '关联 Cluster',
                'zh-TW': '關聯 Cluster',
                'en-US': 'Linked Cluster',
              })}
            </label>
            <input
              type="text"
              value={clusterLabel}
              onChange={(e) => setClusterLabel(e.target.value)}
              list="create-portrait-clusters"
              className="cf-input-well w-full h-9 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] focus:outline-none"
            />
            <datalist id="create-portrait-clusters">
              {store.clusters.map((c) => (
                <option key={c.id} value={c.name} />
              ))}
            </datalist>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
              {L({
                'zh-CN': '来源性质',
                'zh-TW': '來源性質',
                'en-US': 'Origin',
              })}
            </label>
            <select
              value={origin}
              onChange={(e) => setOrigin(e.target.value as PersonalOrigin)}
              className="cf-input-well w-full h-9 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] focus:outline-none"
            >
              <option value="explicit">
                {L({
                  'zh-CN': '用户明确陈述',
                  'zh-TW': '使用者明確陳述',
                  'en-US': 'User stated',
                })}
              </option>
              <option value="inferred">
                {L({
                  'zh-CN': '实证观察归纳',
                  'zh-TW': '實證觀察歸納',
                  'en-US': 'GSC inferred',
                })}
              </option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
              {L({
                'zh-CN': '认知维度',
                'zh-TW': '認知維度',
                'en-US': 'Axis',
              })}
            </label>
            <select
              value={axis}
              onChange={(e) => setAxis(e.target.value as AxisType)}
              className="cf-input-well w-full h-9 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] focus:outline-none"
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
            {L({
              'zh-CN': '绑定底层实证材料（可选）',
              'zh-TW': '綁定底層實證材料（可選）',
              'en-US': 'Link supporting evidence (optional)',
            })}
          </label>
          <select
            value={evidenceId}
            onChange={(e) => setEvidenceId(e.target.value)}
            className="cf-input-well w-full h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12.5px] focus:outline-none"
          >
            <option value="">
              {L({
                'zh-CN': '暂不绑定材料',
                'zh-TW': '暫不綁定材料',
                'en-US': 'No evidence linked yet',
              })}
            </option>
            {evidenceOptions.map((it) => (
              <option key={it.id} value={it.id}>
                {it.title}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--gsc-border)]">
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
            disabled={!assertion.trim()}
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.8} />
            <span>
              {L({
                'zh-CN': '写入个人模型',
                'zh-TW': '寫入個人模型',
                'en-US': 'Save to Personal Model',
              })}
            </span>
          </ActionButton>
        </div>
      </form>
    </div>
  );
};
