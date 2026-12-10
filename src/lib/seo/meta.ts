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
 * page data (a list of artists) makes a description too long, the data is
 * shortened first, then a shorter template is tried.
 * The rules and the helpers that read and fill the templates are in
 * `meta-core.ts`; a new feature's titles and descriptions go in
 * `src/lib/seo/<feature>.ts`, not here (see "Adding a feature" in agents.md).
 */
import type { Locale } from '@/i18n/utils';
import { featuredFrequencies, getDefaultFrequency, pitchParams, type ReferenceFrequency } from '@/lib/data/frequencies';
import type { Instrument, Tuning } from '@/lib/data/instruments';
import { getChordsByInstrument, type Chord, type ChordQuality, type InstrumentChords } from '@/lib/data/chords';
import type { Artist } from '@/lib/data/artists';
import { gaugeSpan } from '@/lib/data/artistModel';
import { sourcedDescriptionCandidates } from '@/components/artists/sourcedDescription';
import type { Genre } from '@/lib/data/genres';
import {
  descriptionFrom,
  fill,
  optional,
  pickDescription,
  pickTitle,
  required,
  templates,
  titleFrom,
  type PageMeta,
  type Params,
} from '@/lib/seo/meta-core';
import { browseTuningDescriptionCandidates, browseTuningTitleCandidates } from '@/components/artists/BrowseTuningMeta';

// Moved to `meta-core.ts`; still exported here for the modules that import them
// from this one (`copy.ts`, `names.ts`, `HomePage.astro`, the pages, `structured-data.ts`).
export { fill, optional, required, type PageMeta };

const MAX_EXAMPLE_ARTISTS = 3;

// Localized names. Instrument and tuning names come from the `instruments` and
// `tunings` namespaces; note names from `seo.noteNames` (en keeps the letters).

const lower = (text: string, locale: Locale) => text.toLocaleLowerCase(locale);

export function instrumentParams(locale: Locale, id: string, fallback: string): Params {
  const instrument = optional(locale, 'instruments', id) ?? fallback;
  return { instrument, instrumentLower: lower(instrument, locale) };
}

/**
 * A tuning's name in the page's language, `tunings.<id>` of the locale file.
 * Every tuning must have one in every language: a missing or empty name throws,
 * failing the build, rather than putting the English name in a title.
 */
export function tuningName(locale: Locale, tuning: Tuning): string {
  const name = required(locale, 'tunings', tuning.id);
  if (name.trim() === '') throw new Error(`seo meta: empty "tunings.${tuning.id}" in the ${locale} locale file`);
  return name;
}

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
  fill(templates(locale, 'seo', 'pitchShort')[0], { frequency: frequency.frequency });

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
  const lists = new Map(sizes.map((size) => [size, templates(locale, 'seo', `${key}.${kind(size)}`)]));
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
    title: titleFrom(locale, 'seo', 'homeTitle'),
    description: descriptionFrom(locale, 'seo', 'homeDescription'),
  };
}

/** `/tools/`: its `<h1>`, `tools.title`, is the title. */
export function toolsHubMeta(locale: Locale): PageMeta {
  return {
    title: pickTitle([required(locale, 'tools', 'title')]),
    description: descriptionFrom(locale, 'seo', 'toolsDescription'),
  };
}

