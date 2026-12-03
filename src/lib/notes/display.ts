/**
 * What a note page shows, where that is a rule rather than a number: pure
 * code, tested in `tests/notes/display.test.ts`.
 */
import { A4_MIDI, enharmonicSpellings, STANDARD_A4, type Note, type Spelling } from './pitch';

/**
 * The enharmonic spellings a note page lists: those of a note written with an
 * accidental (Db4 for C#4). A natural note shows none: E is not looked up as
 * F flat, nor C as B sharp.
 */
export const shownEnharmonics = (note: Note): Spelling[] =>
  note.spelling.accidental === 0 ? [] : enharmonicSpellings(note);

/**
 * Whether the page is A4's own: there the reference-pitch table would only
 * repeat each reference pitch, so the page links to the tuning-fork pages
 * instead.
 */
export const isReferenceNote = (note: Note) => note.midi === A4_MIDI;

/**
 * The tuning-fork pitches in the order the A4 page lists them: the standard
 * (440 Hz) first, then the others from low to high. Pass the site's list,
 * `referenceFrequencies` from `src/lib/data/frequencies.ts`, so that a pitch
 * added there appears on the page without a change here.
 */
export function tuningForkOrder<T extends { frequency: number }>(pitches: readonly T[]): T[] {
  return [...pitches].sort(
    (a, b) => Number(b.frequency === STANDARD_A4) - Number(a.frequency === STANDARD_A4) || a.frequency - b.frequency,
  );
}
