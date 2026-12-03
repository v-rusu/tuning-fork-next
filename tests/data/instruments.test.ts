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

  describe('guitar tunings derived from another tuning', () => {
    const guitar = instruments.find((i) => i.id === 'guitar')!;
    const tuning = (id: string) => {
      const found = guitar.tunings.find((t) => t.id === id);
      if (!found) throw new Error(`no guitar tuning "${id}"`);
      return found;
    };
    const keys = (id: string) => tuning(id).strings.map((s) => `${s.note}${s.octave}`);
    // The table lists every semitone in order (checked above), so moving n
    // places in its keys is moving n semitones.
    const table = Object.keys(NOTE_FREQUENCIES);
    const shift = (key: string, semitones: number) => {
      const index = table.indexOf(key);
      expect(index, key).toBeGreaterThanOrEqual(0);
      const shifted = table[index + semitones];
      expect(shifted, `${key} ${semitones > 0 ? '+' : ''}${semitones}`).toBeDefined();
      return shifted;
    };
    /** `semitones[i]` is the shift of string i + 1 (string 1 = highest). */
    const derive = (from: string, semitones: number[]) => keys(from).map((key, i) => shift(key, semitones[i]));
    const every = (n: number) => Array(6).fill(n);

    // id: the tuning it derives from, the shift of strings 1 to 6, and the
    // notes of strings 6 to 1 as written in the bead's table.
    const derived: Record<string, { from: string; semitones: number[]; notes: string }> = {
      dropCSharp: { from: 'dropD', semitones: every(-1), notes: 'C#2 G#2 C#3 F#3 A#3 D#4' },
      cSharpStandard: { from: 'standard', semitones: every(-3), notes: 'C#2 F#2 B2 E3 G#3 C#4' },
      dropB: { from: 'cSharpStandard', semitones: [0, 0, 0, 0, 0, -2], notes: 'B1 F#2 B2 E3 G#3 C#4' },
      doubleDropD: { from: 'dropD', semitones: [-2, 0, 0, 0, 0, 0], notes: 'D2 A2 D3 G3 B3 D4' },
    };

    for (const [id, { from, semitones, notes }] of Object.entries(derived)) {
      it(`${id} is ${from} shifted by ${semitones.join(' ')} semitones (strings 1 to 6)`, () => {
        expect(keys(id)).toEqual(derive(from, semitones));
        // The frequency of each string is the table's, not a typed number.
        tuning(id).strings.forEach((s, i) => expect(s.frequency, `string ${i + 1}`).toBe(NOTE_FREQUENCIES[keys(id)[i]]));
      });

      it(`${id} lists string 1 (highest) first: strings 6 to 1 are ${notes}`, () => {
        expect(tuning(id).strings).toHaveLength(6);
        expect([...keys(id)].reverse().join(' ')).toBe(notes);
        for (const key of keys(id)) expect(NOTE_FREQUENCIES[key], key).toBeDefined();
        const frequencies = tuning(id).strings.map((s) => s.frequency);
        expect(frequencies).toEqual([...frequencies].sort((a, b) => b - a));
      });
    }

    it('the base tunings are the ones the relations name', () => {
      expect(keys('standard').join(' ')).toBe('E4 B3 G3 D3 A2 E2');
      expect(keys('dropD').join(' ')).toBe('E4 B3 G3 D3 A2 D2');
    });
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
