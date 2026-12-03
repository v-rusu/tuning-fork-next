// Numbers on the tone generator and the test-tone pages, written the way each
// language writes them. Pure functions with explicit separators instead of
// `Intl.NumberFormat`, so the build (Node) and the browser produce the same
// text whatever ICU data each has, and hydration cannot differ.
import type { Locale } from '@/i18n/utils';

interface Separators {
  decimal: string;
  /** Between groups of three digits, used only from 10 000 up. */
  group: string;
}

/** Narrow no-break space: the French thousands separator. */
const NARROW_NBSP = ' ';

/** No-break space: between a number and its unit, so the two never wrap apart. */
export const UNIT_SPACE = ' ';

/** Minus sign (U+2212), not a hyphen, before a negative number of cents. */
export const MINUS = '−';

const SEPARATORS: Record<Locale, Separators> = {
  en: { decimal: '.', group: ',' },
  es: { decimal: ',', group: '.' },
  de: { decimal: ',', group: '.' },
  fr: { decimal: ',', group: NARROW_NBSP },
};

/** The locale's decimal sign: '.' in English, ',' in Spanish, German and French. */
export const decimalSign = (locale: Locale) => SEPARATORS[locale].decimal;

/**
 * `value` rounded to `decimals` places (negative: to tens, hundreds, ...),
 * half away from zero. It works on the shortest decimal form of the number
 * (`String(value)`), so 8.575 rounds to 8.58 although the double closest to
 * 8.575 is slightly below it.
 */
export function roundTo(value: number, decimals: number): number {
  if (!Number.isFinite(value)) throw new RangeError(`roundTo: not a finite number: ${value}`);
  const magnitude = Math.abs(value);
  const text = String(magnitude);
  const rounded = text.includes('e')
    ? Math.round(magnitude * 10 ** decimals) / 10 ** decimals
    : Number(`${Math.round(Number(`${text}e${decimals}`))}e${-decimals}`);
  return rounded === 0 ? 0 : Math.sign(value) * rounded;
}

/** `value` rounded to `digits` significant figures, half away from zero. */
export function roundSignificant(value: number, digits: number): number {
  if (value === 0) return 0;
  const decimals = digits - 1 - Math.floor(Math.log10(Math.abs(value)));
  return roundTo(value, decimals);
}

/** Inserts `group` between groups of three digits, from five digits up (1000, 10,000). */
function groupDigits(digits: string, group: string): string {
  if (digits.length < 5) return digits;
  return digits.replace(/\B(?=(\d{3})+$)/g, group);
}

export interface NumberOptions {
  /** Most decimal places shown; the number is rounded to them and trailing zeros are dropped. */
  maxDecimals: number;
  /** Group the digits of numbers from 10 000 up (default true). Off for a text field the visitor edits. */
  grouping?: boolean;
}

/** A non-negative number in the locale's notation: `formatNumber(15000, 'de', ...)` is "15.000". */
export function formatNumber(value: number, locale: Locale, { maxDecimals, grouping = true }: NumberOptions): string {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`formatNumber: expected a finite number of at least 0, not ${value}`);
  }
  const { decimal, group } = SEPARATORS[locale];
  const [whole, fraction] = roundTo(value, maxDecimals).toFixed(maxDecimals).split('.');
  const trimmed = (fraction ?? '').replace(/0+$/, '');
  const integer = grouping ? groupDigits(whole, group) : whole;
  return trimmed ? `${integer}${decimal}${trimmed}` : integer;
}

/** A frequency with up to two decimals and its unit: "1000 Hz", "15,000 Hz", "432,5 Hz". */
export function formatFrequency(frequency: number, locale: Locale, unitSpace: string = UNIT_SPACE): string {
  return `${formatNumber(frequency, locale, { maxDecimals: 2 })}${unitSpace}Hz`;
}

/**
 * A wavelength given in metres, to three significant figures: in metres from
 * 1 m up ("17.2 m"), in centimetres below ("34.3 cm").
 */
export function formatWavelength(metres: number, locale: Locale): string {
  const inCentimetres = roundSignificant(metres, 3) < 1;
  const value = roundSignificant(inCentimetres ? metres * 100 : metres, 3);
  return `${formatNumber(value, locale, { maxDecimals: 2 })}${UNIT_SPACE}${inCentimetres ? 'cm' : 'm'}`;
}

/** A duration given in seconds, to three significant figures: in milliseconds from 1 ms up ("16.7 ms"), in microseconds below ("66.7 µs"). */
export function formatPeriod(seconds: number, locale: Locale): string {
  const inMicroseconds = roundSignificant(seconds * 1000, 3) < 1;
  const value = roundSignificant(seconds * (inMicroseconds ? 1e6 : 1e3), 3);
  return `${formatNumber(value, locale, { maxDecimals: 2 })}${UNIT_SPACE}${inMicroseconds ? 'µs' : 'ms'}`;
}

/** Whole cents with their sign: "+21", "−49" (minus sign), "0". */
export function formatSignedCents(wholeCents: number): string {
  if (wholeCents === 0) return '0';
  return `${wholeCents > 0 ? '+' : MINUS}${Math.abs(wholeCents)}`;
}
