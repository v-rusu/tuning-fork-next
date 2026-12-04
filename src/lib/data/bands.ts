/**
 * The bands and songs: the band files `src/data/bands/<slug>.json`, each
 * `{ "name": ... }`, and the song entries of the artists (`getAllArtists()`),
 * turned into the catalogue by `buildCatalogue` in `src/lib/songs/catalogue.ts`
 * once, on the first call. Any problem throws `CatalogueError`, which lists
 * every problem with its file. Without a band file nothing is published, and
 * a missing `src/data/bands/` directory is no band file.
 */
import { getAllArtists } from './artists';
import { buildCatalogue, type Band, type Catalogue, type Song } from '../songs/catalogue';
import type { ArtistSong } from './artistModel';

export type { Band, Song, SongPart } from '../songs/catalogue';

const files = import.meta.glob('../../data/bands/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;

let cache: Catalogue | null = null;

function catalogue(): Catalogue {
  // Paths as the error messages show them: src/data/bands/<slug>.json
  cache ??= buildCatalogue(
    getAllArtists(),
    Object.fromEntries(Object.entries(files).map(([path, data]) => [path.replace(/^(\.\.\/)+/, 'src/'), data])),
  );
  return cache;
}

/** Every published band, by name. */
export function getAllBands(): Band[] {
  return catalogue().bands;
}

export function getBandBySlug(slug: string): Band | undefined {
  return catalogue().bandBySlug(slug);
}

/** The published band of this name (exact string), or undefined when it has no band file. */
export function getBandByName(name: string): Band | undefined {
  return catalogue().bandByName(name);
}

/** Every published song, band by band, each band's by title. */
export function getAllSongs(): Song[] {
  return catalogue().songs;
}

export function getSongBySlug(slug: string): Song | undefined {
  return catalogue().songBySlug(slug);
}

/** The published song an artist's song entry is a part of, or undefined (no `band`, or a band without a band file). */
export function getSongOfEntry(entry: ArtistSong): Song | undefined {
  return catalogue().songOfEntry(entry);
}
