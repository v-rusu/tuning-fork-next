/**
 * The browse-by-tuning pages (`/browse/tuning/<tuning>/`): the songs they list
 * (`src/lib/data/tuningSongs.ts`), checked against a direct read of the artist
 * files and against the catalogue, and their titles and descriptions
 * (`src/components/artists/BrowseTuningMeta.ts`) on the real `seo` strings of
 * the four locale files. The tests check rules on today's files, not today's
 * numbers or which pages have songs: an artist or a song added changes
 * nothing here. What a page without songs does is shown on made-up data.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import en from '../../src/i18n/locales/en.json';
import es from '../../src/i18n/locales/es.json';
import de from '../../src/i18n/locales/de.json';
import fr from '../../src/i18n/locales/fr.json';
import { getAllArtists, getAllUsedTunings, getArtistsByTuning, guitarTunings, type Artist, type ArtistSong } from '../../src/lib/data/artists';
import { getAllSongs, getSongBySlug, getSongOfEntry, type Song } from '../../src/lib/data/bands';
import type { Tuning } from '../../src/lib/data/instruments';
import { getTuningSongs, tuningSongCount, tuningSongGroups, tuningSongParts } from '../../src/lib/data/tuningSongs';
import { pageSources } from '../../src/lib/songs/sources';
import {
  browseTuningDescriptionCandidates,
  browseTuningTitleCandidates,
  type BrowseTuningInput,
  type BrowseTuningStrings,
} from '../../src/components/artists/BrowseTuningMeta';

const LOCALES = { en, es, de, fr } as const;
type Locale = keyof typeof LOCALES;
const LOCALE_IDS = Object.keys(LOCALES) as Locale[];

// ---------------------------------------------------------------- the files, read directly

const ARTIST_DIR = new URL('../../src/data/artists/', import.meta.url);

interface RawSong {
  title: string;
  tuning: string | { label: string; notes: string[] };
  band?: string;
}
interface RawArtist {
  name: string;
  songs: RawSong[];
}

/** Every artist file as JSON, by file name. */
const RAW: [string, RawArtist][] = readdirSync(ARTIST_DIR)
  .filter((name) => name.endsWith('.json'))
  .sort()
  .map((name) => [name, JSON.parse(readFileSync(new URL(name, ARTIST_DIR), 'utf8')) as RawArtist]);

/** The song entries of the files whose `tuning` is this site tuning's id: "<artist name> | <title>". */
const directRead = (tuning: Tuning) =>
  RAW.flatMap(([, artist]) => artist.songs.filter((song) => song.tuning === tuning.id).map((song) => `${artist.name} | ${song.title}`));

const rowKeys = (tuning: Tuning) =>
  getTuningSongs(tuning).flatMap((group) => group.rows.map((row) => `${group.artist.name} | ${row.part.song.title}`));

/** The number of different titles among the song entries of the files in this tuning, read directly. */
const directTitleCount = (tuning: Tuning) =>
  new Set(RAW.flatMap(([, artist]) => artist.songs.filter((song) => song.tuning === tuning.id).map((song) => song.title))).size;

// ---------------------------------------------------------------- made-up pages

const tuningById = (id: string) => guitarTunings.find((tuning) => tuning.id === id)!;
const DROP_D = tuningById('dropD');
const STANDARD = tuningById('standard');

/**
 * A made-up guitarist: a real artist object with another name and these
 * songs, each citing the first source of that artist's file.
 */
function madeUpArtist(name: string, songs: { title: string; tuning: Tuning; band?: string }[]): Artist {
  const base = getAllArtists()[0];
  return {
    ...base,
    name,
    slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    songs: songs.map(
      (song): ArtistSong => ({
        title: song.title,
        ref: { kind: 'site', tuning: song.tuning },
        ...(song.band !== undefined && { band: song.band }),
        sources: [base.sources[0].id],
      }),
    ),
  };
}

// ---------------------------------------------------------------- the songs of a page

