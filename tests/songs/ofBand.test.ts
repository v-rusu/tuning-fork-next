/**
 * French "de" or "d'" before a band (`fillBand` in `src/lib/songs/band.ts`),
 * on the real `songs.json` strings. The twelve French texts that name the band
 * after "de" write `{ofBand}`, filled from `ofBand.vowel` ("d'{band}") before a
 * band that starts with a vowel and `ofBand.other` ("de {band}") otherwise, by
 * `startsWithVowel`, the rule of the French artist descriptions. `fill` and the
 * key lookup mirror `src/lib/seo/meta-core.ts` and `src/lib/seo/songs.ts`
 * (which the tests cannot import: they read the locale files through the `@/`
 * alias); `fillSongs` there is `fillBand` with those two. The published bands
 * (Nirvana, Sonic Youth, Soundgarden) start with a consonant, so the names
 * here are ones the data does not have yet.
 */
import { describe, expect, it } from 'vitest';
import en from '../../src/i18n/locales/en/songs.json';
import es from '../../src/i18n/locales/es/songs.json';
import de from '../../src/i18n/locales/de/songs.json';
import fr from '../../src/i18n/locales/fr/songs.json';
import { bandDescriptionCandidates, fillBand, type BandDescriptionText } from '../../src/lib/songs/band';

const FILES = { en, es, de, fr } as const;
type Locale = keyof typeof FILES;

function lookup(file: unknown, key: string): unknown {
  return key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], file);
}

/** The strings of a file as `bandMeta` passes them (a plural form falls back to `other`, as `pluralKey` does). */
function text(locale: Locale, file: unknown = FILES[locale]): BandDescriptionText {
  const templates = (key: string, n?: number) => {
    let full = key;
    if (n !== undefined) {
      const form = `${key}.${new Intl.PluralRules(locale).select(n)}`;
      full = lookup(file, form) === undefined ? `${key}.other` : form;
    }
    const value = lookup(file, full);
    if (typeof value === 'string') return [value];
    if (Array.isArray(value) && value.length > 0) return value as string[];
    throw new Error(`missing songs.${full} in ${locale}`);
  };
  const fill = (template: string, params: Record<string, string | number>) =>
    template.replace(/\{(\w+)\}/g, (_, name: string) => {
      if (params[name] === undefined) throw new Error(`no value for {${name}} in "${template}"`);
      return String(params[name]);
    });
  return { templates, fill, list: (items) => new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(items) };
}

/** Every template of a key: a string is a list of one. */
const templatesOf = (locale: Locale, key: string) => text(locale).templates(key);

/** The twelve texts whose French templates write "de" before the band, and where the pages fill them. */
const TWELVE = [
  'sameTuning.one', // the song page's heading over the band's other songs (SongPage.astro, `count`)
  'sameTuning.other',
  'description.lead.onePart', // the song page's meta description (`songMeta`)
  'description.lead.oneTuning.one',
  'description.lead.oneTuning.other',
  'bandLink', // the song page's link to the band page (SongPage.astro, `t`)
  'band.lead.one.one', // the band page's lead (`bandLeadSentence`)
  'band.lead.one.other',
  'band.lead.other.one',
  'band.lead.other.other',
  'band.description.lead.one', // the band page's meta description (`bandDescriptionCandidates`)
  'band.description.lead.other',
];

/** The values of the other placeholders of a text, as the pages pass them (the band lead's `{tunings}` is a number, the description's a list). */
function valuesOf(key: string): Record<string, string | number> {
  if (key.startsWith('band.lead.')) return { songs: 3, tunings: 2 };
  if (key.startsWith('band.description.lead.')) return { tunings: 'Drop D et Standard' };
  return { song: 'Test Song', artist: 'Test Player', artists: 'Test Player et Other Player', tuning: 'Drop D', count: 2 };
}

const VOWEL = ['Alice in Chains', 'AC/DC', 'Iron Maiden', 'Ozzy Osbourne'];
const OTHER = ['Nirvana', 'Hole', 'Yes'];

