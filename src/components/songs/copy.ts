/**
 * The page chrome of the song pages and the song index: every heading,
 * label, link text and sentence that is not artist data. The wording is the
 * `songs` namespace (`src/i18n/locales/<locale>/songs.json`), read here at
 * build time. A missing key or a placeholder without a value fails the
 * build, so no page can show a raw key.
 */
import type { Locale } from '@/i18n/utils';
import { fill, required, type Params } from '@/lib/seo/meta-core';
import { pluralKey, SONGS } from '@/lib/seo/songs';

export function songsCopy(locale: Locale) {
  /** A whole sentence or label, placeholders filled. */
  const t = (key: string, params: Params = {}) => fill(required(locale, SONGS, key), params);

  /**
   * A text that depends on a number: one whole template per plural form
   * (`<key>.one`, `<key>.other`, or another category of `Intl.PluralRules`
   * if the file has it), `{count}` filled with the number.
   */
  const count = (key: string, n: number, params: Params = {}) => t(pluralKey(locale, key, n), { ...params, count: n });

  /**
   * A sentence whose `{placeholder}` the page renders as an element (a link):
   * the text before and after it, other placeholders filled.
   */
  const around = (key: string, placeholder: string, params: Params = {}) => {
    const template = required(locale, SONGS, key);
    const parts = template.split(`{${placeholder}}`);
    if (parts.length !== 2) {
      throw new Error(`${SONGS}.${key} in the ${locale} locale file must contain {${placeholder}} exactly once`);
    }
    return { before: fill(parts[0], params), after: fill(parts[1], params) };
  };

  return { t, count, around };
}
