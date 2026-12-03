import { defaultLocale, locales, type Locale } from '@/i18n/utils';

/** `og:locale` for each site locale, in Open Graph's `language_TERRITORY` format (ogp.me). */
export const ogLocales: Record<Locale, string> = {
  en: 'en_US',
  es: 'es_ES',
  de: 'de_DE',
  fr: 'fr_FR',
};

export interface AlternateLink {
  hreflang: Locale | 'x-default';
  href: string;
}

const prefixedLocales: readonly string[] = locales.filter((locale) => locale !== defaultLocale);

/**
 * The hreflang alternates of a page: one absolute URL on `site` per locale, then
 * `x-default` pointing at the default-locale URL.
 *
 * `pathname` is the page's canonical path and must end in '/'. A leading
 * es/de/fr segment is stripped and each locale's prefix is put in its place
 * (none for the default locale), so every language version of a page yields the
 * same set and the alternates are reciprocal.
 */
export function getAlternateLinks(pathname: string, site: URL): AlternateLink[] {
  const [, first, rest] = pathname.match(/^\/([^/]+)(\/.*)$/) ?? [];
  const basePath = first !== undefined && prefixedLocales.includes(first) ? rest : pathname;

  const links: AlternateLink[] = locales.map((locale) => ({
    hreflang: locale,
    href: new URL(locale === defaultLocale ? basePath : `/${locale}${basePath}`, site).href,
  }));
  const defaultHref = links.find((link) => link.hreflang === defaultLocale)!.href;
  links.push({ hreflang: 'x-default', href: defaultHref });
  return links;
}
