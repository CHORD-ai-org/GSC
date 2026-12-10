import React from 'react';
import type { AppLanguage } from '../../i18n/locale';
import type { Item } from '../../types/gsc';

export type MaterialBrandFormat =
  | 'pdf'
  | 'excel'
  | 'word'
  | 'markdown'
  | 'json'
  | 'notion'
  | 'feishu'
  | 'figma'
  | 'github'
  | 'gmail'
  | 'svg'
  | 'image'
  | 'concept'
  | 'decision'
  | 'hypothesis'
  | 'doc';

export function resolveMaterialFormat(
  item: Pick<
    Item,
    'title' | 'sourceName' | 'sourceType' | 'kind' | 'category' | 'tags' | 'cloudAsset' | 'pipelineMeta'
  >,
  language: AppLanguage = 'zh-CN'
): { format: MaterialBrandFormat; badgeLabel: string } {
  const fileName = (
    item.cloudAsset?.originalFileName ??
    item.pipelineMeta?.originalFileName ??
    ''
  ).toLowerCase();
  const title = item.title.toLowerCase();
  const source = `${item.sourceName} ${item.sourceType}`.toLowerCase();
  const ext = fileName.includes('.') ? fileName.split('.').pop() ?? '' : '';

  if (item.cloudAsset?.isSvg || ext === 'svg' || title.endsWith('.svg')) {
    return { format: 'svg', badgeLabel: 'SVG' };
  }
  if (
    item.cloudAsset?.mimeType?.startsWith('image/') ||
    ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext)
  ) {
    return { format: 'image', badgeLabel: (ext || 'IMG').toUpperCase() };
  }
  if (
    ext === 'pdf' ||
    /\.pdf\b/.test(title) ||
    /测试报告|实验室归档|白皮书|手册|specification/.test(`${title} ${source}`)
  ) {
    return { format: 'pdf', badgeLabel: 'PDF' };
  }
  if (
    ['csv', 'tsv', 'xlsx', 'xls'].includes(ext) ||
    /\.(csv|xlsx?)\b/.test(title) ||
    /bom|表格|测算|成本模型|数据报表|试销.*数据|转化数据/.test(`${title} ${source}`)
  ) {
    return { format: 'excel', badgeLabel: ext === 'csv' ? 'CSV' : 'XLSX' };
  }
  if (ext === 'json' || ext === 'yaml' || ext === 'yml' || /\.json\b/.test(title)) {
    return { format: 'json', badgeLabel: ext === 'yaml' || ext === 'yml' ? 'YAML' : 'JSON' };
  }
  if (/飞书|lark/.test(source)) {
    return { format: 'feishu', badgeLabel: language === 'en-US' ? 'Lark' : language === 'zh-TW' ? '飛書' : '飞书' };
  }
  if (/notion/.test(source)) {
    return { format: 'notion', badgeLabel: 'Notion' };
  }
  if (/figma|设计评审|设计走查/.test(`${title} ${source}`)) {
    return { format: 'figma', badgeLabel: 'Figma' };
  }
  if (/github|仓库|repo|技术仓库/.test(`${title} ${source}`)) {
    return { format: 'github', badgeLabel: 'GitHub' };
  }
  if (/邮件|gmail|mail/.test(`${title} ${source}`)) {
    return { format: 'gmail', badgeLabel: language === 'en-US' ? 'Mail' : language === 'zh-TW' ? '郵件' : '邮件' };
  }
  if (
    ext === 'md' ||
    ext === 'mdx' ||
    /\.md\b|markdown|手稿|讲义|草案|规格草稿|笔记/.test(`${title} ${source}`)
  ) {
    return { format: 'markdown', badgeLabel: 'MD' };
  }
  if (ext === 'doc' || ext === 'docx' || /word|周报|复盘|备忘/.test(`${title} ${source}`)) {
    return { format: 'word', badgeLabel: 'DOCX' };
  }
  if (item.kind === 'concept') {
    return { format: 'concept', badgeLabel: language === 'en-US' ? 'Concept' : '概念' };
  }
  if (item.kind === 'decision') {
    return { format: 'decision', badgeLabel: language === 'en-US' ? 'Decision' : language === 'zh-TW' ? '決策' : '决策' };
  }
  if (item.kind === 'hypothesis' || item.kind === 'cq') {
    return {
      format: 'hypothesis',
      badgeLabel:
        item.kind === 'cq'
          ? language === 'en-US'
            ? 'Question'
            : language === 'zh-TW'
            ? '問題'
            : '问题'
          : language === 'en-US'
          ? 'Hypothesis'
          : language === 'zh-TW'
          ? '假設'
          : '假设',
    };
  }
  return { format: 'doc', badgeLabel: 'DOC' };
}

