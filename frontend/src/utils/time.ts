import type {
  AppLanguage,
  AppLanguageMode,
  CurrencyPreference,
  HourCyclePreference,
  TimezonePreference,
} from '../types/gsc';

// 演示基准时间固定为 2026-11-30T11:20:00.000Z，保证所有相对时间稳定可读
export const DEMO_BASE_NOW_MS = new Date('2026-11-30T11:20:00.000Z').getTime();

let currentLang: AppLanguage = 'zh-CN';
let currentDateFormat: 'relative' | 'absolute' = 'relative';
let currentTimezone: TimezonePreference = 'auto';
let currentHourCycle: HourCyclePreference = '24h';
let currentCurrencyPref: CurrencyPreference = 'auto';

export const TIMEZONE_OPTIONS: Array<{
  id: TimezonePreference;
  labelZhCN: string;
  labelZhTW: string;
  labelEnUS: string;
  offsetTag: string;
}> = [
  {
    id: 'auto',
    labelZhCN: '跟随系统时区',
    labelZhTW: '跟隨系統時區',
    labelEnUS: 'System Timezone',
    offsetTag: 'Auto',
  },
  {
    id: 'Asia/Shanghai',
    labelZhCN: '中国标准时间 · 上海',
    labelZhTW: '中國標準時間 · 上海',
    labelEnUS: 'China Standard · Shanghai',
    offsetTag: 'UTC+8',
  },
  {
    id: 'Asia/Taipei',
    labelZhCN: '台北时间 · 台北',
    labelZhTW: '台北時間 · 台北',
    labelEnUS: 'Taipei Time · Taipei',
    offsetTag: 'UTC+8',
  },
  {
    id: 'Asia/Tokyo',
    labelZhCN: '日本标准时间 · 东京',
    labelZhTW: '日本標準時間 · 東京',
    labelEnUS: 'Japan Standard · Tokyo',
    offsetTag: 'UTC+9',
  },
  {
    id: 'America/Los_Angeles',
    labelZhCN: '太平洋时间 · 旧金山',
    labelZhTW: '太平洋時間 · 舊金山',
    labelEnUS: 'Pacific Time · San Francisco',
    offsetTag: 'UTC-8',
  },
  {
    id: 'America/New_York',
    labelZhCN: '美东时间 · 纽约',
    labelZhTW: '美東時間 · 紐約',
    labelEnUS: 'Eastern Time · New York',
    offsetTag: 'UTC-5',
  },
  {
    id: 'Europe/London',
    labelZhCN: '格林威治 / 伦敦',
    labelZhTW: '格林威治 / 倫敦',
    labelEnUS: 'London / GMT',
    offsetTag: 'UTC+0',
  },
  {
    id: 'UTC',
    labelZhCN: '协调世界时 (UTC)',
    labelZhTW: '協調世界時 (UTC)',
    labelEnUS: 'Coordinated Universal Time (UTC)',
    offsetTag: 'UTC',
  },
];

export function detectBrowserLanguage(): AppLanguage {
  if (typeof navigator === 'undefined') return 'zh-CN';
  const candidates: string[] = [];
  if (Array.isArray(navigator.languages)) {
    candidates.push(...navigator.languages);
  }
  if (navigator.language) {
    candidates.push(navigator.language);
  }
  for (const raw of candidates) {
    const lower = raw.toLowerCase();
    if (
      lower.includes('zh-tw') ||
      lower.includes('zh-hk') ||
      lower.includes('zh-mo') ||
      lower.includes('zh-hant')
    ) {
      return 'zh-TW';
    }
    if (lower.startsWith('zh')) {
      return 'zh-CN';
    }
    if (lower.startsWith('en')) {
      return 'en-US';
    }
  }
  return 'en-US';
}

export function resolveEffectiveLanguage(
  mode?: AppLanguageMode,
  fallbackLang?: AppLanguage
): AppLanguage {
  if (mode === 'zh-CN' || mode === 'zh-TW' || mode === 'en-US') {
    return mode;
  }
  if (mode === 'auto') {
    return detectBrowserLanguage();
  }
  return fallbackLang ?? detectBrowserLanguage();
}

