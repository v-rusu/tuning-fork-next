/**
 * Notes from C0 to C8 and the numbers that follow from them by arithmetic.
 * Pure code: no browser API, no Astro, no locale data, so `tests/notes/` runs
 * it in Node.
 *
 * One definition: a note is its MIDI number (60 = C4, 69 = A4), and its
 * equal-tempered frequency is `a4 * 2 ** ((midi - 69) / 12)`. Everything else
 * (piano key, wavelength, octave neighbours, spellings) is derived from that,
 * never typed in. The note table in `src/lib/data/instruments.ts` only covers
 * B0 to A5; nothing here depends on it.
 *
 * The tone generator and the test-tone pages (`src/lib/tones/`) take the
 * pitch classes, A4, the frequency of a MIDI number, its octave and the speed
 * of sound from here too, for frequencies beyond C0 to C8, so every page
 * computes a note and a wavelength the same way.
 */

/** The seven letter names, in scale order from C. */
export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;
export type Letter = (typeof LETTERS)[number];

/** Semitones above C of each natural note. */
const LETTER_SEMITONES: Record<Letter, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** -1 flat, 0 natural, +1 sharp. Double accidentals are not used. */
export type Accidental = -1 | 0 | 1;

/** A way to write a pitch: letter, accidental and octave in scientific pitch notation. */
export interface Spelling {
  letter: Letter;
  accidental: Accidental;
  octave: number;
}

/** The twelve pitch classes as the site spells them: sharps only (`instruments.ts`, the tuner). */
export const PITCH_CLASSES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
export type PitchClass = (typeof PITCH_CLASSES)[number];

/** MIDI number of C0 and of C8, the range this module covers. */
export const MIN_MIDI = 12;
export const MAX_MIDI = 108;

/** MIDI number of A4, the reference note. */
export const A4_MIDI = 69;

/** The standard reference pitch, A4 = 440 Hz. */
export const STANDARD_A4 = 440;

/**
 * Speed of sound in dry air at 20 °C, in metres per second: the one value
 * every wavelength on the site comes from, on the note pages and the
 * test-tone pages. HyperPhysics (Georgia State University), "Sound Speed in
 * Gases": "For the specific example of dry air at 20°C, the speed of sound in
 * air is 343 m/s". Both kinds of page list that page among their sources
 * (`SPEED_OF_SOUND_SOURCES` in `facts.ts`, `wavelengthSource` in
 * `src/lib/data/testTones.ts`).
 */
export const SPEED_OF_SOUND_20C = 343;

/** First and last key of a standard 88-key piano, as MIDI numbers (A0 and C8). */
const PIANO_FIRST_MIDI = 21;
const PIANO_KEYS = 88;

/** A note from C0 to C8, spelled the site's way (sharps). */
export interface Note {
  /** MIDI note number: C4 = 60, A4 = 69. */
  midi: number;
  pitchClass: PitchClass;
  /** Octave in scientific pitch notation (C4 is middle C). */
  octave: number;
  /** `pitchClass` + `octave`, e.g. `C#4`. */
  name: string;
  spelling: Spelling;
}

/** Equal-tempered frequency in hertz of MIDI note `midi` (any whole number), with A4 at `a4` (440 Hz by default). */
export function midiFrequency(midi: number, a4: number = STANDARD_A4): number {
  return a4 * 2 ** ((midi - A4_MIDI) / 12);
}

/** Octave of MIDI note `midi` in scientific pitch notation: 60 (C4) and 71 (B4) are in octave 4. */
export const midiOctave = (midi: number) => Math.floor(midi / 12) - 1;

/** The MIDI number of a spelling: B#3 and C4 are both 60. */
export function spellingMidi(spelling: Spelling): number {
  return (spelling.octave + 1) * 12 + LETTER_SEMITONES[spelling.letter] + spelling.accidental;
}

/** The spelling's pitch class written with `#` or `b`: `C#`, `Db`, `Fb`, `B#`. */
export function spellingKey(spelling: Spelling): string {
  return spelling.letter + (spelling.accidental === 1 ? '#' : spelling.accidental === -1 ? 'b' : '');
}

