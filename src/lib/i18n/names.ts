/**
 * Display names in the page's language for the artist and browse pages
 * (`src/components/artists/`): genre names, and the names and descriptions of
 * the app's guitar tunings.
 *
 * They are read at build time from strings that already exist in the locale
 * files (`seo.genreNames`, `tunings`, `tuningDescriptions.guitar`), through the
 * helpers `src/lib/seo/meta.ts` exports, so the body of a page shows the same
 * name as its title and its breadcrumb. As in `meta.ts`, a genre's name without
 * a translation falls back to the English data, and so does a guitar tuning's
 * description. A tuning's name does not: `tuningName` throws on a missing or
 * empty `tunings.<id>`, failing the build.
 */
import type { Locale } from '@/i18n/utils';
import { optional, tuningName } from '@/lib/seo/meta';
import type { Genre } from '@/lib/data/genres';
import type { Tuning } from '@/lib/data/instruments';

/**
 * An app tuning's name, as the page titles and the JSON-LD breadcrumbs give it:
 * `tunings.<id>` of the locale file. It has no fallback: a missing or empty
 * name throws, failing the build.
 */
export { tuningName };

/** A text that starts a label or heading: its first letter upper case. */
export const capitalize = (text: string, locale: Locale) => text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);

/**
 * A genre's name in the middle of a sentence, exactly as the `browseGenreMeta`
 * title has it: `seo.genreNames` ("rock clásico"), else the English data name
 * ("Classic Rock").
 */
export function genreNameInSentence(locale: Locale, genre: Genre): string {
  return optional(locale, 'seo', `genreNames.${genre.id}`) ?? genre.name;
}

/** A genre's name as a label (chip, tag, breadcrumb): the same name, capitalized ("Rock clásico"). */
export function genreName(locale: Locale, genre: Genre): string {
  return capitalize(genreNameInSentence(locale, genre), locale);
}

/** What a guitar tuning is, as the tuner page says it: `tuningDescriptions.guitar`, else the English data. */
export function guitarTuningDescription(locale: Locale, tuning: Tuning): string {
  return optional(locale, 'tuningDescriptions', `guitar.${tuning.id}`) ?? tuning.description ?? '';
}
