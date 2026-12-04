/**
 * The meta description of a sourced artist page (`sourcedDescription.ts`):
 * built from the list of the artist's tunings, cut by the rule stated there
 * when it would be too long, at the length limits in the four languages. The
 * templates are the real `seo` strings of the locale files; `fill` and the
 * length rule are those of `src/lib/seo/meta-core.ts` (which the tests cannot
 * import: it reads the locale files through the `@/` alias). The French lead
 * says "d'" before a name that starts with a vowel and "de" otherwise; en, es
 * and de are checked against the code as it was before that rule. An artist
 * without songs takes the `NoSongs` cases, which never name songs; an artist
 * with songs gets what the build printed before those cases existed.
 */
import { describe, expect, it } from 'vitest';
import en from '../../src/i18n/locales/en.json';
import es from '../../src/i18n/locales/es.json';
import de from '../../src/i18n/locales/de.json';
import fr from '../../src/i18n/locales/fr.json';
import { instruments } from '../../src/lib/data/instruments';
import { getArtistBySlug, type Artist } from '../../src/lib/data/artists';
import { gaugeSpan } from '../../src/lib/data/artistModel';
import {
  sourcedDescriptionCandidates,
  startsWithVowel,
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

/** The `seo` templates of a locale file, or of `seo` when given (a locale's namespace with a key changed). */
function strings(locale: Locale, seo = LOCALES[locale].seo as Record<string, unknown>): DescriptionStrings {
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
  { key: 'preset', preset: true, strings: true, songs: true },
  { key: 'noPreset', preset: false, strings: true, songs: true },
  { key: 'presetNoStrings', preset: true, strings: false, songs: true },
  { key: 'noPresetNoStrings', preset: false, strings: false, songs: true },
  { key: 'presetNoSongs', preset: true, strings: true, songs: false },
  { key: 'noPresetNoSongs', preset: false, strings: true, songs: false },
  { key: 'presetNoStringsNoSongs', preset: true, strings: false, songs: false },
  { key: 'noPresetNoStringsNoSongs', preset: false, strings: false, songs: false },
] as const;

/** The input of a case, for a name and a list of tunings. */
const caseInput = (entry: (typeof CASES)[number], name: string, tunings: string[], gauge = '.010-.046'): SourcedDescriptionInput => ({
  name,
  tunings,
  gauge: entry.strings ? gauge : undefined,
  preset: entry.preset,
  hasSongs: entry.songs,
});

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
    expect(describe_('en', { name: 'Test Player', tunings: ['Drop D'], gauge: '.010-.046', preset: true, hasSongs: true })).toBe(
      "Test Player's tuning: Drop D. Strings: .010-.046. Songs sorted by tuning, each with its source, and a tuner set up to match.",
    );
    expect(describe_('fr', { name: 'Test Player', tunings: ['CGDGCD'], preset: false, hasSongs: true })).toBe(
      'Accordage de Test Player : CGDGCD. Les morceaux classés par accordage, chacun avec la source dont il vient.',
    );
  });

  it('a tuner set up to match is promised only when the first tuning is a site tuning', () => {
    for (const locale of Object.keys(LOCALES) as Locale[]) {
      for (const entry of CASES.filter((entry) => !entry.preset)) {
        for (const template of strings(locale).templates(`artistSourcedDescription.${entry.key}`)) {
          expect(template, `${locale} ${entry.key}`).not.toMatch(/tuner|afinador|Stimmgerät|accordeur/i);
        }
      }
    }
  });

  it('every template has {lead} once, {gauge} once exactly when there are strings, and no other placeholder', () => {
    for (const locale of Object.keys(LOCALES) as Locale[]) {
      for (const entry of CASES) {
        const list = strings(locale).templates(`artistSourcedDescription.${entry.key}`);
        // Preferred first, and a shorter one for when it is too long.
        expect(list.length, `${locale} ${entry.key}`).toBeGreaterThanOrEqual(2);
        for (const template of list) {
          expect(template.match(/\{\w+\}/g), `${locale} ${entry.key}: ${template}`).toEqual(entry.strings ? ['{lead}', '{gauge}'] : ['{lead}']);
        }
      }
    }
  });

  it('whether the artist has songs is never assumed: a missing hasSongs fails the build', () => {
    const input = { name: 'Test Player', tunings: ['Drop D'], gauge: '.010-.046', preset: true } as SourcedDescriptionInput;
    expect(() => sourcedDescriptionCandidates('en', input, strings('en'))).toThrow('Test Player: hasSongs must be true or false');
  });
});

