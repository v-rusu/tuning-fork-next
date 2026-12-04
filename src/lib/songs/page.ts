/**
 * What the song pages (`/songs/<slug>/`) and the song index (`/songs/`) show,
 * decided from the catalogue: which of the three lead sentences a song page
 * opens with, the band's other songs in each of the song's tunings, the
 * order of the index, and a tuning's notes as the tuner box draws them.
 *
 * Every rule here is about the parts the page lists and nothing else: the
 * lead says which tuning or tunings those parts are in, never which one is
 * the song's "main" tuning, and claims nothing about parts that are not
 * listed.
 *
 * Pure code with relative imports only, so the tests load it directly.
 */
import { tuningKey, type Artist, type TuningRef } from '../data/artistModel';
import type { Band, Song, SongPart } from './catalogue';
import { songTunings, type SongTuning } from './tunings';

/**
 * The case of a song page's lead sentence:
 * - `onePart`: the song has one part;
 * - `oneTuning`: several parts, all in one tuning; `artists` are the
 *   guitarists of those parts, each once, in the song's order (two parts of
 *   one guitarist, a studio and a live recording, name the guitarist once);
 * - `tunings`: the parts are in two or more tunings, in the order of the
 *   first part in each.
 */
export type SongLead =
  | { kind: 'onePart'; part: SongPart; tuning: SongTuning }
  | { kind: 'oneTuning'; tuning: SongTuning; artists: Artist[] }
  | { kind: 'tunings'; tunings: SongTuning[] };

export function songLead(song: Song): SongLead {
  const tunings = songTunings(song);
  if (song.parts.length === 1) return { kind: 'onePart', part: song.parts[0], tuning: tunings[0] };
  if (tunings.length === 1) return { kind: 'oneTuning', tuning: tunings[0], artists: partArtists(song.parts) };
  return { kind: 'tunings', tunings };
}

/**
 * The source numbers of several parts together (a lead sentence, a tuning
 * box): every number any of them cites in `cites` (`pageSources`), ascending,
 * each once. Throws for a part that `cites` does not have.
 */
export function citedNumbers(cites: Map<SongPart, number[]>, parts: SongPart[]): number[] {
  const numbers = parts.flatMap((part) => {
    const own = cites.get(part);
    if (!own) throw new Error(`songs: ${part.artist.file} "${part.song.title}" is not a part of this page's sources`);
    return own;
  });
  return [...new Set(numbers)].sort((a, b) => a - b);
}

/** The guitarists of these parts, each once, in the order of their first part. */
export function partArtists(parts: SongPart[]): Artist[] {
  return [...new Set(parts.map((part) => part.artist))];
}

export interface SameTuningSongs {
  /** One of the song's tunings, as `songTunings` gives it. */
  tuning: SongTuning;
  /** The band's other songs with at least one part in this tuning, in the band's order (by title). */
  songs: Song[];
}

/**
 * For each of the song's tunings, in the song's order, the band's other
 * songs that have a part in it. A tuning that no other song of the band has
 * is left out, so the list is empty when there is nothing to show.
 */
export function sameTuningSongs(song: Song, band: Band): SameTuningSongs[] {
  if (band.name !== song.band) throw new Error(`songs: "${song.title}" is a song of ${song.band}, not of ${band.name}`);
  return songTunings(song)
    .map((tuning) => {
      const key = tuningKey(tuning.ref);
      const songs = band.songs.filter(
        (other) => other !== song && other.parts.some((part) => tuningKey(part.song.ref) === key),
      );
      return { tuning, songs };
    })
    .filter((entry) => entry.songs.length > 0);
}

export interface IndexSong {
  song: Song;
  /** The song's distinct tunings, in the order of the first part in each. */
  tunings: TuningRef[];
}

export interface IndexBand {
  band: Band;
  songs: IndexSong[];
}

const byEnglish = (a: string, b: string) => a.localeCompare(b, 'en');

/**
 * The song index: every song of these bands, grouped by band, bands by name
 * and each band's songs by title (English collation, the same in every
 * language), each with its tunings.
 */
export function songIndex(bands: Band[]): IndexBand[] {
  return [...bands]
    .sort((a, b) => byEnglish(a.name, b.name))
    .map((band) => ({
      band,
      songs: [...band.songs]
        .sort((a, b) => byEnglish(a.title, b.title))
        .map((song) => ({ song, tunings: songTunings(song).map((tuning) => tuning.ref) })),
    }));
}

/** One string of the tuner box: the note's letter (with `#` or `b`) and its octave, when known. */
export interface BoxString {
  note: string;
  octave?: string;
}

const NOTE = /^([A-G](?:#|b)?)(\d)?$/;

/**
 * A tuning's notes as the artist page's sidebar tuner box draws them: from
 * string 1 (the highest) to the lowest string, the order in which the tuner
 * numbers its strings. A site tuning gives them in that order already; a
 * described tuning lists its notes from the lowest string up, so they are
 * turned round.
 */
export function boxStrings(ref: TuningRef): BoxString[] {
  if (ref.kind === 'site') return ref.tuning.strings.map((string) => ({ note: string.note, octave: String(string.octave) }));
  return [...ref.notes].reverse().map((written) => {
    const match = NOTE.exec(written);
    if (!match) throw new Error(`songs: "${written}" in the tuning ${ref.label} is not a note`);
    return match[2] === undefined ? { note: match[1] } : { note: match[1], octave: match[2] };
  });
}
