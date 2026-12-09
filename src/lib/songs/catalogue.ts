/**
 * Bands and songs, built from the song entries of the artist files and the
 * band files (`src/data/bands/<slug>.json`, each `{ "name": ... }`).
 *
 * - A song entry is one guitarist's part in a recording. An entry with `band`
 *   belongs to the song of that band and that title (exact strings), over all
 *   artist files; each entry is one part of it. An entry without `band` is
 *   unassigned and belongs to no song.
 * - A song's slug is `<band slug>-<title part>`. The title part is the entries'
 *   `slug`, else the title by the artist slug rule (`getArtistSlug`), which is
 *   allowed only for a title of plain ASCII characters that gives a non-empty
 *   slug: the rule keeps only ASCII letters and digits, so it would drop any
 *   other letter silently ("Ænema" would give "nema").
 * - A band's slug, the name of its band file, is the name by the same rule. A
 *   band name with a character that is not plain ASCII, or without a letter or
 *   digit, needs its slug written in `artistSlugOverrides`
 *   (`src/lib/data/artistSlugs.ts`), which `getArtistSlug` reads.
 * - A band and its songs are published when a band file names the band. The
 *   catalogue holds only published bands and songs, but the slug rules are
 *   checked for every entry that has a band, so adding a band file never
 *   reveals a slug problem.
 *
 * Pure code with relative imports only, so the tests load it directly;
 * `src/lib/data/bands.ts` reads the band files and calls `buildCatalogue`.
 */
import type { Artist, ArtistSong } from '../data/artistModel';
import { artistSlugOverrides, getArtistSlug } from '../data/artistSlugs';

/** One entry of one artist file: a guitarist's part in a song. */
export interface SongPart {
  /** The artist whose file holds the entry. */
  artist: Artist;
  /** The entry itself; its sources are ids of `artist.sources`. */
  song: ArtistSong;
}

/** The entries of every artist file with one `band` and one `title`. */
export interface Song {
  /** `<band slug>-<title part>`: the song page is `/songs/<slug>/`. */
  slug: string;
  title: string;
  /** The band's name, as the entries' `band` writes it. */
  band: string;
  /** The band's slug: the band page is `/bands/<bandSlug>/`. */
  bandSlug: string;
  /** In the order of the artists given, then in each file's order. */
  parts: SongPart[];
}

/** A band with a band file, and its songs. */
export interface Band {
  /** The band file's name without `.json`: the band page is `/bands/<slug>/`. */
  slug: string;
  name: string;
  /** The band file, as error messages name it (`src/data/bands/<slug>.json`). */
  file: string;
  /** By title, English collation. */
  songs: Song[];
  /** The artists with at least one part in the band's songs, in the order given. */
  artists: Artist[];
}

export interface Catalogue {
  /** The published bands, by name, English collation. */
  bands: Band[];
  /** The published songs, band by band in the order of `bands`, each band's by title. */
  songs: Song[];
  bandBySlug(slug: string): Band | undefined;
  songBySlug(slug: string): Song | undefined;
  /** The published song an artist's song entry is a part of; none for an unassigned entry or an unpublished band. */
  songOfEntry(entry: ArtistSong): Song | undefined;
  /** The published band of this name (exact string), if it has a band file. */
  bandByName(name: string): Band | undefined;
}

export class CatalogueError extends Error {
  constructor(public readonly problems: string[]) {
    super(`band and song data: ${problems.length} problem${problems.length === 1 ? '' : 's'}:\n${problems.join('\n')}`);
    this.name = 'CatalogueError';
  }
}

const BAND_FIELDS = ['name'];
/** Printable ASCII: a title or a band name of only these may make its own slug. */
const PLAIN_ASCII = /^[\x20-\x7e]*$/;
/** Lower-case ASCII letters and digits in groups joined by single hyphens. */
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
/** Where a band name that cannot make its own slug gets one; `getArtistSlug` reads it. */
const WRITTEN_SLUGS = 'artistSlugOverrides in src/lib/data/artistSlugs.ts';

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';
const baseName = (path: string) => path.split('/').pop()!.replace(/\.json$/, '');
const quoted = (values: string[]) => values.map((value) => JSON.stringify(value)).join(', ');

