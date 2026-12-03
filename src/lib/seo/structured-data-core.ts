/**
 * Building blocks of the schema.org structured data (JSON-LD). The page-type
 * builders in `structured-data.ts` are made of them; a feature's builders, in
 * `src/lib/seo/<feature>.ts`, are made of them too.
 *
 * URLs are absolute on `site` and end in '/', built the way BaseLayout builds
 * the canonical URL, so a page's own URL equals its canonical. Names are in
 * the page's language; a missing label fails the build.
 *
 * Mark up only what the page shows: no ratings, reviews, FAQ or company details.
 */
import { getLocalizedPath, type Locale } from '@/i18n/utils';
import { required } from '@/lib/seo/meta-core';

/** One schema.org object; BaseLayout adds the `@context`. */
export type JsonLdNode = { '@type': string } & Record<string, unknown>;

/**
 * The body of the page's `<script type="application/ld+json">`: one `@graph`.
 * Every '<' is written as `\u003c`, which JSON reads as the same character, so
 * no value can close the script element (`</script>`) or open a comment.
 */
export function serializeJsonLd(nodes: JsonLdNode[]): string {
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }).replace(/</g, '\\u003c');
}

/** A page by its English path (`/tools/tuner`) and its name in the page's language. */
export interface PageRef {
  name: string;
  path: string;
}

/** The absolute URL of an English page path in `locale`: on `site`, ending in '/', like BaseLayout's canonical URL. */
export function pageUrl(site: URL | undefined, locale: Locale, path: string): string {
  if (!site) throw new Error('structured data: `site` must be set in astro.config.mjs to build absolute URLs.');
  const url = new URL(getLocalizedPath(path, locale), site);
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  return url.href;
}

/** The trail from the home page down to the page itself, in that order. */
export function breadcrumbList(site: URL | undefined, locale: Locale, trail: PageRef[]): JsonLdNode {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((page, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: page.name,
      item: pageUrl(site, locale, page.path),
    })),
  };
}

/** The pages a listing page links to, in the order it shows them. */
export function itemList(site: URL | undefined, locale: Locale, pages: PageRef[]): JsonLdNode {
  return {
    '@type': 'ItemList',
    itemListElement: pages.map((page, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: page.name,
      url: pageUrl(site, locale, page.path),
    })),
  };
}

/** A free tool that runs in the browser. */
export function webApplication(site: URL | undefined, locale: Locale, page: PageRef): JsonLdNode {
  return {
    '@type': 'WebApplication',
    name: page.name,
    url: pageUrl(site, locale, page.path),
    applicationCategory: 'MusicApplication',
    operatingSystem: 'Any',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' },
    inLanguage: locale,
  };
}

/** The header's label for a section (`nav.home`, `nav.tools`, ...). */
export const navLabel = (locale: Locale, key: string) => required(locale, 'nav', key);

/** Home. Every trail starts with it. */
export const homeTrail = (locale: Locale): PageRef[] => [{ name: navLabel(locale, 'home'), path: '/' }];

/** Home › Tools. */
export const toolsTrail = (locale: Locale): PageRef[] => [
  ...homeTrail(locale),
  { name: navLabel(locale, 'tools'), path: '/tools' },
];