/**
 * The words for songs each language could have used, matched against each
 * word of a template in lower case (plurals and compounds included): en song,
 * track, tune (not "tuner" or "tuning"); es canción, tema, pista; de Song,
 * Lied, Stück, Titel; fr morceau, chanson, titre.
 */
const SONG_WORD: Record<Locale, RegExp> = {
  en: /^(\p{L}*songs?\p{L}*|tracks?|tunes?)$/u,
  es: /^(canci[oó]n|canciones|temas?|pistas?)$/u,
  de: /^(\p{L}*songs?\p{L}*|lied|lieder|\p{L}*stück\p{L}*|titel)$/u,
  fr: /^(morceaux?|chansons?|titres?)$/u,
};
const songWords = (locale: Locale, text: string) => (text.toLowerCase().match(/\p{L}+/gu) ?? []).filter((word) => SONG_WORD[locale].test(word));

describe('sourced artist description: an artist without songs', () => {
  it('no template of a NoSongs case has the word for songs, in any language', () => {
    for (const locale of Object.keys(LOCALES) as Locale[]) {
      for (const entry of CASES.filter((entry) => !entry.songs)) {
        for (const template of strings(locale).templates(`artistSourcedDescription.${entry.key}`)) {
          expect(songWords(locale, template), `${locale} ${entry.key}: ${template}`).toEqual([]);
        }
      }
    }
  });

  it('the check finds the word: every template of the cases with songs has it', () => {
    for (const locale of Object.keys(LOCALES) as Locale[]) {
      for (const entry of CASES.filter((entry) => entry.songs)) {
        for (const template of strings(locale).templates(`artistSourcedDescription.${entry.key}`)) {
          expect(songWords(locale, template), `${locale} ${entry.key}: ${template}`).not.toEqual([]);
        }
      }
    }
  });

  it('no candidate for an artist without songs names songs, with one tuning or several', () => {
    for (const locale of Object.keys(LOCALES) as Locale[]) {
      for (const entry of CASES.filter((entry) => !entry.songs)) {
        for (const tunings of [['Drop D'], ['Drop D', 'Standard', 'CGDGCD']]) {
          const candidates = sourcedDescriptionCandidates(locale, caseInput(entry, 'Test Player', tunings), strings(locale));
          expect(candidates.length, `${locale} ${entry.key}`).toBe(
            tunings.length * strings(locale).templates(`artistSourcedDescription.${entry.key}`).length,
          );
          for (const text of candidates) expect(songWords(locale, text), `${locale} ${entry.key}: ${text}`).toEqual([]);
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
        const text = describe_(locale, caseInput(entry, 'Ace', [shortest]));
        expect(text, `${locale} ${entry.key}`).toBeDefined();
      });

      it(`${locale} ${entry.key}: the longest name and every site tuning are cut to the fullest list that fits`, () => {
        const input = caseInput(
          entry,
          'Stone Gossard & Mike McCready',
          [...tuningNames(locale)].sort((a, b) => length(b) - length(a)),
          '.0105-.0525',
        );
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

describe('sourced artist description: Kurt Cobain and Thurston Moore, as built', () => {
  const kurt = (locale: Locale): SourcedDescriptionInput => ({
    name: 'Kurt Cobain',
    tunings: ['fullStepDown', 'standard', 'halfStepDown', 'dropCSharp'].map(
      (id) => (LOCALES[locale].tunings as Record<string, string>)[id] ?? guitar.tunings.find((tuning) => tuning.id === id)!.name,
    ),
    gauge: '.010-.052',
    preset: true,
    hasSongs: true,
  });
  const moore: SourcedDescriptionInput = {
    name: 'Thurston Moore',
    tunings: ['CGDGCD', 'F#F#F#F#EB', 'GABDEG', 'ACCGG#C', 'F#F#GGAA', 'GGDDD#D#', 'CGDGBB', 'DD#A#D#GG'],
    gauge: '.012-.054',
    preset: false,
    hasSongs: true,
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

/**
 * `sourcedDescriptionCandidates` as it was before the French lead changed: the
 * lead filled with the name as it is. Used to show that en, es and de did not
 * change, and that French changed only in "de" before a vowel.
 */
function candidatesBefore(locale: Locale, input: SourcedDescriptionInput, s: DescriptionStrings): string[] {
  const plural = new Intl.PluralRules(locale).select(input.tunings.length) === 'one' ? 'one' : 'other';
  const lead = s.templates(`artistTuningsLead.${plural}`)[0];
  // The case as named today (the NoSongs cases came later), so that the comparison covers them too.
  const key = `artistSourcedDescription.${input.preset ? 'preset' : 'noPreset'}${input.gauge === undefined ? 'NoStrings' : ''}${input.hasSongs ? '' : 'NoSongs'}`;
  return tuningListForms(locale, input.tunings, s).flatMap((form) =>
    s.templates(key).map((template) =>
      s.fill(template, {
        lead: s.fill(lead, { name: input.name, tunings: form }),
        ...(input.gauge === undefined ? {} : { gauge: input.gauge }),
      }),
    ),
  );
}

/** The French `seo` namespace with the lead as it was before: "de {name}" for every name. */
const frBefore = {
  ...(fr.seo as Record<string, unknown>),
  artistTuningsLead: { one: 'Accordage de {name} : {tunings}', other: 'Accordages de {name} : {tunings}' },
};

/** Names and what the French lead puts before the tunings. */
const FRENCH_NAMES = [
  ['Eric Clapton', "d'Eric Clapton"], // a vowel
  ['Adam Test', "d'Adam Test"],
  ['Éric Test', "d'Éric Test"], // an accented vowel
  ['eddie test', "d'eddie test"], // a lower-case vowel: nothing in the model stops a name starting with one
  ['Kurt Cobain', 'de Kurt Cobain'], // a consonant
  ['Hank Test', 'de Hank Test'], // h: no elision (a foreign name)
  ['Yngwie Test', 'de Yngwie Test'], // y: no elision
] as const;

/** Lists of tunings: one, two, four, and every site tuning (cut by the rule). */
const tuningLists = (locale: Locale) => {
  const names = tuningNames(locale);
  return [names.slice(0, 1), names.slice(0, 2), names.slice(0, 4), [...names].sort((a, b) => length(b) - length(a))];
};

describe('sourced artist description: the French lead, "de" or "d\'"', () => {
  it('a vowel is a, e, i, o or u, accented or not, in either case; not h or y', () => {
    for (const name of ['Eric', 'Adam', 'Ian', 'Ozzy', 'Ulrich', 'Éric', 'Ève', 'Ïan', 'Ôscar', 'Über', 'eddie', 'éric']) {
      expect(startsWithVowel(name), name).toBe(true);
    }
    for (const name of ['Kurt', 'Hank', 'Yngwie', 'yngwie', 'hank', 'Zakk', '"Dimebag"']) {
      expect(startsWithVowel(name), name).toBe(false);
    }
  });

  for (const [name, ofName] of FRENCH_NAMES) {
    it(`${name}: "${ofName}", one tuning and several`, () => {
      for (const hasSongs of [true, false]) {
        const one = describe_('fr', { name, tunings: ['Drop D'], gauge: '.010-.046', preset: true, hasSongs });
        expect(one?.startsWith(`Accordage ${ofName} : Drop D. `), one).toBe(true);
        const several = describe_('fr', { name, tunings: ['Drop D', 'Standard', 'Open G'], gauge: '.010-.046', preset: true, hasSongs });
        expect(several?.startsWith(`Accordages ${ofName} : Drop D, Standard et Open G. `), several).toBe(true);
      }
    });
  }

  it('French changes only in "de" before a vowel: same candidates, same order, same length rule', () => {
    for (const [name, ofName] of FRENCH_NAMES) {
      for (const tunings of tuningLists('fr')) {
        for (const entry of CASES) {
          const input = caseInput(entry, name, tunings);
          const before = candidatesBefore('fr', input, strings('fr', frBefore));
          const expected = startsWithVowel(name) ? before.map((text) => text.replace(`de ${name}`, ofName)) : before;
          expect(sourcedDescriptionCandidates('fr', input, strings('fr')), `${name}, ${tunings.length} tunings, ${entry.key}`).toEqual(expected);
        }
      }
    }
  });

  for (const locale of ['en', 'es', 'de'] as const) {
    it(`${locale} is untouched: every candidate as before, for every kind of name`, () => {
      for (const [name] of FRENCH_NAMES) {
        for (const tunings of tuningLists(locale)) {
          for (const entry of CASES) {
            const input = caseInput(entry, name, tunings);
            expect(sourcedDescriptionCandidates(locale, input, strings(locale)), `${name}, ${tunings.length} tunings, ${entry.key}`).toEqual(
              candidatesBefore(locale, input, strings(locale)),
            );
          }
        }
      }
    });
  }

  it.each([
    // en, es and de as the build before the French change wrote them.
    ['en', "Eric Clapton's tunings: Standard and Open G. Strings: .010-.046. Songs sorted by tuning, each with its source, and a tuner set up to match."],
    ['es', 'Afinaciones de Eric Clapton: Estándar y Sol abierto. Cuerdas: .010-.046. Canciones por afinación, cada una con su fuente, y un afinador ya ajustado.'],
    ['de', 'Stimmungen von Eric Clapton: Standard und Open G. Saiten: .010-.046. Dazu die Songs nach Stimmung, jeweils mit Quelle, und ein fertig eingestelltes Stimmgerät.'],
    ['fr', "Accordages d'Eric Clapton : Standard et Open G. Cordes : .010-.046. Les morceaux classés par accordage, chacun avec sa source, et un accordeur déjà réglé."],
  ] as const)('Eric Clapton as built, %s', (locale, expected) => {
    const tunings = ['standard', 'openG'].map(
      (id) => (LOCALES[locale].tunings as Record<string, string>)[id] ?? guitar.tunings.find((tuning) => tuning.id === id)!.name,
    );
    expect(describe_(locale, { name: 'Eric Clapton', tunings, gauge: '.010-.046', preset: true, hasSongs: true })).toBe(expected);
  });

  it('a lead with {ofName} needs both forms, whatever the name: a missing one fails the build', () => {
    const input: SourcedDescriptionInput = { name: 'Kurt Cobain', tunings: ['Drop D'], gauge: '.010-.046', preset: true, hasSongs: true };
    const lead = fr.seo.artistTuningsLead;
    const withoutVowel = { ...(fr.seo as Record<string, unknown>), artistTuningsLead: { ...lead, ofName: { other: lead.ofName.other } } };
    expect(() => sourcedDescriptionCandidates('fr', input, strings('fr', withoutVowel))).toThrow('missing seo.artistTuningsLead.ofName.vowel in fr');
    const withoutForms = { ...(fr.seo as Record<string, unknown>), artistTuningsLead: { one: lead.one, other: lead.other } };
    expect(() => sourcedDescriptionCandidates('fr', input, strings('fr', withoutForms))).toThrow('missing seo.artistTuningsLead.ofName');
    const enWithPlaceholder = { ...(en.seo as Record<string, unknown>), artistTuningsLead: { one: 'Tuning {ofName}: {tunings}', other: 'Tunings {ofName}: {tunings}' } };
    expect(() => sourcedDescriptionCandidates('en', input, strings('en', enWithPlaceholder))).toThrow('missing seo.artistTuningsLead.ofName');
  });
});

/** What `artistMeta` passes for a sourced artist (`src/lib/seo/meta.ts`, which the tests cannot import). */
function inputOf(locale: Locale, artist: Artist): SourcedDescriptionInput {
  return {
    name: artist.name,
    tunings: artist.tunings.map((tuning) =>
      tuning.ref.kind === 'site' ? ((LOCALES[locale].tunings as Record<string, string>)[tuning.ref.tuning.id] ?? tuning.ref.tuning.name) : tuning.ref.label,
    ),
    gauge: artist.strings.length > 0 ? gaugeSpan(artist.strings[0]) : undefined,
    preset: artist.firstTuning.ref.kind === 'site',
    hasSongs: artist.songs.length > 0,
  };
}

const artist = (slug: string) => {
  const found = getArtistBySlug(slug);
  if (!found || found.status !== 'sourced') throw new Error(`no sourced artist ${slug}`);
  return found;
};

describe('sourced artist description: real artists from src/data/artists/', () => {
  // These read today's files: a change to one of these artists' tunings, strings or songs changes
  // its description, and the expected text here with it.
  // Artists with songs, as the build printed them before the NoSongs cases existed (base 013e2fb):
  // one tuning with strings and a tuner (Carlos Santana's case, with songs), a described first tuning,
  // and no strings entry.
  it.each([
    ['stevie-ray-vaughan', 'en', "Stevie Ray Vaughan's tuning: Half Step Down. Strings: .013-.058. Songs sorted by tuning, each with its source, and a tuner set up to match."],
    ['stevie-ray-vaughan', 'es', 'Afinación de Stevie Ray Vaughan: Medio tono abajo. Cuerdas: .013-.058. Canciones por afinación, cada una con su fuente, y un afinador ya ajustado.'],
    ['stevie-ray-vaughan', 'de', 'Stimmung von Stevie Ray Vaughan: Halbton tiefer. Saiten: .013-.058. Dazu die Songs nach Stimmung, jeweils mit Quelle, und ein fertig eingestelltes Stimmgerät.'],
    ['stevie-ray-vaughan', 'fr', 'Accordage de Stevie Ray Vaughan : Un demi-ton plus bas. Cordes : .013-.058. Morceaux par accordage, sources et accordeur réglé.'],
    ['keith-richards', 'en', "Keith Richards's tunings: GDGBD, Open D, Open E, and Standard. Strings: .011-.042. Songs sorted by tuning, each with its source."],
    ['keith-richards', 'es', 'Afinaciones de Keith Richards: GDGBD, Re abierto, Mi abierto y Estándar. Cuerdas: .011-.042. Canciones por afinación, cada una con su fuente.'],
    ['keith-richards', 'de', 'Stimmungen von Keith Richards: GDGBD, Open D, Open E und Standard. Saiten: .011-.042. Dazu die Songs nach Stimmung, jeweils mit Quelle.'],
    ['keith-richards', 'fr', 'Accordages de Keith Richards : GDGBD, Open D, Open E et Standard. Cordes : .011-.042. Les morceaux classés par accordage, chacun avec sa source.'],
    ['dave-grohl', 'en', "Dave Grohl's tunings: Drop D, AADGBE, and DADGAE. Songs sorted by tuning, each with its source, and a tuner set up to match."],
    ['dave-grohl', 'es', 'Afinaciones de Dave Grohl: Drop D, AADGBE y DADGAE. Canciones por afinación, cada una con su fuente, y un afinador ya ajustado.'],
    ['dave-grohl', 'de', 'Stimmungen von Dave Grohl: Drop D, AADGBE und DADGAE. Dazu die Songs nach Stimmung, jeweils mit Quelle, und ein fertig eingestelltes Stimmgerät.'],
    ['dave-grohl', 'fr', 'Accordages de Dave Grohl : Drop D, AADGBE et DADGAE. Les morceaux classés par accordage, chacun avec sa source, et un accordeur déjà réglé.'],
  ] as const)('%s, %s: with songs, the description it had', (slug, locale, expected) => {
    const input = inputOf(locale, artist(slug));
    expect(input.hasSongs).toBe(true);
    expect(describe_(locale, input)).toBe(expected);
  });

  // The first sourced artist with "songs": []: the description says what his page has instead.
  it.each([
    ['en', "Carlos Santana's tuning: Standard. Strings: .0095-.044. The gauges of each set, with sources, and a tuner set up to match."],
    ['es', 'Afinación de Carlos Santana: Estándar. Cuerdas: .0095-.044. Los calibres de cada juego, con sus fuentes, y un afinador ya ajustado.'],
    ['de', 'Stimmung von Carlos Santana: Standard. Saiten: .0095-.044. Dazu die Saitenstärken jedes Satzes, jeweils mit Quelle, und ein fertig eingestelltes Stimmgerät.'],
    ['fr', 'Accordage de Carlos Santana : Standard. Cordes : .0095-.044. Les tirants de chaque jeu, chacun avec sa source, et un accordeur déjà réglé.'],
  ] as const)('carlos-santana, %s: no songs, so a NoSongs description', (locale, expected) => {
    const input = inputOf(locale, artist('carlos-santana'));
    expect(input.hasSongs).toBe(false);
    const text = describe_(locale, input);
    expect(songWords(locale, text ?? '')).toEqual([]);
    expect(text).toBe(expected);
  });
});
