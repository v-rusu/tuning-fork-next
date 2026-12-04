// Sitemap <lastmod> for the pages that show a date, used by the `serialize`
// option of @astrojs/sitemap in astro.config.mjs.
//
// An artist's page shows its `checked` date ("Last checked: December 3,
// 2026"), so the four URLs (/artists/<slug>/ and the /es/, /de/, /fr/ copies)
// of an artist whose `status` is "sourced" get that date as <lastmod>. Every
// other URL gets none: the other pages show no date at all, and a made-up date
// (the build time, a file's mtime, a git date) is worse than none. The config
// loads before the artist loader checks the files, so a file with any other
// `status` gets no <lastmod> here, and the loader then fails the build on it.
//
// Plain JavaScript with no dependencies, so that astro.config.mjs can import
// it when the config loads (it must not import src/lib/data/artists.ts, which
// uses import.meta.glob) and Vitest can test it (tests/sitemap/).

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * True for a calendar date written YYYY-MM-DD, the rule `artistValidation.ts`
 * applies to `checked` (so "2026-02-30" is not a date).
 * @param {unknown} value
 */
export function isDate(value) {
  return (
    typeof value === 'string' &&
    DATE.test(value) &&
    !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
    new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value
  );
}

/**
 * `status` and `checked` of every artist file in `dir`, by slug. The slug is
 * the file name without `.json`: the artist loader fails the build when a
 * file name is not the slug of the artist's name. The values are as written;
 * the loader checks them, and `sitemapLastmod` uses only a sourced artist's
 * valid date.
 * @param {string | URL} dir
 * @returns {Map<string, { status: unknown, checked: unknown }>}
 */
export function readArtistDates(dir) {
  const path = dir instanceof URL ? fileURLToPath(dir) : dir;
  const artists = new Map();
  for (const name of readdirSync(path).filter((file) => file.endsWith('.json')).sort()) {
    const file = join(path, name);
    let data;
    try {
      data = JSON.parse(readFileSync(file, 'utf8'));
    } catch (err) {
      throw new Error(`${file}: ${err.message}`);
    }
    const fields = typeof data === 'object' && data !== null ? data : {};
    artists.set(name.slice(0, -'.json'.length), { status: fields.status, checked: fields.checked });
  }
  return artists;
}

/**
 * The <lastmod> of one sitemap URL: the `checked` date ("2026-12-03") when the
 * URL is the page of a sourced artist in some locale (`/artists/<slug>/`, or
 * `/<locale>/artists/<slug>/` for a locale other than the default one) and
 * that `checked` is a date; otherwise undefined.
 * @param {string} url absolute page URL, as the sitemap lists it
 * @param {Map<string, { status: unknown, checked: unknown }>} artists by slug
 * @param {{ defaultLocale: string, locales: string[] }} i18n
 * @returns {string | undefined}
 */
export function sitemapLastmod(url, artists, i18n) {
  let pathname;
  try {
    pathname = new URL(url).pathname;
  } catch {
    return undefined;
  }
  const match = /^\/(?:([^/]+)\/)?artists\/([^/]+)\/$/.exec(pathname);
  if (!match) return undefined;
  const [, locale, slug] = match;
  if (locale !== undefined && (locale === i18n.defaultLocale || !i18n.locales.includes(locale))) {
    return undefined;
  }
  const artist = artists.get(slug);
  if (!artist || artist.status !== 'sourced' || !isDate(artist.checked)) return undefined;
  return artist.checked;
}

/**
 * The `serialize` option of @astrojs/sitemap: each item with the <lastmod> of
 * `sitemapLastmod`, or unchanged. It never returns undefined, which would
 * drop the URL from the sitemap, and never throws: @astrojs/sitemap 3.7 logs
 * an error thrown by `serialize` and then writes no sitemap at all, without
 * failing the build.
 *
 * @astrojs/sitemap hands the item to the `sitemap` package, which writes
 * `new Date(lastmod).toISOString()`. A date-only string is UTC midnight by
 * the ECMAScript date-string rule, so "2026-12-03" is written
 * 2026-12-03T00:00:00.000Z in every time zone.
 * @param {Map<string, { status: unknown, checked: unknown }>} artists by slug
 * @param {{ defaultLocale: string, locales: string[] }} i18n
 * @returns {<T extends { url: string, lastmod?: string }>(item: T) => T}
 */
export function lastmodSerializer(artists, i18n) {
  return (item) => {
    const lastmod = sitemapLastmod(item.url, artists, i18n);
    return lastmod === undefined ? item : { ...item, lastmod };
  };
}
