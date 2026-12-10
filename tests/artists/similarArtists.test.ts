/**
 * "Similar guitarists" on an artist page (`getSimilarArtists` in
 * `src/lib/data/artists.ts`, which `ArtistPage.astro` calls with 5): the
 * guitarists who share a band with the artist come first, in list order, then
 * the others by score, the limit counting the whole list. `scoreRule` is a
 * copy of the rule from before bandmates came first, kept here to compare
 * with: the list of an artist without a bandmate is exactly what it gives.
 */
import { describe, expect, it } from 'vitest';
import { getAllArtists, getArtistBySlug, getSimilarArtists, type Artist } from '../../src/lib/data/artists';

/** The limit `ArtistPage.astro` passes. */
const PAGE_LIMIT = 5;

/** The guitarists who share a band on the site today, each with the bandmate who must come first. */
const BANDMATES: [string, string][] = [
  ['chris-cornell', 'kim-thayil'],
  ['kim-thayil', 'chris-cornell'],
  ['james-hetfield', 'kirk-hammett'],
  ['kirk-hammett', 'james-hetfield'],
  ['thurston-moore', 'lee-ranaldo'],
  ['lee-ranaldo', 'thurston-moore'],
];

/** The rule before bandmates came first: same genre 3, each shared site tuning 1, a score of 0 left out, ties in list order. */
function scoreRule(artist: Artist, limit: number): Artist[] {
  return getAllArtists()
    .filter((other) => other.slug !== artist.slug)
    .map((other) => ({
      artist: other,
      score:
        (other.genreId === artist.genreId ? 3 : 0) +
        other.siteTunings.filter((tuning) => artist.siteTunings.some((t) => t.id === tuning.id)).length,
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.artist);
}

const shareABand = (a: Artist, b: Artist) => a.slug !== b.slug && a.bands.some((band) => b.bands.includes(band));
const slugs = (artists: Artist[]) => artists.map((artist) => artist.slug);

describe('similar guitarists', () => {
  const artists = getAllArtists();
  const limits = Array.from({ length: artists.length + 2 }, (_, index) => index);
  const bandmatesOf = (artist: Artist) => artists.filter((other) => shareABand(artist, other));

  it('the guitarists who share a band are the six listed here', () => {
    const withBandmates = artists.filter((artist) => bandmatesOf(artist).length > 0);
    expect(slugs(withBandmates).sort()).toEqual(BANDMATES.map(([slug]) => slug).sort());
    for (const [slug, bandmate] of BANDMATES) expect(slugs(bandmatesOf(getArtistBySlug(slug)!))).toEqual([bandmate]);
  });

  for (const [slug, bandmate] of BANDMATES) {
    it(`${slug}: ${bandmate} comes first`, () => {
      const artist = getArtistBySlug(slug)!;
      expect(slugs(getSimilarArtists(artist, PAGE_LIMIT))[0]).toBe(bandmate);
      expect(slugs(getSimilarArtists(artist, 1))).toEqual([bandmate]);
    });
  }

  it('an artist with bandmates: the bandmates in list order, then the rest of the score rule, cut at the limit', () => {
    for (const artist of artists.filter((a) => bandmatesOf(a).length > 0)) {
      const bandmates = bandmatesOf(artist);
      const rest = scoreRule(artist, Infinity).filter((other) => !bandmates.includes(other));
      for (const limit of limits) {
        expect(slugs(getSimilarArtists(artist, limit)), `${artist.slug}, ${limit}`).toEqual(slugs([...bandmates, ...rest].slice(0, limit)));
      }
    }
  });

  it('an artist without a bandmate gets exactly what the score rule gives', () => {
    const without = artists.filter((artist) => bandmatesOf(artist).length === 0);
    expect(without.length).toBe(artists.length - BANDMATES.length);
    for (const artist of without) {
      for (const limit of limits) {
        expect(slugs(getSimilarArtists(artist, limit)), `${artist.slug}, ${limit}`).toEqual(slugs(scoreRule(artist, limit)));
      }
    }
  });

  it('the limit holds for the whole list, and the default is 4', () => {
    for (const artist of artists) {
      for (const limit of limits) expect(getSimilarArtists(artist, limit).length).toBeLessThanOrEqual(limit);
      expect(getSimilarArtists(artist).length).toBeLessThanOrEqual(4);
      expect(getSimilarArtists(artist, PAGE_LIMIT).length).toBe(Math.min(PAGE_LIMIT, getSimilarArtists(artist, Infinity).length));
    }
  });

  it('no artist is listed twice or on its own page', () => {
    for (const artist of artists) {
      const listed = slugs(getSimilarArtists(artist, Infinity));
      expect(new Set(listed).size).toBe(listed.length);
      expect(listed).not.toContain(artist.slug);
    }
  });

  it('a bandmate with a score of 0 is still listed first', () => {
    // A made-up classic rock guitarist of Sonic Youth: the real members are grunge and have no site tuning in common.
    const madeUp: Artist = { ...getArtistBySlug('eric-clapton')!, slug: 'made-up', name: 'Made Up', bands: ['Sonic Youth'], band: 'Sonic Youth' };
    expect(slugs(scoreRule(madeUp, Infinity))).not.toContain('thurston-moore');
    expect(slugs(scoreRule(madeUp, Infinity))).not.toContain('lee-ranaldo');
    expect(slugs(getSimilarArtists(madeUp, PAGE_LIMIT))).toEqual(
      slugs([getArtistBySlug('thurston-moore')!, getArtistBySlug('lee-ranaldo')!, ...scoreRule(madeUp, PAGE_LIMIT - 2)]),
    );
    expect(slugs(getSimilarArtists(madeUp, 1))).toEqual(['thurston-moore']);
  });
});
