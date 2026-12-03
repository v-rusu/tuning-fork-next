/**
 * Page titles and meta descriptions, one function per page type. Both page
 * trees (`src/pages/...` and `src/pages/[locale]/...`) call these, so the
 * English and the es/de/fr pages are built the same way.
 *
 * Wording lives in the `seo` namespace of `src/i18n/locales/*.json`. A key
 * holds one template or a list of templates, preferred first: the first one
 * that meets the length rules below is used. A missing key, a template
 * placeholder without a value, or no template that fits throws, so the build
 * fails instead of publishing a raw key or an over-long text.
 *
 * Rules: a title is at most 70 characters, and gets " | TuningFork" only if
 * the result stays within 60. A description is 70 to 160 characters. When
 * page data (an artist's string gauge, a list of artists) makes a description
 * too long, the data is shortened first, then a shorter template is tried.
 */
import { getNamespace, type Locale } from '@/i18n/utils';
import { getDefaultFrequency, referenceFrequencies, type ReferenceFrequency } from '@/lib/data/frequencies';
import type { Instrument, Tuning } from '@/lib/data/instruments';
import { getChordsByInstrument, type Chord, type ChordQuality, type InstrumentChords } from '@/lib/data/chords';
import type { Artist } from '@/lib/data/artists';
import type { Genre } from '@/lib/data/genres';

export interface PageMeta {
  title: string;
  description: string;
}

const BRAND_SUFFIX = ' | TuningFork';
const MAX_BRANDED_TITLE = 60;
const MAX_TITLE = 70;
const MIN_DESCRIPTION = 70;
const MAX_DESCRIPTION = 160;
const MAX_EXAMPLE_ARTISTS = 3;

type Params = Record<string, string | number>;

const charCount = (text: string) => [...text].length;

function lookup(locale: Locale, namespace: string, key: string): unknown {
  let value: unknown = getNamespace(locale, namespace);
  for (const part of key.split('.')) {
    if (value == null || typeof value !== 'object') return undefined;
    value = (value as Record<string, unknown>)[part];
  }
  return value;
}

/** A string that may be absent: translated data (genre names, pitch notes) falls back to the English data. */
export function optional(locale: Locale, namespace: string, key: string): string | undefined {
  const value = lookup(locale, namespace, key);
  return typeof value === 'string' ? value : undefined;
}

export function required(locale: Locale, namespace: string, key: string): string {
  const value = optional(locale, namespace, key);
  if (value === undefined) throw new Error(`seo meta: missing "${namespace}.${key}" in the ${locale} locale file`);
  return value;
}

/** The templates of `seo.<key>`, preferred first. */
function templates(locale: Locale, key: string): string[] {
  const value = lookup(locale, 'seo', key);
  if (typeof value === 'string') return [value];
  if (Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === 'string')) return value;
  throw new Error(`seo meta: missing "seo.${key}" in the ${locale} locale file`);
}

export function fill(template: string, params: Params): string {
  return template.replace(/\{(\w+)\}/g, (_, name: string) => {
    if (params[name] === undefined) throw new Error(`seo meta: no value for {${name}} in "${template}"`);
    return String(params[name]);
  });
}

function pickTitle(candidates: string[]): string {
  const title = candidates.find((candidate) => charCount(candidate) <= MAX_TITLE);
  if (title === undefined) {
    throw new Error(`seo meta: no title of at most ${MAX_TITLE} characters in ${JSON.stringify(candidates)}`);
  }
  const branded = title + BRAND_SUFFIX;
  return charCount(branded) <= MAX_BRANDED_TITLE ? branded : title;
}

function pickDescription(candidates: string[]): string {
  const description = candidates.find((candidate) => {
    const length = charCount(candidate);
    return length >= MIN_DESCRIPTION && length <= MAX_DESCRIPTION;
  });
  if (description === undefined) {
    throw new Error(
      `seo meta: no description of ${MIN_DESCRIPTION}-${MAX_DESCRIPTION} characters in ${JSON.stringify(candidates)}`,
    );
  }
  return description;
}

const titleFrom = (locale: Locale, key: string, params: Params = {}) =>
  pickTitle(templates(locale, key).map((template) => fill(template, params)));

