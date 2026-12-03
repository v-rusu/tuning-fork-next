// The frequency range of the tone generator, its logarithmic slider, the step
// buttons and the typed frequency. Pure functions: no browser API.
import type { Locale } from '@/i18n/utils';
import { formatNumber, roundSignificant, roundTo } from './format';

/** Lowest and highest frequency the generator plays, in Hz. */
export const MIN_FREQUENCY = 20;
export const MAX_FREQUENCY = 20000;

/** Positions of the slider: 0 is 20 Hz, `SLIDER_STEPS` is 20,000 Hz. */
export const SLIDER_STEPS = 1000;

/** The step buttons, in Hz. */
export const FREQUENCY_STEPS = [-10, -1, 1, 10] as const;

/** Decimal places kept in a frequency: 0.01 Hz. */
const FREQUENCY_DECIMALS = 2;

/** `frequency` limited to the generator's range. */
export function clampFrequency(frequency: number): number {
  return Math.min(MAX_FREQUENCY, Math.max(MIN_FREQUENCY, frequency));
}

/**
 * The frequency at a slider position, unrounded. The scale is logarithmic:
 * every octave (and every decade) takes the same distance.
 */
export function frequencyAtPosition(position: number, steps: number = SLIDER_STEPS): number {
  const fraction = Math.min(1, Math.max(0, position / steps));
  return MIN_FREQUENCY * (MAX_FREQUENCY / MIN_FREQUENCY) ** fraction;
}

/** The slider position of a frequency, unrounded: the inverse of `frequencyAtPosition`. */
export function positionOfFrequency(frequency: number, steps: number = SLIDER_STEPS): number {
  return (steps * Math.log(clampFrequency(frequency) / MIN_FREQUENCY)) / Math.log(MAX_FREQUENCY / MIN_FREQUENCY);
}

/** The frequency the slider sets at a position: three significant figures ("47.3", "632", "12,300"). */
export function sliderFrequency(position: number, steps: number = SLIDER_STEPS): number {
  return clampFrequency(roundSignificant(frequencyAtPosition(position, steps), 3));
}

/** The slider position that shows a frequency: the nearest whole step. */
export function sliderPosition(frequency: number, steps: number = SLIDER_STEPS): number {
  return Math.round(positionOfFrequency(frequency, steps));
}

/** `frequency` moved by `step` Hz, kept in range and to 0.01 Hz. */
export function stepFrequency(frequency: number, step: number): number {
  return clampFrequency(roundTo(frequency + step, FREQUENCY_DECIMALS));
}

/** The frequency as the text field shows it: up to two decimals, the locale's decimal sign, no grouping. */
export function frequencyFieldText(frequency: number, locale: Locale): string {
  return formatNumber(frequency, locale, { maxDecimals: FREQUENCY_DECIMALS, grouping: false });
}

/**
 * The frequency a visitor typed, or null if it is not a number from 20 to
 * 20,000 with at most two decimals. Spaces and a trailing "Hz" are ignored.
 * Either '.' or ',' is read as the decimal sign. Digits may be grouped in
 * threes with the locale's grouping sign (',' in English, '.' in Spanish,
 * German and French); a text that could be read either way, such as
 * "10.000" in English, is refused rather than guessed.
 */
export function parseFrequency(text: string, locale: Locale): number | null {
  const compact = text.replace(/[\s   ]/g, '').replace(/hz$/i, '');
  const group = locale === 'en' ? ',' : '.';
  const pattern = new RegExp(`^(\\d{1,3}(?:\\${group}\\d{3})+|\\d+)(?:[.,](\\d{1,2}))?$`);
  const match = compact.match(pattern);
  if (!match) return null;
  const [, integer, fraction] = match;
  const value = Number(`${integer.split(group).join('')}.${fraction ?? '0'}`);
  return value >= MIN_FREQUENCY && value <= MAX_FREQUENCY ? value : null;
}
