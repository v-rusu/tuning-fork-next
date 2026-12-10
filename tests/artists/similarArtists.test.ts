/**
 * "Similar guitarists" on an artist page (`getSimilarArtists` in
 * `src/lib/data/artists.ts`, which `ArtistPage.astro` calls with 5): the
 * guitarists who share a band with the artist come first, in list order, then
 * the others by score, the limit counting the whole list. `scoreRule` is a
 * copy of the rule from before bandmates came first, kept here to compare
 * with: the list of an artist without a bandmate is exactly what it gives.
 *
 * Every check finds the bandmates in the artist files (`bandmatesOf`), so a
 * new artist, bandmate or not, needs no edit here. The six guitarists named
 * below are checked only as pairs that share a band, whose bandmates open the
 * list.
 */
import { describe, expect, it } from 'vitest';
import { getAllArtists, getArtistBySlug, getSimilarArtists, type Artist } from '../../src/lib/data/artists';

/** The limit `ArtistPage.astro` passes. */
const PAGE_LIMIT = 5;

/** Guitarists who share a band, each with a bandmate: the three bands that had two guitarists on 2026-12-10. */
const NAMED_PAIRS: [string, string][] = [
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

  for (const [slug, bandmate] of NAMED_PAIRS) {
    it(`${slug}: shares a band with ${bandmate}, and the list opens with the bandmates`, () => {
      const artist = getArtistBySlug(slug)!;
      const bandmates = slugs(bandmatesOf(artist));
      expect(bandmates).toContain(bandmate);
      // The bandmate's place in the list is its place among the bandmates: first while it is the only one.
      expect(slugs(getSimilarArtists(artist, Infinity)).indexOf(bandmate)).toBe(bandmates.indexOf(bandmate));
      const shown = slugs(getSimilarArtists(artist, PAGE_LIMIT));
      expect(shown.slice(0, bandmates.length)).toEqual(bandmates.slice(0, PAGE_LIMIT));
      expect(slugs(getSimilarArtists(artist, 1))).toEqual([bandmates[0]]);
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
    for (const artist of artists.filter((a) => bandmatesOf(a).length === 0)) {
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

  it('a bandmate with a score of 0 is still listed, first', () => {
    // A made-up guitarist of each band of the files, in a genre no artist has and with no site tuning:
    // every other artist scores 0, so the list is the band's members, in list order, and nobody else.
    const bands = [...new Set(artists.flatMap((artist) => artist.bands))];
    for (const band of bands) {
      const madeUp: Artist = { ...artists[0], slug: 'made-up', name: 'Made Up', bands: [band], band, genreId: 'made-up-genre', siteTunings: [] };
      const members = artists.filter((artist) => artist.bands.includes(band));
      expect(scoreRule(madeUp, Infinity)).toEqual([]);
      for (const limit of limits) {
        expect(slugs(getSimilarArtists(madeUp, limit)), `${band}, ${limit}`).toEqual(slugs(members).slice(0, limit));
      }
    }
  });
});