describe('browse-by-tuning pages: the songs', () => {
  it('there are pages to check (else the tests on the real files say nothing)', () => {
    expect(getAllUsedTunings().length).toBeGreaterThan(0);
  });

  it('every page lists exactly the song entries in its tuning that a direct read of the files gives: count and titles', () => {
    for (const tuning of getAllUsedTunings()) {
      const rows = rowKeys(tuning);
      const read = directRead(tuning);
      expect(rows.length, tuning.slug).toBe(read.length);
      expect([...rows].sort(), tuning.slug).toEqual([...read].sort());
    }
  });

  it('groups follow the cards, one per guitarist with songs in the tuning, each in the order of the file', () => {
    for (const tuning of getAllUsedTunings()) {
      const groups = getTuningSongs(tuning);
      const cards = getArtistsByTuning(tuning);
      const withSongs = cards.filter((artist) => artist.songs.some((song) => song.ref.kind === 'site' && song.ref.tuning.id === tuning.id));
      expect(groups.map((group) => group.artist), tuning.slug).toEqual(withSongs);
      for (const group of groups) {
        const raw = RAW.find(([, artist]) => artist.name === group.artist.name)![1];
        const titles = raw.songs.filter((song) => song.tuning === tuning.id).map((song) => song.title);
        expect(group.rows.map((row) => row.part.song.title), `${tuning.slug}: ${group.artist.name}`).toEqual(titles);
        for (const row of group.rows) expect(row.part.artist, `${tuning.slug}: ${row.part.song.title}`).toBe(group.artist);
      }
    }
  });

  it('the number of songs of every page is the number of different titles a direct read of the files gives', () => {
    for (const tuning of getAllUsedTunings()) {
      expect(tuningSongCount(getTuningSongs(tuning)), tuning.slug).toBe(directTitleCount(tuning));
    }
  });

  it('a tuning without songs in the files gives no rows, no group and no song', () => {
    for (const tuning of guitarTunings.filter((tuning) => directRead(tuning).length === 0)) {
      expect(getTuningSongs(tuning), tuning.slug).toEqual([]);
    }
  });

  it('made up: a page whose guitarists have no song in its tuning has no rows, no Sources and no song to count', () => {
    const artists = [madeUpArtist('Test Player', [{ title: 'Elsewhere', tuning: STANDARD }]), madeUpArtist('Other Player', [])];
    const groups = tuningSongGroups(artists, DROP_D, () => undefined);
    expect(groups).toEqual([]);
    expect(tuningSongParts(groups)).toEqual([]);
    expect(pageSources(tuningSongParts(groups)).sources).toEqual([]);
    expect(tuningSongCount(groups)).toBe(0);
  });

  it('made up: a title two guitarists share is a row under each and counts once', () => {
    const artists = [
      madeUpArtist('Test Player', [
        { title: 'Shared Song', tuning: DROP_D },
        { title: 'Own Song', tuning: DROP_D },
        { title: 'Elsewhere', tuning: STANDARD },
      ]),
      madeUpArtist('Other Player', [{ title: 'Shared Song', tuning: DROP_D }]),
    ];
    const groups = tuningSongGroups(artists, DROP_D, () => undefined);
    expect(groups.map((group) => [group.artist.name, group.rows.map((row) => row.part.song.title)])).toEqual([
      ['Test Player', ['Shared Song', 'Own Song']],
      ['Other Player', ['Shared Song']],
    ]);
    expect(tuningSongParts(groups)).toHaveLength(3);
    expect(tuningSongCount(groups)).toBe(2);
  });

  it('made up: a row carries the song page its entry has, and none where there is none', () => {
    const artist = madeUpArtist('Test Player', [
      { title: 'Published', tuning: DROP_D, band: 'Test Band' },
      { title: 'Unpublished', tuning: DROP_D, band: 'Test Band' },
      { title: 'Solo', tuning: DROP_D },
    ]);
    const song = { slug: 'test-band-published', title: 'Published' } as Song;
    const groups = tuningSongGroups([artist], DROP_D, (entry) => (entry.title === 'Published' ? song : undefined));
    expect(groups[0].rows.map((row) => [row.part.song.title, row.part.song.band, row.song])).toEqual([
      ['Published', 'Test Band', song],
      ['Unpublished', 'Test Band', undefined],
      ['Solo', undefined, undefined],
    ]);
  });

  it('a linked row links a song page of the catalogue, the song its entry is a part of', () => {
    const published = new Set(getAllSongs());
    for (const tuning of getAllUsedTunings()) {
      for (const row of getTuningSongs(tuning).flatMap((group) => group.rows)) {
        if (!row.song) continue;
        const what = `${tuning.slug}: ${row.part.artist.name} ${row.part.song.title}`;
        expect(published.has(row.song), what).toBe(true);
        expect(getSongBySlug(row.song.slug), what).toBe(row.song);
        expect(row.song.parts.some((part) => part.artist === row.part.artist && part.song === row.part.song), what).toBe(true);
      }
    }
  });

  it('every entry the catalogue has a page for is linked, and only those', () => {
    for (const tuning of getAllUsedTunings()) {
      const rows = getTuningSongs(tuning).flatMap((group) => group.rows);
      for (const row of rows) {
        expect(row.song, `${tuning.slug}: ${row.part.artist.name} ${row.part.song.title}`).toBe(getSongOfEntry(row.part.song));
      }
      // From the catalogue's side: each part of a published song in this tuning is a linked row.
      for (const song of getAllSongs()) {
        for (const part of song.parts.filter((part) => part.song.ref.kind === 'site' && part.song.ref.tuning.id === tuning.id)) {
          const row = rows.find((candidate) => candidate.part.artist === part.artist && candidate.part.song === part.song);
          expect(row?.song, `${tuning.slug}: ${song.slug} ${part.artist.name}`).toBe(song);
        }
      }
    }
  });

  it('every row cites at least one source; the citations and the Sources list match, both ways', () => {
    for (const tuning of getAllUsedTunings()) {
      const groups = getTuningSongs(tuning);
      const parts = tuningSongParts(groups);
      const { sources, cites } = pageSources(parts);
      expect(sources.map((source) => source.number), tuning.slug).toEqual(sources.map((_, index) => index + 1));
      const cited = new Set<number>();
      for (const part of parts) {
        const numbers = cites.get(part)!;
        expect(numbers.length, `${tuning.slug}: ${part.artist.name} ${part.song.title}`).toBeGreaterThan(0);
        for (const number of numbers) {
          expect(number, tuning.slug).toBeGreaterThanOrEqual(1);
          expect(number, tuning.slug).toBeLessThanOrEqual(sources.length);
          cited.add(number);
        }
      }
      expect(cited.size, tuning.slug).toBe(sources.length);
    }
  });
});

