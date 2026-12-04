/**
 * The tunings of a song and of a band, from the tunings of their parts. Two
 * parts are in the same tuning when their tunings have the same `tuningKey`.
 *
 * A band's tunings are ordered by how many of its songs have a part in each:
 * a count, not a claim that one tuning was the band's main one.
 *
 * Pure code with relative imports only, so the tests load it directly.
 */
import { tuningKey, type TuningRef } from '../data/artistModel';
import type { Band, Song, SongPart } from './catalogue';

export interface SongTuning {
  /** The tuning as the first part in it writes it. */
  ref: TuningRef;
  /** The song's parts in this tuning, in the song's order. */
  parts: SongPart[];
}

export interface BandTuningSong {
  song: Song;
  /** The song's parts in this tuning, in the song's order. */
  parts: SongPart[];
  /** True when every part of the song is in this tuning. */
  allParts: boolean;
}

export interface BandTuning {
  /** The tuning as the first part in it writes it. */
  ref: TuningRef;
  /** The band's songs with a part in this tuning, in the band's order (by title). */
  songs: BandTuningSong[];
}

/** A song's distinct tunings, in the order of the first part in each. */
export function songTunings(song: Song): SongTuning[] {
  const byKey = new Map<string, SongTuning>();
  for (const part of song.parts) {
    const key = tuningKey(part.song.ref);
    const tuning = byKey.get(key);
    if (tuning) tuning.parts.push(part);
    else byKey.set(key, { ref: part.song.ref, parts: [part] });
  }
  return [...byKey.values()];
}

/**
 * A band's distinct tunings over all parts of all its songs, each with the
 * songs that have a part in it. Most songs first; a tie keeps the order in
 * which the tunings first appear, going through the band's songs in order
 * and each song's parts in order.
 */
export function bandTunings(band: Band): BandTuning[] {
  const byKey = new Map<string, BandTuning>();
  for (const song of band.songs) {
    for (const tuning of songTunings(song)) {
      const key = tuningKey(tuning.ref);
      const entry = { song, parts: tuning.parts, allParts: tuning.parts.length === song.parts.length };
      const known = byKey.get(key);
      if (known) known.songs.push(entry);
      else byKey.set(key, { ref: tuning.ref, songs: [entry] });
    }
  }
  return [...byKey.values()].sort((a, b) => b.songs.length - a.songs.length);
}