const leaves = (value: unknown, path = ''): [string, string[]][] =>
  typeof value === 'string'
    ? [[path, [value]]]
    : Array.isArray(value)
      ? [[path, value as string[]]]
      : Object.entries(value as Record<string, unknown>).flatMap(([key, inner]) => leaves(inner, path ? `${path}.${key}` : key));

describe('French "de" or "d\'" before a band', () => {
  it('the French texts that write {ofBand} are the twelve, in the first template of each description lead', () => {
    const writing = leaves(fr).filter(([, templates]) => templates.some((template) => template.includes('{ofBand}')));
    expect(writing.map(([path]) => path)).toEqual(TWELVE);
    for (const key of ['description.lead.onePart', 'description.lead.oneTuning.one', 'description.lead.oneTuning.other']) {
      // The second template is the lead without the band, for a description that would be too long.
      expect(templatesOf('fr', key).map((template) => template.includes('{ofBand}')), key).toEqual([true, false]);
    }
  });

  for (const band of VOWEL) {
    it(`${band}: "d'${band}" in each of the twelve, no placeholder left`, () => {
      for (const key of TWELVE) {
        for (const template of templatesOf('fr', key)) {
          const filled = fillBand(template, { ...valuesOf(key), band }, text('fr'));
          expect(filled, `${key}: ${filled}`).not.toContain('{');
          expect(filled, `${key}: ${filled}`).not.toContain(`de ${band}`);
          if (template.includes('{ofBand}')) expect(filled, `${key}: ${filled}`).toContain(`d'${band}`);
        }
      }
    });
  }

  for (const band of OTHER) {
    it(`${band}: "de ${band}" in each of the twelve, no placeholder left`, () => {
      for (const key of TWELVE) {
        for (const template of templatesOf('fr', key)) {
          const filled = fillBand(template, { ...valuesOf(key), band }, text('fr'));
          expect(filled, `${key}: ${filled}`).not.toContain('{');
          expect(filled, `${key}: ${filled}`).not.toContain(`d'${band}`);
          if (template.includes('{ofBand}')) expect(filled, `${key}: ${filled}`).toContain(`de ${band}`);
        }
      }
    });
  }

  it.each([
    ['sameTuning.one', { band: 'Alice in Chains' }, "Autres morceaux d'Alice in Chains dans le même accordage"],
    ['sameTuning.other', { band: 'Nirvana', count: 2 }, 'Autres morceaux de Nirvana dans chacun de ces accordages'],
    [
      'description.lead.onePart',
      { band: 'Alice in Chains', artist: 'Test Player', song: 'Test Song', tuning: 'Un demi-ton plus bas' },
      "Test Player a joué Test Song, d'Alice in Chains, dans cet accordage : Un demi-ton plus bas.",
    ],
    [
      'description.lead.oneTuning.other',
      { band: 'Hole', artists: 'Test Player et Other Player', song: 'Test Song', tuning: 'Drop D', count: 2 },
      'Test Player et Other Player ont joué Test Song, de Hole, dans cet accordage : Drop D.',
    ],
    ['bandLink', { band: 'AC/DC' }, "Tous les morceaux d'AC/DC sur ce site, classés par accordage"],
    ['band.lead.one.one', { band: 'Ozzy Osbourne', songs: 1, tunings: 1 }, "1 morceau d'Ozzy Osbourne dont l'accordage est attesté par une source."],
    [
      'band.lead.other.other',
      { band: 'Iron Maiden', songs: 14, tunings: 3 },
      "14 morceaux d'Iron Maiden dont l'accordage est attesté par une source, répartis entre 3 accordages.",
    ],
    ['band.lead.other.one', { band: 'Yes', songs: 2, tunings: 1 }, "2 morceaux de Yes dont l'accordage est attesté par une source, tous dans le même accordage."],
  ] as const)('%s: the sentence, word for word', (key, params, expected) => {
    expect(fillBand(templatesOf('fr', key)[0], params, text('fr'))).toBe(expected);
  });

  it('the band description, through bandDescriptionCandidates, every candidate: "des morceaux d\'Alice in Chains", "des morceaux de Nirvana"', () => {
    const tunings = ['Un demi-ton plus bas', 'Drop D', 'Standard'];
    const vowel = bandDescriptionCandidates('Alice in Chains', tunings, text('fr'));
    const other = bandDescriptionCandidates('Nirvana', tunings, text('fr'));
    expect(vowel[0]).toBe(
      "Accordages de guitare des morceaux d'Alice in Chains : Un demi-ton plus bas, Drop D et Standard. Les notes de chaque accordage du grave à l'aigu, ses morceaux et les sources.",
    );
    expect(other[0]).toBe(
      "Accordages de guitare des morceaux de Nirvana : Un demi-ton plus bas, Drop D et Standard. Les notes de chaque accordage du grave à l'aigu, ses morceaux et les sources.",
    );
    // Every form of the cut list, with every template around it.
    for (const candidate of vowel) {
      expect(candidate).toContain("des morceaux d'Alice in Chains : ");
      expect(candidate).not.toContain('{');
    }
    for (const candidate of other) {
      expect(candidate).toContain('des morceaux de Nirvana : ');
      expect(candidate).not.toContain('{');
    }
    expect(bandDescriptionCandidates('Iron Maiden', ['Standard'], text('fr'))[0]).toMatch(/^Accordage de guitare des morceaux d'Iron Maiden : Standard\. /);
    expect(bandDescriptionCandidates('Yes', ['Standard'], text('fr'))[0]).toMatch(/^Accordage de guitare des morceaux de Yes : Standard\. /);
  });

  it('French changes only in "de" before a vowel: each of the twelve as it read with "de {band}", but "d\'" before a vowel', () => {
    for (const band of [...VOWEL, ...OTHER]) {
      for (const key of TWELVE) {
        for (const template of templatesOf('fr', key)) {
          const before = text('fr').fill(template.replace('{ofBand}', 'de {band}'), { ...valuesOf(key), band });
          const expected = OTHER.includes(band) ? before : before.replace(`de ${band}`, `d'${band}`);
          expect(fillBand(template, { ...valuesOf(key), band }, text('fr')), `${band} ${key}`).toBe(expected);
        }
      }
    }
  });

  for (const locale of ['en', 'es', 'de'] as const) {
    it(`${locale} has no {ofBand} and no forms of it: every text is filled with the name as it is`, () => {
      expect(lookup(FILES[locale], 'ofBand'), locale).toBeUndefined();
      for (const [path, templates] of leaves(FILES[locale])) {
        for (const template of templates) {
          expect(template, `${locale} ${path}`).not.toContain('{ofBand}');
        }
      }
      for (const band of [...VOWEL, ...OTHER]) {
        for (const key of TWELVE) {
          for (const template of templatesOf(locale, key)) {
            const filled = fillBand(template, { ...valuesOf(key), band }, text(locale));
            expect(filled, `${locale} ${key}`).toBe(text(locale).fill(template, { ...valuesOf(key), band }));
            if (template.includes('{band}')) expect(filled, `${locale} ${key}`).toContain(band);
          }
        }
      }
    });
  }

  it('a template with {ofBand} reads both forms, whatever the band: a missing one fails the build', () => {
    const template = templatesOf('fr', 'bandLink')[0];
    const withoutVowel = { ...fr, ofBand: { other: fr.ofBand.other } };
    expect(() => fillBand(template, { band: 'Nirvana' }, text('fr', withoutVowel))).toThrow('missing songs.ofBand.vowel in fr');
    const withoutOther = { ...fr, ofBand: { vowel: fr.ofBand.vowel } };
    expect(() => fillBand(template, { band: 'Alice in Chains' }, text('fr', withoutOther))).toThrow('missing songs.ofBand.other in fr');
    const enWithPlaceholder = { ...en, bandLink: 'Every song {ofBand} on this site, sorted by tuning' };
    expect(() => fillBand(enWithPlaceholder.bandLink, { band: 'Nirvana' }, text('en', enWithPlaceholder))).toThrow('missing songs.ofBand.vowel in en');
  });

  it('a template with {ofBand} and no band fails the build', () => {
    expect(() => fillBand(templatesOf('fr', 'bandLink')[0], {}, text('fr'))).toThrow('no band for {ofBand}');
  });
});
