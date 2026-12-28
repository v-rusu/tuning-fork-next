/**
 * The open dataset (`data/guitar-tunings.json`, `data/guitar-tunings.csv`),
 * made by `datasetFiles` in `src/lib/data/tuningDataset.ts` and written by
 * `npm run data`. The files in the repository must be byte for byte what the
 * command writes from the artist files today, so a data change committed
 * without running it fails here, with a message that says what to run.
 *
 * The rows are checked against a direct read of `src/data/artists/*.json`
 * and `src/data/bands/*.json`: one row per song entry in the order of the
 * files, the notes in the order of the strings, a song page exactly where the
 * entry's band has a band file, and every address one of the pages the build
 * makes from the slugs. The CSV file is read back with a parser written here.
 *
 * The site's address is the `site` of `astro.config.mjs`, as for the script.
 * The modules the dataset reaches import with `@/`, which Vitest does not
 * resolve: each `vi.mock` below hands one of them the real module. A new
 * `@/` import in one of them needs its line here.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import config from '../../astro.config.mjs';
import { getAllArtists, getAllUsedTunings, guitarTunings } from '../../src/lib/data/artists';
import { getAllSongs } from '../../src/lib/data/bands';
import { NOTE_FREQUENCIES } from '../../src/lib/data/instruments';
import {
  CSV_COLUMNS,
  DATASET_COMMAND,
  DATASET_FILES,
  LICENSE_URL,
  SOURCE_URL_SEPARATOR,
  datasetCsv,
  datasetFiles,
  datasetRows,
  type DatasetRow,
} from '../../src/lib/data/tuningDataset';

vi.mock('@/i18n/utils', () => import('../../src/i18n/utils'));
vi.mock('@/lib/seo/meta-core', () => import('../../src/lib/seo/meta-core'));
vi.mock('@/lib/seo/meta', () => import('../../src/lib/seo/meta'));
vi.mock('@/lib/seo/structured-data-core', () => import('../../src/lib/seo/structured-data-core'));
vi.mock('@/lib/i18n/names', () => import('../../src/lib/i18n/names'));
vi.mock('@/lib/data/artistModel', () => import('../../src/lib/data/artistModel'));
vi.mock('@/lib/data/bands', () => import('../../src/lib/data/bands'));
vi.mock('@/lib/data/chords', () => import('../../src/lib/data/chords'));
vi.mock('@/lib/data/frequencies', () => import('../../src/lib/data/frequencies'));
vi.mock('@/lib/songs/band', () => import('../../src/lib/songs/band'));
vi.mock('@/lib/songs/page', () => import('../../src/lib/songs/page'));
vi.mock('@/lib/songs/sources', () => import('../../src/lib/songs/sources'));
vi.mock('@/lib/songs/tunings', () => import('../../src/lib/songs/tunings'));
vi.mock('@/components/artists/artistText', () => import('../../src/components/artists/artistText'));
vi.mock('@/components/artists/sourcedDescription', () => import('../../src/components/artists/sourcedDescription'));
vi.mock('@/components/artists/BrowseTuningMeta', () => import('../../src/components/artists/BrowseTuningMeta'));

const SITE = new URL(config.site!);
const ROOT = new URL('../../', import.meta.url);

interface RawSong {
  title: string;
  tuning: string | { label: string; notes: string[] };
  band?: string;
  note?: { en: string };
  sources: string[];
}
interface RawArtist {
  name: string;
  checked: string;
  sources: { id: string; url: string }[];
  songs: RawSong[];
}

/** The artist files as written, by file name. */
const RAW: [string, RawArtist][] = readdirSync(new URL('src/data/artists/', ROOT))
  .filter((name) => name.endsWith('.json'))
  .sort()
  .map((name) => [name, JSON.parse(readFileSync(new URL(`src/data/artists/${name}`, ROOT), 'utf8')) as RawArtist]);