const descriptionFrom = (locale: Locale, key: string, params: Params = {}) =>
  pickDescription(templates(locale, key).map((template) => fill(template, params)));

// Localized names. Instrument and tuning names come from the `instruments` and
// `tunings` namespaces; note names from `seo.noteNames` (en keeps the letters).

const lower = (text: string, locale: Locale) => text.toLocaleLowerCase(locale);

export function instrumentParams(locale: Locale, id: string, fallback: string): Params {
  const instrument = optional(locale, 'instruments', id) ?? fallback;
  return { instrument, instrumentLower: lower(instrument, locale) };
}

export const tuningName = (locale: Locale, tuning: Tuning) => optional(locale, 'tunings', tuning.id) ?? tuning.name;

const noteName = (locale: Locale, note: string) => optional(locale, 'seo', `noteNames.${note}`) ?? note;

/**
 * `instruments.ts` lists strings from string 1 to the last; pages name them the
 * conventional way, from the last string to string 1. That is not a pitch order:
 * re-entrant ukulele tunings and the banjo's short 5th string are higher than
 * their neighbours, so no text may present this list as a pitch order.
 */
const tuningNotes = (locale: Locale, tuning: Tuning) =>
  [...tuning.strings]
    .reverse()
    .map((string) => noteName(locale, string.note))
    .join(' ');

const listOf = (locale: Locale, items: string[]) =>
  new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(items);

const pitchShort = (locale: Locale, frequency: ReferenceFrequency) =>
  fill(templates(locale, 'pitchShort')[0], { frequency: frequency.frequency });

/**
 * Candidates naming up to three example artists, most first. `seo.<key>` has
 * one list per case: `one` (a single artist), `all` (every artist named) and
 * `some` (a selection); each list is ordered preferred template first.
 */
function exampleArtistCandidates(locale: Locale, key: string, artists: Artist[], params: Params): string[] {
  const count = artists.length;
  const sizes: number[] = [];
  for (let size = Math.min(MAX_EXAMPLE_ARTISTS, count); size >= 1; size--) sizes.push(size);
  const kind = (size: number) => (count === 1 ? 'one' : size === count ? 'all' : 'some');
  const lists = new Map(sizes.map((size) => [size, templates(locale, `${key}.${kind(size)}`)]));
  const longest = Math.max(...[...lists.values()].map((list) => list.length));
  const candidates: string[] = [];
  for (let index = 0; index < longest; index++) {
    for (const size of sizes) {
      const template = lists.get(size)![index];
      if (template === undefined) continue;
      const names = listOf(locale, artists.slice(0, size).map((artist) => artist.name));
      candidates.push(fill(template, { ...params, count, artists: names }));
    }
  }
  return candidates;
}

// Page types

/** `/` and `/{locale}/`: the home page is the tuner and the tuning fork. */
export function homeMeta(locale: Locale): PageMeta {
  return {
    title: titleFrom(locale, 'homeTitle'),
    description: descriptionFrom(locale, 'homeDescription'),
  };
}

/** `/tools/`: its `<h1>`, `tools.title`, is the title. */
export function toolsHubMeta(locale: Locale): PageMeta {
  return {
    title: pickTitle([required(locale, 'tools', 'title')]),
    description: descriptionFrom(locale, 'toolsDescription'),
  };
}

/** `/tools/tuning-fork/` */
export function tuningForkHubMeta(locale: Locale): PageMeta {
  const standard = getDefaultFrequency();
  const others = referenceFrequencies.filter((frequency) => frequency.id !== standard.id);
  return {
    title: titleFrom(locale, 'tuningForkHubTitle'),
    description: descriptionFrom(locale, 'tuningForkHubDescription', {
      default: pitchShort(locale, standard),
      others: listOf(
        locale,
        others.map((frequency) => pitchShort(locale, frequency)),
      ),
    }),
  };
}

