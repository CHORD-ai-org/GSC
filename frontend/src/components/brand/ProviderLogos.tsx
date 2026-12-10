import React, { useId } from 'react';
import { pickLang } from '../../i18n/locale';
import type { AppLanguage, ModelProviderId } from '../../types/gsc';

export interface ProviderCatalogItem {
  id: ModelProviderId;
  label: string;
  tag: string;
  defaultUrl: string;
  models: string[];
  needsKey: boolean;
}

export function getProviderCatalog(language: AppLanguage = 'zh-CN'): ProviderCatalogItem[] {
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, m);
  return [
    {
      id: 'gemini',
      label: 'Google Gemini',
      tag: L({
        'zh-CN': 'Gemini 4 · 长上下文首选',
        'zh-TW': 'Gemini 4 · 長上下文首選',
        'en-US': 'Gemini 4 · Long-context pick',
      }),
      defaultUrl: 'https://generativelanguage.googleapis.com/v1beta',
      models: [
        'gemini-4-carbon',
        'gemini-4-neon',
        'gemini-4-hydrogen',
        'gemini-3.8-flash',
      ],
      needsKey: true,
    },
    {
      id: 'openai',
      label: 'OpenAI',
      tag: L({
        'zh-CN': 'GPT-6 系列',
        'zh-TW': 'GPT-6 系列',
        'en-US': 'GPT-6 Series',
      }),
      defaultUrl: 'https://api.openai.com/v1',
      models: [
        'gpt-6.2-astra',
        'gpt-6.2-sol',
        'gpt-6.1-terra',
        'gpt-6-luna',
      ],
      needsKey: true,
    },
    {
      id: 'anthropic',
      label: 'Anthropic Claude',
      tag: L({
        'zh-CN': 'Claude 5 · 精密长文与代码',
        'zh-TW': 'Claude 5 · 精密長文與程式碼',
        'en-US': 'Claude 5 · Long-form & code',
      }),
      defaultUrl: 'https://api.anthropic.com/v1',
      models: [
        'claude-opus-5-5',
        'claude-sonnet-5-5',
        'claude-fable-5-2',
        'claude-haiku-5-5',
      ],
      needsKey: true,
    },
    {
      id: 'deepseek',
      label: 'DeepSeek',
      tag: L({
        'zh-CN': 'V4 高性价比推理',
        'zh-TW': 'V4 高性價比推理',
        'en-US': 'V4 Cost-efficient reasoning',
      }),
      defaultUrl: 'https://api.deepseek.com/v1',
      models: ['deepseek-v4-pro', 'deepseek-v4.1-flash', 'deepseek-flash'],
      needsKey: true,
    },
    {
      id: 'qwen',
      label: L({
        'zh-CN': '通义千问 Qwen',
        'zh-TW': '通義千問 Qwen',
        'en-US': 'Alibaba Qwen',
      }),
      tag: L({
        'zh-CN': 'Qwen 3.8 系列',
        'zh-TW': 'Qwen 3.8 系列',
        'en-US': 'Qwen 3.8 Series',
      }),
      defaultUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
      models: ['qwen3.8-max', 'qwen3.7-plus', 'qwen3.8-flash'],
      needsKey: true,
    },
    {
      id: 'moonshot',
      label: 'Moonshot Kimi',
      tag: L({
        'zh-CN': 'K3 超长文档精读',
        'zh-TW': 'K3 超長文件精讀',
        'en-US': 'K3 Ultra-long doc reading',
      }),
      defaultUrl: 'https://api.moonshot.cn/v1',
      models: ['kimi-k3.1-pro', 'kimi-k3.1-pro-highspeed', 'kimi-k3'],
      needsKey: true,
    },
    {
      id: 'mistral',
      label: 'Mistral AI',
      tag: L({
        'zh-CN': 'Large 4 欧洲合规主力',
        'zh-TW': 'Large 4 歐洲合規主力',
        'en-US': 'Large 4 EU-compliant',
      }),
      defaultUrl: 'https://api.mistral.ai/v1',
      models: ['mistral-large-4', 'mistral-small-4', 'ministral-3'],
      needsKey: true,
    },
    {
      id: 'xai',
      label: 'xAI Grok',
      tag: L({
        'zh-CN': 'Grok 4.7 实时对照',
        'zh-TW': 'Grok 4.7 即時對照',
        'en-US': 'Grok 4.7 Live contrast',
      }),
      defaultUrl: 'https://api.x.ai/v1',
      models: ['grok-4.7', 'grok-4.6', 'grok-4.3'],
      needsKey: true,
    },
    {
      id: 'openrouter',
      label: 'OpenRouter',
      tag: L({
        'zh-CN': '多模型聚合网关',
        'zh-TW': '多模型聚合閘道',
        'en-US': 'Multi-model router',
      }),
      defaultUrl: 'https://openrouter.ai/api/v1',
      models: [
        'anthropic/claude-opus-5-5',
        'google/gemini-4-carbon',
        'openai/gpt-6.2-astra',
        'deepseek/deepseek-v4-pro',
      ],
      needsKey: true,
    },
    {
      id: 'groq',
      label: 'Groq',
      tag: L({
        'zh-CN': 'LPU 亚秒级极速推理',
        'zh-TW': 'LPU 亞秒級極速推理',
        'en-US': 'LPU sub-second inference',
      }),
      defaultUrl: 'https://api.groq.com/openai/v1',
      models: ['llama-4-maverick-17b-128e', 'qwen-3.8-27b-groq', 'gpt-oss-120b'],
      needsKey: true,
    },
    {
      id: 'ollama',
      label: L({
        'zh-CN': 'Ollama 本地',
        'zh-TW': 'Ollama 本地',
        'en-US': 'Ollama Local',
      }),
      tag: L({
        'zh-CN': '离线私有部署',
        'zh-TW': '離線私有部署',
        'en-US': 'Offline private host',
      }),
      defaultUrl: 'http://127.0.0.1:11434',
      models: ['qwen3.8:27b', 'llama4:scout', 'gemma4:12b', 'qwen3-coder:30b'],
      needsKey: false,
    },
    {
      id: 'local_demo',
      label: L({
        'zh-CN': 'GSC 本地演示引擎',
        'zh-TW': 'GSC 本地示範引擎',
        'en-US': 'GSC Local Demo Engine',
      }),
      tag: L({
        'zh-CN': '零请求确定性',
        'zh-TW': '零請求確定性',
        'en-US': 'Zero-request deterministic',
      }),
      defaultUrl: 'local://gsc-deterministic-engine',
      models: ['gsc-local-rules-v1'],
      needsKey: false,
    },
  ];
}

