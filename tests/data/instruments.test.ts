import { describe, expect, it } from 'vitest';
import { createString, instruments, NOTE_FREQUENCIES } from '../../src/lib/data/instruments';
import { NOTE_NAMES, noteFrequency } from '../../src/lib/tuner/notes';
import { MAX_FREQUENCY, MIN_FREQUENCY } from '../../src/lib/tuner/pitch-detector';

/**
 * Re-entrant strings: string numbers (1 = highest) that are tuned higher than
 * the string before them. Every other string is lower than the one before.
 */
const RE_ENTRANT: Record<string, number[]> = {
  'ukulele/standard': [4], // high G4 below C4
  'ukulele/d-tuning': [4], // high A4 below D4
  'banjo/open-g': [5], // short 5th string, G4
  'banjo/double-c': [5],
  'banjo/sawmill': [5],
};

const notation = (strings: { note: string; octave: number }[]) => strings.map((s) => `${s.note}${s.octave}`).join(' ');

describe('note table', () => {
  it('lists every note from B0 to A5, at its equal-tempered frequency (A4 = 440 Hz) to 0.01 Hz', () => {
    const expected: string[] = [];
    for (let octave = 0; octave <= 5; octave++) {
      for (const note of NOTE_NAMES) {
        const f = noteFrequency(note, octave);
        if (f >= noteFrequency('B', 0) - 0.01 && f <= noteFrequency('A', 5) + 0.01) expected.push(`${note}${octave}`);
      }
    }
    expect(Object.keys(NOTE_FREQUENCIES)).toEqual(expected);
    for (const key of expected) {
      const [, note, octave] = key.match(/^([A-G]#?)(\d)$/)!;
      expect(Math.abs(NOTE_FREQUENCIES[key] - noteFrequency(note, Number(octave))), key).toBeLessThanOrEqual(0.005);
    }
    expect(NOTE_FREQUENCIES.B0).toBe(30.87);
    expect(NOTE_FREQUENCIES.E1).toBe(41.2);
    expect(NOTE_FREQUENCIES.A1).toBe(55);
  });

  it('createString throws on a note that is not in the table', () => {
    expect(createString('E', 1)).toEqual({ note: 'E', octave: 1, frequency: 41.2 });
    expect(() => createString('A', 0)).toThrow(/not in NOTE_FREQUENCIES/);
    expect(() => createString('C', 6)).toThrow(/not in NOTE_FREQUENCIES/);
    expect(() => createString('H', 2)).toThrow(/not in NOTE_FREQUENCIES/);
    expect(() => createString('Eb', 2)).toThrow(/not in NOTE_FREQUENCIES/);
  });
});

describe('tunings', () => {
  const all = instruments.flatMap((instrument) => instrument.tunings.map((tuning) => ({ instrument, tuning })));

  it('use only notes from the table, with the table frequency, inside the tuner range', () => {
    for (const { instrument, tuning } of all) {
      for (const s of tuning.strings) {
        const key = `${s.note}${s.octave}`;
        const label = `${instrument.slug}/${tuning.slug} ${key}`;
        expect(NOTE_FREQUENCIES[key], label).toBeDefined();
        expect(s.frequency, label).toBe(NOTE_FREQUENCIES[key]);
        expect(s.frequency * 2 ** (-30 / 1200), label).toBeGreaterThan(MIN_FREQUENCY);
        expect(s.frequency * 2 ** (30 / 1200), label).toBeLessThan(MAX_FREQUENCY);
      }
    }
  });

  it('have as many strings as the instrument', () => {
    for (const { instrument, tuning } of all) {
      expect(tuning.strings.length, `${instrument.slug}/${tuning.slug}`).toBe(instrument.stringCount);
    }
  });

  it('go from high to low, string 1 to the last, except the known re-entrant strings', () => {
    for (const { instrument, tuning } of all) {
      const id = `${instrument.slug}/${tuning.slug}`;
      const reEntrant = RE_ENTRANT[id] ?? [];
      tuning.strings.forEach((s, index) => {
        if (index === 0) return;
        const number = index + 1;
        const higher = s.frequency > tuning.strings[index - 1].frequency;
        expect(higher, `${id}: string ${number} (${s.note}${s.octave}) ${higher ? 'higher' : 'lower'} than string ${index}`).toBe(
          reEntrant.includes(number)
        );
      });
    }
    // Every entry of the list names a tuning that exists.
    for (const id of Object.keys(RE_ENTRANT)) {
      expect(all.some(({ instrument, tuning }) => `${instrument.slug}/${tuning.slug}` === id), id).toBe(true);
    }
  });

  it('bass and 5-string bass are at their real pitch', () => {
    const tunings = (slug: string) =>
      Object.fromEntries(instruments.find((i) => i.slug === slug)!.tunings.map((t) => [t.slug, notation(t.strings)]));
    expect(tunings('bass')).toEqual({
      standard: 'G2 D2 A1 E1',
      'drop-d': 'G2 D2 A1 D1',
      'half-step-down': 'F#2 C#2 G#1 D#1',
      'full-step-down': 'F2 C2 G1 D1',
    });
    expect(tunings('bass-5-string')).toEqual({
      standard: 'G2 D2 A1 E1 B0',
      tenor: 'C3 G2 D2 A1 E1',
    });
  });
});
