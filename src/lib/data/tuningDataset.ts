/**
 * The open dataset of the song entries in the guitarist files:
 * `data/guitar-tunings.json` and `data/guitar-tunings.csv` at the root of the
 * repository, under CC BY 4.0 (`data/LICENSE`, described in
 * `data/README.md`). `npm run data` (`scripts/write-tuning-dataset.mjs`)
 * writes both files from `datasetFiles`, and `tests/data/tuningDataset.test.ts`
 * fails when the files in the repository differ from what it would write.
 *
 * One row per song entry of each file in `src/data/artists/`: the files by
 * file name, each file's songs in the file's order. Every value is the one
 * the site shows, from the functions the pages use: the tuning's name
 * (`refName`, English), its notes from the lowest string up (`notesText`),
 * the song page of the entry (`getSongOfEntry`, `songPath`), and the full
 * addresses (`pageUrl`, on the `site` of `astro.config.mjs`, which the caller
 * passes). Nothing depends on the clock, the machine or the order in which
 * the files are read, so the same data gives the same bytes.
 *
 * Relative imports only, so the test loads it directly; the modules it reaches
 * import with `@/`, which the test hands over with `vi.mock`, and the script
 * loads it through Vite with that alias.
 */
import type { Artist, ArtistSong } from './artistModel';
import { getAllArtists } from './artists';
import { getSongOfEntry, type Song } from './bands';
import { notesText, noteText, refName } from '../../components/artists/artistText';
import { songPath } from '../seo/songs';
import { pageUrl } from '../seo/structured-data-core';

/** The command that writes the two files, as the test's message names it. */
export const DATASET_COMMAND = 'npm run data';

/** The files the command writes, from the root of the repository. */
export const DATASET_FILES = { json: 'data/guitar-tunings.json', csv: 'data/guitar-tunings.csv' } as const;

/** The dataset's name, which starts the credit line. */
export const DATASET_NAME = 'Guitar tunings by song';

export const LICENSE_URL = 'https://creativecommons.org/licenses/by/4.0/';

export interface DatasetSource {
  url: string;
  title: string;
  publisher: string;
  /** The date the source was read, `YYYY-MM-DD`. */
  read: string;
}

/** One song entry of a guitarist file. An empty string stands for a value the entry does not have. */
export interface DatasetRow {
  guitarist: string;
  guitarist_url: string;
  band: string;
  song: string;
  song_url: string;
  tuning: string;
  tuning_url: string;
  strings_low_to_high: string;
  note: string;
  sources: DatasetSource[];
  checked: string;
}

/** The columns of the CSV file: the fields of a row, with `sources` as `source_urls` and `source_count`. */
export const CSV_COLUMNS = [
  'guitarist',
  'guitarist_url',
  'band',
  'song',
  'song_url',
  'tuning',
  'tuning_url',
  'strings_low_to_high',
  'note',
  'source_urls',
  'source_count',
  'checked',
] as const;

/** How `source_urls` joins the addresses. A source's `url` has no white space (the loader checks it), so the join can be split again. */
export const SOURCE_URL_SEPARATOR = ' | ';

/** By UTF-16 code units, the same on every machine (no locale collation). */
const byCodeUnits = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** The file name of an artist file (`kurt-cobain.json`). */
const fileName = (artist: Artist) => artist.file.slice(artist.file.lastIndexOf('/') + 1);

/** The homepage of the site: `https://tuningfork.co/`. */
export const homepage = (site: URL) => pageUrl(site, 'en', '/');

/** The credit line, the same words in the JSON file and both READMEs. */
export const attribution = (site: URL) => `${DATASET_NAME}, ${site.host} (${homepage(site)}), CC BY 4.0`;

