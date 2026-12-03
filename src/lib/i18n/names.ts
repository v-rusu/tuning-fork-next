/**
 * Display names in the page's language for the artist and browse pages
 * (`src/components/artists/`): genre names, and the names and descriptions of
 * the app's guitar tunings.
 *
 * They are read at build time from strings that already exist in the locale
 * files (`seo.genreNames`, `tunings`, `tuningDescriptions.guitar`), through the
 * helpers `src/lib/seo/meta.ts` exports, so the body of a page shows the same
 * name as its title and its breadcrumb. As in `meta.ts`, a name without a
 * translation falls back to the English data.
 */
import type { Locale } from '@/i18n/utils';
import { optional, tuningName } from '@/lib/seo/meta';
import type { Genre } from '@/lib/data/genres';
import type { Tuning } from '@/lib/data/instruments';

/**
 * An app tuning's name, as the page titles and the JSON-LD breadcrumbs give it:
 * the `tunings` namespace, else the English data name.
 */
export { tuningName };

/** `seo.genreNames` is written for the middle of a sentence ("rock clásico"); a label starts with a capital. */
const capitalize = (text: string, locale: Locale) => text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);

/**
 * A genre's name as a label (heading, chip, tag, breadcrumb): the
 * `seo.genreNames` name of the `browseGenreMeta` title, capitalized, else the
 * English data name ("Classic Rock").
 */
export function genreName(locale: Locale, genre: Genre): string {
  return capitalize(optional(locale, 'seo', `genreNames.${genre.id}`) ?? genre.name, locale);
}

/** What a guitar tuning is, as the tuner page says it: `tuningDescriptions.guitar`, else the English data. */
export function guitarTuningDescription(locale: Locale, tuning: Tuning): string {
  return optional(locale, 'tuningDescriptions', `guitar.${tuning.id}`) ?? tuning.description ?? '';
}
