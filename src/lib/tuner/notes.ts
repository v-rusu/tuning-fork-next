// Note names and the frequency-to-note conversion used by the tuner.
// Pure functions: no browser API, so the tests run them in Node.

/** Sharps only; octave numbers in scientific pitch notation (A4 = 440 Hz). */
export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export interface NoteReading {
  note: string;
  octave: number;
  /** Deviation from the nearest note, rounded to a whole cent (-50 to +50). */
  cents: number;
}

/** The nearest equal-tempered note to `frequency`, and how far off it is. */
export function frequencyToNote(frequency: number, referenceA4: number = 440): NoteReading {
  // Calculate semitones from A4
  const semitonesFromA4 = 12 * Math.log2(frequency / referenceA4);
  const roundedSemitones = Math.round(semitonesFromA4);

  // Calculate cents (deviation from nearest note)
  const cents = Math.round((semitonesFromA4 - roundedSemitones) * 100);

  // A4 is the 9th note (index 9) in octave 4
  const noteIndex = (roundedSemitones + 9 + 120) % 12;
  const octave = 4 + Math.floor((roundedSemitones + 9) / 12);

  return {
    note: NOTE_NAMES[noteIndex],
    octave,
    cents,
  };
}

/** Equal-tempered frequency of a note, e.g. `noteFrequency('E', 1)` is 41.2034 Hz. */
export function noteFrequency(note: string, octave: number, referenceA4: number = 440): number {
  const index = NOTE_NAMES.indexOf(note);
  if (index < 0) throw new Error(`noteFrequency: unknown note name "${note}"`);
  const semitonesFromA4 = index - 9 + (octave - 4) * 12;
  return referenceA4 * 2 ** (semitonesFromA4 / 12);
}

/** Exact (unrounded) interval from `reference` to `frequency`, in cents. */
export function centsBetween(frequency: number, reference: number): number {
  return 1200 * Math.log2(frequency / reference);
}