/** `/tools/tuning-fork/{frequency}/`: what the pitch is comes from `tools.forkPages.pitchInfo`, which the page shows too. */
export function tuningForkFrequencyMeta(locale: Locale, frequency: ReferenceFrequency): PageMeta {
  const params = {
    frequency: frequency.frequency,
    label: optional(locale, 'seo', `pitchLabels.${frequency.id}`) ?? pitchShort(locale, frequency),
    info: optional(locale, 'tools', `forkPages.pitchInfo.${frequency.id}`) ?? frequency.description,
  };
  return {
    title: titleFrom(locale, 'tuningForkTitle', params),
    description: descriptionFrom(locale, 'tuningForkDescription', params),
  };
}

/** `/tools/tuner/` */
export function tunerHubMeta(locale: Locale): PageMeta {
  return {
    title: titleFrom(locale, 'tunerHubTitle'),
    description: descriptionFrom(locale, 'tunerHubDescription'),
  };
}

/** `/tools/tuner/{instrument}/`: the default tuning is the instrument's first. */
export function instrumentTunerMeta(locale: Locale, instrument: Instrument): PageMeta {
  const defaultTuning = instrument.tunings[0];
  const count = instrument.tunings.length;
  const params = {
    ...instrumentParams(locale, instrument.id, instrument.name),
    tuning: tuningName(locale, defaultTuning),
    notes: tuningNotes(locale, defaultTuning),
    count,
  };
  return {
    title: titleFrom(locale, 'tunerTitle', params),
    description: descriptionFrom(locale, count === 1 ? 'tunerDescription.one' : 'tunerDescription.other', params),
  };
}

/** `/tools/tuner/{instrument}/{tuning}/` */
export function tuningTunerMeta(locale: Locale, instrument: Instrument, tuning: Tuning): PageMeta {
  const params = {
    ...instrumentParams(locale, instrument.id, instrument.name),
    tuning: tuningName(locale, tuning),
    notes: tuningNotes(locale, tuning),
  };
  return {
    title: titleFrom(locale, 'tuningTunerTitle', params),
    description: descriptionFrom(locale, 'tuningTunerDescription', params),
  };
}

/** `/tools/chords/`: its `<h1>`, `chords.page.library`, is the title. */
export function chordsHubMeta(locale: Locale): PageMeta {
  return {
    title: pickTitle([required(locale, 'chords', 'page.library')]),
    description: descriptionFrom(locale, 'chordsHubDescription'),
  };
}

const SEVENTH_QUALITIES: ChordQuality[] = ['7', 'maj7', 'min7'];

/** `/tools/chords/{instrument}/`: `seo.chordFamilies` names the chord families the instrument has. */
export function instrumentChordsMeta(locale: Locale, instrument: InstrumentChords): PageMeta {
  const chords = getChordsByInstrument(instrument);
  const has = (qualities: ChordQuality[]) => chords.some((chord) => qualities.includes(chord.quality));
  const families = [
    has(['major']) && 'major',
    has(['minor']) && 'minor',
    has(SEVENTH_QUALITIES) && 'seventh',
  ]
    .filter(Boolean)
    .join('+');
  const params = {
    ...instrumentParams(locale, instrument, instrument),
    count: chords.length,
    families: required(locale, 'seo', `chordFamilies.${families}`),
  };
  return {
    title: titleFrom(locale, 'chordsTitle', params),
    description: descriptionFrom(locale, 'chordsDescription', params),
  };
}

const CHORD_SYMBOL_SUFFIX: Record<ChordQuality, string> = {
  major: '',
  minor: 'm',
  '7': '7',
  maj7: 'maj7',
  min7: 'm7',
  dim: 'dim',
  aug: 'aug',
  sus2: 'sus2',
  sus4: 'sus4',
};

/** "C Major" (en), "Do mayor (C)" (es), "C-Dur" (de), "Si7 (B7)" (fr); the data name if the quality has no template. */
export function chordName(locale: Locale, chord: Chord): string {
  const template = optional(locale, 'seo', `chordNames.${chord.quality}`);
  if (template === undefined) return chord.name;
  const root = noteName(locale, chord.root);
  return fill(template, {
    root,
    rootLower: lower(root, locale),
    symbol: chord.root + CHORD_SYMBOL_SUFFIX[chord.quality],
  });
}

