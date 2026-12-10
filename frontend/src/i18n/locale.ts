import { useGscStore } from '../store/store';
import type { AppLanguage } from '../types/gsc';
import { EN_US } from './en-US';
import { formatMessage, type LocaleStrings } from './types';
import { ZH_CN } from './zh-CN';
import { ZH_TW } from './zh-TW';

export type { AppLanguage } from '../types/gsc';
export type { LocaleStrings } from './types';
export { formatMessage } from './types';

export function getLocaleStrings(language: AppLanguage = 'zh-CN'): LocaleStrings {
  if (language === 'en-US') return EN_US;
  if (language === 'zh-TW') return ZH_TW;
  return ZH_CN;
}

export function pickLang<T>(
  language: AppLanguage | undefined,
  map: { 'zh-CN': T; 'zh-TW': T; 'en-US': T }
): T {
  if (language === 'en-US') return map['en-US'];
  if (language === 'zh-TW') return map['zh-TW'];
  return map['zh-CN'];
}

export function useI18n(): {
  language: AppLanguage;
  t: LocaleStrings;
  fmt: (template: string, vars?: Record<string, string | number>) => string;
} {
  const store = useGscStore();
  const language = store.settings.language ?? 'zh-CN';
  return {
    language,
    t: getLocaleStrings(language),
    fmt: formatMessage,
  };
}
