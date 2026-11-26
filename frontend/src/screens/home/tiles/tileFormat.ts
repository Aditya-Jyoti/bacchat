/** Small text helpers shared by the Home tiles. Amounts go through lib/format. */
import { formatRupees, formatRupeesCompact } from '../../../lib/format';
import { t } from '../../../lib/i18n';
import { MONTH_NAMES } from '../../money/parts/dates';

export const tt = (key: string, params?: Record<string, string | number>): string => t(`tilesUi.${key}`, params);

/** "Oct". */
export const monthShort = (ms: number): string => MONTH_NAMES[new Date(ms).getMonth()].slice(0, 3);
/** "October". */
export const monthLong = (ms: number): string => MONTH_NAMES[new Date(ms).getMonth()];

/** Whole rupees, Indian grouping (amounts on tiles drop paise). */
export const rupees = (paise: number): string => formatRupees(Math.round(paise / 100) * 100);
/** Compact chart value: 18.2L, 52k. */
export const compact = (paise: number, symbol = true): string => formatRupeesCompact(Math.round(paise), { symbol });

/** "87%" (whole) or "24.8%" (one decimal under 100 when asked). */
export function percent(ratio: number, decimals = 0): string {
  const v = ratio * 100;
  if (decimals === 0) return `${Math.round(v)}%`;
  const s = v.toFixed(decimals);
  return `${s.endsWith('.0') ? s.slice(0, -2) : s}%`;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const weekday = (ms: number): string => WEEKDAYS[new Date(ms).getDay()];
/** "25 Oct". */
export const dayMonth = (ms: number): string => `${new Date(ms).getDate()} ${monthShort(ms)}`;