/** The song entries of the files, in the order the dataset must have them. */
const ENTRIES = RAW.flatMap(([file, artist]) => artist.songs.map((song) => ({ file, artist, song })));

/** The names of the bands that have a band file: their songs have pages. */
const BAND_FILES = new Set(
  readdirSync(new URL('src/data/bands/', ROOT))
    .filter((name) => name.endsWith('.json'))
    .map((name) => (JSON.parse(readFileSync(new URL(`src/data/bands/${name}`, ROOT), 'utf8')) as { name: string }).name),
);

const FILES = datasetFiles(SITE);
const text = (path: string) => FILES.find((file) => file.path === path)!.text;
const JSON_FILE = JSON.parse(text(DATASET_FILES.json));
const ROWS: DatasetRow[] = JSON_FILE.rows;

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** RFC 4180 records: fields in double quotes may hold commas, line breaks and doubled quotes. Records end with a line feed. */
function parseCsv(input: string): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (quoted) {
      if (c === '"' && input[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"' && field === '') quoted = true;
    else if (c === ',') {
      record.push(field);
      field = '';
    } else if (c === '\n') {
      record.push(field);
      records.push(record);
      record = [];
      field = '';
    } else field += c;
  }
  if (quoted) throw new Error('CSV: a quoted field is not closed');
  if (field !== '' || record.length > 0) throw new Error('CSV: the last record has no line feed');
  return records;
}

/** A row's CSV values as the README describes the columns, built here from the JSON row. */
const expectedCsv = (row: DatasetRow) =>
  CSV_COLUMNS.map((column) =>
    column === 'source_urls'
      ? row.sources.map((source) => source.url).join(' | ')
      : column === 'source_count'
        ? String(row.sources.length)
        : (row as unknown as Record<string, string>)[column],
  );

describe('the files in data/', () => {
  for (const file of FILES) {
    it(`${file.path} is what \`${DATASET_COMMAND}\` writes from the data`, () => {
      const path = new URL(file.path, ROOT);
      const committed = existsSync(path) ? readFileSync(path) : Buffer.alloc(0);
      const written = Buffer.from(file.text, 'utf8');
      const same = committed.equals(written);
      let where = '';
      if (!same) {
        const a = committed.toString('utf8').split('\n');
        const b = file.text.split('\n');
        const line = b.findIndex((value, index) => value !== a[index]);
        where = existsSync(path)
          ? ` First difference at line ${line + 1}: the file has ${JSON.stringify(a[line] ?? '')}, the data gives ${JSON.stringify(b[line] ?? '')}.`
          : ' The file is missing.';
      }
      expect(
        same,
        `${file.path} is not what the data gives.${where} Run \`${DATASET_COMMAND}\` and commit ${DATASET_FILES.json} and ${DATASET_FILES.csv} with the data change.`,
      ).toBe(true);
    });
  }

  it('are UTF-8 without a byte-order mark, with line feeds only and a final line feed', () => {
    for (const file of FILES) {
      expect(file.text.charCodeAt(0), file.path).not.toBe(0xfeff);
      expect(file.text.includes('\r'), file.path).toBe(false);
      expect(file.text.endsWith('\n'), file.path).toBe(true);
      expect(file.text.endsWith('\n\n'), file.path).toBe(false);
    }
    expect(text(DATASET_FILES.json)).toBe(`${JSON.stringify(JSON_FILE, null, 2)}\n`);
  });

  it('depend on the data only, not on the order the artists come in', () => {
    const reversed = datasetFiles(SITE, [...getAllArtists()].reverse());
    expect(reversed).toEqual(FILES);
  });
});

describe('the JSON file', () => {
  it('describes the dataset, its licence and its credit line', () => {
    expect(Object.keys(JSON_FILE)).toEqual(['name', 'description', 'homepage', 'license', 'attribution', 'updated', 'guitarists', 'songs', 'rows']);
    expect(JSON_FILE.homepage).toBe(new URL('/', SITE).href);
    expect(JSON_FILE.license).toBe(LICENSE_URL);
    expect(JSON_FILE.attribution).toBe(`${JSON_FILE.name}, ${SITE.host} (${JSON_FILE.homepage}), CC BY 4.0`);
  });

  it('gives the credit line of both READMEs', () => {
    for (const readme of ['README.md', 'data/README.md']) {
      expect(readFileSync(new URL(readme, ROOT), 'utf8'), readme).toContain(JSON_FILE.attribution);
    }
  });

  it('counts the guitarists with a row and the rows, and is dated by the latest check of the files', () => {
    expect(JSON_FILE.songs).toBe(ENTRIES.length);
    expect(JSON_FILE.guitarists).toBe(RAW.filter(([, artist]) => artist.songs.length > 0).length);
    expect(JSON_FILE.updated).toBe(RAW.map(([, artist]) => artist.checked).sort().at(-1));
  });

  it('has the rows that datasetRows builds', () => {
    expect(ROWS).toEqual(datasetRows(getAllArtists(), SITE));
  });
});

describe('the rows', () => {
  it('are the song entries of the artist files, the files by name and each file in its order', () => {
    expect(ROWS.length).toBe(ENTRIES.length);
    expect(ROWS.map((row) => [row.guitarist, row.song])).toEqual(ENTRIES.map(({ artist, song }) => [artist.name, song.title]));
  });

  it('each have a guitarist, a song, a tuning, its notes, a source with a web address and a date', () => {
    for (const row of ROWS) {
      const where = `${row.guitarist}: ${row.song}`;
      expect(row.guitarist, where).not.toBe('');
      expect(row.song, where).not.toBe('');
      expect(row.tuning, where).not.toBe('');
      // Five, six or seven strings: the loader's rule. The data has all three (Keith Richards' five-string open G, John Petrucci's seven-string tunings).
      const notes = row.strings_low_to_high.split(' ');
      expect(notes.length, where).toBeGreaterThanOrEqual(5);
      expect(notes.length, where).toBeLessThanOrEqual(7);
      for (const note of notes) expect(note, where).toMatch(/^[A-G][#b]?\d?$/);
      expect(row.sources.length, where).toBeGreaterThan(0);
      for (const source of row.sources) {
        expect(source.url, where).toMatch(/^https?:\/\/\S+$/);
        expect(source.url.includes(SOURCE_URL_SEPARATOR), where).toBe(false);
        expect(source.title, where).not.toBe('');
        expect(source.publisher, where).not.toBe('');
        expect(source.read, where).toMatch(DATE);
      }
      expect(row.checked, where).toMatch(DATE);
    }
  });

  it("give each entry's band, note, sources and date as the file writes them", () => {
    ENTRIES.forEach(({ artist, song }, index) => {
      const row = ROWS[index];
      expect(row.band).toBe(song.band ?? '');
      expect(row.note).toBe(song.note?.en ?? '');
      expect(row.sources.map((source) => source.url)).toEqual(song.sources.map((id) => artist.sources.find((source) => source.id === id)!.url));
      expect(row.checked).toBe(artist.checked);
    });
  });

  it('write the notes from the lowest string to the highest', () => {
    ENTRIES.forEach(({ song }, index) => {
      const row = ROWS[index];
      const where = `${row.guitarist}: ${row.song}`;
      if (typeof song.tuning === 'string') {
        // instruments.ts lists the strings from string 1, the highest, down.
        const tuning = guitarTunings.find((candidate) => candidate.id === song.tuning)!;
        const fromLow = [...tuning.strings].reverse().map((string) => `${string.note}${string.octave}`);
        expect(row.strings_low_to_high, where).toBe(fromLow.join(' '));
        expect(NOTE_FREQUENCIES[fromLow[0]], where).toBeLessThan(NOTE_FREQUENCIES[fromLow.at(-1)!]);
        expect(row.tuning_url, where).toBe(new URL(`browse/tuning/${tuning.slug}/`, SITE).href);
      } else {
        // A described tuning: the file writes its notes from the lowest string up.
        expect(row.strings_low_to_high, where).toBe(song.tuning.notes.join(' '));
        expect(row.tuning, where).toBe(song.tuning.label);
        expect(row.tuning_url, where).toBe('');
      }
    });
  });

  it('link a song page exactly when the entry has a band with a band file', () => {
    ENTRIES.forEach(({ song }, index) => {
      const row = ROWS[index];
      const published = song.band !== undefined && BAND_FILES.has(song.band);
      expect(row.song_url !== '', `${row.guitarist}: ${row.song}`).toBe(published);
    });
    expect(ROWS.some((row) => row.song_url !== '')).toBe(true);
    expect(ROWS.some((row) => row.song_url === '')).toBe(true);
  });

  it('link only pages the build makes: the artist pages, song pages and browse pages of the slugs', () => {
    const pages = new Set([
      ...getAllArtists().map((artist) => new URL(`artists/${artist.slug}/`, SITE).href),
      ...getAllSongs().map((song) => new URL(`songs/${song.slug}/`, SITE).href),
      ...getAllUsedTunings().map((tuning) => new URL(`browse/tuning/${tuning.slug}/`, SITE).href),
    ]);
    ENTRIES.forEach(({ file }, index) => {
      const row = ROWS[index];
      expect(row.guitarist_url).toBe(new URL(`artists/${file.slice(0, -'.json'.length)}/`, SITE).href);
      for (const url of [row.guitarist_url, row.song_url, row.tuning_url].filter((value) => value !== '')) {
        expect(pages.has(url), `${row.guitarist}: ${row.song}: ${url}`).toBe(true);
      }
    });
  });
});

describe('the CSV file', () => {
  const records = parseCsv(text(DATASET_FILES.csv));

  it('reads back to the header and the values of the JSON rows', () => {
    expect(records[0]).toEqual([...CSV_COLUMNS]);
    expect(records.length - 1).toBe(ROWS.length);
    ROWS.forEach((row, index) => {
      const record = records[index + 1];
      expect(record).toEqual(expectedCsv(row));
      expect(record[CSV_COLUMNS.indexOf('source_urls')].split(SOURCE_URL_SEPARATOR)).toEqual(row.sources.map((source) => source.url));
    });
  });

  it('quotes a title with a comma, and reads it back', () => {
    const commas = ROWS.filter((row) => row.song.includes(','));
    // The data has such titles today (Another Brick in the Wall, Part 2); with none, the made-up row below covers the rule.
    for (const row of commas) {
      expect(text(DATASET_FILES.csv)).toContain(`,"${row.song}",`);
      expect(records[ROWS.indexOf(row) + 1][CSV_COLUMNS.indexOf('song')]).toBe(row.song);
    }
  });

  it('writes a made-up row with a quote, a comma and a line break so that it reads back the same', () => {
    const row: DatasetRow = {
      guitarist: 'A "Made-up" Guitarist',
      guitarist_url: 'https://example.org/a/',
      band: 'Band, The',
      song: 'Line one\nline two',
      song_url: '',
      tuning: 'Drop D',
      tuning_url: '',
      strings_low_to_high: 'D2 A2 D3 G3 B3 E4',
      note: 'He said "capo 2", then\r\nnone',
      sources: [
        { url: 'https://example.org/1', title: 'One', publisher: 'P', read: '2026-01-01' },
        { url: 'https://example.org/2', title: 'Two', publisher: 'P', read: '2026-01-02' },
      ],
      checked: '2026-01-03',
    };
    const csv = datasetCsv([row]);
    expect(csv.split('\n')[1]).toBe('"A ""Made-up"" Guitarist",https://example.org/a/,"Band, The","Line one');
    expect(parseCsv(csv)).toEqual([[...CSV_COLUMNS], expectedCsv(row)]);
  });
});
