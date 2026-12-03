import en from './locales/en.json';
import es from './locales/es.json';
import de from './locales/de.json';
import fr from './locales/fr.json';

export const locales = ['en', 'es', 'de', 'fr'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'en';

const messages: Record<Locale, Record<string, any>> = { en, es, de, fr };

export function getMessages(locale: Locale): Record<string, any> {
  return messages[locale] ?? messages[defaultLocale];
}

/**
 * Messages to pass to client components (React islands): every namespace
 * except `seo`, `home`, `artists`, `browse` and `legal`. Island props are
 * serialised into the page HTML, so every string passed here is shipped in
 * every page that passes it. Only build-time code reads the namespaces left
 * out, and no island reads them: `seo` is read by src/lib/seo/meta.ts, `home`
 * by `src/components/home/HomePage.astro`, `artists` and `browse` by the
 * artist and browse pages (`src/components/artists/`), `legal` by the privacy
 * and terms pages. The tool pages that pass all client messages would
 * otherwise carry them.
 */
export function getClientMessages(locale: Locale): Record<string, any> {
  const {
    seo: _seo,
    home: _home,
    artists: _artists,
    browse: _browse,
    legal: _legal,
    ...clientMessages
  } = getMessages(locale);
  return clientMessages;
}

export function getNamespace(locale: Locale, namespace: string): Record<string, any> {
  const all = getMessages(locale);
  return all[namespace] ?? {};
}

/**
 * Creates a translation function for a given locale and optional namespace.
 * Supports nested keys via dot notation and parameter interpolation with {param}.
 */
export function useTranslations(locale: Locale, namespace?: string) {
  const pool = namespace ? getNamespace(locale, namespace) : getMessages(locale);

  function t(key: string, params?: Record<string, string | number>): string {
    // Support dot-notation for nested keys
    const parts = key.split('.');
    let value: any = pool;
    for (const part of parts) {
      if (value == null || typeof value !== 'object') return key;
      value = value[part];
    }
    if (typeof value !== 'string') return key;

    if (params) {
      return value.replace(/\{(\w+)\}/g, (_, k) =>
        params[k] !== undefined ? String(params[k]) : `{${k}}`
      );
    }
    return value;
  }

  return t;
}

/** Extract locale from a URL pathname like /es/artists → 'es' */
export function getLocaleFromUrl(url: URL | string): Locale {
  const pathname = typeof url === 'string' ? url : url.pathname;
  const segments = pathname.split('/').filter(Boolean);
  const first = segments[0];
  if (first && locales.includes(first as Locale) && first !== defaultLocale) {
    return first as Locale;
  }
  return defaultLocale;
}

/**
 * Get pathname without locale prefix, keeping any trailing slash:
 * /es/artists/ → /artists/, /es/ → /, /artists/ → /artists/
 */
export function getPathnameWithoutLocale(pathname: string): string {
  for (const loc of locales) {
    if (loc === defaultLocale) continue;
    const prefix = `/${loc}/`;
    if (pathname.startsWith(prefix)) {
      return pathname.slice(prefix.length - 1);
    }
    if (pathname === `/${loc}`) {
      return '/';
    }
  }
  return pathname;
}

/**
 * Append '/' to a page path. The site is built with build.format 'directory'
 * (dist/<path>/index.html) and GitHub Pages answers /<path> with a 301 to
 * /<path>/, so internal links must already end in '/'. A path that already
 * ends in '/', or carries a query string, a hash or a file extension, is
 * returned unchanged.
 */
function withTrailingSlash(path: string): string {
  if (path.endsWith('/') || /[?#]/.test(path)) return path;
  const lastSegment = path.slice(path.lastIndexOf('/') + 1);
  if (/\.[A-Za-z0-9]+$/.test(lastSegment)) return path;
  return `${path}/`;
}

/**
 * Build a localized page path that ends in '/':
 * getLocalizedPath('/artists', 'es') → '/es/artists/',
 * getLocalizedPath('/', 'en') → '/', getLocalizedPath('/', 'es') → '/es/'.
 * Runs both at build time and in the browser (React islands), so it must stay
 * a pure function of its arguments.
 */
export function getLocalizedPath(path: string, locale: Locale): string {
  const localized = locale === defaultLocale ? path : `/${locale}${path}`;
  return withTrailingSlash(localized);
}
