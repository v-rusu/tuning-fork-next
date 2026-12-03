import { describe, expect, it } from 'vitest';
import { centsBetween, frequencyToNote, NOTE_NAMES, noteFrequency } from '../../src/lib/tuner/notes';
import { oldFrequencyToNote } from './reference/old-detector';

describe('notes', () => {
  // `cents + 0` turns the -0 that Math.round gives for a tiny negative deviation into 0.
  const read = (f: number) => {
    const { note, octave, cents } = frequencyToNote(f);
    return `${note}${octave} ${cents + 0}`;
  };

  it('names notes with sharps and scientific octave numbers', () => {
    expect(NOTE_NAMES).toEqual(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']);
    expect(read(440)).toBe('A4 0');
    expect(read(30.8677)).toBe('B0 0');
    expect(read(41.2034)).toBe('E1 0');
    expect(read(261.6256)).toBe('C4 0');
    expect(read(77.7817)).toBe('D#2 0');
  });

  it('gives whole cents from -50 to +50', () => {
    expect(frequencyToNote(440 * 2 ** (5 / 1200)).cents).toBe(5);
    expect(frequencyToNote(440 * 2 ** (-5.4 / 1200)).cents).toBe(-5);
    expect(read(440 * 2 ** (49 / 1200))).toBe('A4 49');
    expect(read(440 * 2 ** (51 / 1200))).toBe('A#4 -49');
  });

  it('converts exactly as the old hook did, so the display (in tune within 5 cents) is unchanged', () => {
    for (let f = 27; f < 1400; f *= 1.0007) {
      expect(frequencyToNote(f), `${f} Hz`).toEqual(oldFrequencyToNote(f));
    }
  });

  it('computes equal-tempered frequencies from A4 = 440 Hz', () => {
    expect(noteFrequency('A', 4)).toBe(440);
    expect(noteFrequency('B', 0)).toBeCloseTo(30.8677, 4);
    expect(noteFrequency('E', 1)).toBeCloseTo(41.2034, 4);
    expect(noteFrequency('A', 1)).toBeCloseTo(55, 10);
    expect(noteFrequency('C', 4)).toBeCloseTo(261.6256, 4);
    expect(noteFrequency('A', 4, 442)).toBe(442);
    expect(() => noteFrequency('H', 2)).toThrow();
    expect(centsBetween(880, 440)).toBe(1200);
    expect(centsBetween(440 * 2 ** (-30 / 1200), 440)).toBeCloseTo(-30, 10);
  });
});
