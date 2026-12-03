/**
 * Titles, descriptions and JSON-LD of the tone generator,
 * `/tools/tone-generator/`, and of the test-tone pages,
 * `/tools/tone-generator/{n}-hz/`. The wording is the `toneGenerator`
 * namespace (`src/i18n/locales/<locale>/toneGenerator.json`); the numbers in
 * it (the frequency, nearest note, cents, ratio) are computed here from
 * `src/lib/tones/`, never typed. Notes are written as the note pages write
 * them, by `writtenNote` (`src/lib/notes/naming.ts`) with the pitch-class
 * names of `seo.noteNames`. Build-time only: islands must not import it.
 */
import { getLocalizedPath, type Locale } from '@/i18n/utils';
import { testTones, type TestTone } from '@/lib/data/testTones';
import { descriptionFrom, fill, required, titleFrom, type PageMeta, type Params } from '@/lib/seo/meta-core';
import { breadcrumbList, toolsTrail, webApplication, type JsonLdNode, type PageRef } from '@/lib/seo/structured-data-core';
import { notePath, pitchClassName } from '@/lib/seo/notes';
import { writtenNote, type WrittenNote } from '@/lib/notes/naming';
import { A4_MIDI, PITCH_CLASSES, STANDARD_A4 } from '@/lib/notes/pitch';
import { publishedNotes } from '@/lib/notes/published';
import { formatFrequency, formatNumber } from '@/lib/tones/format';
import { nearestNote, wholeCents } from '@/lib/tones/pitch';
import { FREQUENCY_STEPS, MAX_FREQUENCY, MIN_FREQUENCY } from '@/lib/tones/range';

/** The feature's namespace: `src/i18n/locales/<locale>/toneGenerator.json`. */
export const NAMESPACE = 'toneGenerator';

/** English path of the generator; the test tones sit below it. */
export const TONE_GENERATOR_PATH = '/tools/tone-generator';

/** English path of a test-tone page. */
export const testTonePath = (tone: TestTone) => `${TONE_GENERATOR_PATH}/${tone.slug}`;

/** A string of the namespace that must exist. */
export const toneText = (locale: Locale, key: string) => required(locale, NAMESPACE, key);

/** The twelve pitch-class names of the language from C, with sharps: `seo.noteNames`, as on the note pages (letters in English). */
export const pitchClassNames = (locale: Locale): string[] => PITCH_CLASSES.map((key) => pitchClassName(locale, key));

/** The note nearest to `frequency`, written as the note pages write it: `La4 (A4)`, `La3 (A4)`, `a′ (A4)`, `A4`. */
export const nearestWrittenNote = (locale: Locale, frequency: number): WrittenNote =>
  writtenNote(locale, pitchClassNames(locale), nearestNote(frequency).midi);

/** The reference A as the language names it: `A4`, `La4`, `La3`, `a′`. */
export const referenceName = (locale: Locale) => writtenNote(locale, pitchClassNames(locale), A4_MIDI).name;

/**
 * The note pages that exist (`publishedNotes`), by scientific name, with the
 * path of the page in `locale`: `{ A4: '/es/notes/a4/' }`. The generator
 * island gets this as a prop to link its readout.
 */
export const notePagePaths = (locale: Locale): Record<string, string> =>
  Object.fromEntries(publishedNotes().map((note) => [note.name, getLocalizedPath(notePath(note), locale)]));

/** A number of cents with its unit, in the plural form the language needs: "1 cent", "16 cents", "16 Cent". */
export function centsText(locale: Locale, cents: number): string {
  const form = new Intl.PluralRules(locale).select(Math.abs(cents)) === 'one' ? 'one' : 'other';
  return fill(toneText(locale, `controls.cents.${form}`), { n: Math.abs(cents) });
}

/** The values the generator's strings use: the range, A4 (`a4Name` = `a4`) and the step sizes. */
export function generatorParams(locale: Locale): Params {
  const steps = [...new Set(FREQUENCY_STEPS.map(Math.abs))].sort((a, b) => a - b);
  return {
    min: formatNumber(MIN_FREQUENCY, locale, { maxDecimals: 2 }),
    max: formatNumber(MAX_FREQUENCY, locale, { maxDecimals: 2 }),
    a4: formatFrequency(STANDARD_A4, locale),
    a4Name: referenceName(locale),
    small: formatNumber(steps[0], locale, { maxDecimals: 2 }),
    large: formatNumber(steps[steps.length - 1], locale, { maxDecimals: 2 }),
  };
}

