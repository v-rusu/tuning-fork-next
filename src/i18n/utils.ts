import en from './locales/en.json';
import es from './locales/es.json';
import de from './locales/de.json';
import fr from './locales/fr.json';

export const locales = ['en', 'es', 'de', 'fr'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'en';

// Messages. React islands import the path helpers below from this module, so it
// is part of the client bundles. The locale data stays out of them only because
// everything here is unused in the browser and side-effect free, so Rollup drops
// it: JSON imports and the eager glob compile to pure expressions, and the files
// are merged and checked on the first call, never at module load. Keep it that
// way (no top-level code that runs a loop or can throw), and check the built
// `dist/_astro/*.js` for locale strings after changing it.

/** The main locale files, `src/i18n/locales/<locale>.json`. */
const mainFiles: Record<Locale, Record<string, any>> = { en, es, de, fr };

/**
 * Namespace files, `src/i18n/locales/<locale>/<namespace>.json`: each file's
 * content is the namespace `<namespace>` of that locale. A feature keeps its
 * strings in files of its own instead of adding to the main files.
 */
const namespaceFiles = import.meta.glob<unknown>('/src/i18n/locales/*/*.json', { eager: true, import: 'default' });

const NAMESPACE_FILE = /^\/src\/i18n\/locales\/([^/]+)\/([^/]+)\.json$/;

/**
 * Every locale's messages: its main file plus its namespace files. Fails the
 * build, naming the file, if a namespace file is missing for some locale, if
 * its name is already a namespace of the main locale file, or if its directory
 * is not a locale.
 */
function loadMessages(): Record<Locale, Record<string, any>> {
  const byNamespace = new Map<string, Map<Locale, unknown>>();
  for (const [path, content] of Object.entries(namespaceFiles)) {
    const [, locale, namespace] = path.match(NAMESPACE_FILE) ?? [];
    if (!locales.includes(locale as Locale)) {
      throw new Error(`i18n: ${path.slice(1)} is not in a locale directory (${locales.join(', ')})`);
    }
    if (Object.hasOwn(mainFiles[locale as Locale], namespace)) {
      throw new Error(
        `i18n: ${path.slice(1)} has the name of the "${namespace}" namespace of src/i18n/locales/${locale}.json; rename the file`,
      );
    }
    if (!byNamespace.has(namespace)) byNamespace.set(namespace, new Map());
    byNamespace.get(namespace)!.set(locale as Locale, content);
  }
  const loaded = {} as Record<Locale, Record<string, any>>;
  for (const locale of locales) loaded[locale] = { ...mainFiles[locale] };
  for (const [namespace, files] of byNamespace) {
    for (const locale of locales) {
      if (!files.has(locale)) {
        throw new Error(
          `i18n: missing src/i18n/locales/${locale}/${namespace}.json (the "${namespace}" namespace needs a file in every locale: ${locales.join(', ')})`,
        );
      }
      loaded[locale][namespace] = files.get(locale);
    }
  }
  return loaded;
}

let messages: Record<Locale, Record<string, any>> | undefined;

/** Every namespace of `locale`: the main locale file's and the namespace files'. */
export function getMessages(locale: Locale): Record<string, any> {
  messages ??= loadMessages();
  return messages[locale] ?? messages[defaultLocale];
}

/**
 * Messages to pass to client components (React islands): every namespace of
 * the main locale file except `seo`, `home`, `artists`, `browse` and `legal`,
 * and no namespace file. Island props are serialised into the page HTML, so
 * every string passed here is shipped in every page that passes it. Only
 * build-time code reads the namespaces left out, and no island reads them:
 * `seo` is read by src/lib/seo/meta.ts, `home` by
 * `src/components/home/HomePage.astro`, `artists` and `browse` by the artist
 * and browse pages (`src/components/artists/`), `legal` by the privacy and
 * terms pages. The tool pages that pass all client messages would otherwise
 * carry them. A feature with its own namespace file passes its island exactly
 * the strings the island reads, as props.
 */
export function getClientMessages(locale: Locale): Record<string, any> {
  getMessages(locale); // the same checks as every other reader of the messages
  const {
    seo: _seo,
    home: _home,
    artists: _artists,
    browse: _browse,
    legal: _legal,
    ...clientMessages
  } = mainFiles[locale] ?? mainFiles[defaultLocale];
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
