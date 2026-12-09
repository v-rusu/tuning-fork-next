/**
 * The gear helpers of `artistModel.ts` (`gearByKind`, `gearName`), the kind
 * headings of the four locale files, and the gear of the real artist files.
 * `gearKindHeading` itself lives in `src/components/artists/artistText.ts`,
 * which imports through the `@/` alias and so cannot be imported here: these
 * tests check the strings it reads, and the build reads them through it.
 */
import { describe, expect, it } from 'vitest';
import en from '../../src/i18n/locales/en.json';
import es from '../../src/i18n/locales/es.json';
import de from '../../src/i18n/locales/de.json';
import fr from '../../src/i18n/locales/fr.json';
import { GEAR_KINDS, MAX_GEAR, gearByKind, gearName, type GearKind } from '../../src/lib/data/artistModel';
import { getAllArtists } from '../../src/lib/data/artists';

const entry = (kind: GearKind, model: string) => ({ kind, brand: 'Maker', model, sources: ['mag'] });

describe('gear helpers', () => {
  it('the kinds, in the order pages list them', () => {
    expect([...GEAR_KINDS]).toEqual(['guitar', 'pickup', 'amp', 'effect', 'tuner', 'pick']);
  });

  it('groups by kind in the order of the kinds, keeps the given order within a kind and leaves out kinds without entries', () => {
    const gear = [
      entry('pick', 'P'),
      entry('effect', 'E1'),
      entry('guitar', 'G1'),
      entry('amp', 'A'),
      entry('effect', 'E2'),
      entry('guitar', 'G2'),
      entry('effect', 'E3'),
    ];
    expect(gearByKind(gear).map((group) => [group.kind, group.entries.map((item) => item.model)])).toEqual([
      ['guitar', ['G1', 'G2']],
      ['amp', ['A']],
      ['effect', ['E1', 'E2', 'E3']],
      ['pick', ['P']],
    ]);
  });

  it('gives the entries themselves, with any other fields they carry', () => {
    const tagged = [{ ...entry('tuner', 'T'), artist: 'Second' }, { ...entry('tuner', 'U'), artist: 'First' }];
    const [group] = gearByKind(tagged);
    expect(group.entries[0]).toBe(tagged[0]);
    expect(group.entries.map((item) => item.artist)).toEqual(['Second', 'First']);
  });

  it('an empty list gives no group', () => {
    expect(gearByKind([])).toEqual([]);
  });

  it("an entry's name is the brand, a space and the model", () => {
    expect(gearName({ brand: 'Fender', model: 'Jaguar' })).toBe('Fender Jaguar');
    expect(gearName({ brand: 'Mesa/Boogie', model: 'Studio Preamp' })).toBe('Mesa/Boogie Studio Preamp');
  });
});

describe('gear strings of the four locale files', () => {
  const files = { en, es, de, fr } as const;

  it.each(Object.entries(files))('%s: the section heading and a one and an other form of every kind', (_locale, file) => {
    const artists = file.artists as Record<string, unknown>;
    expect(typeof artists.gear).toBe('string');
    expect((artists.gear as string).trim()).not.toBe('');
    const kinds = artists.gearKinds as Record<string, Record<string, string>>;
    expect(Object.keys(kinds).sort()).toEqual([...GEAR_KINDS].sort());
    for (const kind of GEAR_KINDS) {
      expect(Object.keys(kinds[kind]).sort(), kind).toEqual(['one', 'other']);
      for (const form of ['one', 'other']) {
        expect(kinds[kind][form].trim(), `${kind}.${form}`).not.toBe('');
        expect(kinds[kind][form], `${kind}.${form}`).not.toMatch(/[{}]/);
      }
    }
  });

  it('the heading takes one over one entry and other over more; Intl.PluralRules agrees for one to twelve in every language', () => {
    for (const locale of Object.keys(files)) {
      const rules = new Intl.PluralRules(locale);
      expect(rules.select(1), locale).toBe('one');
      for (let n = 2; n <= MAX_GEAR; n += 1) expect(rules.select(n), `${locale} ${n}`).toBe('other');
    }
  });
});

describe('gear of the artist files', () => {
  it('every artist has a gear list of at most the limit, each entry citing sources of its own file', () => {
    for (const artist of getAllArtists()) {
      expect(Array.isArray(artist.gear), artist.slug).toBe(true);
      expect(artist.gear.length, artist.slug).toBeLessThanOrEqual(MAX_GEAR);
      const ids = new Set(artist.sources.map((source) => source.id));
      for (const item of artist.gear) {
        expect(item.sources.length, `${artist.slug} ${gearName(item)}`).toBeGreaterThan(0);
        for (const id of item.sources) expect(ids.has(id), `${artist.slug} ${gearName(item)} ${id}`).toBe(true);
      }
    }
  });
});