function entryRow(artist: Artist, entry: ArtistSong, site: URL, songOf: (entry: ArtistSong) => Song | undefined): DatasetRow {
  const song = songOf(entry);
  return {
    guitarist: artist.name,
    guitarist_url: pageUrl(site, 'en', `/artists/${artist.slug}`),
    band: entry.band ?? '',
    song: entry.title,
    song_url: song ? pageUrl(site, 'en', songPath(song)) : '',
    tuning: refName('en', entry.ref),
    tuning_url: entry.ref.kind === 'site' ? pageUrl(site, 'en', `/browse/tuning/${entry.ref.tuning.slug}`) : '',
    strings_low_to_high: notesText(entry.ref),
    note: noteText(artist, entry.note, 'en', `song "${entry.title}"`) ?? '',
    sources: entry.sources.map((id) => {
      const source = artist.sources.find((candidate) => candidate.id === id);
      if (!source) throw new Error(`${artist.file}: song "${entry.title}" cites "${id}", which is not a source of this file`);
      return { url: source.url, title: source.title, publisher: source.publisher, read: source.read };
    }),
    checked: artist.checked,
  };
}

/**
 * The rows of these artists: the files by file name, each file's songs in the
 * file's order, whatever order the artists come in. `songOf` gives an entry's
 * published song (the catalogue's `getSongOfEntry`).
 */
export function datasetRows(
  artists: Artist[],
  site: URL,
  songOf: (entry: ArtistSong) => Song | undefined = getSongOfEntry,
): DatasetRow[] {
  return [...artists]
    .sort((a, b) => byCodeUnits(fileName(a), fileName(b)))
    .flatMap((artist) => artist.songs.map((entry) => entryRow(artist, entry, site, songOf)));
}

/**
 * The JSON file: what the dataset is, the licence and the credit line, the
 * latest `checked` of the files (`updated`), the number of guitarists with a
 * row and the number of rows (`songs`), then the rows. Two-space indent, a
 * final line feed.
 */
export function datasetJson(artists: Artist[], rows: DatasetRow[], site: URL): string {
  const dataset = {
    name: DATASET_NAME,
    description:
      `One row per song entry on the guitarist pages of ${site.host}: the guitarist, the song, the guitar tuning ` +
      'with its notes from the lowest string up, and the sources the entry cites.',
    homepage: homepage(site),
    license: LICENSE_URL,
    attribution: attribution(site),
    updated: artists.map((artist) => artist.checked).reduce((latest, date) => (date > latest ? date : latest), ''),
    guitarists: new Set(rows.map((row) => row.guitarist_url)).size,
    songs: rows.length,
    rows,
  };
  return `${JSON.stringify(dataset, null, 2)}\n`;
}

/** A CSV field as RFC 4180 writes it: in double quotes, its quotes doubled, when it holds a comma, a quote or a line break. */
export const csvField = (value: string) => (/[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

/** One CSV record, without its line feed. */
export const csvRecord = (values: readonly string[]) => values.map(csvField).join(',');

/** A row's values in the order of `CSV_COLUMNS`. */
export const csvValues = (row: DatasetRow): string[] => [
  row.guitarist,
  row.guitarist_url,
  row.band,
  row.song,
  row.song_url,
  row.tuning,
  row.tuning_url,
  row.strings_low_to_high,
  row.note,
  row.sources.map((source) => source.url).join(SOURCE_URL_SEPARATOR),
  String(row.sources.length),
  row.checked,
];

/** The CSV file: the header and one record per row, each ended by a line feed. */
export function datasetCsv(rows: DatasetRow[]): string {
  return [CSV_COLUMNS, ...rows.map(csvValues)].map((values) => `${csvRecord(values)}\n`).join('');
}

/** Both files from the artist files, as `npm run data` writes them: the path from the root and the text, UTF-8. */
export function datasetFiles(site: URL, artists: Artist[] = getAllArtists()): { path: string; text: string }[] {
  const rows = datasetRows(artists, site);
  return [
    { path: DATASET_FILES.json, text: datasetJson(artists, rows, site) },
    { path: DATASET_FILES.csv, text: datasetCsv(rows) },
  ];
}
