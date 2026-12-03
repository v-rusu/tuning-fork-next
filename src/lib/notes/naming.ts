/**
 * How each language writes a note, on every page that names one: the note
 * pages (C0 to C8), the tone generator and the test-tone pages (20 to
 * 20,000 Hz, whose nearest notes run from D#0 to D#10). This module covers
 * scientific octaves 0 to 10, C0 (16.35 Hz) to B10, and throws outside them.
 * Pure code: the pitch-class names themselves (`Do`, `Fis`, `H`) are passed
 * in by the caller, which reads them from the locale files at build time
 * (`seo.noteNames`); the generator island gets them as props.
 *
 * - English uses scientific pitch notation: C4 is middle C, A4 is 440 Hz.
 * - Spanish uses two octave indexes: the scientific one (La4 = 440 Hz, as in
 *   English), which the site names notes with, and the Franco-Belgian one
 *   (La3), which the note pages give beside it.
 * - French uses the Franco-Belgian index: the 440 Hz A is la3, middle C do3.
 *   It has no agreed number below scientific octave 2, so a note there is
 *   written without one (`Si`), next to its scientific name (`B1`).
 * - German writes the octave into the name (Helmholtz): großes E (E), kleines
 *   h (h), eingestrichenes a (a′).
 *
 * The sources for each convention are listed in `facts.ts`.
 */
import type { Locale } from '@/i18n/utils';
import { midiOctave, PITCH_CLASSES } from './pitch';

/** Lowest and highest scientific octave this module names: C0 to B10. */
export const MIN_NAMED_OCTAVE = 0;
export const MAX_NAMED_OCTAVE = 10;

function checkOctave(octave: number) {
  if (!Number.isInteger(octave) || octave < MIN_NAMED_OCTAVE || octave > MAX_NAMED_OCTAVE) {
    throw new Error(
      `notes: no name for scientific octave ${octave}; names cover octaves ${MIN_NAMED_OCTAVE} to ${MAX_NAMED_OCTAVE}`,
    );
  }
}

/**
 * Franco-Belgian octave number of a note in scientific octave `octave`: one
 * less from octave 2 up (A4 = la3, C4 = do3, E2 = mi1, B7 = si6). Below
 * octave 2 the sources disagree (French Wikipedia numbers an octave 0 and
 * calls the lowest piano key la-1; Spanish Wikipedia says the system has no
 * octave 0 and calls it la-2), so this returns null there and callers show
 * the name without a number, beside the scientific name.
 */
export function francoBelgianOctave(octave: number): number | null {
  return octave >= 2 ? octave - 1 : null;
}

/** German octave names from the große Oktave (scientific 2) to the fünfgestrichene (8), spoken form. */
const GERMAN_OCTAVE_ADJECTIVES: Record<number, string> = {
  2: 'großes',
  3: 'kleines',
  4: 'eingestrichenes',
  5: 'zweigestrichenes',
  6: 'dreigestrichenes',
  7: 'viergestrichenes',
  8: 'fünfgestrichenes',
};

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * Helmholtz name as German writes it, from the German pitch-class name
 * (`E`, `Fis`, `H`, `B`): capital letters up to the große Oktave (‚‚C, ‚C, C),
 * small letters from the kleine Oktave up, with one stroke per octave above it
 * (c, c′, c′′, and so on to c′′′′′′′ in scientific octave 10).
 */
export function helmholtzName(germanName: string, octave: number): string {
  checkOctave(octave);
  if (octave <= 2) return '‚'.repeat(2 - octave) + capitalise(germanName.toLowerCase());
  return germanName.toLowerCase() + '′'.repeat(octave - 3);
}

/**
 * The spoken German name: the octave's name before the note (großes e for E,
 * eingestrichenes a for a′); Kontra-E and Subkontra-C for the two lowest
 * octaves. Scientific octaves 0 to 8, the range of the note pages, which are
 * the only ones to show it.
 */
export function germanSpokenName(germanName: string, octave: number): string {
  if (!Number.isInteger(octave) || octave < 0 || octave > 8) {
    throw new Error(`notes: no spoken German octave name for scientific octave ${octave}`);
  }
  if (octave === 0) return `Subkontra-${capitalise(germanName.toLowerCase())}`;
  if (octave === 1) return `Kontra-${capitalise(germanName.toLowerCase())}`;
  return `${GERMAN_OCTAVE_ADJECTIVES[octave]} ${germanName.toLowerCase()}`;
}

/**
 * The note as the language writes it, from the pitch class in that language
 * (`La`, `Fis`, `H`; in English the letters with `#` or `b`): en scientific
 * (`A4`, `Fb4`); es scientific index (`La4`); fr Franco-Belgian (`La3`, and
 * `Si` alone below scientific octave 2); de Helmholtz (`a′`).
 */
export function localNoteName(locale: Locale, pitchClass: string, octave: number): string {
  checkOctave(octave);
  switch (locale) {
    case 'en':
    case 'es':
      return `${pitchClass}${octave}`;
    case 'fr': {
      const number = francoBelgianOctave(octave);
      return number === null ? pitchClass : `${pitchClass}${number}`;
    }
    case 'de':
      return helmholtzName(pitchClass, octave);
  }
}

/** A name in running text: Spanish and French write note names in lower case in a sentence (el la4, le la3). */
export const nameInText = (locale: Locale, name: string) =>
  locale === 'es' || locale === 'fr' ? name.toLocaleLowerCase(locale) : name;

/**
 * How the tone pages write a note: the language's name, then the scientific
 * name in brackets (`La4 (A4)`, `La3 (A4)`, `Si (B1)`, `a′ (A4)`); English,
 * whose name is the scientific one, writes it once (`A4`).
 */
export interface WrittenNote {
  /** The language's name: `A4`, `La4`, `La3`, `Si`, `a′`. */
  name: string;
  /** Scientific pitch notation: `A4`. */
  scientific: string;
  /** The name in running text: `la4`, `la3` (en and de as `name`). */
  nameInText: string;
  /** Name and scientific name, as a label writes it: `La4 (A4)`; en `A4`. */
  label: string;
  /** The same in running text: `la4 (A4)`, `la3 (A4)`. */
  labelInText: string;
}

const withScientific = (name: string, scientific: string) => (name === scientific ? name : `${name} (${scientific})`);

/**
 * The note with MIDI number `midi`, spelled with sharps, as `locale` writes
 * it. `pitchClassNames` are the language's twelve pitch-class names from C
 * (`seo.noteNames` for C, C#, D, ... B; in English the letters). Throws
 * outside C0 to B10 or without twelve names.
 */
export function writtenNote(locale: Locale, pitchClassNames: readonly string[], midi: number): WrittenNote {
  if (pitchClassNames.length !== PITCH_CLASSES.length) {
    throw new Error(`notes: ${locale} needs ${PITCH_CLASSES.length} pitch-class names, not ${pitchClassNames.length}`);
  }
  if (!Number.isInteger(midi)) throw new Error(`notes: MIDI number ${midi} is not a whole number`);
  const index = ((midi % 12) + 12) % 12;
  const octave = midiOctave(midi);
  const name = localNoteName(locale, pitchClassNames[index], octave);
  const scientific = `${PITCH_CLASSES[index]}${octave}`;
  const inText = nameInText(locale, name);
  return {
    name,
    scientific,
    nameInText: inText,
    label: withScientific(name, scientific),
    labelInText: withScientific(inText, scientific),
  };
}