export function resolveEffectiveTimezone(tz: TimezonePreference = currentTimezone): string {
  if (tz && tz !== 'auto') return tz;
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function resolveEffectiveCurrency(
  pref: CurrencyPreference = currentCurrencyPref,
  language: AppLanguage = currentLang
): 'CNY' | 'USD' {
  if (pref === 'CNY' || pref === 'USD') return pref;
  return language === 'en-US' ? 'USD' : 'CNY';
}

export function setTimeDisplayConfig(
  language: AppLanguage,
  dateFormat: 'relative' | 'absolute',
  timezone: TimezonePreference = 'auto',
  hourCycle: HourCyclePreference = '24h',
  currencyPreference: CurrencyPreference = 'auto'
) {
  currentLang = language;
  currentDateFormat = dateFormat;
  currentTimezone = timezone;
  currentHourCycle = hourCycle;
  currentCurrencyPref = currencyPreference;
}

export function formatRelativeTime(
  isoString: string,
  language: AppLanguage = currentLang
): string {
  if (currentDateFormat === 'absolute') {
    return formatShortDate(isoString, { language });
  }

  const targetMs = new Date(isoString).getTime();
  if (Number.isNaN(targetMs)) {
    return language === 'en-US' ? 'just now' : language === 'zh-TW' ? '剛剛' : '刚刚';
  }

  const diffSec = Math.max(0, Math.floor((DEMO_BASE_NOW_MS - targetMs) / 1000));
  if (diffSec < 60) {
    return language === 'en-US' ? 'just now' : language === 'zh-TW' ? '剛剛' : '刚刚';
  }

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return language === 'en-US'
      ? `${diffMin}m ago`
      : language === 'zh-TW'
      ? `${diffMin} 分鐘前`
      : `${diffMin} 分钟前`;
  }

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) {
    return language === 'en-US'
      ? `${diffHours}h ago`
      : language === 'zh-TW'
      ? `${diffHours} 小時前`
      : `${diffHours} 小时前`;
  }

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) {
    return language === 'en-US' ? 'yesterday' : '昨天';
  }
  if (diffDays < 30) {
    return language === 'en-US'
      ? `${diffDays}d ago`
      : `${diffDays} 天前`;
  }

  return isoString.slice(0, 10);
}

export function nowIsoString(): string {
  // 新操作统一锚定在基准时间附近以维持演示相对时间合理性
  return new Date(DEMO_BASE_NOW_MS).toISOString();
}

export function formatShortDate(
  isoString: string,
  options?: {
    language?: AppLanguage;
    timezone?: TimezonePreference;
    hourCycle?: HourCyclePreference;
  }
): string {
  const target = new Date(isoString);
  if (Number.isNaN(target.getTime())) {
    return isoString.slice(0, 16).replace('T', ' ');
  }
  const lang = options?.language ?? currentLang;
  const tz = resolveEffectiveTimezone(options?.timezone ?? currentTimezone);
  const hour12 = (options?.hourCycle ?? currentHourCycle) === '12h';
  const intlLocale =
    lang === 'en-US' ? 'en-US' : lang === 'zh-TW' ? 'zh-TW' : 'zh-CN';

  try {
    return new Intl.DateTimeFormat(intlLocale, {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12,
    }).format(target);
  } catch {
    return isoString.slice(0, 16).replace('T', ' ');
  }
}

export function formatLocalizedNumber(
  value: number,
  language: AppLanguage = currentLang
): string {
  const intlLocale =
    language === 'en-US' ? 'en-US' : language === 'zh-TW' ? 'zh-TW' : 'zh-CN';
  try {
    return new Intl.NumberFormat(intlLocale).format(value);
  } catch {
    return String(value);
  }
}

export function formatLocalizedCurrency(
  amount: number,
  currency: 'CNY' | 'USD' = resolveEffectiveCurrency(),
  language: AppLanguage = currentLang
): string {
  const intlLocale =
    language === 'en-US' ? 'en-US' : language === 'zh-TW' ? 'zh-TW' : 'zh-CN';
  const hasFraction = Math.abs(amount % 1) > 0.001;
  try {
    return new Intl.NumberFormat(intlLocale, {
      style: 'currency',
      currency,
      minimumFractionDigits: hasFraction ? 2 : 0,
      maximumFractionDigits: hasFraction ? 2 : 0,
    }).format(amount);
  } catch {
    return currency === 'CNY' ? `¥${amount}` : `$${amount}`;
  }
}
