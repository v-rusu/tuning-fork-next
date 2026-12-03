/**
 * Artist data as the artist and browse pages show it.
 *
 * The data (`artists_guitar_data.json`, read by `src/lib/data/artists.ts`) is
 * English only. Bios, gear notes, string notes, the artists' own tuning labels,
 * song titles, band names and source links are rendered through this function
 * and nowhere else, so a translation can be swapped in here without touching
 * the templates. `locale` is not used yet; it is there for that translation.
 * Artist names are never translated.
 */
import type { Locale } from '@/i18n/utils';
import type { Artist, Song } from '@/lib/data/artists';
import { tuningName } from '@/lib/i18n/names';
import artistData from '../../../artists_guitar_data.json';

/** "fender.com" for a source URL, as the link text; the URL itself if it does not parse. */
function sourceLabel(url: string): string {
  try {
    return new URL(url).hostname.replace('www.', '');
  } catch {
    return url;
  }
}

export function artistText(locale: Locale, artist: Artist) {
  /** An artist's own name for a tuning, as written in the data: "Eb Standard (Half-step down)", "Drop Db". */
  const tuningLabel = (label: string) => label;

  const firstLabel = artist.primaryTunings[0];
  if (!artist.primaryAppTuning && firstLabel === undefined) {
    throw new Error(`artist pages: "${artist.name}" has no tuning`);
  }

  return {
    band: artist.band,
    bio: artist.bio,
    gearNotes: artist.gearNotes,
    /** String notes: the brand and the gauge text, with its notes in parentheses. */
    stringBrand: artist.stringBrand,
    stringGauge: artist.stringGauge,
    tuningLabel,
    songTitle: (song: Song) => song.title,
    /** Source links: the URL and the host name shown as the link text. */
    sources: artist.sources.map((href) => ({ href, label: sourceLabel(href) })),
    /**
     * The tuning a card and the quick facts name: the app tuning's name in the
     * page's language when the artist's main tuning maps to one, else the
     * artist's own label.
     */
    mainTuning: artist.primaryAppTuning ? tuningName(locale, artist.primaryAppTuning) : tuningLabel(firstLabel),
  };
}

/** When the artist data was compiled ("January 2026", "enero de 2026"), from its `metadata.generated_date`. */
export function dataMonth(locale: Locale): string {
  const date = new Date(`${artistData.metadata.generated_date}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) throw new Error('artist pages: artists_guitar_data.json has no valid metadata.generated_date');
  return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
}
