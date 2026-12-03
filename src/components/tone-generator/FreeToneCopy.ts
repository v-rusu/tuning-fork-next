/**
 * The wording of the tone generator page and the test-tone pages, filled in
 * at build time from the `toneGenerator` namespace and the numbers computed by
 * `src/lib/tones/`. Read only by `FreeToneGeneratorPage.astro` and
 * `FreeToneTestTonePage.astro`; islands must not import it (it reads every
 * locale file). A missing key or placeholder value fails the build.
 */
import { getLocalizedPath, type Locale } from '@/i18n/utils';
import {
  cautionSources,
  generatorSources,
  testTones,
  testToneSources,
  toneSources,
  type TestTone,
  type ToneCaution,
  type ToneSource,
  type ToneSourceId,
  wavelengthSource,
} from '@/lib/data/testTones';
import { fill } from '@/lib/seo/meta-core';
import { navLabel } from '@/lib/seo/structured-data-core';
import {
  generatorParams,
  nearestWrittenNote,
  notePagePaths,
  pitchClassNames,
  testToneHeading,
  testToneLabel,
  testToneParams,
  testTonePath,
  TONE_GENERATOR_PATH,
  toneText,
} from '@/lib/seo/toneGenerator';
import { formatFrequency, formatPeriod, formatSignedCents, formatWavelength } from '@/lib/tones/format';
import { nearestNotePage } from '@/lib/tones/notePages';
import { nearestNote, wholeCents } from '@/lib/tones/pitch';
import { wavelengthInAir } from '@/lib/tones/wavelength';
import type { FreeToneText } from '@/components/tone-generator/FreeToneGenerator';

/** A link with its text. */
export interface LinkItem {
  href: string;
  text: string;
}

/** A source in the numbered list at the foot of a page. */
export interface SourceItem {
  url: string;
  title: string;
  publisher: string;
  /** The document's language when it is not English. */
  lang?: string;
  /** That language as the page names it in the item: "in French", "auf Französisch". */
  languageNote?: string;
}

/** A paragraph and the numbers of the sources (1-based, as listed) it rests on. */
export interface CitedText {
  text: string;
  refs: number[];
}

/** The breadcrumb shown above the `<h1>`: Tools / Tone generator / 1000 Hz. */
export interface Breadcrumb {
  links: LinkItem[];
  current: string;
}

/** Numbers each cited source by its position in `ids`; a document not in English names its language. */
function citer(locale: Locale, ids: ToneSourceId[]) {
  return {
    sources: ids.map((id): SourceItem => {
      const source: ToneSource = toneSources[id];
      return source.lang ? { ...source, languageNote: toneText(locale, `sources.language.${source.lang}`) } : { ...source };
    }),
    refs: (cited: readonly ToneSourceId[]) => cited.map((id) => ids.indexOf(id) + 1),
  };
}

/**
 * The heading of the Sources list: `heading` ("Fuentes (en inglés)") when every
 * document is in English, otherwise `sources.headingNoted` ("Fuentes (en inglés
 * salvo indicación contraria)"), as the item of the other document names its language.
 */
function sourcesHeading(locale: Locale, heading: string, sources: SourceItem[]): string {
  return sources.some((source) => source.languageNote) ? toneText(locale, 'sources.headingNoted') : heading;
}

/** Cents with their sign and unit, in the language's plural form: "+21 cents", "−49 Cent". */
function signedCents(locale: Locale, cents: number): string {
  const form = new Intl.PluralRules(locale).select(Math.abs(cents)) === 'one' ? 'one' : 'other';
  return fill(toneText(locale, `controls.cents.${form}`), { n: formatSignedCents(cents) });
}

/** A piece of a sentence, a link when it has an `href`. */
export interface TextPart {
  text: string;
  href?: string;
}

/**
 * A sentence with links, from one template: the text around each
 * `{placeholder}` stays as written and the placeholder becomes its link.
 * Throws if a placeholder has no link or a link no placeholder.
 */
function linkedSentence(template: string, links: Record<string, LinkItem>): TextPart[] {
  const used = new Set<string>();
  const parts = template.split(/(\{\w+\})/).flatMap((piece): TextPart[] => {
    const key = /^\{(\w+)\}$/.exec(piece)?.[1];
    if (key === undefined) return piece ? [{ text: piece }] : [];
    const link = links[key];
    if (!link) throw new Error(`toneGenerator: no link for {${key}} in "${template}"`);
    used.add(key);
    return [{ text: link.text, href: link.href }];
  });
  const unused = Object.keys(links).filter((key) => !used.has(key));
  if (unused.length > 0) throw new Error(`toneGenerator: "${template}" has no {${unused.join('}, {')}}`);
  return parts;
}

/** The strings the island shows: with the frequency controls on the generator, without on a test-tone page. */
export function islandText(locale: Locale, withControls: boolean): FreeToneText {
  const text: FreeToneText = { noAudio: toneText(locale, 'controls.noAudio') };
  if (withControls) {
    const params = generatorParams(locale);
    const t = (key: string) => fill(toneText(locale, `controls.${key}`), params);
    text.controls = {
      field: t('field'),
      apply: t('apply'),
      slider: t('slider'),
      lower: toneText(locale, 'controls.lower'),
      higher: toneText(locale, 'controls.higher'),
      nearestNote: t('nearestNote'),
      centsOne: toneText(locale, 'controls.cents.one'),
      centsOther: toneText(locale, 'controls.cents.other'),
      invalid: t('invalid'),
      pitchClassNames: pitchClassNames(locale),
    };
  }
  return text;
}