// ---------------------------------------------------------------- titles and descriptions

const MAX_TITLE = 70;
const MAX_BRANDED_TITLE = 60;
const MIN_DESCRIPTION = 70;
const MAX_DESCRIPTION = 160;
const length = (text: string) => [...text].length;

/** The `seo` templates of a locale file, and the `fill` of `meta-core.ts` (which the tests cannot import). */
function strings(locale: Locale): BrowseTuningStrings {
  const seo = LOCALES[locale].seo as Record<string, unknown>;
  return {
    templates: (key) => {
      const value = key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], seo);
      if (typeof value === 'string') return [value];
      if (Array.isArray(value) && value.length > 0) return value as string[];
      throw new Error(`missing seo.${key} in ${locale}`);
    },
    fill: (template, params) =>
      template.replace(/\{(\w+)\}/g, (_, name: string) => {
        if (params[name] === undefined) throw new Error(`no value for {${name}} in "${template}"`);
        return String(params[name]);
      }),
  };
}

/** The title rule of `meta-core.ts`: the first candidate of at most 70 characters, branded if that stays within 60. */
function title(locale: Locale, input: BrowseTuningInput): string {
  const found = browseTuningTitleCandidates(locale, input, strings(locale)).find((candidate) => length(candidate) <= MAX_TITLE);
  if (found === undefined) throw new Error(`${locale}: no title for ${JSON.stringify(input)}`);
  return length(`${found} | TuningFork`) <= MAX_BRANDED_TITLE ? `${found} | TuningFork` : found;
}

/** The description rule of `meta-core.ts`: the first candidate of 70 to 160 characters. */
function description(locale: Locale, input: BrowseTuningInput): string {
  const found = browseTuningDescriptionCandidates(locale, input, strings(locale)).find(
    (candidate) => length(candidate) >= MIN_DESCRIPTION && length(candidate) <= MAX_DESCRIPTION,
  );
  if (found === undefined) throw new Error(`${locale}: no description for ${JSON.stringify(input)}`);
  return found;
}

/**
 * What `browseTuningMeta` in `meta.ts` gets for the page: its tuning's name,
 * its guitarists (those who list it first, first) and its number of songs, as
 * `BrowseTuningPage.astro` counts them (`tuningSongCount`).
 */
