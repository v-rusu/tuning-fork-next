/**
 * The bands and songs as the site loads them (`src/lib/data/bands.ts`). These
 * tests check rules, not today's contents: adding a band file, or a band to
 * a song entry, needs no edit here. The catalogue itself is tested on the
 * fixtures (`./fixtures.ts`).
 */
import { describe, expect, it } from 'vitest';
import { getAllArtists } from '../../src/lib/data/artists';
import { getAllBands, getAllSongs, getBandByName, getBandBySlug, getSongBySlug, getSongOfEntry } from '../../src/lib/data/bands';
import { bandCounts, bandPageParts, guitaristsCase } from '../../src/lib/songs/band';
import { bandTunings } from '../../src/lib/songs/tunings';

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

  it("a band page lists every song of the band and every part of each, once; its lead counts the band's songs", () => {
    for (const band of getAllBands()) {
      const tunings = bandTunings(band);
      const parts = bandPageParts(tunings);
      expect(new Set(parts).size, band.name).toBe(parts.length);
      expect(new Set(parts), band.name).toEqual(new Set(band.songs.flatMap((song) => song.parts)));
      expect(bandCounts(tunings).songs, band.name).toBe(band.songs.length);
    }
  });

  it("the guitarists sentence of a band page names only what each guitarist's file has, and all that every one has", () => {
    for (const band of getAllBands()) {
      const chosen = guitaristsCase(band.artists);
      const namesStrings = chosen === 'stringsAndSetup' || chosen === 'strings';
      const namesSetup = chosen === 'stringsAndSetup' || chosen === 'setup';
      for (const artist of band.artists) {
        if (namesStrings) expect(artist.strings.length, `${band.name}: ${artist.file} strings`).toBeGreaterThan(0);
        if (namesSetup) expect(artist.text.setup.length, `${band.name}: ${artist.file} setup`).toBeGreaterThan(0);
      }
      expect(namesStrings, `${band.name}: strings`).toBe(band.artists.every((artist) => artist.strings.length > 0));
      expect(namesSetup, `${band.name}: setup`).toBe(band.artists.every((artist) => artist.text.setup.length > 0));
    }
  });

  it('every band and song is found by its slug', () => {
    for (const band of getAllBands()) expect(getBandBySlug(band.slug)).toBe(band);
    for (const song of getAllSongs()) expect(getSongBySlug(song.slug)).toBe(song);
  });
});