/** The spelling in scientific pitch notation with ASCII accidentals: `Db4`, `B#3`. */
export function spellingName(spelling: Spelling): string {
  return `${spellingKey(spelling)}${spelling.octave}`;
}

/** The note with this MIDI number, or undefined outside C0 to C8 or for a non-integer. */
export function noteFromMidi(midi: number): Note | undefined {
  if (!Number.isInteger(midi) || midi < MIN_MIDI || midi > MAX_MIDI) return undefined;
  const pitchClass = PITCH_CLASSES[midi % 12];
  const octave = midiOctave(midi);
  const spelling: Spelling = {
    letter: pitchClass[0] as Letter,
    accidental: pitchClass.length > 1 ? 1 : 0,
    octave,
  };
  return { midi, pitchClass, octave, name: `${pitchClass}${octave}`, spelling };
}

const NAME_PATTERN = /^([A-G])([#b]?)(-?\d+)$/;

/**
 * Parses a spelling in scientific pitch notation: `E2`, `C#4`, `Db4`, `B#3`.
 * Returns undefined for anything else.
 */
export function parseSpelling(name: string): Spelling | undefined {
  const match = NAME_PATTERN.exec(name);
  if (!match) return undefined;
  const [, letter, accidental, octave] = match;
  return {
    letter: letter as Letter,
    accidental: accidental === '#' ? 1 : accidental === 'b' ? -1 : 0,
    octave: Number(octave),
  };
}

/** The note a name stands for (`C#4`, `Db4` and `C#4` give the same note), or undefined outside C0 to C8. */
export function noteFromName(name: string): Note | undefined {
  const spelling = parseSpelling(name);
  return spelling ? noteFromMidi(spellingMidi(spelling)) : undefined;
}

/** The note of an open string as `instruments.ts` writes it (`note: 'F#', octave: 3`); throws if it is not a note. */
export function noteFromString(string: { note: string; octave: number }): Note {
  const note = noteFromName(`${string.note}${string.octave}`);
  if (!note) throw new Error(`notes: "${string.note}${string.octave}" is not a note from C0 to C8`);
  return note;
}

/** Equal-tempered frequency in hertz, with A4 at `a4` (440 Hz by default). */
export function noteFrequency(note: Note, a4: number = STANDARD_A4): number {
  return midiFrequency(note.midi, a4);
}

/** Key number on a standard 88-key piano (A0 = 1, A4 = 49, C8 = 88), or null for a note the piano does not have. */
export function pianoKey(note: Note): number | null {
  const key = note.midi - PIANO_FIRST_MIDI + 1;
  return key >= 1 && key <= PIANO_KEYS ? key : null;
}

/** Wavelength in metres of a sound of `frequency` hertz in air at 20 °C. */
export function wavelength(frequency: number): number {
  return SPEED_OF_SOUND_20C / frequency;
}

/** The same pitch class one octave down, or undefined below C0. */
export const octaveBelow = (note: Note) => noteFromMidi(note.midi - 12);

/** The same pitch class one octave up, or undefined above C8. */
export const octaveAbove = (note: Note) => noteFromMidi(note.midi + 12);

/**
 * The other ways to write the note with at most one sharp or flat, lowest
 * letter first: Db4 for C#4, Fb4 for E4, B#3 for C4 (the octave number
 * follows the letter). D, G and A have none.
 */
export function enharmonicSpellings(note: Note): Spelling[] {
  const own = spellingName(note.spelling);
  const spellings: Spelling[] = [];
  for (let octave = note.octave - 1; octave <= note.octave + 1; octave++) {
    for (const letter of LETTERS) {
      for (const accidental of [-1, 0, 1] as Accidental[]) {
        const spelling = { letter, accidental, octave };
        if (spellingMidi(spelling) === note.midi && spellingName(spelling) !== own) spellings.push(spelling);
      }
    }
  }
  return spellings;
}

/** Every note from C0 to C8, low to high. */
export function allNotes(): Note[] {
  const notes: Note[] = [];
  for (let midi = MIN_MIDI; midi <= MAX_MIDI; midi++) notes.push(noteFromMidi(midi)!);
  return notes;
}
