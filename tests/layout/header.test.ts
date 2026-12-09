/**
 * Which item of the header's bar is lit on which page (`Header.tsx`):
 * "Artists" on the artist, browse, band and song pages, in every language.
 * `BaseLayout` passes the header the page's path (`Astro.url.pathname`, locale
 * prefix included), and the header lights the item from it in the server
 * render, so the HTML as built has it. The rule (`artistsSections`,
 * `inSection`) is checked on the addresses the build makes and on a made-up
 * band and song address, which keep the check meaningful without band files;
 * the rendered bar is checked on pages of each kind in the four languages.
 *
 * Vitest runs without the `@/` alias, which `Header.tsx` and
 * `LocaleSwitcher.tsx` import `src/i18n/utils.ts` by: the mock hands them the
 * real module.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { getLocalizedPath, getMessages, getPathnameWithoutLocale, locales, type Locale } from '../../src/i18n/utils';
import { getAllArtists } from '../../src/lib/data/artists';
import { getAllBands, getAllSongs } from '../../src/lib/data/bands';
import { genres } from '../../src/lib/data/genres';
import { Header, artistsSections, inSection } from '../../src/components/layout/Header';

vi.mock('@/i18n/utils', () => import('../../src/i18n/utils'));

/** The item of the bar each path lights: Home `/`, Artists, Tools `/tools`. */
function litItems(href: string) {
  const pathname = getPathnameWithoutLocale(href);
  return [
    inSection(pathname, '/') && 'home',
    artistsSections.some((section) => inSection(pathname, section)) && 'artists',
    inSection(pathname, '/tools') && 'tools',
  ].filter(Boolean);
}

/**
 * The links of the desktop bar that the header renders lit (`text-primary-500`)
 * for a page at `path`, as `nav` keys: the HTML the build writes, which the
 * first render in the browser repeats.
 */
function renderedLitItems(locale: Locale, path: string) {
  const nav: Record<string, string> = getMessages(locale).nav;
  const html = renderToStaticMarkup(createElement(Header, { locale, path, messages: { nav } }));
  const bar = html.match(/<nav class="hidden md:flex[^"]*">(.*?)<\/nav>/)?.[1];
  if (bar === undefined) throw new Error('no desktop bar in the rendered header');
  const links = [...bar.matchAll(/<a href="([^"]*)" class="([^"]*)">([^<]*)<\/a>/g)];
  expect(links.map(([, , , label]) => label)).toEqual([nav.home, nav.artists, nav.tools]);
  const keys = ['home', 'artists', 'tools'];
  return links.flatMap(([, , className], index) => (className.split(' ').includes('text-primary-500') ? [keys[index]] : []));
}

describe('the lit item of the header', () => {
  const artistPaths = [
    '/artists',
    `/artists/${getAllArtists()[0].slug}`,
    '/browse/tuning/drop-d',
    `/browse/genre/${genres[0].slug}`,
    '/bands',
    '/bands/a-band',
    ...getAllBands().map((band) => `/bands/${band.slug}`),
    '/songs',
    '/songs/a-band-a-song',
    ...getAllSongs().map((song) => `/songs/${song.slug}`),
  ];

  for (const locale of locales) {
    it(`${locale}: Artists, and only Artists, on the artist, browse, band and song pages`, () => {
      for (const path of artistPaths) expect(litItems(getLocalizedPath(path, locale)), path).toEqual(['artists']);
    });

    it(`${locale}: Home on the home page, Tools on the tools pages, nothing on the others`, () => {
      expect(litItems(getLocalizedPath('/', locale))).toEqual(['home']);
      for (const path of ['/tools', '/tools/tuner/guitar/drop-d', '/tools/metronome']) {
        expect(litItems(getLocalizedPath(path, locale)), path).toEqual(['tools']);
      }
      for (const path of ['/notes', '/notes/a4', '/privacy', '/terms']) {
        expect(litItems(getLocalizedPath(path, locale)), path).toEqual([]);
      }
    });
  }
});

describe('the header as rendered for a page', () => {
  const [song] = getAllSongs();
  /** Paths without the locale prefix, as `getLocalizedPath` takes them, and the item each lights. */
  const pages: [string, string[]][] = [
    ['/', ['home']],
    ['/artists', ['artists']],
    ['/tools', ['tools']],
    ['/tools/tuner/guitar', ['tools']],
    // The target of the legacy address /chords/guitar/g-minor/.
    ['/tools/chords/guitar/g-minor', ['tools']],
    ['/browse/tuning/drop-d', ['artists']],
    ['/bands', ['artists']],
    ['/songs', ['artists']],
    [`/songs/${song?.slug}`, ['artists']],
    ['/notes/a4', []],
  ];

  it('has a published song to check', () => {
    expect(song).toBeDefined();
  });

  for (const locale of locales) {
    it(`${locale}: lights the item of the page's section in the HTML`, () => {
      for (const [path, items] of pages) {
        const href = getLocalizedPath(path, locale);
        expect(renderedLitItems(locale, href), href).toEqual(items);
      }
    });
  }
});
