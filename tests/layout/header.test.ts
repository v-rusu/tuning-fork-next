/**
 * Which item of the header's bar is lit on which page (`Header.tsx`):
 * "Artists" on the artist, browse, band and song pages, in every language.
 * The header reads the path in the browser, so this checks its rule
 * (`artistsSections`, `inSection`) on paths as the header sees them, after
 * `getPathnameWithoutLocale`: the addresses the build makes, and a made-up
 * band and song address, which keep the check meaningful without band files.
 *
 * Vitest runs without the `@/` alias, which `Header.tsx` and
 * `LocaleSwitcher.tsx` import `src/i18n/utils.ts` by: the mock hands them the
 * real module.
 */
import { describe, expect, it, vi } from 'vitest';
import { getLocalizedPath, getPathnameWithoutLocale, locales } from '../../src/i18n/utils';
import { getAllArtists } from '../../src/lib/data/artists';
import { getAllBands, getAllSongs } from '../../src/lib/data/bands';
import { genres } from '../../src/lib/data/genres';
import { artistsSections, inSection } from '../../src/components/layout/Header';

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
