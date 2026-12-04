import { describe, expect, it } from 'vitest';
import { instruments } from '../../src/lib/data/instruments';
import { tuningSlugs } from '../../src/lib/data/slugs';
import { LEGACY_TUNINGS } from '../../src/pages/tuner/_legacyTunings';
import en from '../../src/i18n/locales/en.json';
import es from '../../src/i18n/locales/es.json';
import de from '../../src/i18n/locales/de.json';
import fr from '../../src/i18n/locales/fr.json';

/**
 * Every tuning has its name, description and heading in the four locale files,
 * and its slugs in `tuningSlugs`. The build fails on a missing description or
 * heading (the tuner page reads them with `required`), but not on a missing
 * name: `tuningName` in `meta.ts` and the islands fall back to the English
 * `name` in `instruments.ts`. Nothing reads `tuningSlugs` today, so a missing
 * slug fails nothing either. This test is what catches those two.
 */
const files = { en, es, de, fr } as Record<string, Record<string, any>>;
const locales = ['en', 'es', 'de', 'fr'] as const;

const lookup = (data: Record<string, any>, path: string): unknown =>
  path.split('.').reduce<unknown>((value, part) => (value && typeof value === 'object' ? (value as any)[part] : undefined), data);

const all = instruments.flatMap((instrument) => instrument.tunings.map((tuning) => ({ instrument, tuning })));

describe('tuning strings', () => {
  for (const locale of locales) {
    it(`${locale}: every tuning has a name, a description and a tuner page heading`, () => {
      for (const { instrument, tuning } of all) {
        for (const path of [
          `tunings.${tuning.id}`,
          `tuningDescriptions.${instrument.id}.${tuning.id}`,
          `tools.tunerPages.tuningHeadings.${tuning.id}`,
        ]) {
          const value = lookup(files[locale], path);
          expect(typeof value === 'string' && value.trim() !== '', `${locale}: ${path} (${instrument.slug}/${tuning.slug})`).toBe(
            true
          );
        }
      }
    });
  }
});

describe('tuning slugs', () => {
  it('every tuning slug has a URL-safe slug in each locale', () => {
    for (const { instrument, tuning } of all) {
      const slugs = tuningSlugs[tuning.slug];
      expect(slugs, `${instrument.slug}/${tuning.slug}`).toBeDefined();
      expect(slugs.en, tuning.slug).toBe(tuning.slug);
      for (const locale of locales) expect(slugs[locale], `${tuning.slug} ${locale}`).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
  });

  it('no two tunings share a slug within a locale (getEnglishSlug maps each back to one tuning)', () => {
    for (const locale of locales) {
      const values = Object.values(tuningSlugs).map((slugs) => slugs[locale]);
      expect(new Set(values).size, locale).toBe(values.length);
    }
  });
});

/**
 * The old site's tuning addresses, `/tuner/{instrument}/{tuning}/`: the redirect
 * stubs build exactly these, in English and in es, de and fr. A tuning added to
 * `instruments.ts` after them gets no stub, so this list never grows.
 */
const OLD_SITE = [
  'guitar/standard',
  'guitar/drop-d',
  'guitar/open-g',
  'guitar/open-d',
  'guitar/dadgad',
  'guitar/half-step-down',
  'guitar/full-step-down',
  'guitar/drop-c',
  'guitar/open-e',
  'guitar/open-a',
  'bass/standard',
  'bass/drop-d',
  'bass/half-step-down',
  'bass/full-step-down',
  'bass-5-string/standard',
  'bass-5-string/tenor',
  'ukulele/standard',
  'ukulele/low-g',
  'ukulele/d-tuning',
  'ukulele/baritone',
  'banjo/open-g',
  'banjo/double-c',
  'banjo/sawmill',
  'violin/standard',
  'mandolin/standard',
];

const legacy = LEGACY_TUNINGS.map(({ instrument, tuning }) => `${instrument}/${tuning}`);

describe('legacy tuner redirect stubs', () => {
  it('cover exactly the old site’s tuning addresses', () => {
    expect([...legacy].sort()).toEqual([...OLD_SITE].sort());
    expect(new Set(legacy).size).toBe(legacy.length);
  });

  it('redirect only to tunings that exist', () => {
    for (const { instrument, tuning } of LEGACY_TUNINGS) {
      const found = instruments.find((i) => i.slug === instrument)?.tunings.some((t) => t.slug === tuning);
      expect(found, `${instrument}/${tuning}`).toBe(true);
    }
  });

  it('give the tunings added later no stub', () => {
    const guitar = instruments.find((i) => i.id === 'guitar')!;
    for (const id of ['dropCSharp', 'cSharpStandard', 'dropB', 'doubleDropD']) {
      const tuning = guitar.tunings.find((t) => t.id === id);
      expect(tuning, id).toBeDefined();
      expect(legacy, id).not.toContain(`guitar/${tuning!.slug}`);
    }
  });
});
