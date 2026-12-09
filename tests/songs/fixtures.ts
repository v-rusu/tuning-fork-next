/**
 * Fixtures for the band and song tests: two artist files, written as artist
 * files are and loaded by `loadArtistFiles`, a band file, and one broken
 * fixture per problem of the catalogue with the exact error line it must
 * produce.
 *
 * First Player (Test Band, Other Band):
 *   songs[0] Song One    Drop D    Test Band   tab, mag
 *   songs[1] Song Two    Standard  Test Band   mag
 *   songs[2] Song One    Standard  Test Band   mag   (a live recording)
 *   songs[3] Solo Song   Drop D    (no band)   mag
 *   songs[4] Other Song  Drop D    Other Band  mag   (no band file)
 * Second Player (Test Band):
 *   songs[0] Song Three  CGDGCD    Test Band   int
 *   songs[1] Song One    Drop D    Test Band   mag, int
 * Sources: First Player's `mag` and Second Player's `int` are one URL; the two
 * files' `mag` are two URLs.
 *
 * Neither file has gear; `giveFirstGear` and `giveSecondGear` give it:
 * First Player:
 *   gear[0] effect  Boss DS-1 Distortion        rig
 *   gear[1] guitar  Fender Jaguar               mag, tab
 *   gear[2] guitar  Gibson SG                   rig, mag
 *   gear[3] amp     Vox AC30                    tab
 * Second Player:
 *   gear[0] effect  Electro-Harmonix Big Muff   pedal, int, int2
 *   gear[1] guitar  Fender Jazzmaster           mag
 * `rig` (RIG) and `pedal` (PEDAL) are URLs that no song entry cites; Second
 * Player's `int2` is INTERVIEW, as its `int` is.
 */
import { loadArtistFiles } from '../../src/lib/data/artistValidation';
import type { Artist } from '../../src/lib/data/artistModel';
import { artistSlugOverrides } from '../../src/lib/data/artistSlugs';
import { buildCatalogue, CatalogueError, type Catalogue } from '../../src/lib/songs/catalogue';
import { context } from '../artists/fixtures';

export const FIRST = 'src/data/artists/first-player.json';
export const SECOND = 'src/data/artists/second-player.json';
export const BAND_FILE = 'src/data/bands/test-band.json';

export const INTERVIEW = 'https://example.com/interview';
export const TAB = 'https://example.com/tab';
export const OTHER_MAG = 'https://example.org/mag';
export const RIG = 'https://example.com/rig';
export const PEDAL = 'https://example.net/pedal';

const four = (text: string) => ({ en: text, es: `${text} (es)`, de: `${text} (de)`, fr: `${text} (fr)` });
export const CGDGCD = () => ({ label: 'CGDGCD', notes: ['C2', 'G2', 'D3', 'G3', 'C4', 'D4'] });

/** A valid artist file with these songs; each source's title names its file and id. */
function playerFile(name: string, bands: string[], sources: [string, string][], songs: unknown[]): any {
  const ids = sources.map(([id]) => id);
  return {
    name,
    bands,
    genre: 'classic_rock',
    checked: '2026-12-03',
    status: 'sourced',
    sources: sources.map(([id, url]) => ({ id, url, title: `${name}: ${id}`, publisher: 'A magazine', read: '2026-12-03' })),
    tunings: [
      { tuning: 'dropD', sources: [ids[0]] },
      { tuning: 'standard', sources: [ids[0]] },
      { tuning: CGDGCD(), sources: [ids[0]] },
    ],
    songs,
    strings: [],
    gear: [],
    text: { summary: { ...four('The summary.'), sources: ids }, setup: [] },
  };
}

// The fixtures are plain JSON, as the files are; `any` lets a case change any field.
export interface Fixture {
  first: any;
  second: any;
  bands: Record<string, unknown>;
}

export function fixture(): Fixture {
  return {
    first: playerFile('First Player', ['Test Band', 'Other Band'], [['mag', INTERVIEW], ['tab', TAB]], [
      { title: 'Song One', tuning: 'dropD', band: 'Test Band', sources: ['tab', 'mag'] },
      { title: 'Song Two', tuning: 'standard', band: 'Test Band', sources: ['mag'] },
      { title: 'Song One', tuning: 'standard', band: 'Test Band', note: four('Live'), sources: ['mag'] },
      { title: 'Solo Song', tuning: 'dropD', sources: ['mag'] },
      { title: 'Other Song', tuning: 'dropD', band: 'Other Band', sources: ['mag'] },
    ]),
    second: playerFile('Second Player', ['Test Band'], [['mag', OTHER_MAG], ['int', INTERVIEW]], [
      { title: 'Song Three', tuning: CGDGCD(), band: 'Test Band', sources: ['int'] },
      { title: 'Song One', tuning: 'dropD', band: 'Test Band', sources: ['mag', 'int'] },
    ]),
    bands: { [BAND_FILE]: { name: 'Test Band' } },
  };
}

const source = (file: any, id: string, url: string) =>
  file.sources.push({ id, url, title: `${file.name}: ${id}`, publisher: 'A magazine', read: '2026-12-03' });

