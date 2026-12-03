/**
 * URL slugs of the note pages, `/notes/{slug}/`: lower case, the letter then
 * the octave for a natural note (`e2`, `c4`), and `-sharp-` between them for a
 * sharp (`c-sharp-4`), since `#` cannot go in a path. Notes are spelled with
 * sharps on this site, so a flat or any other spelling has no slug, and every
 * note from C0 to C8 has exactly one.
 */
import { noteFromMidi, PITCH_CLASSES, type Note, type PitchClass } from './pitch';

/** The slug of a note: `e2`, `c4`, `c-sharp-4`. */
export function noteSlug(note: Note): string {
  const letter = note.pitchClass[0].toLowerCase();
  return note.pitchClass.length > 1 ? `${letter}-sharp-${note.octave}` : `${letter}${note.octave}`;
}

const SLUG_PATTERN = /^([a-g])(?:(\d)|-sharp-(\d))$/;

/** The note of a slug, or undefined if the string is not exactly the slug of a note from C0 to C8. */
export function noteFromSlug(slug: string): Note | undefined {
  const match = SLUG_PATTERN.exec(slug);
  if (!match) return undefined;
  const [, letter, naturalOctave, sharpOctave] = match;
  const pitchClass = (letter.toUpperCase() + (sharpOctave === undefined ? '' : '#')) as PitchClass;
  const index = PITCH_CLASSES.indexOf(pitchClass);
  if (index < 0) return undefined; // e-sharp, b-sharp
  const octave = Number(naturalOctave ?? sharpOctave);
  return noteFromMidi((octave + 1) * 12 + index);
}