/** `/tools/chords/{instrument}/{chord}/` */
export function chordMeta(locale: Locale, instrument: InstrumentChords, chord: Chord): PageMeta {
  const notes = chord.notes ?? [];
  const params = {
    ...instrumentParams(locale, instrument, instrument),
    chord: chordName(locale, chord),
    notes: notes.map((note) => noteName(locale, note)).join(', '),
  };
  return {
    title: titleFrom(locale, 'chordTitle', params),
    description: descriptionFrom(locale, notes.length > 0 ? 'chordDescription' : 'chordDescriptionNoNotes', params),
  };
}

/** `/artists/` */
export function artistsIndexMeta(locale: Locale, artists: Artist[]): PageMeta {
  return {
    title: titleFrom(locale, 'artistsTitle'),
    description: descriptionFrom(locale, 'artistsDescription', { count: artists.length }),
  };
}

/**
 * Shorter forms of a string-gauge text, longest first: as written; each list
 * of three or more gauges as a range (".010, .013, ... .038" to ".010-.038");
 * then only the first set; then that set without its note in parentheses.
 */
function gaugeVariants(gauge: string): string[] {
  const asRanges = gauge.replace(/(\.\d+)[a-z]?(?:,\s*\.\d+[a-z]?){2,}/g, (list, first: string) => {
    const last = list.split(/,\s*/).pop()!.replace(/[a-z]+$/, '');
    return `${first}-${last}`;
  });
  const firstSet = asRanges.match(/^[^()]*\([^)]*\)/)?.[0] ?? asRanges;
  const bare = firstSet.replace(/\s*\([^)]*\)/g, '').trim();
  return [...new Set([gauge, asRanges, firstSet, bare].filter(Boolean))];
}

/** `/artists/{artist}/`: tuning names, gauges and band names stay as in the (English) artist data. */
export function artistMeta(locale: Locale, artist: Artist): PageMeta {
  const tuning = artist.primaryTunings[0] ?? artist.primaryAppTuning?.name;
  if (!tuning) throw new Error(`seo meta: artist "${artist.name}" has no tuning`);
  const titleParams: Params = artist.band ? { name: artist.name, band: artist.band } : { name: artist.name };
  const descriptionTemplates = templates(
    locale,
    artist.primaryAppTuning ? 'artistDescription.preset' : 'artistDescription.noPreset',
  );
  const gauges = gaugeVariants(artist.stringGauge);
  return {
    title: titleFrom(locale, artist.band ? 'artistTitle.band' : 'artistTitle.noBand', titleParams),
    description: pickDescription(
      descriptionTemplates.flatMap((template) =>
        gauges.map((gauge) => fill(template, { name: artist.name, tuning, gauge })),
      ),
    ),
  };
}

/** The `<h1>` of `/artists/{artist}/`. */
export function artistHeading(locale: Locale, artist: Artist): string {
  return fill(templates(locale, 'artistHeading')[0], { name: artist.name });
}

/** `/browse/tuning/{tuning}/`: artists whose main tuning this is are named first. */
export function browseTuningMeta(locale: Locale, tuning: Tuning, artists: Artist[]): PageMeta {
  const mainTuningFirst = [...artists].sort(
    (a, b) => Number(b.primaryAppTuning?.slug === tuning.slug) - Number(a.primaryAppTuning?.slug === tuning.slug),
  );
  const params = { tuning: tuningName(locale, tuning) };
  return {
    title: titleFrom(locale, 'browseTuningTitle', params),
    description: pickDescription(exampleArtistCandidates(locale, 'browseTuningDescription', mainTuningFirst, params)),
  };
}

/** `/browse/genre/{genre}/`: genre names are translated in `seo.genreNames`. */
export function browseGenreMeta(locale: Locale, genre: Genre, artists: Artist[]): PageMeta {
  const name = optional(locale, 'seo', `genreNames.${genre.id}`) ?? genre.name;
  const params = { genre: name, genreLower: lower(name, locale) };
  return {
    title: titleFrom(locale, 'browseGenreTitle', params),
    description: pickDescription(exampleArtistCandidates(locale, 'browseGenreDescription', artists, params)),
  };
}
