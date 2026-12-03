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
 *   tuning by its label and notes; a legacy label as written.
 *
 * Artist names, band names, song titles and source titles are never translated.
 */
import type { Locale } from '@/i18n/utils';
import type { Artist, ArtistStrings, ArtistTuning, TuningRef } from '@/lib/data/artists';
import { formatGauge, gaugeSpan, type LocalizedText } from '@/lib/data/artistModel';
import type { Tuning } from '@/lib/data/instruments';
import { tuningName } from '@/lib/i18n/names';
import { optional } from '@/lib/seo/meta';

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

/**
 * A note of the model ("F#2", "B") in the page's language, as the site names
 * notes elsewhere (`seo.noteNames`): "Fa#2" in es and fr, "Fis2" in de.
 */
export function localNote(locale: Locale, note: string): string {
  const [, name, octave] = note.match(/^([A-G](?:#|b)?)(\d?)$/) ?? [];
  if (name === undefined) throw new Error(`artist pages: "${note}" is not a note`);
  return `${optional(locale, 'seo', `noteNames.${name}`) ?? name}${octave}`;
}

/** The notes of a tuning from the lowest string up; none for a legacy label that is not one tuning. */
export function refNotes(ref: TuningRef): string[] {
  if (ref.kind === 'site') return siteTuningNotes(ref.tuning);
  if (ref.kind === 'described') return ref.notes;
  return [];
}

/**
 * The name of the artist's main tuning (the first of `tunings`) on cards, quick
 * facts, "similar artists" and the home page: a site tuning's name in the
 * page's language; else, for a legacy artist, the old label as written, for a
 * sourced one the described tuning's label.
 */
export function mainTuningName(locale: Locale, artist: Artist): string {
  const main: ArtistTuning = artist.mainTuning;
  if (main.ref.kind === 'site') return tuningName(locale, main.ref.tuning);
  if (artist.status === 'legacy' && main.asWritten !== undefined) return main.asWritten;
  return main.ref.label;
}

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
