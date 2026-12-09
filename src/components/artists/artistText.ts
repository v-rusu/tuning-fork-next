/**
 * Artist data as the artist and browse pages and the home page show it: the
 * one place where the model of `src/lib/data/artistModel.ts` (one JSON file
 * per artist in `src/data/artists/`) becomes text.
 *
 * - An artist has its texts in en, es, de and fr; `localized` returns the
 *   page's language and throws if it is missing (the loader already refuses
 *   such a file), so no page shows another language's text.
 * - A site tuning is named in the page's language (`tuningName`); a described
 *   tuning by its label.
 * - A tuning's notes are written in letters with the octave where it is known
 *   ("D2 G2 C3 F3 A3 D4", "G D G B D"), as the tuner pages write them, in every
 *   language. Never a local note name with a scientific octave number: in
 *   French the 440 Hz A is "La3", so "La3" for A3 would name the wrong octave.
 * - A gear entry is named by its brand and model ("Fender Jaguar", `gearName`)
 *   under the heading of its kind in the page's language (`gearKindHeading`).
 *
 * Artist names, band names, song titles, source titles and the names of gear
 * are never translated.
 */
import type { Locale } from '@/i18n/utils';
import type { Artist, ArtistStrings, TuningRef } from '@/lib/data/artists';
import { formatGauge, gaugeSpan, gearName, type GearKind, type LocalizedText } from '@/lib/data/artistModel';
import type { Tuning } from '@/lib/data/instruments';
import { tuningName } from '@/lib/i18n/names';
import { pageCopy } from './copy';

/** A text of the model in the page's language. */
export function localized(text: LocalizedText | undefined, locale: Locale, where: string): string {
  const value = text?.[locale];
  if (value === undefined) throw new Error(`artist pages: ${where} has no ${locale} text`);
  return value;
}

/** A note of the model (tuning, song, strings) in the page's language. */
export function noteText(artist: Artist, note: LocalizedText | undefined, locale: Locale, where: string): string | undefined {
  if (note === undefined) return undefined;
  return localized(note, locale, `${artist.file} ${where}`);
}

/** A tuning's name on a page: the site tuning's name in the page's language, else the label. */
export function refName(locale: Locale, ref: TuningRef): string {
  return ref.kind === 'site' ? tuningName(locale, ref.tuning) : ref.label;
}

/** A site tuning's notes from the lowest string up, with octaves ("D2 A2 D3 G3 B3 E4"). */
export const siteTuningNotes = (tuning: Tuning) =>
  [...tuning.strings].reverse().map((string) => `${string.note}${string.octave}`);

/** The notes of a tuning from the lowest string up. */
export function refNotes(ref: TuningRef): string[] {
  return ref.kind === 'site' ? siteTuningNotes(ref.tuning) : ref.notes;
}

/**
 * The name of the artist's first tuning (`tunings[0]`) on cards, "similar
 * artists" and the home page: a site tuning's name in the page's language,
 * else the described tuning's label. Nothing labels it the main tuning.
 */
export function firstTuningName(locale: Locale, artist: Artist): string {
  return refName(locale, artist.firstTuning.ref);
}

/** The notes line of a tuning: its notes from the lowest string up, in letters, space-separated. */
export const notesText = (ref: TuningRef) => refNotes(ref).join(' ');

export { formatGauge, gaugeSpan, gearName };

/** "Dean Markley Nickel Steel": brand and set name. */
export const stringsName = (strings: ArtistStrings) => (strings.set ? `${strings.brand} ${strings.set}` : strings.brand);

/**
 * The heading of a kind of gear over `count` entries, in the page's language:
 * the singular over one entry, the plural over several ("Guitar", "Guitars"),
 * from `artists.gearKinds.<kind>.one` and `.other`. A form missing in a locale
 * file fails the build of a page that reads it; `tests/artists/gear.test.ts`
 * checks that every kind has both in the four files. For one to twelve
 * entries (`MAX_GEAR`) this is the form `Intl.PluralRules` gives in en, es, de
 * and fr. Every page that heads gear by kind calls it, so the labels are
 * written once.
 */
export function gearKindHeading(locale: Locale, kind: GearKind, count: number): string {
  return pageCopy(locale, 'artists').t(`gearKinds.${kind}.${count === 1 ? 'one' : 'other'}`);
}

/** The band line under the name: the bands as the data names them. */
export const bandsText = (artist: Artist) => (artist.bands.length > 0 ? artist.bands.join(', ') : undefined);

/** The short strings text of a card: the first strings entry's brand, set and outer gauges. */
export function cardStringsText(artist: Artist): string | undefined {
  const first = artist.strings[0];
  return first ? `${stringsName(first)}, ${gaugeSpan(first)}` : undefined;
}

const utcDate = (date: string) => {
  const value = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(value.getTime())) throw new Error(`artist pages: "${date}" is not a date`);
  return value;
};

/** "3 December 2026", "3 de diciembre de 2026": the artist page's "Last checked". */
export const dateText = (locale: Locale, date: string) =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(utcDate(date));

/** "German", "alemán", "Deutsch", "allemand": a source's language in the page's language. */
export const languageName = (locale: Locale, code: string) => {
  const name = new Intl.DisplayNames([locale], { type: 'language' }).of(code);
  if (name === undefined || name === code) throw new Error(`artist pages: no name for the language "${code}"`);
  return name;
};