const toolsLink = (locale: Locale): LinkItem => ({ href: getLocalizedPath('/tools', locale), text: navLabel(locale, 'tools') });

/** A test tone as the generator page lists it: frequency, nearest note and cents. */
export interface ToneLink extends LinkItem {
  /** The nearest note: `Si5 (B5)`. */
  note: string;
  /** The page of that note, if it has one. */
  noteHref?: string;
  /** The offset from it: `+21 cents`. */
  cents: string;
}

/** `/tools/tone-generator/` */
export function generatorPageCopy(locale: Locale) {
  const params = generatorParams(locale);
  const t = (key: string) => fill(toneText(locale, `generator.${key}`), params);
  const { sources, refs } = citer(locale, generatorSources);
  const notePages = notePagePaths(locale);
  const tones: ToneLink[] = testTones.map((tone) => ({
    href: getLocalizedPath(testTonePath(tone), locale),
    text: formatFrequency(tone.frequency, locale),
    note: nearestWrittenNote(locale, tone.frequency).label,
    noteHref: nearestNotePage(tone.frequency, notePages),
    cents: signedCents(locale, wholeCents(nearestNote(tone.frequency).cents)),
  }));
  return {
    breadcrumb: { links: [toolsLink(locale)], current: toneText(locale, 'breadcrumb') } satisfies Breadcrumb,
    heading: t('heading'),
    intro: t('intro'),
    slider: t('slider'),
    cents: { text: t('cents'), refs: refs(['unswNotes']) } satisfies CitedText,
    cautionHeading: t('cautionHeading'),
    cautions: [
      { text: t('cautionLow'), refs: refs(cautionSources.low) },
      { text: t('cautionHigh'), refs: refs(['monteiro2006', 'ashihara2007']) },
    ] satisfies CitedText[],
    testTonesHeading: t('testTonesHeading'),
    testTonesIntro: t('testTonesIntro'),
    tones,
    related: linkedSentence(toneText(locale, 'generator.related'), {
      notes: { href: getLocalizedPath('/notes', locale), text: toneText(locale, 'generator.relatedNotes') },
      fork: { href: getLocalizedPath('/tools/tuning-fork', locale), text: toneText(locale, 'generator.relatedFork') },
    }),
    sourcesHeading: sourcesHeading(locale, t('sourcesHeading'), sources),
    sources,
  };
}

/** A computed row of the "Pitch and wavelength" section. */
export interface PitchRow {
  label: string;
  value: string;
  /** The page of the note `value` names, if it has one: `value` links to it. */
  href?: string;
  /** Text after `value`, outside the link: ", 987.77 Hz". */
  after?: string;
  /** The sources the row rests on, for the wavelength (the speed of sound). */
  refs: number[];
}

/** `/tools/tone-generator/{n}-hz/` */
export function testTonePageCopy(locale: Locale, tone: TestTone) {
  const params = testToneParams(locale, tone);
  const t = (key: string) => fill(toneText(locale, key), params);
  const { sources, refs } = citer(locale, testToneSources(tone));
  const note = nearestNote(tone.frequency);
  const index = testTones.indexOf(tone);
  const neighbour = (other: TestTone | undefined, key: 'lower' | 'higher') =>
    other && { label: t(`page.${key}`), href: getLocalizedPath(testTonePath(other), locale), text: formatFrequency(other.frequency, locale) };
  const caution = (kind: ToneCaution | undefined): CitedText | undefined =>
    kind && { text: t(`page.caution.${kind}`), refs: refs(cautionSources[kind]) };
  const pitch: PitchRow[] = [
    {
      label: t('page.nearestNote'),
      value: String(params.note),
      href: nearestNotePage(tone.frequency, notePagePaths(locale)),
      after: `, ${params.noteFrequency}`,
      refs: [],
    },
    { label: t('page.offset'), value: signedCents(locale, wholeCents(note.cents)), refs: [] },
    {
      label: t('page.wavelength'),
      value: formatWavelength(wavelengthInAir(tone.frequency), locale),
      refs: refs([wavelengthSource]),
    },
    { label: t('page.period'), value: formatPeriod(1 / tone.frequency, locale), refs: [] },
  ];
  return {
    breadcrumb: {
      links: [toolsLink(locale), { href: getLocalizedPath(TONE_GENERATOR_PATH, locale), text: toneText(locale, 'breadcrumb') }],
      current: testToneLabel(locale, tone),
    } satisfies Breadcrumb,
    heading: testToneHeading(locale, tone),
    intro: t(`tones.${tone.id}.intro`),
    cautionHeading: t('page.cautionHeading'),
    caution: caution(tone.caution),
    pitchHeading: t('page.pitchHeading'),
    pitch,
    factsHeading: t('page.factsHeading'),
    facts: tone.facts.map((fact): CitedText => ({ text: t(`tones.${tone.id}.facts.${fact.key}`), refs: refs(fact.sources) })),
    neighboursHeading: t('page.neighboursHeading'),
    neighbours: [neighbour(testTones[index - 1], 'lower'), neighbour(testTones[index + 1], 'higher')].filter(
      (link): link is LinkItem & { label: string } => link !== undefined,
    ),
    generatorLink: { href: getLocalizedPath(TONE_GENERATOR_PATH, locale), text: t('page.generatorLink') } satisfies LinkItem,
    sourcesHeading: sourcesHeading(locale, t('page.sourcesHeading'), sources),
    sources,
  };
}