interface MaterialFormatLogoProps {
  item: Pick<
    Item,
    'title' | 'sourceName' | 'sourceType' | 'kind' | 'category' | 'tags' | 'cloudAsset' | 'pipelineMeta'
  >;
  size?: number;
  className?: string;
}

export const MaterialFormatLogo: React.FC<MaterialFormatLogoProps> = ({
  item,
  size = 40,
  className = '',
}) => {
  const { format } = resolveMaterialFormat(item);

  switch (format) {
    case 'pdf':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          className={`shrink-0 ${className}`}
          aria-hidden="true"
        >
          <path
            d="M8 4.5A2.5 2.5 0 0 1 10.5 2h13.2L32 10.3V35.5A2.5 2.5 0 0 1 29.5 38h-19A2.5 2.5 0 0 1 8 35.5v-31Z"
            fill="#FFFFFF"
            stroke="#E2E8F0"
            strokeWidth="1.2"
          />
          <path d="M23.5 2v6.5A1.8 1.8 0 0 0 25.3 10.3H32L23.5 2Z" fill="#FECACA" />
          <path
            d="M20.1 13.4c-.5 0-.8.5-.7 1.3.2 1.2.8 2.4 1.6 3.5-1.1 2.7-2.4 5.2-3.6 6.8-1.5.6-3.1 1.6-3.4 2.5-.2.7.3 1.3 1 1.3 1.1 0 2.3-1.4 3.5-3.4 1.6-.6 3.6-1.1 5.3-1.3 1.3.9 2.6 1.4 3.4 1.4.8 0 1.2-.5 1.1-1.1-.1-.7-1-1.2-2.4-1.2-.8 0-1.6.1-2.5.3-.9-.8-1.7-1.9-2.3-3.1.5-1.5.9-3.1.8-4.5 0-1.5-.6-2.7-1.8-2.7Zm-.1 1.2c.4 0 .6.6.6 1.3 0 1-.2 2-.6 3-.6-1-.9-2.1-1-3 0-.8.4-1.3 1-1.3Zm.6 6.2c.5.9 1.1 1.7 1.8 2.4-1.2.3-2.5.6-3.7 1 .8-1.1 1.4-2.3 1.9-3.4Z"
            fill="#DC2626"
          />
          <rect x="6" y="25.5" width="20" height="9" rx="2" fill="#DC2626" />
          <text
            x="16"
            y="32"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="6.6"
            fontWeight="800"
            fontFamily="DM Sans, system-ui, sans-serif"
            letterSpacing="0.4"
          >
            PDF
          </text>
        </svg>
      );

    case 'excel':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          className={`shrink-0 ${className}`}
          aria-hidden="true"
        >
          <rect x="10" y="3" width="24" height="34" rx="3" fill="#DCFCE7" stroke="#86EFAC" strokeWidth="1.2" />
          <path d="M22 3h9a3 3 0 0 1 3 3v8H22V3Z" fill="#22C55E" />
          <path d="M22 14h12v9H22v-9Z" fill="#16A34A" />
          <path d="M22 23h12v11a3 3 0 0 1-3 3h-9V23Z" fill="#15803D" />
          <rect x="4" y="10" width="20" height="20" rx="3" fill="#107C41" />
          <path
            d="m10.3 14.8 3.7 5.2-3.7 5.2h2.6l2.4-3.6 2.4 3.6h2.6l-3.7-5.2 3.7-5.2h-2.5l-2.5 3.6-2.4-3.6h-2.6Z"
            fill="#FFFFFF"
          />
        </svg>
      );

    case 'word':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          className={`shrink-0 ${className}`}
          aria-hidden="true"
        >
          <rect x="10" y="3" width="24" height="34" rx="3" fill="#EFF6FF" stroke="#93C5FD" strokeWidth="1.2" />
          <path d="M22 11h8M22 16.5h8M22 22h8M22 27.5h6" stroke="#2563EB" strokeWidth="2" strokeLinecap="round" />
          <rect x="4" y="10" width="20" height="20" rx="3" fill="#185ABD" />
          <path
            d="m8.8 14.8 2.1 10.4h2.1l1.5-6.6 1.5 6.6h2.1l2.1-10.4h-2l-1.2 6.8-1.5-6.8h-2l-1.5 6.8-1.2-6.8h-2Z"
            fill="#FFFFFF"
          />
        </svg>
      );

    case 'notion':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          className={`shrink-0 ${className}`}
          aria-hidden="true"
        >
          <path
            d="M7.5 8.5 25.8 6.8c1.4-.1 2 .2 2.8.8l5 3.6c.7.5 1 .9 1 1.6v20.6c0 1.2-.5 1.8-1.9 1.9l-22.2 1.4c-1.3.1-1.9-.3-2.6-1.2l-3.2-4.2c-.6-.8-.9-1.4-.9-2.4V10.6c0-1.2.6-2 1.9-2.1Z"
            fill="#FFFFFF"
            stroke="#0F172A"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M8.5 9.5 29.5 8" stroke="#0F172A" strokeWidth="1.4" />
          <path
            d="M15.2 16.2h2.9l6.3 10.1v-10.1h2.5v14h-2.8l-6.4-10.2v10.2h-2.5v-14Z"
            fill="#0F172A"
          />
        </svg>
      );

    case 'feishu':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          className={`shrink-0 ${className}`}
          aria-hidden="true"
        >
          <rect x="3" y="3" width="34" height="34" rx="9" fill="#F0FDFA" stroke="#99F6E4" strokeWidth="1.2" />
          <path d="M10.5 11.5c5.4 0 11.2 2.5 15.8 7.5l-6.7 3.8-9.1-11.3Z" fill="#00D6B9" />
          <path d="M10.5 11.5 19.6 22.8l-3.8 7.9c-3.8-4.5-5.6-11.2-5.3-19.2Z" fill="#3370FF" />
          <path d="M15.8 30.7 19.6 22.8l10.2-1.8c-2.6 5.2-7.8 8.9-14 9.7Z" fill="#133C9A" />
        </svg>
      );

    case 'figma':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          className={`shrink-0 ${className}`}
          aria-hidden="true"
        >
          <rect x="3" y="3" width="34" height="34" rx="9" fill="#18181B" />
          <path d="M15.5 9.5h4.5v7h-4.5a3.5 3.5 0 1 1 0-7Z" fill="#F24E1E" />
          <path d="M20 9.5h4.5a3.5 3.5 0 1 1 0 7H20v-7Z" fill="#FF7262" />
          <path d="M15.5 16.5H20v7h-4.5a3.5 3.5 0 1 1 0-7Z" fill="#A259FF" />
          <circle cx="23.5" cy="20" r="3.5" fill="#1ABCFE" />
          <path d="M15.5 23.5H20V27a3.5 3.5 0 1 1-4.5-3.5Z" fill="#0ACF83" />
        </svg>
      );

    case 'github':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          className={`shrink-0 ${className}`}
          aria-hidden="true"
        >
          <circle cx="20" cy="20" r="17" fill="#18181B" />
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M20 8.5c-6.35 0-11.5 5.15-11.5 11.5 0 5.08 3.29 9.39 7.86 10.91.57.1.78-.25.78-.55v-2.15c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.74.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.29 1.18-3.09-.12-.29-.51-1.46.11-3.05 0 0 .97-.31 3.16 1.18a11 11 0 0 1 5.76 0c2.2-1.49 3.16-1.18 3.16-1.18.62 1.59.23 2.76.11 3.05.74.8 1.18 1.83 1.18 3.09 0 4.41-2.69 5.39-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.66.79.55A11.5 11.5 0 0 0 31.5 20c0-6.35-5.15-11.5-11.5-11.5Z"
            fill="#FFFFFF"
          />
        </svg>
      );

    case 'gmail':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          className={`shrink-0 ${className}`}
          aria-hidden="true"
        >
          <rect x="4" y="8" width="32" height="24" rx="4" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.2" />
          <path d="M5.5 12v17a2 2 0 0 0 2 2H11V17.5L5.5 12Z" fill="#4285F4" />
          <path d="M34.5 12v17a2 2 0 0 1-2 2H29V17.5L34.5 12Z" fill="#34A853" />
          <path d="M29 17.5 34.5 12A2.5 2.5 0 0 0 31 9.8L20 18.2 9 9.8A2.5 2.5 0 0 0 5.5 12l5.5 5.5L20 24.4l9-6.9Z" fill="#EA4335" />
          <path d="M29 17.5V9.5l5.5 2.5L29 17.5Z" fill="#FBBC04" opacity="0.9" />
        </svg>
      );

    case 'markdown':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          className={`shrink-0 ${className}`}
          aria-hidden="true"
        >
          <rect x="3" y="8" width="34" height="24" rx="4" fill="#0F172A" />
          <path
            d="M8.5 25V15h3.1l3.2 4.1L18 15h3.1v10h-3v-5.7l-3.3 4.2-3.3-4.2V25h-3Zm19.7 0-4.3-5.2h2.8V15h2.9v4.8h2.8L28.2 25Z"
            fill="#FFFFFF"
          />
        </svg>
      );

    case 'json':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          className={`shrink-0 ${className}`}
          aria-hidden="true"
        >
          <rect x="4" y="4" width="32" height="32" rx="6" fill="#EEF2FF" stroke="#818CF8" strokeWidth="1.3" />
          <text
            x="20"
            y="24.5"
            textAnchor="middle"
            fill="#4338CA"
            fontSize="15"
            fontWeight="800"
            fontFamily="JetBrains Mono, monospace"
          >
            &#123;&#125;
          </text>
        </svg>
      );

    case 'svg':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          className={`shrink-0 ${className}`}
          aria-hidden="true"
        >
          <rect x="4" y="4" width="32" height="32" rx="6" fill="#EFF6FF" stroke="#60A5FA" strokeWidth="1.3" />
          <path d="M12 28 20 11l8 17H12Z" stroke="#0285FF" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="20" cy="11" r="2.2" fill="#0285FF" />
          <circle cx="12" cy="28" r="2.2" fill="#0285FF" />
          <circle cx="28" cy="28" r="2.2" fill="#0285FF" />
        </svg>
      );

    case 'image':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          className={`shrink-0 ${className}`}
          aria-hidden="true"
        >
          <rect x="4" y="6" width="32" height="28" rx="5" fill="#EFF6FF" stroke="#60A5FA" strokeWidth="1.3" />
          <circle cx="14" cy="15" r="3" fill="#3B82F6" />
          <path d="m8 29 7.5-7.5 4.8 4.8 5.2-6.3L32 29H8Z" fill="#2563EB" opacity="0.85" />
        </svg>
      );

    case 'concept':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          className={`shrink-0 ${className}`}
          aria-hidden="true"
        >
          <rect x="4" y="4" width="32" height="32" rx="7" fill="#EEF2FF" stroke="#818CF8" strokeWidth="1.3" />
          <path d="M20 9 30 14.5v11L20 31l-10-5.5v-11L20 9Z" stroke="#4F46E5" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M20 20v11M20 20l10-5.5M20 20 10 14.5" stroke="#4F46E5" strokeWidth="1.6" />
        </svg>
      );

    case 'decision':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          className={`shrink-0 ${className}`}
          aria-hidden="true"
        >
          <rect x="4" y="4" width="32" height="32" rx="7" fill="#ECFDF5" stroke="#6EE7B7" strokeWidth="1.3" />
          <rect x="10" y="10" width="20" height="20" rx="4" fill="#059669" />
          <path d="m14.8 20.2 3.3 3.3 7-7.2" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'hypothesis':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          className={`shrink-0 ${className}`}
          aria-hidden="true"
        >
          <rect x="4" y="4" width="32" height="32" rx="7" fill="#FDF2F8" stroke="#F9A8D4" strokeWidth="1.3" />
          <circle cx="20" cy="20" r="10" stroke="#DB2777" strokeWidth="2" />
          <path d="M16.8 17a3.2 3.2 0 0 1 6.1 1.4c0 2.1-2.9 2.6-2.9 4.5" stroke="#DB2777" strokeWidth="2" strokeLinecap="round" />
          <circle cx="20" cy="26.3" r="1.3" fill="#DB2777" />
        </svg>
      );

    default:
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          className={`shrink-0 ${className}`}
          aria-hidden="true"
        >
          <path
            d="M8 4.5A2.5 2.5 0 0 1 10.5 2h13.2L32 10.3V35.5A2.5 2.5 0 0 1 29.5 38h-19A2.5 2.5 0 0 1 8 35.5v-31Z"
            fill="#FFFFFF"
            stroke="#CBD5E1"
            strokeWidth="1.3"
          />
          <path d="M23.5 2v6.5A1.8 1.8 0 0 0 25.3 10.3H32L23.5 2Z" fill="#E2E8F0" />
          <path d="M13 17h14M13 22.5h14M13 28h9" stroke="#475569" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
  }
};
