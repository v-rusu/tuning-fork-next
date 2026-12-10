/**
 * The title of an artist page (`artistTitle` and `artistMeta` in
 * `src/lib/seo/meta.ts`): it names strings only when the artist has a strings
 * entry. An artist with `"strings": []` takes `seo.artistTitle.bandNoStrings`
 * or `.noBandNoStrings`: the forms of `.band` and `.noBand` with the strings
 * and the gauge taken out and no other word put in. They say "setup" in en, de
 * and fr and "equipo" (the gear) in es, so every such artist must have setup
 * notes and gear on the page.
 *
 * The checks on the real artist files hold for any data; the two cases (with
 * and without a band) are checked on made-up artists, so none of them needs
 * a real artist without strings.
 *
 * Vitest runs without the `@/` alias that `meta.ts` and the modules it uses
 * import by: the mocks hand them the real modules.
 */
import { describe, expect, it, vi } from 'vitest';
import en from '../../src/i18n/locales/en.json';
import es from '../../src/i18n/locales/es.json';
import de from '../../src/i18n/locales/de.json';
import fr from '../../src/i18n/locales/fr.json';
import { getAllArtists } from '../../src/lib/data/artists';
import { artistMeta, artistTitle } from '../../src/lib/seo/meta';

vi.mock('@/i18n/utils', () => import('../../src/i18n/utils'));
vi.mock('@/lib/seo/meta-core', () => import('../../src/lib/seo/meta-core'));
vi.mock('@/lib/data/frequencies', () => import('../../src/lib/data/frequencies'));
vi.mock('@/lib/data/chords', () => import('../../src/lib/data/chords'));
vi.mock('@/lib/data/artistModel', () => import('../../src/lib/data/artistModel'));
vi.mock('@/components/artists/sourcedDescription', () => import('../../src/components/artists/sourcedDescription'));
vi.mock('@/components/artists/BrowseTuningMeta', () => import('../../src/components/artists/BrowseTuningMeta'));

const LOCALES = { en, es, de, fr } as const;
type Locale = keyof typeof LOCALES;
const locales = Object.keys(LOCALES) as Locale[];

/** Each language's words for strings and for their gauge, as its `seo.artistTitle` forms write them. */
const STRINGS_WORDS: Record<Locale, RegExp> = {
  en: /\bstrings?\b|\bgauge/i,
  es: /\bcuerdas?\b|\bcalibre/i,
  de: /saite/i,
  fr: /\bcordes?\b|\btirant/i,
};

/**
 * What the forms without strings say instead: the setup in en, de and fr
 * ("Guitar Setup", "Gitarren-Setup", "setup"), and in es "equipo", the word of
 * the page's gear heading (`artists.gear`).
 */
const NO_STRINGS_WORDS: Record<Locale, RegExp> = { en: /\bsetup\b/i, es: /\bequipo\b/i, de: /\bsetup\b/i, fr: /\bsetup\b/i };

/** The words of a form, placeholders included. */
const words = (form: string) => form.toLocaleLowerCase().split(/[^\p{L}]+/u).filter(Boolean);

const MAX_TITLE = 70;
const MAX_BRANDED_TITLE = 60;
const BRAND_SUFFIX = ' | TuningFork';
const length = (text: string) => [...text].length;

/** The title rule of `meta-core.ts`: at most 70 characters, branded only within 60. */
function expectWithinLengthRule(title: string) {
  expect(length(title)).toBeLessThanOrEqual(MAX_TITLE);
  if (title.endsWith(BRAND_SUFFIX)) expect(length(title)).toBeLessThanOrEqual(MAX_BRANDED_TITLE);
}

/** What `artistTitle` reads of an artist. */
type TitleArtist = Parameters<typeof artistTitle>[1];

/** The forms of an artist's case: by band, and by strings entry. */
function formsOf(locale: Locale, artist: TitleArtist): string[] {
  const forms = LOCALES[locale].seo.artistTitle;
  if (artist.band) return artist.strings.length > 0 ? forms.band : forms.bandNoStrings;
  return artist.strings.length > 0 ? forms.noBand : forms.noBandNoStrings;
}

/** The first of `forms`, filled, of at most 70 characters; undefined when none fits. */
const firstFit = (forms: string[], artist: TitleArtist) =>
  forms
    .map((form) => form.replace('{name}', artist.name).replace('{band}', artist.band ?? ''))
    .find((candidate) => length(candidate) <= MAX_TITLE);

/** The title worked out here from the locale file: the first form of the artist's case that fits, branded within 60. */
function expectedTitle(locale: Locale, artist: TitleArtist): string {
  const title = firstFit(formsOf(locale, artist), artist);
  if (title === undefined) throw new Error(`no form fits ${artist.name}`);
  return length(title + BRAND_SUFFIX) <= MAX_BRANDED_TITLE ? title + BRAND_SUFFIX : title;
}

