/**
 * A sentence of the locale files with several links in it, for the pages that
 * render one at build time: `home.tones.more` on the home page
 * (`src/components/home/HomePage.astro`), `artists.songPages` on
 * `/artists/` (`src/components/artists/ArtistsIndexPage.astro`) and
 * `browse.tuningCounts` on the browse-by-tuning pages
 * (`src/components/artists/BrowseTuningPage.astro`).
 */
import type { Locale } from '@/i18n/utils';
import { required } from '@/lib/seo/meta-core';

/** What a placeholder of the sentence becomes: a link's address and its text. */
export type TextLink = { href: string; text: string };

/**
 * The sentence `<namespace>.<key>` in the page's language, cut at each
 * `{name}`, which becomes the link `links[name]`; the text around the links
 * stays strings, in order. The build fails if the key is missing, or unless
 * each name of `links` is there exactly once and no other placeholder is.
 */
export function withLinks(
  locale: Locale,
  namespace: string,
  key: string,
  links: Record<string, TextLink>,
): (string | TextLink)[] {
  const parts = required(locale, namespace, key).split(/\{(\w+)\}/);
  const names = parts.filter((_, index) => index % 2 === 1);
  const expected = Object.keys(links);
  if (names.length !== expected.length || names.some((name, index) => !Object.hasOwn(links, name) || names.indexOf(name) !== index)) {
    const placeholders = expected.map((name) => `{${name}}`).join(' and ');
    throw new Error(`${namespace}.${key} in the ${locale} locale file must contain ${placeholders} once each and no other placeholder`);
  }
  return parts.map((part, index) => (index % 2 === 0 ? part : links[part]));
}
