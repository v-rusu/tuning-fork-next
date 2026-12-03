/**
 * The page chrome of the artist and browse pages: every heading, label, link
 * text and sentence that is not artist data. The wording is the `artists` and
 * `browse` namespaces of `src/i18n/locales/*.json`, read here at build time. A
 * missing key or a placeholder without a value fails the build, so no page can
 * show a raw key.
 */
import type { Locale } from '@/i18n/utils';
import { fill, optional, required } from '@/lib/seo/meta';

type Params = Record<string, string | number>;

/** The address the artist pages give for corrections; it is also on the privacy and terms pages. */
export const CORRECTIONS_EMAIL = 'vtsoftware@vladr.com';

export function pageCopy(locale: Locale, namespace: 'artists' | 'browse') {
  const pluralRules = new Intl.PluralRules(locale);

  /** A whole sentence or label, placeholders filled. */
  const t = (key: string, params: Params = {}) => fill(required(locale, namespace, key), params);

  /**
   * A text with a count: `<key>.one`, `<key>.other`, or another plural
   * category of the language (`Intl.PluralRules`) if the file has it. Each
   * form is a whole template, so "1 song" and "5 songs" are written out.
   */
  const count = (key: string, n: number, params: Params = {}) => {
    const template =
      optional(locale, namespace, `${key}.${pluralRules.select(n)}`) ?? required(locale, namespace, `${key}.other`);
    return fill(template, { ...params, count: n });
  };

  /**
   * A sentence whose `{placeholder}` the template renders as an element (a
   * link): the text before and after it, other placeholders filled.
   */
  const around = (key: string, placeholder: string, params: Params = {}) => {
    const template = required(locale, namespace, key);
    const parts = template.split(`{${placeholder}}`);
    if (parts.length !== 2) {
      throw new Error(`${namespace}.${key} in the ${locale} locale file must contain {${placeholder}} exactly once`);
    }
    return { before: fill(parts[0], params), after: fill(parts[1], params) };
  };

  return { t, count, around };
}
