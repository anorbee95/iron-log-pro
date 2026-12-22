// Hungarian, metric formatting and robust numeric parsing for all user-facing values.
export const LOCALE = 'hu-HU';
export const DEFAULT_TIME_ZONE = 'Europe/Budapest';

const numberFormatters = new Map<string, Intl.NumberFormat>();
function nf(min: number, max: number): Intl.NumberFormat {
  const key = `${min}:${max}`;
  let f = numberFormatters.get(key);
  if (!f) {
    f = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: min, maximumFractionDigits: max, useGrouping: true });
    numberFormatters.set(key, f);
  }
  return f;
}

/** 1234.5 → "1 234,5" (Hungarian grouping with a narrow no-break space normalised to a no-break space). */
export function formatNumber(value: number, maxFractionDigits = 2, minFractionDigits = 0): string {
  return nf(minFractionDigits, maxFractionDigits).format(value).replace(/\u202f/g, '\u00a0');
}

export function formatKg(value: number): string {
  return `${formatNumber(value, 2)}\u00a0kg`;
}

/**
 * Parses user input such as "72,5", "72.5", " 1 234,5 " or "1\u00a0234,5".
 * Returns null for empty or invalid input — never NaN and never a guessed value.
 */
export function parseDecimal(input: string): number | null {
  const s = input.trim().replace(/[\s\u00a0\u202f]/g, '');
  if (s === '') return null;
  if (!/^[+-]?(\d+([.,]\d*)?|[.,]\d+)$/.test(s)) return null;
  const n = Number(s.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

/** "2026. 12. 21." */
export function formatDate(date: Date, timeZone = DEFAULT_TIME_ZONE): string {
  return new Intl.DateTimeFormat(LOCALE, { year: 'numeric', month: '2-digit', day: '2-digit', timeZone }).format(date);
}

/** "december 21., hétfő" */
export function formatLongDay(date: Date, timeZone = DEFAULT_TIME_ZONE): string {
  return new Intl.DateTimeFormat(LOCALE, { month: 'long', day: 'numeric', weekday: 'long', timeZone }).format(date);
}

/** Local calendar date (YYYY-MM-DD) in the given time zone, used for grouping. */
export function toLocalDate(date: Date, timeZone = DEFAULT_TIME_ZONE): string {
  const parts = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** Seconds → "m:ss" or "h:mm:ss". Negative input is clamped to zero. */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

const WEEKDAY_SHORT = ['H', 'K', 'Sze', 'Cs', 'P', 'Szo', 'V'] as const;

/** Monday-first week containing `localDate` (YYYY-MM-DD), as YYYY-MM-DD strings. */
export function weekOf(localDate: string): { date: string; weekday: string; dayOfMonth: number }[] {
  const [y, m, d] = localDate.split('-').map(Number) as [number, number, number];
  const base = new Date(Date.UTC(y, m - 1, d));
  const mondayOffset = (base.getUTCDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(Date.UTC(y, m - 1, d - mondayOffset + i));
    return { date: day.toISOString().slice(0, 10), weekday: WEEKDAY_SHORT[i] ?? '', dayOfMonth: day.getUTCDate() };
  });
}
