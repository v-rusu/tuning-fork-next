/**
 * The four `songs.json` files. The build fails on a key or placeholder that a
 * page reads and does not find, but only for the cases today's data reaches:
 * no published song has parts in different tunings, so `lead.tunings` and
 * `description.someTuner` are read by no page yet. These tests check every
 * key in every language.
 */
import { describe, expect, it } from 'vitest';
import en from '../../src/i18n/locales/en/songs.json';
import es from '../../src/i18n/locales/es/songs.json';
import de from '../../src/i18n/locales/de/songs.json';
import fr from '../../src/i18n/locales/fr/songs.json';

const files: Record<string, unknown> = { en, es, de, fr };

/** Every leaf of a strings file: its dot path and its templates (a string is a list of one). */
function leaves(value: unknown, path = ''): [string, string[]][] {
  if (typeof value === 'string') return [[path, [value]]];
  if (Array.isArray(value)) return [[path, value as string[]]];
  return Object.entries(value as Record<string, unknown>).flatMap(([key, inner]) => leaves(inner, path ? `${path}.${key}` : key));
}

const placeholders = (templates: string[]) => [...new Set(templates.flatMap((t) => [...t.matchAll(/\{(\w+)\}/g)].map((m) => m[1])))].sort();

/** The texts with one whole template per plural form, by the number the code passes. */
const PLURAL = [
  'heading',
  'lead.oneTuning',
  'sameTuning',
  'description.lead.oneTuning',
  'description.tuner',
  'description.someTuner',
  'description.noTuner',
  'index.title',
  'index.description',
];

describe('the songs strings', () => {
  const english = new Map(leaves(en));

  it('the four files have the same keys', () => {
    for (const [locale, file] of Object.entries(files)) {
      expect(leaves(file).map(([path]) => path), locale).toEqual([...english.keys()]);
    }
  });

  it('every key takes the same placeholders in every language', () => {
    for (const [locale, file] of Object.entries(files)) {
      for (const [path, templates] of leaves(file)) {
        expect(placeholders(templates), `${locale} ${path}`).toEqual(placeholders(english.get(path)!));
      }
    }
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
      const paths = leaves(file).map(([path]) => path);
      for (const key of PLURAL) {
        expect(paths, `${locale} ${key}`).toContain(`${key}.one`);
        expect(paths, `${locale} ${key}`).toContain(`${key}.other`);
      }
      const split = paths.filter((path) => /\.(zero|one|two|few|many|other)$/.test(path)).map((path) => path.replace(/\.\w+$/, ''));
      expect([...new Set(split)].sort(), locale).toEqual([...PLURAL].sort());
    }
  });

  it('every template around a description lead has {lead}, and the corrections line has {email} once', () => {
    for (const [locale, file] of Object.entries(files)) {
      for (const [path, templates] of leaves(file)) {
        if (/^description\.(tuner|someTuner|noTuner)\./.test(path)) {
          for (const template of templates) expect(template, `${locale} ${path}`).toContain('{lead}');
        }
      }
      const corrections = (file as { corrections: string }).corrections;
      expect(corrections.split('{email}').length, locale).toBe(2);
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
