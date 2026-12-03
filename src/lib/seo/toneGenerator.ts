/**
 * Titles, descriptions and JSON-LD of the tone generator,
 * `/tools/tone-generator/`, and of the test-tone pages,
 * `/tools/tone-generator/{n}-hz/`. The wording is the `toneGenerator`
 * namespace (`src/i18n/locales/<locale>/toneGenerator.json`); the numbers in
 * it (the frequency, nearest note, cents, ratio) are computed here from
 * `src/lib/tones/`, never typed. Build-time only: islands must not import it.
 */
import type { Locale } from '@/i18n/utils';
import { testTones, type TestTone } from '@/lib/data/testTones';
import { descriptionFrom, fill, required, templates, titleFrom, type PageMeta, type Params } from '@/lib/seo/meta-core';
import { breadcrumbList, toolsTrail, webApplication, type JsonLdNode, type PageRef } from '@/lib/seo/structured-data-core';
import { formatFrequency, formatNumber } from '@/lib/tones/format';
import { A4_FREQUENCY, nearestNote, wholeCents } from '@/lib/tones/pitch';
import { FREQUENCY_STEPS, MAX_FREQUENCY, MIN_FREQUENCY } from '@/lib/tones/range';

/** The feature's namespace: `src/i18n/locales/<locale>/toneGenerator.json`. */
export const NAMESPACE = 'toneGenerator';

/** English path of the generator; the test tones sit below it. */
export const TONE_GENERATOR_PATH = '/tools/tone-generator';

/** English path of a test-tone page. */
export const testTonePath = (tone: TestTone) => `${TONE_GENERATOR_PATH}/${tone.slug}`;

/** A string of the namespace that must exist. */
export const toneText = (locale: Locale, key: string) => required(locale, NAMESPACE, key);

/** The twelve note names of the language from C, with sharps (`noteNames`). */
export function noteNames(locale: Locale): string[] {
  const names = templates(locale, NAMESPACE, 'noteNames');
  if (names.length !== 12) throw new Error(`toneGenerator: ${locale} noteNames must list 12 notes, not ${names.length}`);
  return names;
}

/** A number of cents with its unit, in the plural form the language needs: "1 cent", "16 cents", "16 Cent". */
export function centsText(locale: Locale, cents: number): string {
  const form = new Intl.PluralRules(locale).select(Math.abs(cents)) === 'one' ? 'one' : 'other';
  return fill(toneText(locale, `controls.cents.${form}`), { n: Math.abs(cents) });
}

/** The values the generator's strings use: the range, A4 and the step sizes. */
export function generatorParams(locale: Locale): Params {
  const steps = [...new Set(FREQUENCY_STEPS.map(Math.abs))].sort((a, b) => a - b);
  return {
    min: formatNumber(MIN_FREQUENCY, locale, { maxDecimals: 2 }),
    max: formatNumber(MAX_FREQUENCY, locale, { maxDecimals: 2 }),
    a4: formatFrequency(A4_FREQUENCY, locale),
    small: formatNumber(steps[0], locale, { maxDecimals: 2 }),
    large: formatNumber(steps[steps.length - 1], locale, { maxDecimals: 2 }),
  };
}

/**
 * The values a test tone's strings use, all computed from its frequency:
 * `hz` (the number), `note` (nearest note and octave in the language's
 * names), `cents` (the whole-cent offset with its unit, without a sign),
 * `noteFrequency`, and for a tone with a just ratio to A4, `ratio`,
 * `justCents` and `temperedCents`.
 */
export function testToneParams(locale: Locale, tone: TestTone): Params {
  const note = nearestNote(tone.frequency);
  const params: Params = {
    hz: formatNumber(tone.frequency, locale, { maxDecimals: 2 }),
    note: `${noteNames(locale)[note.index]}${note.octave}`,
    cents: centsText(locale, wholeCents(note.cents)),
    noteFrequency: formatFrequency(note.noteFrequency, locale),
    a4: formatFrequency(A4_FREQUENCY, locale),
  };
  if (tone.justRatioToA4) {
    const [numerator, denominator] = tone.justRatioToA4;
    if (Math.abs((A4_FREQUENCY * numerator) / denominator - tone.frequency) > 1e-9) {
      throw new Error(`testTones: ${tone.id} is not ${numerator}/${denominator} of ${A4_FREQUENCY} Hz`);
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
