/**
 * The meta description of a band page (`bandDescriptionCandidates` and
 * `listForms` in `src/lib/songs/band.ts`): the lead names the band's tunings,
 * and a list too long for 160 characters is cut by the rule written there,
 * never inside a name. The templates are the real `songs.json` strings; the
 * plural key, `fill` and the length rule are those of `src/lib/seo/songs.ts`
 * and `src/lib/seo/meta-core.ts` (which the tests cannot import: they read
 * the locale files through the `@/` alias).
 */
import { describe, expect, it } from 'vitest';
import en from '../../src/i18n/locales/en/songs.json';
import es from '../../src/i18n/locales/es/songs.json';
import de from '../../src/i18n/locales/de/songs.json';
import fr from '../../src/i18n/locales/fr/songs.json';
import { bandDescriptionCandidates, listForms, type BandDescriptionText } from '../../src/lib/songs/band';

const FILES = { en, es, de, fr } as const;
type Locale = keyof typeof FILES;
const LOCALES = Object.keys(FILES) as Locale[];

const length = (text: string) => [...text].length;
const fits = (text: string) => length(text) >= 70 && length(text) <= 160;
const list = (locale: Locale, items: string[]) => new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(items);

function lookup(locale: Locale, key: string): unknown {
  return key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], FILES[locale]);
}

/** The strings as `bandMeta` passes them: a plural form falls back to `other`, as `pluralKey` does. */
function text(locale: Locale): BandDescriptionText {
  const templates = (key: string, n?: number) => {
    let full = key;
    if (n !== undefined) {
      const form = `${key}.${new Intl.PluralRules(locale).select(n)}`;
      full = lookup(locale, form) === undefined ? `${key}.other` : form;
    }
    const value = lookup(locale, full);
    if (typeof value === 'string') return [value];
    if (Array.isArray(value) && value.length > 0) return value as string[];
    throw new Error(`missing songs.${full} in ${locale}`);
  };
  const fill = (template: string, params: Record<string, string | number>) =>
    template.replace(/\{(\w+)\}/g, (_, name: string) => {
      if (params[name] === undefined) throw new Error(`no value for {${name}} in "${template}"`);
      return String(params[name]);
    });
  return { templates, fill, list: (items) => list(locale, items) };
}

const describeBand = (locale: Locale, band: string, tunings: string[]) =>
  bandDescriptionCandidates(band, tunings, text(locale)).find(fits);

/** Names of the length of real ones: described tunings and site tuning names. */
const NAMES = ['Drop D', 'CGCGGE', 'EEBBBB', 'DGDGBE', 'Standard', 'CGDGBE', 'EEEEEE', 'BADGBE', 'Half Step Down', 'Full Step Down', 'Open G', 'DADGAD', 'Drop C#', 'C# Standard'];

describe('the forms of a cut list', () => {
  it('every name, then the first n-1 and "1 more", down to the first and "n-1 more"', () => {
    const more = (left: number) => (left === 1 ? '1 more' : `${left} more`);
    expect(listForms(['A', 'B', 'C', 'D'], (items) => list('en', items), more)).toEqual([
      'A, B, C, and D',
      'A, B, C, and 1 more',
      'A, B, and 2 more',
      'A and 3 more',
    ]);
    expect(listForms(['A'], (items) => list('en', items), more)).toEqual(['A']);
    expect(() => listForms([], (items) => list('en', items), more)).toThrow('a list of no names');
  });
});

describe('the description of a band page', () => {
  it('the candidates: for each form of the list, fullest first, every lead with every text template, preferred first', () => {
    const strings = text('en');
    const candidates = bandDescriptionCandidates('Band', ['A', 'B'], strings);
    const around = strings.templates('band.description.text');
    expect(candidates).toHaveLength(2 * around.length);
    expect(candidates[0]).toBe(strings.fill(around[0], { lead: 'Guitar tunings of songs by Band: A and B.' }));
    expect(candidates[around.length]).toBe(strings.fill(around[0], { lead: 'Guitar tunings of songs by Band: A and 1 more.' }));
  });

  it('one tuning takes the singular lead', () => {
    expect(bandDescriptionCandidates('Band', ['Drop D'], text('en'))[0]).toMatch(/^Guitar tuning of songs by Band: Drop D\. /);
  });

  for (const locale of LOCALES) {
    it(`${locale}: from 1 to ${NAMES.length} tunings and a short or long band name, the first candidate that fits; a list is cut only when no fuller form fits, and never inside a name`, () => {
      for (const band of ['Nirvana', 'Soundgarden', 'Stone Gossard & Mike McCready and the Long Band Name']) {
        for (let n = 1; n <= NAMES.length; n++) {
          const tunings = NAMES.slice(0, n);
          const strings = text(locale);
          const candidates = bandDescriptionCandidates(band, tunings, strings);
          const description = candidates.find(fits);
          expect(description, `${locale} ${band} ${n}`).toBeDefined();
          // Which form of the list it names: the first k tunings, whole, and the rest as "n-k more".
          const perForm = candidates.length / n;
          const form = Math.floor(candidates.indexOf(description!) / perForm);
          const shown = n - form;
          for (const name of tunings.slice(0, shown)) expect(description, `${locale} ${band} ${n}`).toContain(name);
          if (form > 0) {
            const more = strings.fill(strings.templates('band.description.more', form)[0], { count: form });
            expect(description, `${locale} ${band} ${n}`).toContain(list(locale, [...tunings.slice(0, shown), more]));
            // No candidate naming more tunings fits.
            expect(candidates.slice(0, form * perForm).some(fits), `${locale} ${band} ${n}`).toBe(false);
          }
        }
      }
    });
  }

  it('the list is cut where the full list does not fit with any template: 14 tunings, then fewer, in every language', () => {
    for (const locale of LOCALES) {
      const description = describeBand(locale, 'Soundgarden', NAMES)!;
      expect(description, locale).not.toContain(list(locale, NAMES));
      expect(fits(description), locale).toBe(true);
    }
  });

  it('the plural of "more" follows the number left: one and other', () => {
    expect(text('en').templates('band.description.more', 1)).toEqual(['1 more']);
    expect(text('fr').fill(text('fr').templates('band.description.more', 3)[0], { count: 3 })).toBe('3 autres');
    expect(text('de').templates('band.description.more', 1)).toEqual(['eine weitere']);
    expect(text('es').fill(text('es').templates('band.description.more', 2)[0], { count: 2 })).toBe('2 más');
  });
});