/**
 * The values a test tone's strings use, all computed from its frequency:
 * `hz` (the number); the nearest note as `note` (label: `La4 (A4)`),
 * `noteInText` (in a sentence: `la4 (A4)`), `noteName` and `noteNameInText`
 * (the language's name alone, for a title or description that the brackets
 * would make too long); `cents` (the whole-cent offset with its unit, without
 * a sign); `noteFrequency`; `a4` and `a4Name` (`La4` = `440 Hz`); and for a
 * tone with a just ratio to A4, `ratio`, `justCents` and `temperedCents`.
 */
export function testToneParams(locale: Locale, tone: TestTone): Params {
  const note = nearestNote(tone.frequency);
  const written = nearestWrittenNote(locale, tone.frequency);
  const params: Params = {
    hz: formatNumber(tone.frequency, locale, { maxDecimals: 2 }),
    note: written.label,
    noteInText: written.labelInText,
    noteName: written.name,
    noteNameInText: written.nameInText,
    cents: centsText(locale, wholeCents(note.cents)),
    noteFrequency: formatFrequency(note.noteFrequency, locale),
    a4: formatFrequency(STANDARD_A4, locale),
    a4Name: referenceName(locale),
  };
  if (tone.justRatioToA4) {
    const [numerator, denominator] = tone.justRatioToA4;
    if (Math.abs((STANDARD_A4 * numerator) / denominator - tone.frequency) > 1e-9) {
      throw new Error(`testTones: ${tone.id} is not ${numerator}/${denominator} of ${STANDARD_A4} Hz`);
    }
    const ratio = numerator / denominator;
    params.ratio = `${numerator}:${denominator}`;
    params.justCents = formatNumber(1200 * Math.log2(ratio), locale, { maxDecimals: 2 });
    // The equal-tempered interval with the same number of semitones as the just one.
    params.temperedCents = formatNumber(100 * Math.round(12 * Math.log2(ratio)), locale, { maxDecimals: 0 });
  }
  return params;
}

/** `/tools/tone-generator/` */
export function toneGeneratorMeta(locale: Locale): PageMeta {
  const params = generatorParams(locale);
  return {
    title: titleFrom(locale, NAMESPACE, 'generator.title', params),
    description: descriptionFrom(locale, NAMESPACE, 'generator.description', params),
  };
}

/** `/tools/tone-generator/{n}-hz/` */
export function testToneMeta(locale: Locale, tone: TestTone): PageMeta {
  const params = testToneParams(locale, tone);
  return {
    title: titleFrom(locale, NAMESPACE, `tones.${tone.id}.title`, params),
    description: descriptionFrom(locale, NAMESPACE, `tones.${tone.id}.description`, params),
  };
}

/** The `<h1>` of a test-tone page. */
export const testToneHeading = (locale: Locale, tone: TestTone) =>
  fill(toneText(locale, `tones.${tone.id}.heading`), testToneParams(locale, tone));

/** Home › Tools › Tone generator. */
const generatorTrail = (locale: Locale): PageRef[] => [
  ...toolsTrail(locale),
  { name: toneText(locale, 'breadcrumb'), path: TONE_GENERATOR_PATH },
];

/** The test tone as the breadcrumb names it: "1000 Hz". */
export const testToneLabel = (locale: Locale, tone: TestTone) => formatFrequency(tone.frequency, locale, ' ');

/** `/tools/tone-generator/`: Home › Tools › Tone generator, and the generator itself. */
export function toneGeneratorJsonLd(site: URL | undefined, locale: Locale): JsonLdNode[] {
  const trail = generatorTrail(locale);
  const page: PageRef = { name: toneText(locale, 'generator.heading'), path: TONE_GENERATOR_PATH };
  return [breadcrumbList(site, locale, trail), webApplication(site, locale, page)];
}

/** `/tools/tone-generator/{n}-hz/`: Home › Tools › Tone generator › 1000 Hz, and the player set to that tone. */
export function testToneJsonLd(site: URL | undefined, locale: Locale, tone: TestTone): JsonLdNode[] {
  const path = testTonePath(tone);
  return [
    breadcrumbList(site, locale, [...generatorTrail(locale), { name: testToneLabel(locale, tone), path }]),
    webApplication(site, locale, { name: testToneHeading(locale, tone), path }),
  ];
}

/** Every test tone, for `getStaticPaths`. */
export const testToneSlugs = () => testTones.map((tone) => tone.slug);
