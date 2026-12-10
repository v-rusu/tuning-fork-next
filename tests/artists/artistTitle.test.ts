/**
 * The title of an artist page (`artistTitle` and `artistMeta` in
 * `src/lib/seo/meta.ts`): it names strings only when the artist has a strings
 * entry. An artist with `"strings": []` takes `seo.artistTitle.bandNoStrings`
 * or `.noBandNoStrings`, which name the gear and the setup instead, so every
 * such artist must have both on the page.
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

/** The page's words for the gear (`artists.gear`) and the setup (`artists.gearNotes`). */
const GEAR_WORDS: Record<Locale, RegExp> = { en: /\bgear\b/i, es: /\bequipo\b/i, de: /\bequipment\b/i, fr: /\bmatériel\b/i };
const SETUP_WORDS: Record<Locale, RegExp> = { en: /\bsetup\b/i, es: /\bajuste\b/i, de: /\bsetup\b/i, fr: /\bréglages\b/i };

const MAX_TITLE = 70;
const MAX_BRANDED_TITLE = 60;
const BRAND_SUFFIX = ' | TuningFork';
const length = (text: string) => [...text].length;

/** The title rule of `meta-core.ts`: at most 70 characters, branded only within 60. */
function expectWithinLengthRule(title: string) {
  expect(length(title)).toBeLessThanOrEqual(MAX_TITLE);
  if (title.endsWith(BRAND_SUFFIX)) expect(length(title)).toBeLessThanOrEqual(MAX_BRANDED_TITLE);
}

/**
 * The title worked out here from the locale file: the case by band and strings
 * entry, then the first form of at most 70 characters, branded within 60.
 */
function expectedTitle(locale: Locale, artist: { name: string; band?: string; strings: unknown[] }): string {
  const forms = LOCALES[locale].seo.artistTitle;
  const list = artist.band
    ? artist.strings.length > 0 ? forms.band : forms.bandNoStrings
    : artist.strings.length > 0 ? forms.noBand : forms.noBandNoStrings;
  const filled = list.map((form) => form.replace('{name}', artist.name).replace('{band}', artist.band ?? ''));
  const title = filled.find((candidate) => length(candidate) <= MAX_TITLE)!;
  return length(title + BRAND_SUFFIX) <= MAX_BRANDED_TITLE ? title + BRAND_SUFFIX : title;
}

describe('artist titles', () => {
  const artists = getAllArtists();
  const withoutStrings = artists.filter((artist) => artist.strings.length === 0);

  it('the real data has artists without strings, with and without a band', () => {
    expect(withoutStrings.some((artist) => artist.band)).toBe(true);
    expect(withoutStrings.some((artist) => !artist.band)).toBe(true);
  });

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

    it(`${locale}: every form without strings names the gear and no strings, and the longer ones the setup`, () => {
      const forms = LOCALES[locale].seo.artistTitle;
      for (const key of ['bandNoStrings', 'noBandNoStrings'] as const) {
        expect(forms[key].length).toBeGreaterThan(1);
        for (const form of forms[key]) {
          expect(form.startsWith('{name}'), form).toBe(true);
          expect(GEAR_WORDS[locale].test(form), form).toBe(true);
          expect(STRINGS_WORDS[locale].test(form), form).toBe(false);
        }
        expect(SETUP_WORDS[locale].test(forms[key][0]), forms[key][0]).toBe(true);
      }
    });
  }

  it('every artist without strings has gear and setup notes, which the forms without strings name', () => {
    for (const artist of withoutStrings) {
      expect(artist.gear.length, artist.slug).toBeGreaterThan(0);
      expect(artist.text.setup.length, artist.slug).toBeGreaterThan(0);
    }
  });

  it('titles stay unique within a language', () => {
    for (const locale of locales) {
      const titles = artists.map((artist) => artistTitle(locale, artist));
      expect(new Set(titles).size).toBe(titles.length);
    }
  });

  it('a made-up artist without strings, with a long name and band, gets a title within the length rule', () => {
    const name = 'Bartholomew Featherstone & Ines Oakhurst';
    const band = 'The Quiet Unravelling Orchestra';
    expect(length(name)).toBeGreaterThan(Math.max(...artists.map((artist) => length(artist.name))));
    expect(length(band)).toBeGreaterThan(Math.max(...artists.map((artist) => length(artist.band ?? ''))));
    for (const locale of locales) {
      for (const madeUp of [{ name, band, strings: [] }, { name, band: undefined, strings: [] }]) {
        const title = artistTitle(locale, madeUp);
        expectWithinLengthRule(title);
        expect(title.startsWith(name), title).toBe(true);
        expect(STRINGS_WORDS[locale].test(title), title).toBe(false);
        expect(GEAR_WORDS[locale].test(title), title).toBe(true);
      }
    }
  });
});
