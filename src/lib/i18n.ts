import { en } from '../locales/en';
import { uk, type Dict } from '../locales/uk';

export type Lang = 'uk' | 'en';
export type Key = keyof Dict;
export type Params = Record<string, string | number | null | undefined>;

const dicts: Record<Lang, Dict> = { uk, en };

export function format(template: string, params?: Params): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_m, k: string) => {
    const v = params[k];
    return v === undefined || v === null ? '' : String(v);
  });
}

export function translate(lang: Lang, key: Key, params?: Params): string {
  return format(dicts[lang][key] ?? dicts.uk[key] ?? key, params);
}

/** Українська множина: 1 поїздка, 2–4 поїздки, 5+ поїздок. */
export function pluralCategory(lang: Lang, n: number): 'one' | 'few' | 'many' {
  const abs = Math.abs(Math.trunc(n));
  if (lang === 'en') return abs === 1 ? 'one' : 'many';
  const d = abs % 10;
  const dd = abs % 100;
  if (d === 1 && dd !== 11) return 'one';
  if (d >= 2 && d <= 4 && (dd < 12 || dd > 14)) return 'few';
  return 'many';
}

export function plural(lang: Lang, base: 'trips', n: number): string {
  return translate(lang, `${base}_${pluralCategory(lang, n)}` as Key, { n });
}

export function isKey(k: string): k is Key {
  return k in uk;
}

/** Повідомлення про помилку з сервера → зрозумілий текст. */
export function errorText(lang: Lang, error: unknown): string {
  const raw =
    typeof error === 'object' && error && 'message' in error
      ? String((error as { message: unknown }).message)
      : String(error ?? '');
  const code = `err_${raw.trim()}`;
  if (isKey(code)) return translate(lang, code);
  if (/network|fetch|Failed to fetch/i.test(raw)) return translate(lang, 'errorNetwork');
  return translate(lang, 'errorGeneric');
}

export function formatTime(date: Date | string, lang: Lang): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat(lang === 'uk' ? 'uk-UA' : 'en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'Europe/Kyiv',
  }).format(d);
}

export function formatDay(date: Date | string, lang: Lang): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat(lang === 'uk' ? 'uk-UA' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'Europe/Kyiv',
  }).format(d);
}

export function formatMoney(value: number, lang: Lang): string {
  return new Intl.NumberFormat(lang === 'uk' ? 'uk-UA' : 'en-GB', { maximumFractionDigits: 0 }).format(value);
}

export function formatDelay(min: number, lang: Lang): string {
  if (min < 60) return translate(lang, 'minutesShort', { n: min });
  return translate(lang, 'hoursMinutes', { h: Math.floor(min / 60), m: min % 60 });
}
