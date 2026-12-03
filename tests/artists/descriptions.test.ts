/**
 * The meta description of a sourced artist page (`sourcedDescription.ts`):
 * built from the list of the artist's tunings, cut by the rule stated there
 * when it would be too long, at the length limits in the four languages. The
 * templates are the real `seo` strings of the locale files; `fill` and the
 * length rule are those of `src/lib/seo/meta-core.ts` (which the tests cannot
 * import: it reads the locale files through the `@/` alias).
 */
import { describe, expect, it } from 'vitest';
import en from '../../src/i18n/locales/en.json';
import es from '../../src/i18n/locales/es.json';
import de from '../../src/i18n/locales/de.json';
import fr from '../../src/i18n/locales/fr.json';
import { instruments } from '../../src/lib/data/instruments';
import {
  sourcedDescriptionCandidates,
  tuningListForms,
  type DescriptionStrings,
  type SourcedDescriptionInput,
} from '../../src/components/artists/sourcedDescription';

const LOCALES = { en, es, de, fr } as const;
type Locale = keyof typeof LOCALES;
const MIN_DESCRIPTION = 70;
const MAX_DESCRIPTION = 160;

const length = (text: string) => [...text].length;
const fits = (text: string) => length(text) >= MIN_DESCRIPTION && length(text) <= MAX_DESCRIPTION;

