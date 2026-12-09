/**
 * The four `songs.json` files. The build fails on a key or placeholder that a
 * page reads and does not find, but only for the cases the published data
 * reaches: some keys are read only when a song or a band has such data (parts
 * in different tunings, a band of one song or of one tuning, a guitarist
 * without a strings entry or a setup paragraph, one or two guitarists with
 * gear). `agents.md` lists those cases
 * under "Song and band pages", in the sentence that begins "Some keys are read
 * only for data that the published songs and bands may not have". These tests
 * check every key in every language, whichever cases the data reaches.
 */
import { describe, expect, it } from 'vitest';
import en from '../../src/i18n/locales/en/songs.json';
import es from '../../src/i18n/locales/es/songs.json';
import de from '../../src/i18n/locales/de/songs.json';
import fr from '../../src/i18n/locales/fr/songs.json';
import mainEn from '../../src/i18n/locales/en.json';
import mainEs from '../../src/i18n/locales/es.json';
import mainDe from '../../src/i18n/locales/de.json';
import mainFr from '../../src/i18n/locales/fr.json';

const files: Record<string, unknown> = { en, es, de, fr };
/** The main locale files, for the artist page's words that the band page reuses. */
const mainFiles: Record<string, { artists: { gear: string; stringSetup: string; gearNotes: string } }> = {
  en: mainEn,
  es: mainEs,
  de: mainDe,
  fr: mainFr,
};

/**
 * The word for the setup (how the guitar is set up and adjusted) in each
 * language, as the artist page's headings write it (`artists.stringSetup`,
 * `artists.gearNotes`). The gear has another word (`artists.gear`).
 */
const SETUP_WORD: Record<string, RegExp> = { en: /setup/i, es: /ajuste/i, de: /setup/i, fr: /réglage/i };

/** Every leaf of a strings file: its dot path and its templates (a string is a list of one). */
function leaves(value: unknown, path = ''): [string, string[]][] {
  if (typeof value === 'string') return [[path, [value]]];
  if (Array.isArray(value)) return [[path, value as string[]]];
  return Object.entries(value as Record<string, unknown>).flatMap(([key, inner]) => leaves(inner, path ? `${path}.${key}` : key));
}

/**
 * The two forms of `{ofBand}`, "de {band}" and "d'{band}" in French
 * (`fillBand` in `src/lib/songs/band.ts`): only in a file whose templates
 * write `{ofBand}`, so not one of the texts every file has.
 */
const OF_BAND_FORMS = ['ofBand.vowel', 'ofBand.other'];

/** The leaves of a file but the forms of `{ofBand}`: the texts of the pages. */
const texts = (file: unknown) => leaves(file).filter(([path]) => !OF_BAND_FORMS.includes(path));

const rawPlaceholders = (templates: string[]) => [...new Set(templates.flatMap((t) => [...t.matchAll(/\{(\w+)\}/g)].map((m) => m[1])))].sort();

/** The placeholders of a text, `{ofBand}` counted as `{band}`: both name the band, the first with the word before it. */
const placeholders = (templates: string[]) => [...new Set(rawPlaceholders(templates).map((name) => (name === 'ofBand' ? 'band' : name)))].sort();

/** The texts with one whole template per plural form, by the number the code passes. */
const PLURAL = [
  'heading',
  'lead.oneTuning',
  'sameTuning',
  'description.lead.oneTuning',
  'description.tuner',
  'description.someTuner',
  'description.noTuner',
  'index.description',
  'count.songs',
  'count.tunings',
  'band.guitarists.stringsAndSetup',
  'band.guitarists.setup',
  'band.guitarists.strings',
  'band.guitarists.names',
  'band.partArtists',
  'band.gear.heading',
  'band.gear.intro',
  'band.description.lead',
  'band.description.more',
  'bands.description',
];

/** The texts with two numbers: one whole template per pair of forms (`pluralKey2`), the band page's lead by songs and tunings. */
const PLURAL2 = ['band.lead'];

const FORM = '(?:zero|one|two|few|many|other)';