export const PROVIDER_CATALOG: ProviderCatalogItem[] = getProviderCatalog('zh-CN');

const LOCAL_PROVIDER_LOGO_META: Partial<
  Record<
    ModelProviderId,
    { src: string; alt: string; monochrome?: boolean; lightPlate?: boolean }
  >
> = {
  gemini: { src: '/assets/providers/gemini.svg', alt: 'Google Gemini' },
  openai: { src: '/assets/providers/openai.svg', alt: 'OpenAI', monochrome: true },
  anthropic: { src: '/assets/providers/anthropic.svg', alt: 'Anthropic Claude' },
  deepseek: { src: '/assets/providers/deepseek.svg', alt: 'DeepSeek' },
  qwen: { src: '/assets/providers/qwen.svg', alt: 'Qwen' },
  moonshot: { src: '/assets/providers/moonshot.svg', alt: 'Moonshot Kimi', lightPlate: true },
  mistral: { src: '/assets/providers/mistral.svg', alt: 'Mistral AI' },
  xai: { src: '/assets/providers/xai.svg', alt: 'xAI Grok', monochrome: true },
  openrouter: { src: '/assets/providers/openrouter.svg', alt: 'OpenRouter', monochrome: true },
  groq: { src: '/assets/providers/groq.svg', alt: 'Groq', monochrome: true },
  ollama: { src: '/assets/providers/ollama.svg', alt: 'Ollama', monochrome: true },
};

export const ProviderLogo: React.FC<{
  id: ModelProviderId;
  size?: number;
  className?: string;
}> = ({ id, size = 28, className = '' }) => {
  const uid = useId().replace(/:/g, '');
  const meta = LOCAL_PROVIDER_LOGO_META[id];

  if (meta) {
    const pad = meta.lightPlate ? Math.max(2, Math.round(size * 0.14)) : 0;
    const radius = size >= 28 ? 8 : size >= 20 ? 6 : 4;
    return (
      <span
        className={`inline-flex items-center justify-center shrink-0 overflow-hidden select-none ${
          meta.lightPlate
            ? 'bg-white border border-black/[0.08] dark:border-white/15'
            : ''
        } ${className}`}
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          padding: pad,
        }}
        title={meta.alt}
      >
        <img
          src={meta.src}
          alt={meta.alt}
          width={size - pad * 2}
          height={size - pad * 2}
          referrerPolicy="no-referrer"
          draggable={false}
          className={`h-full w-full object-contain ${
            meta.monochrome ? 'dark:invert opacity-90 dark:opacity-95' : ''
          }`}
        />
      </span>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-hidden={true}
    >
      <defs>
        <linearGradient id={`gsc-local-${uid}`} x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDF2F8" />
          <stop offset="100%" stopColor="#FCE7F3" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill={`url(#gsc-local-${uid})`} stroke="#FBCFE8" />
      <path
        d="M8.5 10.2C8.5 8.5 10.2 7.6 12.8 7.8c3.2.2 6.4 0 9-.5 1.3-.2 2.2.8 1.5 2.2-.5 1.2-1.8 1.9-3.2 1.7-2.2-.2-2.6.2-2.8 2.3-.2 2-.2 4.3 1.3 5.2 1.3.7 2.8.2 3.7-.3.9-.4 1.1.5.5 1.7-1.1 1.5-3.5 2.3-6.2 1.5-2.5-.7-3.6-2.7-3.2-5.7.2-2.5.4-4.1-1.3-4.4-1.3-.2-2.2-.6-2.6-1.3Z"
        fill="var(--gsc-tau)"
      />
      <circle cx="16" cy="13.2" r="1.05" fill="#111111" />
      <circle cx="18.8" cy="13.2" r="1.05" fill="#111111" />
    </svg>
  );
};
