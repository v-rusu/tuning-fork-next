/**
 * Sitemap <lastmod> (`scripts/sitemap-lastmod.mjs`, the `serialize` option in
 * astro.config.mjs): a sourced artist's four URLs get its `checked` date,
 * every other URL gets none.
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { lastmodSerializer, readArtistDates, sitemapLastmod } from '../../scripts/sitemap-lastmod.mjs';
import { getAllArtists } from '../../src/lib/data/artists';

const SITE = 'https://tuningfork.co';
const i18n = { defaultLocale: 'en', locales: ['en', 'es', 'de', 'fr'] };
const artists = new Map<string, { status: unknown; checked: unknown }>([
  ['kurt-cobain', { status: 'sourced', checked: '2026-12-03' }],
  ['jimi-hendrix', { status: 'draft', checked: '2026-11-20' }],
]);
const lastmod = (path: string, map = artists) => sitemapLastmod(`${SITE}${path}`, map, i18n);

describe('sitemapLastmod', () => {
  it("gives a sourced artist's page its checked date in each of the four locales", () => {
    // Catches a rule that knows only the English URL, or only the prefixed ones.
    for (const path of ['/artists/kurt-cobain/', '/es/artists/kurt-cobain/', '/de/artists/kurt-cobain/', '/fr/artists/kurt-cobain/']) {
      expect(lastmod(path), path).toBe('2026-12-03');
    }
  });

  it('gives nothing to the pages of a file whose status is not "sourced", though it has a checked date', () => {
    // Catches a rule that dates every artist file: the config reads the files
    // before the artist loader refuses one with another status.
    for (const path of ['/artists/jimi-hendrix/', '/es/artists/jimi-hendrix/', '/de/artists/jimi-hendrix/', '/fr/artists/jimi-hendrix/']) {
      expect(lastmod(path), path).toBeUndefined();
    }
  });

  it('gives the artists index nothing', () => {
    // Catches a prefix match on /artists/ (the newest checked date for the list).
    for (const path of ['/artists/', '/es/artists/', '/fr/artists/']) expect(lastmod(path), path).toBeUndefined();
  });

  it('gives browse pages nothing, though they list sourced artists', () => {
    for (const path of ['/browse/tuning/drop-d/', '/es/browse/tuning/half-step-down/', '/de/browse/genre/grunge/']) {
      expect(lastmod(path), path).toBeUndefined();
    }
  });

  it('gives an artist URL whose slug has no file nothing', () => {
    // Catches a lookup that falls back to some other artist (or a case-insensitive one).
    for (const path of ['/artists/nobody/', '/es/artists/nobody/', '/artists/constructor/', '/artists/Kurt-Cobain/']) {
      expect(lastmod(path), path).toBeUndefined();
    }
  });

  it('gives nothing to a URL that has "artists" and a sourced slug elsewhere in its path', () => {
    // Catches a rule that looks for an "artists" segment anywhere, or takes any
    // first segment for a locale, or strips the default locale's prefix
    // (/en/... is not a URL of the site), or ignores what follows the slug.
    for (const path of [
      '/tools/artists/kurt-cobain/',
      '/browse/artists/kurt-cobain/',
      '/es/browse/artists/kurt-cobain/',
      '/xx/artists/kurt-cobain/',
      '/en/artists/kurt-cobain/',
      '/artists/kurt-cobain/songs/',
      '/artists/kurt-cobain',
      '/artists-kurt-cobain/',
      '/notes/kurt-cobain/artists/',
    ]) {
      expect(lastmod(path), path).toBeUndefined();
    }
  });

  it('gives nothing when checked is not a date', () => {
    // Catches passing `checked` through unchecked: the sitemap package would
    // throw on it, and @astrojs/sitemap would then write no sitemap at all.
    for (const checked of ['2026-02-30', '2026-12-3', '03/12/2026', '2026-12-03T00:00:00Z', '', 20261203, null, undefined]) {
      const map = new Map([['kurt-cobain', { status: 'sourced', checked }]]);
      expect(lastmod('/artists/kurt-cobain/', map), String(checked)).toBeUndefined();
    }
  });

  it('dates only the status "sourced", exactly', () => {
    for (const status of ['Sourced', 'legacy', undefined]) {
      const map = new Map([['kurt-cobain', { status, checked: '2026-12-03' }]]);
      expect(lastmod('/artists/kurt-cobain/', map), String(status)).toBeUndefined();
    }
  });

  it('gives nothing for a URL that is not absolute', () => {
    expect(sitemapLastmod('/artists/kurt-cobain/', artists, i18n)).toBeUndefined();
  });
});

describe('lastmodSerializer', () => {
  const serialize = lastmodSerializer(artists, i18n);

  it("sets lastmod on a sourced artist's item and keeps its other fields", () => {
    const item = { url: `${SITE}/de/artists/kurt-cobain/`, links: undefined, priority: undefined };
    expect(serialize(item)).toEqual({ ...item, lastmod: '2026-12-03' });
  });

  it('returns every other item as it came, never undefined', () => {
    // Returning undefined from `serialize` removes the URL from the sitemap.
    for (const url of [`${SITE}/`, `${SITE}/artists/`, `${SITE}/artists/jimi-hendrix/`, 'not a url']) {
      const item = { url, lastmod: undefined };
      expect(serialize(item), url).toBe(item);
    }
  });

  it('does not change the item it is given', () => {
    const item = { url: `${SITE}/artists/kurt-cobain/` };
    serialize(item);
    expect(item).toEqual({ url: `${SITE}/artists/kurt-cobain/` });
  });
});

describe('readArtistDates', () => {
  let dir: string | undefined;
  afterEach(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
    dir = undefined;
  });

  it('keys status and checked by the file name, and reads only .json files', () => {
    dir = mkdtempSync(join(tmpdir(), 'artist-dates-'));
    writeFileSync(join(dir, 'kurt-cobain.json'), JSON.stringify({ name: 'Somebody Else', status: 'sourced', checked: '2026-12-03' }));
    writeFileSync(join(dir, 'jimi-hendrix.json'), JSON.stringify({ status: 'draft', checked: '2026-11-20' }));
    writeFileSync(join(dir, 'notes.md'), '# not an artist');
    // The slug is the file name, not the name field: the loader requires them to agree.
    expect(readArtistDates(dir)).toEqual(
      new Map([
        ['jimi-hendrix', { status: 'draft', checked: '2026-11-20' }],
        ['kurt-cobain', { status: 'sourced', checked: '2026-12-03' }],
      ]),
    );
  });

  it('fails naming the file when one is not JSON', () => {
    // The config then fails to load, so the build stops instead of writing a sitemap without dates.
    dir = mkdtempSync(join(tmpdir(), 'artist-dates-'));
    writeFileSync(join(dir, 'broken.json'), '{ "status": ');
    expect(() => readArtistDates(dir!)).toThrow(/broken\.json/);
  });

  it('reads the same status and checked as the site loader, for every artist file', () => {
    // astro.config.mjs reads the files with node:fs; the pages use src/lib/data/artists.ts.
    // Catches the two disagreeing on the slug, the fields or the set of files.
    const read = readArtistDates(new URL('../../src/data/artists/', import.meta.url));
    const loaded = new Map(getAllArtists().map((artist) => [artist.slug, { status: artist.status, checked: artist.checked }]));
    expect(new Map([...read].sort())).toEqual(new Map([...loaded].sort()));
    expect([...read.values()].some((artist) => artist.status === 'sourced')).toBe(true);
  });
});