/** Made-up artists: short and long names, with and without a band. */
const SHORT_NAME = 'Ann Lee';
const LONG_NAME = 'Bartholomew Featherstone & Ines Oakhurst';
const SHORT_BAND = 'The Fens';
const LONG_BAND = 'The Quiet Unravelling Orchestra';
const madeUp = (name: string, band: string | undefined, strings: TitleArtist['strings']): TitleArtist => ({ name, band, strings });
const A_STRINGS_ENTRY: TitleArtist['strings'] = [{ brand: 'Maker', set: 'Regular', gauges: [0.01, 0.046], range: true, sources: ['mag'] }];

describe('artist titles', () => {
  const artists = getAllArtists();

  for (const locale of locales) {
    it(`${locale}: names strings if and only if the artist has a strings entry`, () => {
      for (const artist of artists) {
        const { title } = artistMeta(locale, artist);
        expect(title).toBe(artistTitle(locale, artist));
        expect(title.startsWith(artist.name), title).toBe(true);
        expect(STRINGS_WORDS[locale].test(title), `${artist.slug}: ${title}`).toBe(artist.strings.length > 0);
        expectWithinLengthRule(title);
      }
    });

    it(`${locale}: the title is the first form of the artist's case that fits`, () => {
      for (const artist of artists) {
        expect(artistTitle(locale, artist)).toBe(expectedTitle(locale, artist));
      }
    });

    it(`${locale}: the forms without strings are the forms with strings less the strings: no new word`, () => {
      const forms = LOCALES[locale].seo.artistTitle;
      const present = new Set([...forms.band, ...forms.noBand].flatMap(words));
      for (const key of ['bandNoStrings', 'noBandNoStrings'] as const) {
        expect(forms[key].length).toBeGreaterThan(0);
        for (const form of forms[key]) {
          expect(form.startsWith('{name}'), form).toBe(true);
          expect(STRINGS_WORDS[locale].test(form), form).toBe(false);
          expect(NO_STRINGS_WORDS[locale].test(form), form).toBe(true);
          expect(words(form).filter((word) => !present.has(word)), form).toEqual([]);
        }
      }
      expect(forms.bandNoStrings.some((form) => form.includes('({band})'))).toBe(true);
      expect(forms.bandNoStrings.some((form) => !form.includes('{band}'))).toBe(true);
    });

    it(`${locale}: made-up artists, short and long names, with and without a band`, () => {
      for (const name of [SHORT_NAME, LONG_NAME]) {
        for (const band of [SHORT_BAND, LONG_BAND, undefined]) {
          const withoutStrings = madeUp(name, band, []);
          const title = artistTitle(locale, withoutStrings);
          expect(title).toBe(expectedTitle(locale, withoutStrings));
          expectWithinLengthRule(title);
          expect(title.startsWith(name), title).toBe(true);
          expect(STRINGS_WORDS[locale].test(title), title).toBe(false);
          expect(NO_STRINGS_WORDS[locale].test(title), title).toBe(true);
          if (band && name === SHORT_NAME) expect(title, title).toContain(`(${band})`);
          if (!band) expect(title, title).not.toContain('(');
        }
        // With a strings entry the same made-up artists name strings. Not the long name with a band: the
        // `band` forms with strings fit it only in en with the short band, and throw in es, de and fr.
        for (const band of name === SHORT_NAME ? [SHORT_BAND, undefined] : [undefined]) {
          const withStrings = madeUp(name, band, A_STRINGS_ENTRY);
          const title = artistTitle(locale, withStrings);
          expect(title).toBe(expectedTitle(locale, withStrings));
          expect(STRINGS_WORDS[locale].test(title), title).toBe(true);
        }
      }
    });

    it(`${locale}: any name the forms with strings fit, the forms without strings fit too`, () => {
      for (let size = 1; size <= MAX_TITLE; size++) {
        const name = 'x'.repeat(size);
        for (const band of [SHORT_BAND, LONG_BAND, undefined]) {
          const withStrings = madeUp(name, band, A_STRINGS_ENTRY);
          const withoutStrings = madeUp(name, band, []);
          if (firstFit(formsOf(locale, withStrings), withStrings) === undefined) continue;
          expect(firstFit(formsOf(locale, withoutStrings), withoutStrings), `${size} ${band}`).toBeDefined();
        }
      }
    });
  }

  it('every artist without strings has setup notes and gear, which the forms without strings name (setup; es "equipo")', () => {
    for (const artist of artists.filter((a) => a.strings.length === 0)) {
      expect(artist.text.setup.length, artist.slug).toBeGreaterThan(0);
      expect(artist.gear.length, artist.slug).toBeGreaterThan(0);
    }
  });

  it('titles stay unique within a language', () => {
    for (const locale of locales) {
      const titles = artists.map((artist) => artistTitle(locale, artist));
      expect(new Set(titles).size).toBe(titles.length);
    }
  });
});
