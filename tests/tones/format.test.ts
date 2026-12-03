import { describe, expect, it } from 'vitest';
import {
  formatFrequency,
  formatNumber,
  formatPeriod,
  formatSignedCents,
  formatWavelength,
  roundSignificant,
  roundTo,
} from '../../src/lib/tones/format';
import { SPEED_OF_SOUND_20C } from '../../src/lib/notes/pitch';
import { wavelengthInAir } from '../../src/lib/tones/wavelength';

const NBSP = ' ';
const NNBSP = ' ';

describe('wavelengthInAir', () => {
  it('divides the speed of sound at 20 °C by the frequency', () => {
    expect(SPEED_OF_SOUND_20C).toBe(343);
    expect(wavelengthInAir(343)).toBe(1);
    expect(wavelengthInAir(1000)).toBeCloseTo(0.343, 12);
    expect(wavelengthInAir(20)).toBeCloseTo(17.15, 12);
    expect(wavelengthInAir(20000)).toBeCloseTo(0.01715, 12);
    expect(wavelengthInAir(100) * 100).toBeCloseTo(wavelengthInAir(1), 12);
  });

  it('refuses a frequency that is not a positive number', () => {
    expect(() => wavelengthInAir(0)).toThrow(RangeError);
    expect(() => wavelengthInAir(-1)).toThrow(RangeError);
  });
});

describe('rounding', () => {
  it('rounds half away from zero on the decimal form of the number', () => {
    expect(roundTo(8.575, 2)).toBe(8.58);
    expect(roundTo(17.15, 1)).toBe(17.2);
    expect(roundTo(1.005, 2)).toBe(1.01);
    expect(roundTo(-2.5, 0)).toBe(-3);
    expect(roundTo(12345, -2)).toBe(12300);
    expect(roundTo(0.004, 2)).toBe(0);
  });

  it('rounds to significant figures', () => {
    expect(roundSignificant(17.15, 3)).toBe(17.2);
    expect(roundSignificant(632.4555, 3)).toBe(632);
    expect(roundSignificant(12345.6, 3)).toBe(12300);
    expect(roundSignificant(47.2681, 3)).toBe(47.3);
    expect(roundSignificant(999.7, 3)).toBe(1000);
  });
});

describe('formatNumber', () => {
  it('uses the decimal sign of each language', () => {
    expect(formatNumber(432.5, 'en', { maxDecimals: 2 })).toBe('432.5');
    expect(formatNumber(432.5, 'es', { maxDecimals: 2 })).toBe('432,5');
    expect(formatNumber(432.5, 'de', { maxDecimals: 2 })).toBe('432,5');
    expect(formatNumber(432.5, 'fr', { maxDecimals: 2 })).toBe('432,5');
  });

  it('groups digits from 10 000 up, with each language’s sign', () => {
    expect(formatNumber(1000, 'en', { maxDecimals: 2 })).toBe('1000');
    expect(formatNumber(4000, 'de', { maxDecimals: 2 })).toBe('4000');
    expect(formatNumber(10000, 'en', { maxDecimals: 2 })).toBe('10,000');
    expect(formatNumber(15000, 'es', { maxDecimals: 2 })).toBe('15.000');
    expect(formatNumber(15000, 'de', { maxDecimals: 2 })).toBe('15.000');
    expect(formatNumber(20000, 'fr', { maxDecimals: 2 })).toBe(`20${NNBSP}000`);
    expect(formatNumber(12345.67, 'de', { maxDecimals: 2 })).toBe('12.345,67');
    expect(formatNumber(12345.67, 'de', { maxDecimals: 2, grouping: false })).toBe('12345,67');
  });

  it('drops trailing zeros and rounds to the decimals asked', () => {
    expect(formatNumber(440, 'en', { maxDecimals: 2 })).toBe('440');
    expect(formatNumber(261.6256, 'en', { maxDecimals: 2 })).toBe('261.63');
    expect(formatNumber(19.4454, 'fr', { maxDecimals: 2 })).toBe('19,45');
    expect(formatNumber(0.999, 'en', { maxDecimals: 2 })).toBe('1');
  });

  it('refuses negative and non-finite numbers', () => {
    expect(() => formatNumber(-1, 'en', { maxDecimals: 2 })).toThrow(RangeError);
    expect(() => formatNumber(Number.NaN, 'en', { maxDecimals: 2 })).toThrow(RangeError);
  });
});

describe('formatFrequency', () => {
  it('adds the unit after a no-break space, or the space given', () => {
    expect(formatFrequency(1000, 'en')).toBe(`1000${NBSP}Hz`);
    expect(formatFrequency(15000, 'en')).toBe(`15,000${NBSP}Hz`);
    expect(formatFrequency(15000, 'fr', ' ')).toBe(`15${NNBSP}000 Hz`);
    expect(formatFrequency(987.7666, 'de')).toBe(`987,77${NBSP}Hz`);
  });
});

describe('formatWavelength', () => {
  it('gives three significant figures, in metres from 1 m and in centimetres below', () => {
    const shown = (frequency: number, locale: 'en' | 'de' = 'en') =>
      formatWavelength(wavelengthInAir(frequency), locale).replace(NBSP, ' ');
    expect(shown(20)).toBe('17.2 m');
    expect(shown(50)).toBe('6.86 m');
    expect(shown(60)).toBe('5.72 m');
    expect(shown(100)).toBe('3.43 m');
    expect(shown(343)).toBe('1 m');
    expect(shown(528)).toBe('65 cm');
    expect(shown(1000)).toBe('34.3 cm');
    expect(shown(4000)).toBe('8.58 cm');
    expect(shown(10000)).toBe('3.43 cm');
    expect(shown(15000)).toBe('2.29 cm');
    expect(shown(20000)).toBe('1.72 cm');
    expect(shown(1000, 'de')).toBe('34,3 cm');
  });

  it('switches to metres when the rounded value reaches 1 m', () => {
    expect(formatWavelength(0.9996, 'en')).toBe(`1${NBSP}m`);
    expect(formatWavelength(0.994, 'en')).toBe(`99.4${NBSP}cm`);
  });
});

describe('formatPeriod', () => {
  it('gives one cycle in milliseconds from 1 ms up and in microseconds below', () => {
    const shown = (frequency: number, locale: 'en' | 'fr' = 'en') => formatPeriod(1 / frequency, locale).replace(NBSP, ' ');
    expect(shown(20)).toBe('50 ms');
    expect(shown(60)).toBe('16.7 ms');
    expect(shown(528)).toBe('1.89 ms');
    expect(shown(1000)).toBe('1 ms');
    expect(shown(4000)).toBe('250 µs');
    expect(shown(15000)).toBe('66.7 µs');
    expect(shown(60, 'fr')).toBe('16,7 ms');
  });
});

describe('formatSignedCents', () => {
  it('writes the sign, with a minus sign rather than a hyphen', () => {
    expect(formatSignedCents(21)).toBe('+21');
    expect(formatSignedCents(-49)).toBe('−49');
    expect(formatSignedCents(0)).toBe('0');
  });
});
