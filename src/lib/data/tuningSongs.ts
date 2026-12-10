/**
 * The songs of a browse-by-tuning page (`/browse/tuning/<tuning>/`): every
 * song entry of an artist file whose `tuning` is this site tuning, grouped by
 * guitarist in the order of the page's cards (`getArtistsByTuning`), each
 * group's entries in the file's order. A song's tuning is matched by
 * `tuningKey`, as `tuningsWithSongs` matches it for the artist page. The
 * loader refuses a song whose tuning is not among the artist's `tunings`, so
 * every entry in this tuning belongs to a guitarist of the page; a guitarist
 * without one has no group, and a tuning without one gives no group at all.
 *
 * Each row carries its entry as a `SongPart`, which `pageSources` numbers for
 * the page, and the published song of the entry (`getSongOfEntry`), if any:
 * the row links to that song's page, and is text where the catalogue has none
 * (an entry without `band`, or a band without a band file).
 *
 * Relative imports only, so the tests load it directly.
 */
import { getArtistsByTuning } from './artists';
import { getSongOfEntry, type Song, type SongPart } from './bands';
import { tuningKey, type Artist, type ArtistSong } from './artistModel';
import type { Tuning } from './instruments';

export interface TuningSongRow {
  /** The guitarist and the song entry. */
  part: SongPart;
  /** The published song the entry is a part of, or undefined when the catalogue has no page for it. */
  song?: Song;
}

export interface TuningSongGroup {
  artist: Artist;
  /** At least one row, in the file's order. */
  rows: TuningSongRow[];
}

/**
 * The groups of these artists' song entries in this tuning, artists in the
 * order given, each without songs in it left out. `songOf` gives an entry's
 * published song (the catalogue's `getSongOfEntry`).
 */
export function tuningSongGroups(
  artists: Artist[],
  tuning: Tuning,
  songOf: (entry: ArtistSong) => Song | undefined,
): TuningSongGroup[] {
  const key = tuningKey({ kind: 'site', tuning });
  return artists
    .map((artist) => ({
      artist,
      rows: artist.songs
        .filter((entry) => tuningKey(entry.ref) === key)
        .map((entry) => ({ part: { artist, song: entry }, song: songOf(entry) })),
    }))
    .filter((group) => group.rows.length > 0);
}

/** The song groups of the browse page of this tuning: its guitarists, the catalogue's song pages. */
export function getTuningSongs(tuning: Tuning): TuningSongGroup[] {
  return tuningSongGroups(getArtistsByTuning(tuning), tuning, getSongOfEntry);
}

/** The parts of the rows, in the order the page shows them: what `pageSources` numbers. */
export function tuningSongParts(groups: TuningSongGroup[]): SongPart[] {
  return groups.flatMap((group) => group.rows.map((row) => row.part));
}

/**
 * The number of songs the page lists: the number of different titles among
 * its rows (exact strings). A song that two guitarists of the page played has
 * a row under each and counts once (Until It Sleeps, under James Hetfield and
 * Kirk Hammett). The limit of the rule: two different songs with the same
 * title would count as one. The counts line, the title and the description
 * take this number; the list keeps every row.
 */
export function tuningSongCount(groups: TuningSongGroup[]): number {
  return new Set(groups.flatMap((group) => group.rows.map((row) => row.part.song.title))).size;
}
