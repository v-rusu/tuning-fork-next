import { describe, expect, it } from 'vitest';
import {
  clampFrequency,
  frequencyAtPosition,
  frequencyFieldText,
  MAX_FREQUENCY,
  MIN_FREQUENCY,
  parseFrequency,
  positionOfFrequency,
  SLIDER_STEPS,
  sliderFrequency,
  sliderPosition,
  stepFrequency,
} from '../../src/lib/tones/range';

describe('logarithmic slider', () => {
  it('maps the ends of the slider to 20 and 20,000 Hz, and the middle to their geometric mean', () => {
    expect(MIN_FREQUENCY).toBe(20);
    expect(MAX_FREQUENCY).toBe(20000);
    expect(frequencyAtPosition(0)).toBe(20);
    expect(frequencyAtPosition(SLIDER_STEPS)).toBeCloseTo(20000, 9);
    expect(frequencyAtPosition(SLIDER_STEPS / 2)).toBeCloseTo(Math.sqrt(20 * 20000), 9);
    expect(frequencyAtPosition(SLIDER_STEPS / 3)).toBeCloseTo(200, 9);
    expect(frequencyAtPosition((2 * SLIDER_STEPS) / 3)).toBeCloseTo(2000, 9);
  });

  it('maps frequencies back to positions', () => {
    expect(positionOfFrequency(20)).toBe(0);
    expect(positionOfFrequency(20000)).toBeCloseTo(SLIDER_STEPS, 9);
    expect(positionOfFrequency(200)).toBeCloseTo(SLIDER_STEPS / 3, 9);
    expect(positionOfFrequency(2000)).toBeCloseTo((2 * SLIDER_STEPS) / 3, 9);
    expect(sliderPosition(440)).toBe(447);
    expect(sliderPosition(1000)).toBe(566);
  });

  it('is the inverse of itself in both directions', () => {
    for (let position = 0; position <= SLIDER_STEPS; position++) {
      expect(positionOfFrequency(frequencyAtPosition(position)), `position ${position}`).toBeCloseTo(position, 9);
    }
    for (let f = 20; f <= 20000; f *= 1.01) {
      expect(frequencyAtPosition(positionOfFrequency(f)), `${f} Hz`).toBeCloseTo(f, 6);
    }
  });

  it('gives every octave the same distance', () => {
    const octave = positionOfFrequency(40) - positionOfFrequency(20);
    expect(octave).toBeCloseTo((SLIDER_STEPS * Math.log(2)) / Math.log(1000), 9);
    for (const f of [27.5, 110, 440, 1760, 7040]) {
      expect(positionOfFrequency(2 * f) - positionOfFrequency(f)).toBeCloseTo(octave, 9);
    }
  });

  it('rounds the slider frequency to three significant figures and keeps it in range', () => {
    expect(sliderFrequency(0)).toBe(20);
    expect(sliderFrequency(SLIDER_STEPS)).toBe(20000);
    expect(sliderFrequency(500)).toBe(632);
    expect(sliderFrequency(100)).toBe(39.9);
    expect(sliderFrequency(900)).toBe(10000);
    expect(sliderFrequency(950)).toBe(14200);
    expect(sliderFrequency(-5)).toBe(20);
    expect(sliderFrequency(SLIDER_STEPS + 5)).toBe(20000);
    // The rounded frequency stays within one step of the slider position it came from.
    for (let position = 0; position <= SLIDER_STEPS; position++) {
      expect(Math.abs(sliderPosition(sliderFrequency(position)) - position), `position ${position}`).toBeLessThanOrEqual(1);
    }
  });

  it('limits a position for a frequency outside the range to the ends', () => {
    expect(sliderPosition(5)).toBe(0);
    expect(sliderPosition(30000)).toBe(SLIDER_STEPS);
  });
});

describe('steps and limits', () => {
  it('moves by the step, to 0.01 Hz, within 20 to 20,000 Hz', () => {
    expect(stepFrequency(440, 1)).toBe(441);
    expect(stepFrequency(440, -10)).toBe(430);
    expect(stepFrequency(432.1, 0.1)).toBe(432.2);
    expect(stepFrequency(25, -10)).toBe(20);
    expect(stepFrequency(19995, 10)).toBe(20000);
    expect(clampFrequency(10)).toBe(20);
    expect(clampFrequency(25000)).toBe(20000);
    expect(clampFrequency(440)).toBe(440);
  });
});

describe('typed frequency', () => {
  it('reads plain numbers and either decimal sign', () => {
    expect(parseFrequency('440', 'en')).toBe(440);
    expect(parseFrequency(' 432.5 ', 'en')).toBe(432.5);
    expect(parseFrequency('432,5', 'de')).toBe(432.5);
    expect(parseFrequency('432.5', 'de')).toBe(432.5);
    expect(parseFrequency('261,63', 'fr')).toBe(261.63);
    expect(parseFrequency('1000 Hz', 'en')).toBe(1000);
    expect(parseFrequency('1000hz', 'es')).toBe(1000);
  });

  it('reads digits grouped in threes with the language’s grouping sign', () => {
    expect(parseFrequency('10,000', 'en')).toBe(10000);
    expect(parseFrequency('15.000', 'de')).toBe(15000);
    expect(parseFrequency('15.000', 'es')).toBe(15000);
    expect(parseFrequency('1.000,5', 'de')).toBe(1000.5);
    expect(parseFrequency('15 000', 'fr')).toBe(15000);
    expect(parseFrequency('15 000', 'fr')).toBe(15000);
  });

  it('refuses text that is not a number, could be read two ways, or is out of range', () => {
    expect(parseFrequency('', 'en')).toBeNull();
    expect(parseFrequency('abc', 'en')).toBeNull();
    expect(parseFrequency('10.000', 'en')).toBeNull();
    expect(parseFrequency('440.125', 'en')).toBeNull();
    expect(parseFrequency('4.4.0', 'de')).toBeNull();
    expect(parseFrequency('-440', 'en')).toBeNull();
    expect(parseFrequency('19.99', 'en')).toBeNull();
    expect(parseFrequency('20', 'en')).toBe(20);
    expect(parseFrequency('20000', 'en')).toBe(20000);
    expect(parseFrequency('20000.01', 'en')).toBeNull();
    expect(parseFrequency('1e3', 'en')).toBeNull();
  });

  it('writes the field text without grouping, with the language’s decimal sign', () => {
    expect(frequencyFieldText(15000, 'de')).toBe('15000');
    expect(frequencyFieldText(432.5, 'fr')).toBe('432,5');
    expect(frequencyFieldText(440, 'en')).toBe('440');
    for (const locale of ['en', 'es', 'de', 'fr'] as const) {
      for (const f of [20, 50, 432.5, 1000, 12345.67, 20000]) {
        expect(parseFrequency(frequencyFieldText(f, locale), locale)).toBe(f);
      }
    }
  });
});
