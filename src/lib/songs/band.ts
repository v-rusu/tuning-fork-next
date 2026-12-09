/**
 * What the band pages (`/bands/<slug>/`) and the band index (`/bands/`)
 * show, decided from the catalogue and `bandTunings`: the counts of the lead,
 * the guitarists named on a song row, the parts and songs in the order the
 * page shows them, the guitarists of the gear section with their gear and
 * its entries in the order the page shows them, and the forms of a cut list
 * of tunings for the meta description. Also `fillBand`, which writes French
 * "de" or "d'" before the band's name, and through which
 * `src/lib/seo/songs.ts` and `src/components/songs/copy.ts` fill every
 * `songs` template, those of the song pages included.
 *
 * The tunings come in the order of `bandTunings`, most songs first. That
 * order is a count and the page shows it as one: no tuning is called the
 * band's main or usual one. The gear is grouped as the artist page groups it
 * (`gearByKind`), and no entry is called the main one either.
 *
 * Pure code with relative imports only, so the tests load it directly.
 */
import { startsWithVowel } from '../../components/artists/sourcedDescription';
import { gearByKind, type Artist, type GearKind } from '../data/artistModel';
import type { Band, Song, SongPart } from './catalogue';
import { partArtists } from './page';
import type { PageGear } from './sources';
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

/** A guitarist's gear of one kind, in the file's order. */
export interface BandGearGroup {
  kind: GearKind;
  entries: PageGear[];
}

/** A guitarist of the band page's gear section, with the gear grouped by kind. */
export interface BandGuitaristGear {
  artist: Artist;
  /** In the order of `GEAR_KINDS`, kinds without entries left out (`gearByKind`). */
  groups: BandGearGroup[];
}

/**
 * The gear section of a band page: each of the band's guitarists
 * (`band.artists`) whose file lists gear, in the order given, with that gear
 * grouped by kind as the artist page groups it. A guitarist without gear is
 * left out; when none has gear the list is empty and the page has no section.
 * The section shows what the sources name for each guitarist, whether or not
 * it was used with this band: an artist file does not tie gear to a band.
 */
export function bandGear(artists: Artist[]): BandGuitaristGear[] {
  return artists
    .filter((artist) => artist.gear.length > 0)
    .map((artist) => ({
      artist,
      groups: gearByKind(artist.gear).map((group) => ({
        kind: group.kind,
        entries: group.entries.map((gear) => ({ artist, gear })),
      })),
    }));
}

/**
 * Every gear entry of the section, in the order the page shows them:
 * guitarist by guitarist, kind by kind, entry by entry. `pageSources` numbers
 * them after the parts of the rows (`bandPageParts`), so the rows keep the
 * numbers they have without the gear.
 */
export function bandGearEntries(gear: BandGuitaristGear[]): PageGear[] {
  return gear.flatMap((guitarist) => guitarist.groups.flatMap((group) => group.entries));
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

/** The `songs` namespace of one locale, as the caller reads it. */
export interface SongsText {
  /** The templates of a key, preferred first. Throws if missing. */
  templates: (key: string) => string[];
  /** Fills a template's `{placeholder}`s; throws if a value is missing. */
  fill: (template: string, params: Record<string, string | number>) => string;
}

/**
 * Fills a `songs` template whose word before the band changes with the
 * band's first letter. French writes "de" before a name and "d'" before one
 * that starts with a vowel ("Autres morceaux de Nirvana", "Autres morceaux
 * d'Alice in Chains"), so a French string writes `{ofBand}` where it means
 * "de {band}", and the file gives the two forms: `ofBand.vowel` ("d'{band}")
 * and `ofBand.other` ("de {band}"), each with `{band}`. The form is chosen by
 * `startsWithVowel`, the rule of the artist descriptions
 * (`src/components/artists/sourcedDescription.ts`): `vowel` for a, e, i, o or
 * u, accented or not, in either case ("d'AC/DC", "d'Iron Maiden"), `other`
 * otherwise, h and y included ("de Hole", "de Yes"). Both forms are read
 * whenever the template has `{ofBand}`, so a missing one fails the build
 * whatever the band. A template without `{ofBand}` (every template of en, es
 * and de) is filled as it is, `{band}` with the name unchanged.
 */
export function fillBand(template: string, params: Record<string, string | number>, text: SongsText): string {
  if (!template.includes('{ofBand}')) return text.fill(template, params);
  const band = params.band;
  if (typeof band !== 'string') throw new Error(`songs: no band for {ofBand} in "${template}"`);
  const vowel = text.templates('ofBand.vowel')[0];
  const other = text.templates('ofBand.other')[0];
  return text.fill(template, { ...params, ofBand: text.fill(startsWithVowel(band) ? vowel : other, { band }) });
}

/** What the band description is made of, read from the `songs` namespace by the caller. */
export interface BandDescriptionText extends SongsText {
  /** The templates of a key, preferred first; with `n`, of its plural form for `n`. Throws if missing. */
  templates: (key: string, n?: number) => string[];
  /** Joins names as the language lists things ("A, B, and C"). */
  list: (items: string[]) => string;
}

/**
 * Every candidate meta description of a band page, in the order of the rule;
 * the caller takes the first of 70 to 160 characters. The lead
 * (`band.description.lead`, by the number of tunings) names the tunings in
 * the page's order, and names the band with `fillBand` (French "des morceaux
 * d'Alice in Chains"); `band.description.text` puts sentences around it. The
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
    leads.flatMap((lead) => around.map((template) => text.fill(template, { lead: fillBand(lead, { band, tunings: form }, text) }))),
  );
}
