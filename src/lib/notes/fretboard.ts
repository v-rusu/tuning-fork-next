/**
 * Where a note is on the instruments of `src/lib/data/instruments.ts`: the
 * string and fret on fretted instruments, and which open strings of any
 * instrument and tuning are exactly the note.
 *
 * Strings are numbered as in `instruments.ts` and on the tuner pages: string
 * 1 is the first in the list (a guitar's high E4), whatever its pitch. Pitch
 * order is not assumed: re-entrant tunings (the ukulele's high G) have a
 * string higher than the one before it.
 */
import { instruments as allInstruments, type Instrument, type Tuning } from '../data/instruments';
import { noteFromString, type Note } from './pitch';

/** The highest fret looked at. */
export const MAX_FRET = 15;

/** Instruments with frets whose every string starts at the nut: positions are given for these. */
export const FRETTED_INSTRUMENTS = ['guitar', 'bass', 'bass5', 'ukulele', 'mandolin'] as const;

/**
 * Instruments left out of fret positions, and why. Their open strings are still
 * listed by `openStrings`.
 */
export const NO_FRET_POSITIONS: Record<string, string> = {
  banjo: 'the short 5th string starts at the 5th fret, so its fret numbers differ from the other strings',
  violin: 'no frets',
};

export interface FretPosition {
  /** 1 = the first string in `instruments.ts`. */
  string: number;
  /** 0 = the open string. */
  fret: number;
  /** The open string's note. */
  open: Note;
}

/** Every string and fret, from 0 to `maxFret`, where `note` sounds on `tuning`, string 1 first. */
export function fretPositions(note: Note, tuning: Tuning, maxFret: number = MAX_FRET): FretPosition[] {
  const positions: FretPosition[] = [];
  tuning.strings.forEach((string, index) => {
    const open = noteFromString(string);
    const fret = note.midi - open.midi;
    if (fret >= 0 && fret <= maxFret) positions.push({ string: index + 1, fret, open });
  });
  return positions;
}

export interface TuningPositions {
  instrument: Instrument;
  tuning: Tuning;
  positions: FretPosition[];
}

const isFretted = (instrument: Instrument) => (FRETTED_INSTRUMENTS as readonly string[]).includes(instrument.id);

/** Positions on every tuning of every fretted instrument (not the banjo or the violin), in data order. */
export function fretboard(note: Note, instruments: Instrument[] = allInstruments): TuningPositions[] {
  return instruments
    .filter(isFretted)
    .flatMap((instrument) =>
      instrument.tunings.map((tuning) => ({ instrument, tuning, positions: fretPositions(note, tuning) })),
    );
}

export interface OpenString {
  instrument: Instrument;
  tuning: Tuning;
  /** 1 = the first string in `instruments.ts`. */
  string: number;
}

/** Every open string, of any instrument and tuning, that is exactly `note` (same octave), in data order. */
export function openStrings(note: Note, instruments: Instrument[] = allInstruments): OpenString[] {
  return instruments.flatMap((instrument) =>
    instrument.tunings.flatMap((tuning) =>
      tuning.strings.flatMap((string, index) =>
        noteFromString(string).midi === note.midi ? [{ instrument, tuning, string: index + 1 }] : [],
      ),
    ),
  );
}

/** The English path of a tuning's tuner page (pass it to `getLocalizedPath`). */
export const tunerPagePath = (instrument: Instrument, tuning: Tuning) =>
  `/tools/tuner/${instrument.slug}/${tuning.slug}`;

/** An instrument's tuning by ids, or throws: for the tunings a page always shows. */
export function findTuning(
  instrumentId: string,
  tuningId: string,
  instruments: Instrument[] = allInstruments,
): { instrument: Instrument; tuning: Tuning } {
  const instrument = instruments.find((candidate) => candidate.id === instrumentId);
  const tuning = instrument?.tunings.find((candidate) => candidate.id === tuningId);
  if (!instrument || !tuning) throw new Error(`notes: no tuning "${tuningId}" for instrument "${instrumentId}"`);
  return { instrument, tuning };
}
