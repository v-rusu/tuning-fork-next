/**
 * The published bands' slugs, from the real band files. A band name that is
 * not plain ASCII needs its slug written in `artistSlugOverrides` (the rule is
 * tested on the fixtures in `catalogue.test.ts`); the names of today's bands
 * are plain ASCII, so their slugs are the ones the rule makes, as before.
 */
import { describe, expect, it } from 'vitest';
import { getBandByName } from '../../src/lib/data/bands';
import { artistSlugOverrides, generateArtistSlug } from '../../src/lib/data/artistSlugs';

const PUBLISHED: [string, string][] = [
  ['Nirvana', 'nirvana'],
  ['Sonic Youth', 'sonic-youth'],
  ['Soundgarden', 'soundgarden'],
];

describe('the published bands', () => {
  it.each(PUBLISHED)('%s keeps the slug its name makes, with none written for it', (name, slug) => {
    const band = getBandByName(name);
    expect(band, name).toBeDefined();
    expect(Object.hasOwn(artistSlugOverrides, name)).toBe(false);
    expect(generateArtistSlug(name)).toBe(slug);
    expect(band!.slug).toBe(slug);
    expect(band!.file).toBe(`src/data/bands/${slug}.json`);
    expect(band!.songs.length).toBeGreaterThan(0);
    for (const song of band!.songs) {
      expect(song.bandSlug, song.title).toBe(slug);
      expect(song.slug.startsWith(`${slug}-`), song.slug).toBe(true);
    }
  });
});
