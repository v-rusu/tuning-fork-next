import { describe, expect, it } from 'vitest';
import { midiFrequency, nearestNote, PITCH_CLASSES, wholeCents } from '../../src/lib/tones/pitch';

/** "A4 +0.0": note, octave and cents to one decimal. */
const read = (frequency: number) => {
  const { pitchClass, octave, cents } = nearestNote(frequency);
  const rounded = Math.round(cents * 10) / 10 + 0;
  return `${pitchClass}${octave} ${rounded >= 0 ? '+' : ''}${rounded.toFixed(1)}`;
};

/** `cents` away from A4, as a frequency. */
const fromA4 = (cents: number) => 440 * 2 ** (cents / 1200);

describe('nearestNote', () => {
  it('gives exact notes 0 cents, from the reference and other octaves', () => {
    expect(nearestNote(440)).toEqual({ pitchClass: 'A', index: 9, octave: 4, midi: 69, noteFrequency: 440, cents: 0 });
    expect(read(220)).toBe('A3 +0.0');
    expect(read(880)).toBe('A5 +0.0');
    expect(read(27.5)).toBe('A0 +0.0');
    expect(read(14080)).toBe('A9 +0.0');
    // Every semitone from C0 to B9: the right name, the right octave, exactly 0 cents.
    for (let midi = 12; midi <= 131; midi++) {
      const note = nearestNote(midiFrequency(midi));
      expect(note.midi, `MIDI ${midi}`).toBe(midi);
      expect(note.pitchClass).toBe(PITCH_CLASSES[midi % 12]);
      expect(note.octave).toBe(Math.floor(midi / 12) - 1);
      expect(note.cents).toBe(0);
    }
  });

  it('names notes with sharps and scientific octave numbers (C4 is middle C)', () => {
    expect(read(261.6256)).toBe('C4 +0.0');
    expect(read(277.1826)).toBe('C#4 +0.0');
    expect(read(493.8833)).toBe('B4 +0.0');
    expect(read(523.2511)).toBe('C5 +0.0');
    expect(read(30.8677)).toBe('B0 +0.0');
  });

  it('gives the offset in cents above and below the note', () => {
    expect(read(fromA4(5))).toBe('A4 +5.0');
    expect(read(fromA4(-5))).toBe('A4 -5.0');
    expect(read(fromA4(49.9))).toBe('A4 +49.9');
    expect(read(fromA4(-49.9))).toBe('A4 -49.9');
    expect(read(fromA4(50.1))).toBe('A#4 -49.9');
    expect(read(fromA4(-50.1))).toBe('G#4 +49.9');
    expect(read(fromA4(1200 + 30))).toBe('A5 +30.0');
  });

  it('sends a quarter-tone (exactly 50 cents between two notes) to the lower note, +50 cents', () => {
    expect(read(fromA4(50))).toBe('A4 +50.0');
    expect(read(fromA4(-50))).toBe('G#4 +50.0');
    expect(nearestNote(fromA4(50)).cents).toBe(50);
    // Quarter-tones across the whole range, including the octave boundary B-C.
    for (let midi = 12; midi <= 134; midi++) {
      const note = nearestNote(midiFrequency(midi + 0.5));
      expect(note.midi, `MIDI ${midi}.5`).toBe(midi);
      expect(note.cents).toBe(50);
    }
    expect(read(midiFrequency(71.5))).toBe('B4 +50.0');
  });

  it('keeps every offset within (-50, +50]', () => {
    for (let f = 20; f <= 20000; f *= 1.0013) {
      const { cents, noteFrequency } = nearestNote(f);
      expect(cents, `${f} Hz`).toBeGreaterThan(-50);
      expect(cents, `${f} Hz`).toBeLessThanOrEqual(50);
      expect(1200 * Math.log2(f / noteFrequency)).toBeCloseTo(cents, 6);
    }
  });

  it('reads the ends of the generator range: 20 Hz and 20,000 Hz', () => {
    expect(read(20)).toBe('D#0 +48.7');
    expect(nearestNote(20).noteFrequency).toBeCloseTo(19.4454, 4);
    expect(read(20000)).toBe('D#10 +7.6');
    expect(nearestNote(20000).noteFrequency).toBeCloseTo(19912.13, 2);
  });

  it('reads the nine test tones', () => {
    expect(read(50)).toBe('G1 +35.0');
    expect(read(60)).toBe('B1 -49.4');
    expect(read(100)).toBe('G2 +35.0');
    expect(read(528)).toBe('C5 +15.6');
    expect(read(1000)).toBe('B5 +21.3');
    expect(read(4000)).toBe('B7 +21.3');
    expect(read(10000)).toBe('D#9 +7.6');
    expect(read(15000)).toBe('A#9 +9.6');
  });

  it('refuses a frequency that is not a positive number', () => {
    expect(() => nearestNote(0)).toThrow(RangeError);
    expect(() => nearestNote(-440)).toThrow(RangeError);
    expect(() => nearestNote(Number.NaN)).toThrow(RangeError);
    expect(() => nearestNote(Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });
});

describe('wholeCents', () => {
  it('rounds half away from zero and never gives -0', () => {
    expect(wholeCents(21.3)).toBe(21);
    expect(wholeCents(15.64)).toBe(16);
    expect(wholeCents(-49.36)).toBe(-49);
    expect(wholeCents(49.5)).toBe(50);
    expect(wholeCents(-49.5)).toBe(-50);
    expect(Object.is(wholeCents(-0.4), 0)).toBe(true);
    expect(Object.is(wholeCents(0), 0)).toBe(true);
  });
});