function pageInput(locale: Locale, tuning: Tuning): BrowseTuningInput {
  const listsFirst = (artist: Artist) => artist.firstTuning.ref.kind === 'site' && artist.firstTuning.ref.tuning.id === tuning.id;
  const artists = [...getArtistsByTuning(tuning)].sort((a, b) => Number(listsFirst(b)) - Number(listsFirst(a)));
  return {
    tuning: (LOCALES[locale].tunings as Record<string, string>)[tuning.id],
    artists: artists.map((artist) => artist.name),
    songs: tuningSongCount(getTuningSongs(tuning)),
  };
}

/** The word for songs in each language, matched against each word of a title in lower case. */
const SONG_WORD: Record<Locale, RegExp> = {
  en: /^songs?$/u,
  es: /^(canci[oó]n|canciones)$/u,
  de: /^songs?$/u,
  fr: /^morceaux?$/u,
};
const hasSongWord = (locale: Locale, text: string) => (text.toLowerCase().match(/\p{L}+/gu) ?? []).some((word) => SONG_WORD[locale].test(word));

/** "de" (or "du", "des") followed by a word that starts with a vowel, accented or not: French elides it. */
const DE_BEFORE_VOWEL = /\b(de|du|des)\s+[aeiou]/i;
const deBeforeVowel = (text: string) => DE_BEFORE_VOWEL.test(text.normalize('NFD'));

const MADE_UP = [
  { what: 'one guitarist, no songs', artists: ['Eddie Van Halen'], songs: 0 },
  { what: 'one guitarist, one song', artists: ['Eddie Van Halen'], songs: 1 },
  { what: 'one guitarist, several songs', artists: ['Eddie Van Halen'], songs: 12 },
  { what: 'two guitarists, no songs', artists: ['Eddie Van Halen', 'Ace Frehley'], songs: 0 },
  { what: 'two guitarists, one song', artists: ['Eddie Van Halen', 'Ace Frehley'], songs: 1 },
  { what: 'five guitarists, no songs', artists: ['Eddie Van Halen', 'Ace Frehley', 'Angus Young', 'Kurt Cobain', 'Ian Bairnson'], songs: 0 },
  { what: 'five guitarists, many songs', artists: ['Eddie Van Halen', 'Ace Frehley', 'Angus Young', 'Kurt Cobain', 'Ian Bairnson'], songs: 40 },
] as const;

