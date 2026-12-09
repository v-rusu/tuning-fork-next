/**
 * French plural forms. `Intl.PluralRules('fr')` gives `one` for 0 as well as
 * for 1, so a counted text picked by it takes its `.one` template for a count
 * of 0: a `.one` that wrote "1 morceau" would print "1 morceau" for none.
 * French writes 0 with the singular ("0 morceau"), so a `.one` writes
 * `{count}`. English, Spanish and German give `one` only for 1, and their
 * literal "1" is right. Over every French locale file: `fr.json` and the files
 * of `src/i18n/locales/fr/`.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import fr from '../../src/i18n/locales/fr.json';

const NAMESPACES = new URL('../../src/i18n/locales/fr/', import.meta.url);

/** Every French locale file, by name, parsed. */
const FILES: [string, unknown][] = [
  ['fr.json', fr],
  ...readdirSync(NAMESPACES)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name): [string, unknown] => [`fr/${name}`, JSON.parse(readFileSync(new URL(name, NAMESPACES), 'utf8'))]),
];

/** Every leaf of a file: its dot path and its templates (a string is a list of one). */
function leaves(value: unknown, path = ''): [string, string[]][] {
  if (typeof value === 'string') return [[path, [value]]];
  if (Array.isArray(value)) return [[path, value as string[]]];
  return Object.entries(value as Record<string, unknown>).flatMap(([key, inner]) => leaves(inner, path ? `${path}.${key}` : key));
}

/** Every `.one` of a file that has a `.other` beside it, with the templates of both. */
function pairs(file: unknown): { key: string; one: string[]; other: string[] }[] {
  const all = new Map(leaves(file));
  return [...all]
    .filter(([path]) => path.endsWith('.one') && all.has(`${path.slice(0, -'.one'.length)}.other`))
    .map(([path, one]) => {
      const key = path.slice(0, -'.one'.length);
      return { key, one, other: all.get(`${key}.other`)! };
    });
}

/** The numbers a template writes in digits ("440" in "440 Hz"), not those of its placeholders. */
const numbers = (templates: string[]) => templates.flatMap((template) => template.replace(/\{\w+\}/g, '').match(/\d+/g) ?? []);

/**
 * `.one` templates without `{count}` whose `.other` has it, and why each is
 * never read for 0: the "N more" items count the tunings a cut list leaves
 * out, 1 or more (`tuningListForms` in `src/components/artists/sourcedDescription.ts`,
 * `listForms` in `src/lib/songs/band.ts`), and `meta.ts` picks
 * `tunerDescription.one` for exactly one tuning (`count === 1`).
 */
const NEVER_ZERO = ['fr.json seo.tunerDescription', 'fr.json seo.artistTuningsMore', 'fr/songs.json band.description.more'];

/** The four counted texts that wrote "1" before they took `{count}`. */
const FOUR = [
  ['home.instruments.count', 'accordage', 'accordages'],
  ['home.artists.songs', 'morceau', 'morceaux'],
  ['artists.artistsCount', 'guitariste', 'guitaristes'],
  ['artists.songs', 'morceau', 'morceaux'],
] as const;

const fill = (template: string, params: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, name: string) => {
    if (params[name] === undefined) throw new Error(`no value for {${name}} in "${template}"`);
    return String(params[name]);
  });

const lookup = (key: string) => key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], fr) as string;

describe('French counted texts: 0 takes the one form', () => {
  it('the plural rule: 0 and 1 are one, 2 is other', () => {
    const rules = new Intl.PluralRules('fr');
    expect([0, 1, 2].map((n) => rules.select(n))).toEqual(['one', 'one', 'other']);
  });

  it('the French files read here: fr.json and every file of src/i18n/locales/fr/', () => {
    expect(FILES.map(([name]) => name)).toEqual(['fr.json', 'fr/metronome.json', 'fr/notes.json', 'fr/songs.json', 'fr/toneGenerator.json']);
  });

  it('no .one template writes a number of its own: every number in digits in it is also in its .other', () => {
    for (const [name, file] of FILES) {
      for (const { key, one, other } of pairs(file)) {
        const own = numbers(one).filter((n) => !numbers(other).includes(n));
        expect(own, `${name} ${key}.one: ${JSON.stringify(one)}`).toEqual([]);
      }
    }
  });

  it('a .one whose .other has {count} has {count} too, unless it is never read for 0', () => {
    const found: string[] = [];
    for (const [name, file] of FILES) {
      for (const { key, one, other } of pairs(file)) {
        if (!other.some((template) => template.includes('{count}'))) continue;
        if (one.every((template) => template.includes('{count}'))) continue;
        found.push(`${name} ${key}`);
      }
    }
    expect(found).toEqual(NEVER_ZERO);
  });

  for (const [key, singular, plural] of FOUR) {
    it(`${key}: "0 ${singular}", "1 ${singular}", "2 ${plural}", the form picked by Intl.PluralRules`, () => {
      const rules = new Intl.PluralRules('fr');
      const text = (n: number) => fill(lookup(`${key}.${rules.select(n) === 'one' ? 'one' : 'other'}`), { count: n });
      expect([0, 1, 2].map(text)).toEqual([`0 ${singular}`, `1 ${singular}`, `2 ${plural}`]);
    });

    it(`${key}: whichever form a caller picks, the text shows the count it was given`, () => {
      for (const form of ['one', 'other']) {
        for (const n of [0, 1, 2, 31]) expect(fill(lookup(`${key}.${form}`), { count: n }), `${key}.${form} ${n}`).toMatch(new RegExp(`^${n} `));
      }
    });
  }
});
