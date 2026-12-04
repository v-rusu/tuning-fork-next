/**
 * Artist data as the artist and browse pages and the home page show it: the
 * one place where the model of `src/lib/data/artistModel.ts` (one JSON file
 * per artist in `src/data/artists/`) becomes text.
 *
 * - A `sourced` artist has its texts in en, es, de and fr; `localized` returns
 *   the page's language and throws if it is missing (the loader already
 *   refuses such a file), so no page shows another language's text.
 * - A `legacy` artist keeps the English texts and labels of the old data
 *   (`legacy`, `asWritten`), shown in every language as before.
 * - A site tuning is named in the page's language (`tuningName`); a described
 *   tuning by its label; a legacy label as written.
 * - A tuning's notes are written in letters with the octave where it is known
 *   ("D2 G2 C3 F3 A3 D4", "G D G B D"), as the tuner pages write them, in every
 *   language. Never a local note name with a scientific octave number: in
 *   French the 440 Hz A is "La3", so "La3" for A3 would name the wrong octave.
 *
 * Artist names, band names, song titles and source titles are never translated.
 */
import type { Locale } from '@/i18n/utils';
import type { Artist, ArtistStrings, ArtistTuning, TuningRef } from '@/lib/data/artists';
import { formatGauge, gaugeSpan, type LocalizedText } from '@/lib/data/artistModel';
import type { Tuning } from '@/lib/data/instruments';
import { tuningName } from '@/lib/i18n/names';

/** A text of the model in the page's language. */
export function localized(text: LocalizedText | undefined, locale: Locale, where: string): string {
  const value = text?.[locale];
  if (value === undefined) throw new Error(`artist pages: ${where} has no ${locale} text`);
  return value;
}

/** A note of the model (tuning, song, strings) in the page's language; legacy notes are English. */
export function noteText(artist: Artist, note: LocalizedText | undefined, locale: Locale, where: string): string | undefined {
  if (note === undefined) return undefined;
  return localized(note, artist.status === 'legacy' ? 'en' : locale, `${artist.file} ${where}`);
}

/** A tuning's name on a page: the site tuning's name in the page's language, else the label. */
export function refName(locale: Locale, ref: TuningRef): string {
  return ref.kind === 'site' ? tuningName(locale, ref.tuning) : ref.label;
}

/** A site tuning's notes from the lowest string up, with octaves ("D2 A2 D3 G3 B3 E4"). */
export const siteTuningNotes = (tuning: Tuning) =>
  [...tuning.strings].reverse().map((string) => `${string.note}${string.octave}`);

/** The notes of a tuning from the lowest string up; none for a legacy label that is not one tuning. */
export function refNotes(ref: TuningRef): string[] {
  if (ref.kind === 'site') return siteTuningNotes(ref.tuning);
  if (ref.kind === 'described') return ref.notes;
  return [];
}

/**
 * The name of the artist's first tuning (`tunings[0]`) on cards, the legacy
 * page's quick facts, "similar artists" and the home page: a site tuning's name
 * in the page's language; else, for a legacy artist, the old label as written,
 * for a sourced one the described tuning's label. A legacy page labels it the
 * main tuning, as the old data did; nothing labels a sourced artist's.
 */
export function firstTuningName(locale: Locale, artist: Artist): string {
  const first: ArtistTuning = artist.firstTuning;
  if (first.ref.kind === 'site') return tuningName(locale, first.ref.tuning);
  if (artist.status === 'legacy' && first.asWritten !== undefined) return first.asWritten;
  return first.ref.label;
}

/** The notes line of a tuning: its notes from the lowest string up, in letters, space-separated. */
export const notesText = (ref: TuningRef) => refNotes(ref).join(' ');

export { formatGauge, gaugeSpan };

/** "Dean Markley Nickel Steel": brand and set name. */
export const stringsName = (strings: ArtistStrings) => (strings.set ? `${strings.brand} ${strings.set}` : strings.brand);

/** The band line under the name: the bands as the data names them. */
export const bandsText = (artist: Artist) => (artist.bands.length > 0 ? artist.bands.join(', ') : undefined);

/**
 * The short strings text of a card: the old gauge text of a legacy artist; the
 * first strings entry of a sourced one (brand, set and outer gauges).
 */
export function cardStringsText(artist: Artist): string | undefined {
  if (artist.legacy) return artist.legacy.stringGauge;
  const first = artist.strings[0];
  return first ? `${stringsName(first)}, ${gaugeSpan(first)}` : undefined;
}

/** "fender.com" for a legacy source URL, as the link text; the URL itself if it does not parse. */
export function sourceHost(url: string): string {
  try {
    return new URL(url).hostname.replace('www.', '');
  } catch {
    return url;
  }
}

const utcDate = (date: string) => {
  const value = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(value.getTime())) throw new Error(`artist pages: "${date}" is not a date`);
  return value;
};

/** "January 2026", "enero de 2026": the month of a date, for the legacy page's "Last updated". */
export const monthText = (locale: Locale, date: string) =>
  new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(utcDate(date));

/** "3 December 2026", "3 de diciembre de 2026": the sourced page's "Last checked". */
export const dateText = (locale: Locale, date: string) =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(utcDate(date));

/** "German", "alemán", "Deutsch", "allemand": a source's language in the page's language. */
export const languageName = (locale: Locale, code: string) => {
  const name = new Intl.DisplayNames([locale], { type: 'language' }).of(code);
  if (name === undefined || name === code) throw new Error(`artist pages: no name for the language "${code}"`);
  return name;
};