function strings(locale: Locale): DescriptionStrings {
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

/** The description the page gets: the first candidate of 70 to 160 characters. */
const describe_ = (locale: Locale, input: SourcedDescriptionInput) =>
  sourcedDescriptionCandidates(locale, input, strings(locale)).find(fits);

const guitar = instruments.find((instrument) => instrument.id === 'guitar')!;
const tuningNames = (locale: Locale) =>
  guitar.tunings.map((tuning) => (LOCALES[locale].tunings as Record<string, string>)[tuning.id] ?? tuning.name);

const CASES = [
  { key: 'preset', preset: true, strings: true },
  { key: 'noPreset', preset: false, strings: true },
  { key: 'presetNoStrings', preset: true, strings: false },
  { key: 'noPresetNoStrings', preset: false, strings: false },
] as const;

describe('sourced artist description: the list of tunings', () => {
  it('forms of the list, fullest first: every tuning, then fewer with "N more" as the last item', () => {
    expect(tuningListForms('en', ['A', 'B', 'C', 'D'], strings('en'))).toEqual([
      'A, B, C, and D',
      'A, B, C, and 1 more',
      'A, B, and 2 more',
      'A and 3 more',
    ]);
    expect(tuningListForms('de', ['A', 'B', 'C'], strings('de'))).toEqual(['A, B und C', 'A, B und eine weitere', 'A und 2 weitere']);
    expect(tuningListForms('fr', ['A', 'B', 'C'], strings('fr'))).toEqual(['A, B et C', 'A, B et un autre', 'A et 2 autres']);
    expect(tuningListForms('es', ['A', 'B', 'C'], strings('es'))).toEqual(['A, B y C', 'A, B y 1 más', 'A y 2 más']);
  });

  it('one tuning takes the singular', () => {
    expect(describe_('en', { name: 'Test Player', tunings: ['Drop D'], gauge: '.010-.046', preset: true })).toBe(
      "Test Player's tuning: Drop D. Strings: .010-.046. Songs sorted by tuning, each with its source, and a tuner set up to match.",
    );
    expect(describe_('fr', { name: 'Test Player', tunings: ['CGDGCD'], preset: false })).toBe(
      'Accordage de Test Player : CGDGCD. Les morceaux classés par accordage, chacun avec la source dont il vient.',
    );
  });

  it('a tuner set up to match is promised only when the first tuning is a site tuning', () => {
    for (const locale of Object.keys(LOCALES) as Locale[]) {
      for (const key of ['noPreset', 'noPresetNoStrings']) {
        for (const template of strings(locale).templates(`artistSourcedDescription.${key}`)) {
          expect(template, `${locale} ${key}`).not.toMatch(/tuner|afinador|Stimmgerät|accordeur/i);
        }
      }
    }
  });
});

describe('sourced artist description: at the length limits, in four languages', () => {
  for (const locale of Object.keys(LOCALES) as Locale[]) {
    for (const entry of CASES) {
      it(`${locale} ${entry.key}: a short name and one short tuning still reach 70 characters`, () => {
        const shortest = [...tuningNames(locale)].sort((a, b) => length(a) - length(b))[0];
        const text = describe_(locale, { name: 'Ace', tunings: [shortest], gauge: entry.strings ? '.010-.046' : undefined, preset: entry.preset });
        expect(text, `${locale} ${entry.key}`).toBeDefined();
      });

      it(`${locale} ${entry.key}: the longest name and every site tuning are cut to the fullest list that fits`, () => {
        const input: SourcedDescriptionInput = {
          name: 'Stone Gossard & Mike McCready',
          tunings: [...tuningNames(locale)].sort((a, b) => length(b) - length(a)),
          gauge: entry.strings ? '.0105-.0525' : undefined,
          preset: entry.preset,
        };
        const text = describe_(locale, input);
        expect(text, `${locale} ${entry.key}`).toBeDefined();
        const forms = tuningListForms(locale, input.tunings, strings(locale));
        const used = forms.findIndex((form) => text!.includes(form));
        // Cut: the full list of 14 does not fit, and no fuller form fits with any template.
        expect(used).toBeGreaterThan(0);
        const fuller = sourcedDescriptionCandidates(locale, input, strings(locale)).slice(
          0,
          used * strings(locale).templates(`artistSourcedDescription.${entry.key}`).length,
        );
        expect(fuller.filter(fits)).toEqual([]);
      });
    }
  }
});

describe('sourced artist description: the two sourced artists, as built', () => {
  const kurt = (locale: Locale): SourcedDescriptionInput => ({
    name: 'Kurt Cobain',
    tunings: ['fullStepDown', 'standard', 'halfStepDown', 'dropCSharp'].map(
      (id) => (LOCALES[locale].tunings as Record<string, string>)[id] ?? guitar.tunings.find((tuning) => tuning.id === id)!.name,
    ),
    gauge: '.010-.052',
    preset: true,
  });
  const moore: SourcedDescriptionInput = {
    name: 'Thurston Moore',
    tunings: ['CGDGCD', 'F#F#F#F#EB', 'GABDEG', 'ACCGG#C', 'F#F#GGAA', 'GGDDD#D#', 'CGDGBB', 'DD#A#D#GG'],
    gauge: '.012-.054',
    preset: false,
  };

  it.each([
    ['en', "Kurt Cobain's tunings: Full Step Down, Standard, Half Step Down, and Drop C#. Strings: .010-.052. Songs by tuning, with sources and a matching tuner."],
    ['es', 'Afinaciones de Kurt Cobain: Un tono abajo, Estándar, Medio tono abajo y Drop C#. Cuerdas: .010-.052. Canciones por afinación, con fuentes y afinador.'],
    ['de', 'Stimmungen von Kurt Cobain: Ganzton tiefer, Standard, Halbton tiefer und Drop C#. Saiten: .010-.052. Songs nach Stimmung, mit Quellen und Stimmgerät.'],
    ['fr', 'Accordages de Kurt Cobain : Un ton plus bas, Standard, Un demi-ton plus bas et Drop C#. Cordes : .010-.052. Morceaux par accordage, sources et accordeur réglé.'],
  ] as const)('Kurt Cobain, %s', (locale, expected) => {
    expect(describe_(locale, kurt(locale))).toBe(expected);
  });

  it.each([
    ['en', "Thurston Moore's tunings: CGDGCD, F#F#F#F#EB, GABDEG, ACCGG#C, F#F#GGAA, GGDDD#D#, CGDGBB, and DD#A#D#GG. Strings: .012-.054. Songs by tuning, with sources."],
    ['es', 'Afinaciones de Thurston Moore: CGDGCD, F#F#F#F#EB, GABDEG, ACCGG#C, F#F#GGAA, GGDDD#D# y 2 más. Cuerdas: .012-.054. Canciones por afinación, con fuentes.'],
    ['de', 'Stimmungen von Thurston Moore: CGDGCD, F#F#F#F#EB, GABDEG, ACCGG#C, F#F#GGAA, GGDDD#D# und 2 weitere. Saiten: .012-.054. Songs nach Stimmung, mit Quellen.'],
    ['fr', 'Accordages de Thurston Moore : CGDGCD, F#F#F#F#EB, GABDEG, ACCGG#C, F#F#GGAA et 3 autres. Cordes : .012-.054. Morceaux par accordage, avec leurs sources.'],
  ] as const)('Thurston Moore, %s', (locale, expected) => {
    expect(describe_(locale, moore)).toBe(expected);
  });
});
