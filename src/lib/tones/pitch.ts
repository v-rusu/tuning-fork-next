// The nearest equal-tempered note to a frequency, and the offset in cents.
// Pure functions: no browser API, so the tests run them in Node.
//
// One definition for every note and cents figure on the tone generator and
// the test-tone pages: twelve-tone equal temperament, A4 = 440 Hz, 100 cents
// to the semitone. The pitch classes, A4, the frequency of a MIDI number and
// its octave come from `src/lib/notes/pitch.ts`, which the note pages use, so
// both kinds of page compute a note the same way. A note is identified here
// by its MIDI number and scientific octave; how each language writes it
// (`La4 (A4)`, `La3 (A4)`, `a′ (A4)`) is `writtenNote` in
// `src/lib/notes/naming.ts`.
import { A4_MIDI, midiFrequency, midiOctave, PITCH_CLASSES, STANDARD_A4, type PitchClass } from '../notes/pitch';

export { midiFrequency, PITCH_CLASSES, type PitchClass };

export interface NearestNote {
  /** Letter name with a sharp where needed, as in `PITCH_CLASSES`. */
  pitchClass: PitchClass;
  /** Position in `PITCH_CLASSES`: 0 is C, 11 is B. */
  index: number;
  /** Octave number in scientific pitch notation: A4 is 440 Hz, C4 is middle C. Pages write it per language with `writtenNote`. */
  octave: number;
  /** MIDI note number: A4 is 69. */
  midi: number;
  /** Equal-tempered frequency of that note, in Hz. */
  noteFrequency: number;
  /**
   * Offset of the frequency from that note, in cents, unrounded:
   * more than -50 and at most +50. A frequency exactly halfway between two
   * notes (a quarter-tone) is given as the lower note, +50 cents.
   */
  cents: number;
}

/**
 * Semitones from A4 are rounded to this grid before the note is chosen, so
 * that the rounding noise of `Math.log2` (about 1e-15) cannot move an exact
 * note off 0 cents or a quarter-tone off 50 cents.
 */
const SEMITONE_GRID = 1e9;

/** Exact interval from A4 to `frequency`, in semitones (negative below A4). */
export function semitonesFromA4(frequency: number): number {
  return 12 * Math.log2(frequency / STANDARD_A4);
}

/** The nearest equal-tempered note to `frequency` (in Hz, above 0) and how far off it is. */
export function nearestNote(frequency: number): NearestNote {
  if (!Number.isFinite(frequency) || frequency <= 0) {
    throw new RangeError(`nearestNote: the frequency must be a positive number, not ${frequency}`);
  }
  const semitones = Math.round(semitonesFromA4(frequency) * SEMITONE_GRID) / SEMITONE_GRID;
  // ceil(x - 0.5) rounds to the nearest integer and sends a tie (x.5) down.
  const fromA4 = Math.ceil(semitones - 0.5);
  const midi = A4_MIDI + fromA4;
  const index = ((midi % 12) + 12) % 12;
  return {
    pitchClass: PITCH_CLASSES[index],
    index,
    octave: midiOctave(midi),
    midi,
    noteFrequency: midiFrequency(midi),
    cents: (semitones - fromA4) * 100,
  };
}

/** Cents rounded to a whole number for display, half away from zero, never -0. */
export function wholeCents(cents: number): number {
  const rounded = Math.sign(cents) * Math.round(Math.abs(cents));
  return rounded === 0 ? 0 : rounded;
}
