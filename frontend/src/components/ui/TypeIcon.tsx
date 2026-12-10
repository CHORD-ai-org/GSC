import React from 'react';
import type { Cluster, ItemKind } from '../../types/gsc';

interface TypeIconProps {
  kind: ItemKind;
  size?: number;
  className?: string;
}

/**
 * 统一线性图标：1.5pt 描边，24x24 网格，不混用填充风格
 */
export const TypeIcon: React.FC<TypeIconProps> = ({ kind, size = 16, className = '' }) => {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2.2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: `gsc-bold-svg shrink-0 ${className}`,
  };

  switch (kind) {
    case 'document':
    case 'file':
    case 'evidence':
    case 'evidence_reference':
      // 固定图形 1：文档 / 文件 / 证据
      return (
        <svg {...common} aria-hidden="true">
          <path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
          <path d="M14 3v5h5" />
          <path d="M9 13h6M9 17h4" />
        </svg>
      );
    case 'conversation':
      // 固定图形 2：对话
      return (
        <svg {...common} aria-hidden="true">
          <path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 4V6Z" />
          <path d="M8 9.5h8M8 13h5" />
        </svg>
      );
    case 'concept':
      // 固定图形 3：概念（棱面六边形）
      return (
        <svg {...common} aria-hidden="true">
          <path d="M12 3 20 7.5v9L12 21l-8-4.5v-9L12 3Z" />
          <path d="M12 12v9M12 12l8-4.5M12 12 4 7.5" />
        </svg>
      );
    case 'methodology':
      // 固定图形 6：方法论（分层步骤）
      return (
        <svg {...common} aria-hidden="true">
          <path d="M12 3 3.5 7.5 12 12l8.5-4.5L12 3Z" />
          <path d="m3.5 12 8.5 4.5 8.5-4.5" />
          <path d="m3.5 16.5 8.5 4.5 8.5-4.5" />
        </svg>
      );
    case 'decision':
      // 固定图形 4：决策（方框裁决勾）
      return (
        <svg {...common} aria-hidden="true">
          <rect x="4" y="4" width="16" height="16" rx="3" />
          <path d="m8.5 12.2 2.4 2.4 4.8-5.1" />
        </svg>
      );
    case 'hypothesis':
    case 'cq':
      // 固定图形 5：能力问题 / 待检验假设（环形问号）
      return (
        <svg {...common} aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M9.6 9.5a2.4 2.4 0 0 1 4.5 1.1c0 1.6-2.1 2-2.1 3.4" />
          <path d="M12 17.2h.01" />
        </svg>
      );
  }
};

export function getKindLabel(kind: ItemKind, language: 'zh-CN' | 'zh-TW' | 'en-US' = 'zh-CN'): string {
  switch (kind) {
    case 'document':
      return language === 'en-US' ? 'Document' : language === 'zh-TW' ? '文件' : '文档';
    case 'conversation':
      return language === 'en-US' ? 'Chat' : language === 'zh-TW' ? '對話' : '对话';
    case 'file':
      return language === 'en-US' ? 'File' : language === 'zh-TW' ? '檔案' : '文件';
    case 'evidence':
      return language === 'en-US' ? 'Evidence' : language === 'zh-TW' ? '證據' : '证据';
    case 'methodology':
      return language === 'en-US' ? 'Method' : language === 'zh-TW' ? '方法' : '方法';
    case 'evidence_reference':
      return language === 'en-US' ? 'Evidence Ref' : language === 'zh-TW' ? '證據引用' : '证据引用';
    case 'concept':
      return language === 'en-US' ? 'Concept' : '概念';
    case 'decision':
      return language === 'en-US' ? 'Decision' : language === 'zh-TW' ? '決策' : '决策';
    case 'hypothesis':
      return language === 'en-US' ? 'Hypothesis' : language === 'zh-TW' ? '假設' : '假设';
    case 'cq':
      return language === 'en-US' ? 'Key Question' : language === 'zh-TW' ? '能力問題' : '能力问题';
  }
}

export function getAxisLabel(
  axis: '信息' | '轨迹' | '方向' | '立场',
  language: 'zh-CN' | 'zh-TW' | 'en-US' = 'zh-CN'
): string {
  switch (axis) {
    case '信息':
      return language === 'en-US' ? 'Info' : language === 'zh-TW' ? '資訊' : '信息';
    case '轨迹':
      return language === 'en-US' ? 'Trajectory' : language === 'zh-TW' ? '軌跡' : '轨迹';
    case '方向':
      return language === 'en-US' ? 'Direction' : '方向';
    case '立场':
      return language === 'en-US' ? 'Stance' : language === 'zh-TW' ? '立場' : '立场';
  }
}

/**
 * 项目自绘线性符号（24x24 1.5pt）
 */
export const ClusterSymbol: React.FC<{ symbol: Cluster['symbol']; size?: number }> = ({
  symbol,
  size = 20,
}) => {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2.2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: 'gsc-bold-svg shrink-0',
  };

  switch (symbol) {
    case 'mattress':
      return (
        <svg {...common} aria-hidden="true">
          <rect x="3" y="8" width="18" height="8" rx="2" />
          <path d="M6 12h4M14 12h4M5 16v3M19 16v3" />
        </svg>
      );
    case 'agent':
      return (
        <svg {...common} aria-hidden="true">
          <circle cx="7" cy="7" r="2.5" />
          <circle cx="17" cy="7" r="2.5" />
          <circle cx="12" cy="17" r="2.5" />
          <path d="M9.5 7h5M8.2 9.2l2.6 5.6M15.8 9.2l-2.6 5.6" />
        </svg>
      );
    case 'workflow':
      return (
        <svg {...common} aria-hidden="true">
          <path d="M4 7h6v5H4zM14 12h6v5h-6z" />
          <path d="M10 9.5h4v2.5" />
        </svg>
      );
    case 'novbee':
      return (
        <svg {...common} aria-hidden="true">
          <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
          <path d="M9 4.5v15M15.5 4.5v15" />
        </svg>
      );
    case 'course':
      return (
        <svg {...common} aria-hidden="true">
          <path d="M5 4h11a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2V4Z" />
          <path d="M8.5 9h6M8.5 13h4" />
        </svg>
      );
    default:
      return (
        <svg {...common} aria-hidden="true">
          <rect x="4" y="4" width="16" height="16" rx="3" />
          <path d="M8 12h8" />
        </svg>
      );
  }
};