/** First Player's gear (see the table above), with its source `rig`. */
export function giveFirstGear(files: Fixture): void {
  source(files.first, 'rig', RIG);
  files.first.gear = [
    { kind: 'effect', brand: 'Boss', model: 'DS-1 Distortion', sources: ['rig'] },
    { kind: 'guitar', brand: 'Fender', model: 'Jaguar', note: four('Live'), sources: ['mag', 'tab'] },
    { kind: 'guitar', brand: 'Gibson', model: 'SG', sources: ['rig', 'mag'] },
    { kind: 'amp', brand: 'Vox', model: 'AC30', sources: ['tab'] },
  ];
}

/** Second Player's gear (see the table above), with its sources `pedal` and `int2`. */
export function giveSecondGear(files: Fixture): void {
  source(files.second, 'pedal', PEDAL);
  source(files.second, 'int2', INTERVIEW);
  files.second.gear = [
    { kind: 'effect', brand: 'Electro-Harmonix', model: 'Big Muff', sources: ['pedal', 'int', 'int2'] },
    { kind: 'guitar', brand: 'Fender', model: 'Jazzmaster', sources: ['mag'] },
  ];
}

/** The fixture's artists, First Player then Second Player, as `loadArtistFiles` gives them. */
export function artistsOf(files: Fixture): Artist[] {
  return loadArtistFiles({ [FIRST]: files.first, [SECOND]: files.second }, context);
}

/** The catalogue of the fixture after `change`, with the artists in the order given by `order`. */
export function catalogueOf(change: (files: Fixture) => void = () => {}, order: (artists: Artist[]) => Artist[] = (a) => a) {
  const files = fixture();
  change(files);
  const artists = artistsOf(files);
  const catalogue: Catalogue = buildCatalogue(order(artists), files.bands);
  const [first, second] = artists;
  return { catalogue, first, second };
}

/**
 * Runs `run` with these slugs written in `artistSlugOverrides` (name to slug),
 * as a band name that cannot make its own slug needs, and removes them after.
 */
export function withWrittenSlugs<T>(slugs: Record<string, string>, run: () => T): T {
  for (const name of Object.keys(slugs)) {
    if (Object.hasOwn(artistSlugOverrides, name)) throw new Error(`artistSlugOverrides already has "${name}"`);
  }
  Object.assign(artistSlugOverrides, slugs);
  try {
    return run();
  } finally {
    for (const name of Object.keys(slugs)) delete artistSlugOverrides[name];
  }
}

/** The problems `buildCatalogue` reports for the fixture after `change`, with `slugs` written; none if it builds. */
export function problemsOf(change: (files: Fixture) => void, slugs: Record<string, string> = {}): string[] {
  try {
    withWrittenSlugs(slugs, () => catalogueOf(change));
    return [];
  } catch (error) {
    if (error instanceof CatalogueError) return error.problems;
    throw error;
  }
}

export const MOTORHEAD = 'Motörhead';

/** Renames Other Band to "Motörhead", in First Player's `bands` and on its songs[4], and gives it the band file `file`. */
export function motorheadBand(file: string): (files: Fixture) => void {
  return (files) => {
    files.first.bands[1] = MOTORHEAD;
    files.first.songs[4].band = MOTORHEAD;
    files.bands[file] = { name: MOTORHEAD };
  };
}

export interface CatalogueCase {
  /** The problem of the bead (item 2) the case makes. */
  rule: string;
  change: (files: Fixture) => void;
  /** Slugs the case writes in `artistSlugOverrides`, name to slug. */
  slugs?: Record<string, string>;
  /** The error lines the build must print for it. */
  messages: string[];
}

const WRITE_BAND_SLUG = (name: string) =>
  `write the band's slug, in lower-case ASCII letters and digits joined by hyphens, in artistSlugOverrides in src/lib/data/artistSlugs.ts ("${name}": "<slug>"), and name this file <slug>.json`;

const WRITE_SLUG = `write "slug", the title's part of the song's address, in lower-case ASCII letters and digits joined by hyphens`;

