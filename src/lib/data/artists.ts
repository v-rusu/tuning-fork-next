/**
 * The artists: one JSON file per artist in `src/data/artists/<slug>.json`,
 * loaded and checked at build time (and under Vitest) by `loadArtistFiles` in
 * `artistValidation.ts`. Any problem in any file fails the build with the file
 * and the field. The model is described in `artistModel.ts` and agents.md.
 *
 * Tunings are exact: an artist's tuning is the id of a guitar tuning of the
 * site or a tuning described by its notes, never a name matched to the
 * closest preset. A browse page lists the artists whose `tunings` include its
 * tuning, and nothing else.
 */
import { instruments, type Tuning } from './instruments';
import { genres } from './genres';
import { getArtistSlug } from './artistSlugs';
import { compareArtistOrder, LEGACY_ORDER } from './artistOrder';
import { loadArtistFiles, ArtistDataError } from './artistValidation';
import { tuningKey, type Artist, type ArtistSong, type ArtistTuning, type TuningRef } from './artistModel';

export type { Artist, ArtistSong, ArtistTuning, ArtistStrings, ArtistSource, TuningRef } from './artistModel';

const files = import.meta.glob('../../data/artists/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;

/** The guitar tunings of the site: an artist's tuning id must be one of these. */
export const guitarTunings: Tuning[] = instruments.find((instrument) => instrument.id === 'guitar')!.tunings;

/** A guitar tuning of the site by its slug (`drop-d`), or undefined. */
export function getGuitarTuningBySlug(slug: string): Tuning | undefined {
  return guitarTunings.find((tuning) => tuning.slug === slug);
}

function load(): Artist[] {
  // Paths as the error messages show them: src/data/artists/<slug>.json
  const named = Object.fromEntries(
    Object.entries(files).map(([path, data]) => [path.replace(/^(\.\.\/)+/, 'src/'), data]),
  );
  const artists = loadArtistFiles(named, { guitarTunings, genres, slugOf: getArtistSlug });
  const missing = LEGACY_ORDER.filter((slug) => !artists.some((artist) => artist.slug === slug));
  if (missing.length > 0) {
    throw new ArtistDataError(missing.map((slug) => `src/lib/data/artistOrder.ts: LEGACY_ORDER: "${slug}" has no file src/data/artists/${slug}.json`));
  }
  return artists.sort(compareArtistOrder);
}

let cache: Artist[] | null = null;

/** Every artist, in list order (`artistOrder.ts`). */
export function getAllArtists(): Artist[] {
  cache ??= load();
  return cache;
}

export function getArtistBySlug(slug: string): Artist | undefined {
  return getAllArtists().find((artist) => artist.slug === slug);
}

export function getArtistsByGenre(genreId: string): Artist[] {
  return getAllArtists().filter((artist) => artist.genreId === genreId);
}

/** The artists whose `tunings` include this guitar tuning of the site. */
export function getArtistsByTuning(tuning: Tuning): Artist[] {
  return getAllArtists().filter((artist) => artist.siteTunings.some((t) => t.id === tuning.id));
}

/** Every site tuning some artist lists, each once, in the order the artists list them. */
export function getAllUsedTunings(): Tuning[] {
  const used = new Map<string, Tuning>();
  for (const artist of getAllArtists()) for (const tuning of artist.siteTunings) if (!used.has(tuning.id)) used.set(tuning.id, tuning);
  return [...used.values()];
}

/**
 * The guitar tunings of the site that no artist lists. Every guitar tuning has
 * a browse address in each language: a page when some artist lists it, else a
 * redirect stub to `/artists/` (`src/pages/browse/tuning/[tuning]/index.html.ts`),
 * so a browse page that loses its last artist never becomes a 404.
 */
export function getUnusedGuitarTunings(): Tuning[] {
  const used = new Set(getAllUsedTunings().map((tuning) => tuning.id));
  return guitarTunings.filter((tuning) => !used.has(tuning.id));
}

/** Other artists by similarity: the same genre counts 3, each shared site tuning 1; ties keep list order. */
export function getSimilarArtists(artist: Artist, limit = 4): Artist[] {
  return getAllArtists()
    .filter((other) => other.slug !== artist.slug)
    .map((other) => ({
      artist: other,
      score:
        (other.genreId === artist.genreId ? 3 : 0) +
        other.siteTunings.filter((tuning) => artist.siteTunings.some((t) => t.id === tuning.id)).length,
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.artist);
}

/** The home page's artist cards: the first artists of each genre, in list order. */
export function getFeaturedArtists(limit = 6): Artist[] {
  const genreIds = ['classic_rock', 'grunge_alt_rock', 'metal'];
  const perGenre = Math.ceil(limit / genreIds.length);
  return genreIds.flatMap((genreId) => getArtistsByGenre(genreId).slice(0, perGenre)).slice(0, limit);
}

export interface SongGroup {
  ref: TuningRef;
  /** The old data's label, which the legacy page shows as the group heading. */
  asWritten?: string;
  songs: ArtistSong[];
}

/**
 * A legacy page's "Songs by tuning": the songs grouped under their old label
 * (`asWritten`), as the legacy page always grouped them, groups in the order
 * of their first song.
 */
export function groupSongsByTuning(artist: Artist): SongGroup[] {
  if (artist.status !== 'legacy') throw new Error(`${artist.file}: groupSongsByTuning is for legacy artists; a sourced page uses tuningsWithSongs`);
  const groups = new Map<string, SongGroup>();
  for (const song of artist.songs) {
    const group = groups.get(song.asWritten!) ?? { ref: song.ref, asWritten: song.asWritten, songs: [] };
    group.songs.push(song);
    groups.set(song.asWritten!, group);
  }
  return [...groups.values()];
}

export interface TuningWithSongs {
  tuning: ArtistTuning;
  /** The songs in this tuning, in the file's order. */
  songs: ArtistSong[];
}

/**
 * A sourced page's "Tunings and songs": each of the artist's `tunings` in the
 * file's order, with the songs in that tuning under it (a song is placed under
 * the first entry of its tuning). The loader makes sure every song of a
 * sourced artist is in one of its tunings; a song that is not throws.
 */
export function tuningsWithSongs(artist: Artist): TuningWithSongs[] {
  const placed = new Set<ArtistSong>();
  const entries = artist.tunings.map((tuning) => {
    const key = tuningKey(tuning.ref);
    const songs = artist.songs.filter((song) => !placed.has(song) && tuningKey(song.ref) === key);
    songs.forEach((song) => placed.add(song));
    return { tuning, songs };
  });
  const left = artist.songs.filter((song) => !placed.has(song));
  if (left.length > 0) {
    throw new Error(`${artist.file}: songs in none of the artist's tunings: ${left.map((song) => song.title).join(', ')}`);
  }
  return entries;
}
