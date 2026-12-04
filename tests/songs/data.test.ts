/**
 * The bands and songs as the site loads them (`src/lib/data/bands.ts`). These
 * tests check rules, not today's contents: adding a band file, or a band to
 * a song entry, needs no edit here. The catalogue itself is tested on the
 * fixtures (`./fixtures.ts`).
 */
import { describe, expect, it } from 'vitest';
import { getAllArtists } from '../../src/lib/data/artists';
import { getAllBands, getAllSongs, getBandByName, getBandBySlug, getSongBySlug, getSongOfEntry } from '../../src/lib/data/bands';

describe('the published bands and songs', () => {
  it("every part of every published song carries that song's band and title", () => {
    for (const song of getAllSongs()) {
      for (const part of song.parts) {
        expect([part.song.band, part.song.title], `${song.slug}: ${part.artist.file}`).toEqual([song.band, song.title]);
      }
    }
  });

  it('every entry whose band has a band file is a part of the song it gives, which its band lists', () => {
    for (const artist of getAllArtists()) {
      artist.songs.forEach((entry, index) => {
        const song = getSongOfEntry(entry);
        const band = entry.band === undefined ? undefined : getBandByName(entry.band);
        expect(song === undefined, `${artist.file} songs[${index}]`).toBe(band === undefined);
        if (!song || !band) return;
        expect(song.parts.some((part) => part.artist === artist && part.song === entry), `${artist.file} songs[${index}]`).toBe(true);
        expect(band.songs).toContain(song);
        expect(band.artists).toContain(artist);
      });
    }
  });

  it('every band and song is found by its slug', () => {
    for (const band of getAllBands()) expect(getBandBySlug(band.slug)).toBe(band);
    for (const song of getAllSongs()) expect(getSongBySlug(song.slug)).toBe(song);
  });
});
