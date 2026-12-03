/**
 * How each language writes the octave of a note. Pure code: the pitch-class
 * names themselves (`Do`, `Fis`, `H`) are passed in by the caller, which reads
 * them from the locale files at build time (`seo.noteNames`).
 *
 * - English uses scientific pitch notation: C4 is middle C, A4 is 440 Hz.
 * - Spanish uses two octave indexes: the scientific one (La4 = 440 Hz, as in
 *   English) and the Franco-Belgian one (La3).
 * - French uses the Franco-Belgian index: the 440 Hz A is la3, middle C do3.
 * - German writes the octave into the name (Helmholtz): großes E (E), kleines
 *   h (h), eingestrichenes a (a′).
 *
 * The sources for each convention are listed in `facts.ts`.
 */

/**
 * Franco-Belgian octave number of a note in scientific octave `octave`: one
 * less from octave 2 up (A4 = la3, C4 = do3, E2 = mi1). Below octave 2 the
 * sources disagree (French Wikipedia numbers an octave 0 and calls the lowest
 * piano key la-1; Spanish Wikipedia says the system has no octave 0 and calls
 * it la-2), so this returns null there and callers show the scientific name.
 */
export function francoBelgianOctave(octave: number): number | null {
  return octave >= 2 ? octave - 1 : null;
}

/** German octave names from the Subkontra octave (scientific 0) to the fünfgestrichene (8), spoken form. */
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

function checkGermanOctave(octave: number) {
  if (!Number.isInteger(octave) || octave < 0 || octave > 8) {
    throw new Error(`notes: no German octave name for scientific octave ${octave}`);
  }
}

/**
 * Helmholtz name as German writes it, from the German pitch-class name
 * (`E`, `Fis`, `H`, `B`): capital letters up to the große Oktave (‚‚C, ‚C, C),
 * small letters from the kleine Oktave up, with one stroke per octave above it
 * (c, c′, c′′). Scientific octaves 0 to 8.
 */
export function helmholtzName(germanName: string, octave: number): string {
  checkGermanOctave(octave);
  if (octave <= 2) return '‚'.repeat(2 - octave) + capitalise(germanName.toLowerCase());
  return germanName.toLowerCase() + '′'.repeat(octave - 3);
}

/**
 * The spoken German name: the octave's name before the note (großes e for E,
 * eingestrichenes a for a′); Kontra-E and Subkontra-C for the two lowest
 * octaves. Scientific octaves 0 to 8.
 */
export function germanSpokenName(germanName: string, octave: number): string {
  checkGermanOctave(octave);
  if (octave === 0) return `Subkontra-${capitalise(germanName.toLowerCase())}`;
  if (octave === 1) return `Kontra-${capitalise(germanName.toLowerCase())}`;
  return `${GERMAN_OCTAVE_ADJECTIVES[octave]} ${germanName.toLowerCase()}`;
}