describe('the songs strings', () => {
  const english = new Map(texts(en));

  it('the four files have the same keys, but for the forms of {ofBand}', () => {
    for (const [locale, file] of Object.entries(files)) {
      expect(texts(file).map(([path]) => path), locale).toEqual([...english.keys()]);
    }
  });

  it('every key takes the same placeholders in every language, {ofBand} standing for {band}', () => {
    for (const [locale, file] of Object.entries(files)) {
      for (const [path, templates] of texts(file)) {
        expect(placeholders(templates), `${locale} ${path}`).toEqual(placeholders(english.get(path)!));
      }
    }
  });

  it('a file whose texts write {ofBand} has its two forms, each one template with {band} once; a file without it has none', () => {
    for (const [locale, file] of Object.entries(files)) {
      const writesOfBand = texts(file).some(([, templates]) => templates.some((template) => template.includes('{ofBand}')));
      const forms = leaves(file).filter(([path]) => OF_BAND_FORMS.includes(path));
      expect(forms.map(([path]) => path).sort(), locale).toEqual(writesOfBand ? [...OF_BAND_FORMS].sort() : []);
      for (const [path, templates] of forms) {
        expect(templates, `${locale} ${path}`).toHaveLength(1);
        expect(rawPlaceholders(templates), `${locale} ${path}`).toEqual(['band']);
        expect(templates[0].split('{band}').length, `${locale} ${path}`).toBe(2);
      }
    }
    // Today only French writes it: "de" before a band, "d'" before one that starts with a vowel.
    expect(fr.ofBand).toEqual({ vowel: "d'{band}", other: 'de {band}' });
  });

  it('every template is text, and no list is empty', () => {
    for (const [locale, file] of Object.entries(files)) {
      for (const [path, templates] of leaves(file)) {
        expect(templates.length, `${locale} ${path}`).toBeGreaterThan(0);
        for (const template of templates) expect(typeof template === 'string' && template.trim() !== '', `${locale} ${path}`).toBe(true);
      }
    }
  });

  it('every plural text has the forms one and other in every language, and nothing else is split by number', () => {
    for (const [locale, file] of Object.entries(files)) {
      const paths = texts(file).map(([path]) => path);
      for (const key of PLURAL) {
        expect(paths, `${locale} ${key}`).toContain(`${key}.one`);
        expect(paths, `${locale} ${key}`).toContain(`${key}.other`);
      }
      for (const key of PLURAL2) {
        for (const pair of ['one.one', 'one.other', 'other.one', 'other.other']) expect(paths, `${locale} ${key}`).toContain(`${key}.${pair}`);
      }
      const split = paths
        .filter((path) => new RegExp(`\\.${FORM}$`).test(path))
        .map((path) => path.replace(new RegExp(`(\\.${FORM})+$`), ''));
      expect([...new Set(split)].sort(), locale).toEqual([...PLURAL, ...PLURAL2].sort());
    }
  });

  it('the band lead gives no number for one tuning: one song "with a sourced tuning", several "all in the same tuning"', () => {
    for (const [locale, file] of Object.entries(files)) {
      for (const [path, templates] of leaves(file)) {
        if (!/^band\.lead\.\w+\.one$/.test(path)) continue;
        for (const template of templates) expect(template, `${locale} ${path}`).not.toContain('{tunings}');
      }
    }
  });

  it('every template around a description lead has {lead}, and the corrections line has {email} once', () => {
    for (const [locale, file] of Object.entries(files)) {
      for (const [path, templates] of leaves(file)) {
        if (/^description\.(tuner|someTuner|noTuner)\./.test(path) || path === 'band.description.text') {
          for (const template of templates) expect(template, `${locale} ${path}`).toContain('{lead}');
        }
      }
      const corrections = (file as { corrections: string }).corrections;
      expect(corrections.split('{email}').length, locale).toBe(2);
    }
  });

  it("the guitarists sentence names only what its case allows: no strings word in setup or names, no setup word in strings or names", () => {
    const stringsWord: Record<string, RegExp> = { en: /string/i, es: /cuerda/i, de: /saite/i, fr: /corde/i };
    for (const [locale, file] of Object.entries(files)) {
      for (const [path, templates] of leaves(file)) {
        const match = /^band\.guitarists\.(\w+)\.\w+$/.exec(path);
        if (!match) continue;
        const names = { stringsAndSetup: [true, true], setup: [false, true], strings: [true, false], names: [false, false] }[match[1]];
        expect(names, `${locale} ${path}`).toBeDefined();
        for (const template of templates) {
          expect(stringsWord[locale].test(template), `${locale} ${path}: strings`).toBe(names![0]);
          expect(SETUP_WORD[locale].test(template), `${locale} ${path}: setup`).toBe(names![1]);
        }
      }
    }
  });

  it("the setup and the gear are two words: no guitarists sentence and no setup heading of the artist page uses the gear word, and the headings use the setup word", () => {
    for (const [locale, file] of Object.entries(files)) {
      const { gear, stringSetup, gearNotes } = mainFiles[locale].artists;
      for (const [path, templates] of leaves(file)) {
        if (!path.startsWith('band.guitarists.')) continue;
        for (const template of templates) expect(template.toLowerCase(), `${locale} ${path}`).not.toContain(gear.toLowerCase());
      }
      for (const [key, label] of Object.entries({ stringSetup, gearNotes })) {
        expect(label, `${locale} artists.${key}`).toMatch(SETUP_WORD[locale]);
        expect(label.toLowerCase(), `${locale} artists.${key}`).not.toContain(gear.toLowerCase());
      }
    }
  });

  it("the gear section's heading uses the artist page's word for gear and names no band; its sentence names the band once", () => {
    for (const [locale, file] of Object.entries(files)) {
      const word = mainFiles[locale].artists.gear.toLowerCase();
      for (const [path, templates] of leaves(file)) {
        for (const template of templates) {
          if (path.startsWith('band.gear.heading.')) {
            expect(template.toLowerCase(), `${locale} ${path}`).toContain(word);
            expect(template, `${locale} ${path}`).not.toContain('{band}');
          }
          if (path.startsWith('band.gear.intro.')) expect(template.split('{band}').length, `${locale} ${path}`).toBe(2);
        }
      }
    }
  });

  it('no French text writes "de", "du", "des" or "d\'" before {band}: where it means "de {band}" it writes {ofBand}, which takes "d\'" before a vowel', () => {
    for (const [path, templates] of texts(fr)) {
      for (const template of templates) expect(template, `fr ${path}`).not.toMatch(/\b(?:de|du|des|d')\s*\{band\}/i);
    }
  });

  it('a template that promises a tuner is used only where the page has one: no tuner word in a noTuner template', () => {
    const tunerWord: Record<string, RegExp> = { en: /tuner/i, es: /afinador/i, de: /stimmgerät/i, fr: /accordeur/i };
    for (const [locale, file] of Object.entries(files)) {
      for (const [path, templates] of leaves(file)) {
        if (!path.startsWith('description.noTuner.')) continue;
        for (const template of templates) expect(template, `${locale} ${path}`).not.toMatch(tunerWord[locale]);
      }
    }
  });
});