/** One broken fixture per problem, with the exact error lines. */
export const CATALOGUE_CASES: CatalogueCase[] = [
  {
    rule: 'a band file that is not an object',
    change: (files) => (files.bands[BAND_FILE] = ['Test Band']),
    messages: [`${BAND_FILE}: (file): must be a JSON object { "name": ... }`],
  },
  {
    rule: 'a band file without a name',
    change: (files) => (files.bands[BAND_FILE] = {}),
    messages: [`${BAND_FILE}: name: missing (the band's name, as the artist files' bands write it)`],
  },
  {
    rule: 'a band file with an unknown field',
    change: (files) => (files.bands[BAND_FILE] = { name: 'Test Band', members: ['First Player'] }),
    messages: [`${BAND_FILE}: members: unknown field (allowed: name)`],
  },
  {
    rule: 'a band file name that is not the slug of its name',
    change: (files) => (files.bands = { 'src/data/bands/testband.json': { name: 'Test Band' } }),
    messages: ['src/data/bands/testband.json: name: the file name must be the slug of "Test Band": test-band.json, not testband.json'],
  },
  {
    rule: 'a band name with a character that is not plain ASCII and no slug written for it',
    change: motorheadBand('src/data/bands/mot-rhead.json'),
    messages: [
      `src/data/bands/mot-rhead.json: name: the band name "Motörhead" has a character that is not plain ASCII ("ö"), and the slug rule keeps only ASCII letters and digits; ${WRITE_BAND_SLUG('Motörhead')}`,
    ],
  },
  {
    rule: 'a band name without a letter or digit and no slug written for it',
    change: (files) => {
      files.first.bands[1] = '!!!';
      files.first.songs[4].band = '!!!';
      files.bands['src/data/bands/chk-chk-chk.json'] = { name: '!!!' };
    },
    messages: [
      `src/data/bands/chk-chk-chk.json: name: the band name "!!!" has no letter or digit to make a slug of; ${WRITE_BAND_SLUG('!!!')}`,
    ],
  },
  {
    rule: 'a slug written for a band name that is not lower-case ASCII letters and digits joined by hyphens',
    change: motorheadBand('src/data/bands/motörhead.json'),
    slugs: { Motörhead: 'motörhead' },
    messages: [
      'src/data/bands/motörhead.json: name: the slug written for "Motörhead" in artistSlugOverrides in src/lib/data/artistSlugs.ts, "motörhead", must be lower-case ASCII letters and digits joined by hyphens',
    ],
  },
  {
    rule: 'two band files with one name',
    change: (files) => (files.bands['src/data/more-bands/test-band.json'] = { name: 'Test Band' }),
    messages: [`${BAND_FILE}, src/data/more-bands/test-band.json: name: these files have the same name "Test Band"`],
  },
  {
    rule: 'a band file whose name no song entry carries',
    change: (files) => (files.bands['src/data/bands/unknown-band.json'] = { name: 'Unknown Band' }),
    messages: [
      `src/data/bands/unknown-band.json: name: no song entry has "band": "Unknown Band": give it to the band's songs in the artist files, or delete this file`,
    ],
  },
  {
    rule: 'a title with a character that is not plain ASCII and no slug (in a band without a band file)',
    change: (files) => (files.first.songs[4].title = 'Other Sóng'),
    messages: [
      `${FIRST}: songs[4].slug: missing: the title "Other Sóng" has a character that is not plain ASCII ("ó"), and the slug rule keeps only ASCII letters and digits; ${WRITE_SLUG}`,
    ],
  },
  {
    rule: 'a title without a letter or digit and no slug',
    change: (files) => (files.second.songs[0].title = '?!'),
    messages: [`${SECOND}: songs[0].slug: missing: the title "?!" has no letter or digit to make a slug of; ${WRITE_SLUG}`],
  },
  {
    rule: 'within one band, two different titles that make the same slug',
    change: (files) => (files.second.songs[0].title = 'Song two!'),
    messages: [
      `${FIRST} songs[1], ${SECOND} songs[0]: slug: the titles "Song Two", "Song two!" of Test Band make the same song slug "test-band-song-two": give one of them a slug of its own`,
    ],
  },
  {
    rule: "within one band, a title whose slug is another title's",
    change: (files) => (files.second.songs[0].slug = 'song-two'),
    messages: [
      `${FIRST} songs[1], ${SECOND} songs[0]: slug: the titles "Song Two", "Song Three" of Test Band make the same song slug "test-band-song-two": give one of them a slug of its own`,
    ],
  },
  {
    rule: 'within one band, the same title with a slug on one entry and none on another',
    change: (files) => (files.second.songs[1].slug = 'song-one'),
    messages: [
      `${FIRST} songs[0], ${FIRST} songs[2], ${SECOND} songs[1]: slug: the entries of "Song One" (Test Band) give different slugs (none, "song-one"): give each the same slug, or none`,
    ],
  },
  {
    rule: 'within one band, the same title with two different slugs',
    change: (files) => {
      files.first.songs[0].slug = 'song-one';
      files.first.songs[2].slug = 'song-one';
      files.second.songs[1].slug = 'song-1';
    },
    messages: [
      `${FIRST} songs[0], ${FIRST} songs[2], ${SECOND} songs[1]: slug: the entries of "Song One" (Test Band) give different slugs ("song-one", "song-1"): give each the same slug, or none`,
    ],
  },
  {
    rule: 'one song slug reached by two songs of different bands (one of them without a band file)',
    change: (files) => {
      files.first.bands.push('Test');
      files.first.songs.push({ title: 'Band Song One', tuning: 'dropD', band: 'Test', sources: ['mag'] });
    },
    messages: [
      `${FIRST} songs[0], ${FIRST} songs[2], ${SECOND} songs[1], ${FIRST} songs[5]: slug: "Song One" (Test Band), "Band Song One" (Test), songs of different bands, make the same song slug "test-band-song-one": give one of them a slug of its own`,
    ],
  },
];