describe('browse-by-tuning pages: titles and descriptions', () => {
  it('the title says "Songs" (canciones, Songs, morceaux) if and only if the page lists songs, on every page in the four languages', () => {
    for (const locale of LOCALE_IDS) {
      for (const tuning of getAllUsedTunings()) {
        const input = pageInput(locale, tuning);
        expect(hasSongWord(locale, title(locale, input)), `${locale} ${tuning.slug}: ${title(locale, input)}`).toBe(input.songs > 0);
      }
    }
  });

  it('the same for made-up pages: one guitarist and several, with and without songs, and for every title template', () => {
    for (const locale of LOCALE_IDS) {
      for (const page of MADE_UP) {
        const input = { tuning: 'Drop D', artists: [...page.artists], songs: page.songs };
        for (const text of browseTuningTitleCandidates(locale, input, strings(locale))) {
          expect(hasSongWord(locale, text), `${locale} ${page.what}: ${text}`).toBe(page.songs > 0);
        }
      }
    }
  });

  it('a page without songs gets a title for one guitarist and another for several', () => {
    for (const locale of LOCALE_IDS) {
      const one = title(locale, { tuning: 'Drop D', artists: ['Kerry King'], songs: 0 });
      const several = title(locale, { tuning: 'Drop D', artists: ['Kerry King', 'Dimebag Darrell'], songs: 0 });
      expect(one, locale).not.toBe(several);
      expect(one, locale).toContain('Kerry King');
      expect(several, locale).not.toContain('Kerry King');
    }
  });

  it('every page gets a title of at most 70 characters and a description of 70 to 160, each unique in its language', () => {
    for (const locale of LOCALE_IDS) {
      const titles = new Set<string>();
      const descriptions = new Set<string>();
      for (const tuning of getAllUsedTunings()) {
        const input = pageInput(locale, tuning);
        titles.add(title(locale, input));
        descriptions.add(description(locale, input));
      }
      expect(titles.size, locale).toBe(getAllUsedTunings().length);
      expect(descriptions.size, locale).toBe(getAllUsedTunings().length);
    }
  });

  it('a description gives the number of different titles a direct read of the files finds, where the page lists songs', () => {
    for (const locale of LOCALE_IDS) {
      const form = (count: number) => (new Intl.PluralRules(locale).select(count) === 'one' ? 'one' : 'other');
      for (const tuning of getAllUsedTunings()) {
        const count = directTitleCount(tuning);
        const text = description(locale, pageInput(locale, tuning));
        expect(hasSongWord(locale, text), `${locale} ${tuning.slug}: ${text}`).toBe(count > 0);
        if (count === 0) continue;
        const songs = strings(locale).fill(strings(locale).templates(`browseTuningDescription.songCount.${form(count)}`)[0], { count });
        expect(text, `${locale} ${tuning.slug}`).toContain(songs);
      }
    }
  });

  it('no description names a string gauge or a part of the repertoire', () => {
    for (const locale of LOCALE_IDS) {
      for (const tuning of getAllUsedTunings()) {
        const text = description(locale, pageInput(locale, tuning));
        expect(text, `${locale} ${tuning.slug}`).not.toMatch(/gauge|calibre|Saitenstärke|tirant|repertorio|répertoire|partie de ses/i);
      }
    }
  });

  it('made up: a page whose guitarists have no song in its tuning gets the title and description without songs', () => {
    const artists = [madeUpArtist('Test Player', [{ title: 'Elsewhere', tuning: STANDARD }]), madeUpArtist('Other Player', [])];
    const songs = tuningSongCount(tuningSongGroups(artists, DROP_D, () => undefined));
    for (const locale of LOCALE_IDS) {
      for (const names of [['Test Player'], ['Test Player', 'Other Player']]) {
        const input = { tuning: (LOCALES[locale].tunings as Record<string, string>).dropD, artists: names, songs };
        expect(hasSongWord(locale, title(locale, input)), `${locale}: ${title(locale, input)}`).toBe(false);
        expect(hasSongWord(locale, description(locale, input)), `${locale}: ${description(locale, input)}`).toBe(false);
        expect(browseTuningDescriptionCandidates(locale, input, strings(locale))).toContain(description(locale, input));
      }
    }
  });

  it('no French description or title puts "de" before a name that starts with a vowel, on the real pages', () => {
    for (const tuning of getAllUsedTunings()) {
      const input = pageInput('fr', tuning);
      for (const text of [
        ...browseTuningDescriptionCandidates('fr', input, strings('fr')),
        ...browseTuningTitleCandidates('fr', input, strings('fr')),
      ]) {
        expect(deBeforeVowel(text), `${tuning.slug}: ${text}`).toBe(false);
      }
    }
  });

  it('no French description or title puts "de" before a name that starts with a vowel: made-up pages with Eddie Van Halen', () => {
    for (const page of MADE_UP) {
      const input = { tuning: 'Drop D', artists: [...page.artists], songs: page.songs };
      const texts = [
        ...browseTuningDescriptionCandidates('fr', input, strings('fr')),
        ...browseTuningTitleCandidates('fr', input, strings('fr')),
      ];
      expect(texts.some((text) => text.includes('Eddie Van Halen')), page.what).toBe(true);
      for (const text of texts) expect(deBeforeVowel(text), `${page.what}: ${text}`).toBe(false);
    }
    // The check finds the fault it looks for.
    expect(deBeforeVowel('1 morceau de Eddie Van Halen')).toBe(true);
    expect(deBeforeVowel('1 morceau d’Éric')).toBe(false);
    expect(deBeforeVowel('1 morceau de Éric')).toBe(true);
  });

  it('made-up pages get a title and a description in every case and language', () => {
    for (const locale of LOCALE_IDS) {
      for (const page of MADE_UP) {
        const input = { tuning: 'Half Step Down', artists: [...page.artists], songs: page.songs };
        expect(() => title(locale, input), `${locale} ${page.what}`).not.toThrow();
        expect(hasSongWord(locale, description(locale, input)), `${locale} ${page.what}: ${description(locale, input)}`).toBe(page.songs > 0);
      }
    }
  });

  it('a page without guitarists, or with a number of songs that is not a count, fails the build', () => {
    expect(() => browseTuningTitleCandidates('en', { tuning: 'Drop D', artists: [], songs: 0 }, strings('en'))).toThrow('without guitarists');
    expect(() => browseTuningDescriptionCandidates('en', { tuning: 'Drop D', artists: ['A'], songs: -1 }, strings('en'))).toThrow(
      'songs must be a count',
    );
  });
});