/** The key of a song: its band and its title. */
const songKey = (band: string, title: string) => JSON.stringify([band, title]);

interface Entry {
  part: SongPart;
  /** `<file> songs[<index>]`, for the problems that name several entries. */
  where: string;
  /** `songs[<index>]`, the field path within the file. */
  at: string;
}

interface Draft {
  band: string;
  title: string;
  entries: Entry[];
  /** Undefined when the entries disagree or the title cannot make a slug. */
  slug?: string;
}

/**
 * The published bands and songs, from the artists in list order and the band
 * files (path to parsed JSON). Throws `CatalogueError` listing every problem.
 */
export function buildCatalogue(artists: Artist[], bandFiles: Record<string, unknown>): Catalogue {
  const problems: string[] = [];

  // The band files.
  const filesByName = new Map<string, string[]>();
  for (const [file, data] of Object.entries(bandFiles)) {
    if (!isObject(data)) {
      problems.push(`${file}: (file): must be a JSON object { "name": ... }`);
      continue;
    }
    for (const key of Object.keys(data)) {
      if (!BAND_FIELDS.includes(key)) problems.push(`${file}: ${key}: unknown field (allowed: ${BAND_FIELDS.join(', ')})`);
    }
    const name = data.name;
    if (!isText(name)) {
      problems.push(`${file}: name: missing (the band's name, as the artist files' bands write it)`);
      continue;
    }
    // A name that is not plain ASCII, or has no letter or digit, cannot make its
    // own slug (the rule would drop letters, as for titles): it needs one written
    // in `artistSlugOverrides`, which `getArtistSlug` then gives everywhere.
    const written = Object.hasOwn(artistSlugOverrides, name) ? artistSlugOverrides[name] : undefined;
    const slug = getArtistSlug(name);
    if (written !== undefined && !SLUG.test(written)) {
      problems.push(`${file}: name: the slug written for "${name}" in ${WRITTEN_SLUGS}, ${JSON.stringify(written)}, must be lower-case ASCII letters and digits joined by hyphens`);
    } else if (written === undefined && derivedSlug(name) === undefined) {
      problems.push(
        `${file}: name: ${whyNoSlug(name, `the band name "${name}"`)}; write the band's slug, in lower-case ASCII letters and digits joined by hyphens, in ${WRITTEN_SLUGS} (${JSON.stringify(name)}: "<slug>"), and name this file <slug>.json`,
      );
    } else if (baseName(file) !== slug) {
      problems.push(`${file}: name: the file name must be the slug of "${name}": ${slug}.json, not ${baseName(file)}.json`);
    }
    filesByName.set(name, [...(filesByName.get(name) ?? []), file]);
  }
  for (const [name, files] of filesByName) {
    if (files.length > 1) problems.push(`${files.join(', ')}: name: these files have the same name "${name}"`);
  }

  // The songs: every entry with a band, grouped by band and title.
  const drafts = new Map<string, Draft>();
  for (const artist of artists) {
    artist.songs.forEach((song, index) => {
      if (song.band === undefined) return;
      const key = songKey(song.band, song.title);
      const draft = drafts.get(key) ?? { band: song.band, title: song.title, entries: [] };
      draft.entries.push({ part: { artist, song }, where: `${artist.file} songs[${index}]`, at: `songs[${index}]` });
      drafts.set(key, draft);
    });
  }

  const carried = new Set([...drafts.values()].map((draft) => draft.band));
  for (const [name, files] of filesByName) {
    if (!carried.has(name)) {
      for (const file of files) {
        problems.push(`${file}: name: no song entry has "band": "${name}": give it to the band's songs in the artist files, or delete this file`);
      }
    }
  }

  // The title part of each song's slug.
  for (const draft of drafts.values()) {
    const given = [...new Set(draft.entries.map((entry) => entry.part.song.slug))];
    const titlePart = given.length === 1 ? (given[0] ?? derivedSlug(draft.title)) : undefined;
    for (const entry of draft.entries) {
      if (entry.part.song.slug === undefined && derivedSlug(draft.title) === undefined) {
        problems.push(`${entry.part.artist.file}: ${entry.at}.slug: missing: ${whyNoSlug(draft.title)}; write "slug", the title's part of the song's address, in lower-case ASCII letters and digits joined by hyphens`);
      }
    }
    if (given.length > 1) {
      const values = given.map((slug) => (slug === undefined ? 'none' : JSON.stringify(slug))).join(', ');
      problems.push(`${wheres([draft])}: slug: the entries of "${draft.title}" (${draft.band}) give different slugs (${values}): give each the same slug, or none`);
    }
    if (titlePart !== undefined) draft.slug = `${getArtistSlug(draft.band)}-${titlePart}`;
  }

  // Every song slug is one song's, over all bands.
  const bySlug = new Map<string, Draft[]>();
  for (const draft of drafts.values()) {
    if (draft.slug !== undefined) bySlug.set(draft.slug, [...(bySlug.get(draft.slug) ?? []), draft]);
  }
  for (const [slug, same] of bySlug) {
    if (same.length < 2) continue;
    const titles = same.map((draft) => `"${draft.title}" (${draft.band})`).join(', ');
    const oneBand = same.every((draft) => draft.band === same[0].band);
    problems.push(
      oneBand
        ? `${wheres(same)}: slug: the titles ${quoted(same.map((draft) => draft.title))} of ${same[0].band} make the same song slug "${slug}": give one of them a slug of its own`
        : `${wheres(same)}: slug: ${titles}, songs of different bands, make the same song slug "${slug}": give one of them a slug of its own`,
    );
  }

  if (problems.length > 0) throw new CatalogueError(problems);

  // The published bands and songs.
  const bands: Band[] = [...filesByName]
    .map(([name, [file]]) => {
      const songs = [...drafts.values()]
        .filter((draft) => draft.band === name)
        .map((draft): Song => ({
          slug: draft.slug!,
          title: draft.title,
          band: name,
          bandSlug: getArtistSlug(name),
          parts: draft.entries.map((entry) => entry.part),
        }))
        .sort((a, b) => a.title.localeCompare(b.title, 'en'));
      const withParts = new Set(songs.flatMap((song) => song.parts.map((part) => part.artist)));
      return { slug: getArtistSlug(name), name, file, songs, artists: artists.filter((artist) => withParts.has(artist)) };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'en'));
  const songs = bands.flatMap((band) => band.songs);

  const bandsBySlug = new Map(bands.map((band) => [band.slug, band]));
  const bandsByName = new Map(bands.map((band) => [band.name, band]));
  const songsBySlug = new Map(songs.map((song) => [song.slug, song]));
  const songsByKey = new Map(songs.map((song) => [songKey(song.band, song.title), song]));

  return {
    bands,
    songs,
    bandBySlug: (slug) => bandsBySlug.get(slug),
    songBySlug: (slug) => songsBySlug.get(slug),
    songOfEntry: (entry) => (entry.band === undefined ? undefined : songsByKey.get(songKey(entry.band, entry.title))),
    bandByName: (name) => bandsByName.get(name),
  };
}

/** The title's part of the slug by the artist slug rule, or undefined when the rule cannot make one. */
function derivedSlug(title: string): string | undefined {
  if (!PLAIN_ASCII.test(title)) return undefined;
  return getArtistSlug(title) || undefined;
}

/** Why `text` (a title, or a band name named by `subject`) cannot make its own slug. */
function whyNoSlug(text: string, subject = `the title "${text}"`): string {
  if (!PLAIN_ASCII.test(text)) {
    const others = [...new Set([...text].filter((char) => !PLAIN_ASCII.test(char)))];
    const which = others.length === 1 ? 'a character that is' : 'characters that are';
    return `${subject} has ${which} not plain ASCII (${quoted(others)}), and the slug rule keeps only ASCII letters and digits`;
  }
  return `${subject} has no letter or digit to make a slug of`;
}

/** Every entry of these songs, `<file> songs[<index>]`, in order. */
function wheres(drafts: Draft[]): string {
  return drafts.flatMap((draft) => draft.entries.map((entry) => entry.where)).join(', ');
}