/** `/tools/tuning-fork/`: the description names the pitches its select offers (the featured ones). */
export function tuningForkHubMeta(locale: Locale): PageMeta {
  const standard = getDefaultFrequency();
  const others = featuredFrequencies.filter((frequency) => frequency.id !== standard.id);
  return {
    title: titleFrom(locale, 'seo', 'tuningForkHubTitle'),
    description: descriptionFrom(locale, 'seo', 'tuningForkHubDescription', {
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
    info: fill(required(locale, 'tools', `forkPages.pitchInfo.${frequency.id}`), pitchParams(frequency)),
  };
  return {
    title: titleFrom(locale, 'seo', 'tuningForkTitle', params),
    description: descriptionFrom(locale, 'seo', 'tuningForkDescription', params),
  };
}

/** `/tools/tuner/` */
export function tunerHubMeta(locale: Locale): PageMeta {
  return {
    title: titleFrom(locale, 'seo', 'tunerHubTitle'),
    description: descriptionFrom(locale, 'seo', 'tunerHubDescription'),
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
    title: titleFrom(locale, 'seo', 'tunerTitle', params),
    description: descriptionFrom(locale, 'seo', count === 1 ? 'tunerDescription.one' : 'tunerDescription.other', params),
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
    title: titleFrom(locale, 'seo', 'tuningTunerTitle', params),
    description: descriptionFrom(locale, 'seo', 'tuningTunerDescription', params),
  };
}

/** `/tools/chords/`: its `<h1>`, `chords.page.library`, is the title. */
export function chordsHubMeta(locale: Locale): PageMeta {
  return {
    title: pickTitle([required(locale, 'chords', 'page.library')]),
    description: descriptionFrom(locale, 'seo', 'chordsHubDescription'),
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
    title: titleFrom(locale, 'seo', 'chordsTitle', params),
    description: descriptionFrom(locale, 'seo', 'chordsDescription', params),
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
    title: titleFrom(locale, 'seo', 'chordTitle', params),
    description: descriptionFrom(locale, 'seo', notes.length > 0 ? 'chordDescription' : 'chordDescriptionNoNotes', params),
  };
}

/** `/artists/` */
export function artistsIndexMeta(locale: Locale, artists: Artist[]): PageMeta {
  return {
    title: titleFrom(locale, 'seo', 'artistsTitle'),
    description: descriptionFrom(locale, 'seo', 'artistsDescription', { count: artists.length }),
  };
}

/**
 * The title of `/artists/{artist}/`: the name and the first band
 * (`seo.artistTitle.band`), or the name alone (`.noBand`). An artist without a
 * strings entry takes `.bandNoStrings` or `.noBandNoStrings` instead: the same
 * forms with the strings and the gauge taken out and no other word put in, so
 * they name the tuning and the setup (en, de, fr) or the gear ("equipo", es).
 * `tests/artists/artistTitle.test.ts` checks that every such artist has setup
 * notes and gear.
 */
export function artistTitle(locale: Locale, artist: Pick<Artist, 'name' | 'band' | 'strings'>): string {
  const params: Params = artist.band ? { name: artist.name, band: artist.band } : { name: artist.name };
  const form = (artist.band ? 'band' : 'noBand') + (artist.strings.length > 0 ? '' : 'NoStrings');
  return titleFrom(locale, 'seo', `artistTitle.${form}`, params);
}

/**
 * `/artists/{artist}/`, from the artist model. The title is `artistTitle`.
 * The description is the list of the artist's tunings (names in the page's
 * language), never a "main" one, and the outer gauges of its first strings
 * entry (`src/components/artists/sourcedDescription.ts` has the wording and
 * the rule that cuts a long list). The templates that promise a tuner set up
 * to match are used only when the first tuning is a site tuning.
 */
export function artistMeta(locale: Locale, artist: Artist): PageMeta {
  const title = artistTitle(locale, artist);
  const candidates = sourcedDescriptionCandidates(
    locale,
    {
      name: artist.name,
      tunings: artist.tunings.map((tuning) => (tuning.ref.kind === 'site' ? tuningName(locale, tuning.ref.tuning) : tuning.ref.label)),
      gauge: artist.strings.length > 0 ? gaugeSpan(artist.strings[0]) : undefined,
      preset: artist.firstTuning.ref.kind === 'site',
      hasSongs: artist.songs.length > 0,
    },
    { templates: (key) => templates(locale, 'seo', key), fill },
  );
  return { title, description: pickDescription(candidates) };
}

/** The `<h1>` of `/artists/{artist}/`. */
export function artistHeading(locale: Locale, artist: Artist): string {
  return fill(templates(locale, 'seo', 'artistHeading')[0], { name: artist.name });
}

/**
 * `/browse/tuning/{tuning}/`: `artists` are the page's guitarists and `songs`
 * the number of songs it lists (`tuningSongCount` in
 * `src/lib/data/tuningSongs.ts`: different titles, so a song under two
 * guitarists counts once). The title has the word for songs only when
 * there are songs; the wording and the order of the candidates are in
 * `src/components/artists/BrowseTuningMeta.ts`. Artists who list this tuning
 * first (`tunings[0]`) are named first.
 */
export function browseTuningMeta(locale: Locale, tuning: Tuning, artists: Artist[], songs: number): PageMeta {
  const listsFirst = (artist: Artist) => artist.firstTuning.ref.kind === 'site' && artist.firstTuning.ref.tuning.id === tuning.id;
  const firstTuningFirst = [...artists].sort((a, b) => Number(listsFirst(b)) - Number(listsFirst(a)));
  const input = { tuning: tuningName(locale, tuning), artists: firstTuningFirst.map((artist) => artist.name), songs };
  const strings = { templates: (key: string) => templates(locale, 'seo', key), fill };
  return {
    title: pickTitle(browseTuningTitleCandidates(locale, input, strings)),
    description: pickDescription(browseTuningDescriptionCandidates(locale, input, strings)),
  };
}

/** `/browse/genre/{genre}/`: genre names are translated in `seo.genreNames`. */
export function browseGenreMeta(locale: Locale, genre: Genre, artists: Artist[]): PageMeta {
  const name = optional(locale, 'seo', `genreNames.${genre.id}`) ?? genre.name;
  const params = { genre: name, genreLower: lower(name, locale) };
  return {
    title: titleFrom(locale, 'seo', 'browseGenreTitle', params),
    description: pickDescription(exampleArtistCandidates(locale, 'browseGenreDescription', artists, params)),
  };
}
