/**
 * What the band pages (`/bands/<slug>/`) and the band index (`/bands/`)
 * show, decided from the catalogue and `bandTunings`: the counts of the lead,
 * the guitarists named on a song row, the parts and songs in the order the
 * page shows them, and the forms of a cut list of tunings for the meta
 * description.
 *
 * The tunings come in the order of `bandTunings`, most songs first. That
 * order is a count and the page shows it as one: no tuning is called the
 * band's main or usual one.
 *
 * Pure code with relative imports only, so the tests load it directly.
 */
import type { Artist } from '../data/artistModel';
import type { Band, Song, SongPart } from './catalogue';
import { partArtists } from './page';
import { bandTunings, type BandTuning, type BandTuningSong } from './tunings';

/** The two numbers of a band page's lead, counted from its list. */
export interface BandCounts {
  /** The distinct songs under all the tunings: a song under two tunings counts once. */
  songs: number;
  /** The tunings, one block each. */
  tunings: number;
}

export function bandCounts(tunings: BandTuning[]): BandCounts {
  return { songs: bandPageSongs(tunings).length, tunings: tunings.length };
}

/** The songs of the page, each once, in the order of their first row. */
export function bandPageSongs(tunings: BandTuning[]): Song[] {
  return [...new Set(tunings.flatMap((tuning) => tuning.songs.map((entry) => entry.song)))];
}

/**
 * Every part on the page, in the order the page shows them: tuning by tuning,
 * row by row, each row's parts in the song's order. Each part is in exactly
 * one row, as a part has one tuning. `pageSources` numbers the Sources list
 * in this order.
 */
export function bandPageParts(tunings: BandTuning[]): SongPart[] {
  return tunings.flatMap((tuning) => tuning.songs.flatMap((entry) => entry.parts));
}

/**
 * The guitarists a song row names: those of the parts in the row's tuning,
 * each once, when those parts are not all of the song's parts (a song that
 * two guitarists played in different tunings stands under both, each time
 * with the right name). None when every part of the song is in this tuning.
 */
export function rowArtists(entry: BandTuningSong): Artist[] | undefined {
  return entry.allParts ? undefined : partArtists(entry.parts);
}

/**
 * What the sentence that links the guitarists may say is on the page of every
 * one of them, so that it is true of each guitarist it lists. An artist page
 * shows the strings (under "Brand and gauge") when the file has a strings
 * entry, and the setup (under "Setup notes") when it has a setup paragraph:
 * - `stringsAndSetup`: every one has both;
 * - `setup`: every one has setup, not every one has strings;
 * - `strings`: every one has strings, not every one has setup;
 * - `names`: neither holds for all of them; the sentence names and links
 *   them and says nothing about their pages.
 */
export type GuitaristsCase = 'stringsAndSetup' | 'setup' | 'strings' | 'names';

export function guitaristsCase(artists: Artist[]): GuitaristsCase {
  const strings = artists.every((artist) => artist.strings.length > 0);
  const setup = artists.every((artist) => artist.text.setup.length > 0);
  if (strings && setup) return 'stringsAndSetup';
  if (setup) return 'setup';
  if (strings) return 'strings';
  return 'names';
}

export interface IndexEntry {
  band: Band;
  counts: BandCounts;
}

/** The band index: every band given, by name in English collation, with the counts of its page. */
export function bandIndex(bands: Band[]): IndexEntry[] {
  return [...bands]
    .sort((a, b) => a.name.localeCompare(b.name, 'en'))
    .map((band) => ({ band, counts: bandCounts(bandTunings(band)) }));
}

/**
 * The key of a text with two numbers, one whole template per pair of plural
 * forms: `<key>.<formA>.<formB>` (the `Intl.PluralRules` categories of the
 * two numbers), each form falling back to `other` when the file does not
 * have it, tried in this order: both forms, `other` for the second, `other`
 * for the first, `other` for both. `has` says whether the file has a key.
 */
export function pairKey(key: string, formA: string, formB: string, has: (key: string) => boolean): string {
  const keys = [`${key}.${formA}.${formB}`, `${key}.${formA}.other`, `${key}.other.${formB}`];
  return keys.find(has) ?? `${key}.other.other`;
}

/**
 * The forms of a list of names, fullest first, for a text that must fit a
 * length: every name, joined by `format`; then the first n-1 names and
 * `more(1)` as the last item; and so on down to the first name and
 * `more(n-1)`. A name is never cut. The rule of the artist descriptions
 * (`src/components/artists/sourcedDescription.ts`).
 */
export function listForms(names: string[], format: (items: string[]) => string, more: (left: number) => string): string[] {
  if (names.length === 0) throw new Error('songs: a list of no names');
  const forms = [format(names)];
  for (let shown = names.length - 1; shown >= 1; shown--) {
    forms.push(format([...names.slice(0, shown), more(names.length - shown)]));
  }
  return forms;
}

/** What the band description is made of, read from the `songs` namespace by the caller. */
export interface BandDescriptionText {
  /** The templates of a key, preferred first; with `n`, of its plural form for `n`. Throws if missing. */
  templates: (key: string, n?: number) => string[];
  /** Fills a template's `{placeholder}`s; throws if a value is missing. */
  fill: (template: string, params: Record<string, string | number>) => string;
  /** Joins names as the language lists things ("A, B, and C"). */
  list: (items: string[]) => string;
}

/**
 * Every candidate meta description of a band page, in the order of the rule;
 * the caller takes the first of 70 to 160 characters. The lead
 * (`band.description.lead`, by the number of tunings) names the tunings in
 * the page's order; `band.description.text` puts sentences around it. The
 * list is cut by `listForms`, with `band.description.more` as the last item:
 * for each form of the list, fullest first, each lead template with each text
 * template, preferred first. So a shorter sentence around the list wins over
 * naming fewer tunings.
 */
export function bandDescriptionCandidates(band: string, tunings: string[], text: BandDescriptionText): string[] {
  const more = (left: number) => text.fill(text.templates('band.description.more', left)[0], { count: left });
  const leads = text.templates('band.description.lead', tunings.length);
  const around = text.templates('band.description.text');
  return listForms(tunings, text.list, more).flatMap((form) =>
    leads.flatMap((lead) => around.map((template) => text.fill(template, { lead: text.fill(lead, { band, tunings: form }) }))),
  );
}
