import { describe, expect, it } from 'vitest';
import { loadArtistFiles } from '../../src/lib/data/artistValidation';
import { pageSources } from '../../src/lib/songs/sources';
import { context } from '../artists/fixtures';
import { catalogueOf, INTERVIEW, OTHER_MAG, TAB } from './fixtures';

describe('the sources of a page', () => {
  it('one entry per URL, numbered in order of first citation; each part cites its numbers ascending', () => {
    const { catalogue, first, second } = catalogueOf();
    const parts = catalogue.songBySlug('test-band-song-one')!.parts;
    const { sources, cites } = pageSources(parts);
    expect(sources.map((source) => [source.number, source.url, source.title])).toEqual([
      [1, TAB, 'First Player: tab'],
      [2, INTERVIEW, 'First Player: mag'],
      [3, OTHER_MAG, 'Second Player: mag'],
    ]);
    // First Player songs[0] cites tab, mag; songs[2] mag; Second Player songs[1] mag (OTHER_MAG), int (INTERVIEW).
    expect(parts.map((part) => cites.get(part))).toEqual([[1, 2], [2], [2, 3]]);
    expect(parts.map((part) => part.song)).toEqual([first.songs[0], first.songs[2], second.songs[1]]);
  });

  it("the same URL under two ids in two files is one entry with one number", () => {
    const { catalogue } = catalogueOf();
    const parts = catalogue.songBySlug('test-band-song-one')!.parts;
    const { sources, cites } = pageSources(parts);
    // First Player's `mag` and Second Player's `int` are INTERVIEW.
    expect(sources.filter((source) => source.url === INTERVIEW)).toHaveLength(1);
    expect(cites.get(parts[1])).toEqual([2]);
    expect(cites.get(parts[2])).toContain(2);
  });

  it('the same id for two URLs in two files is two entries', () => {
    const { catalogue } = catalogueOf();
    const parts = catalogue.songBySlug('test-band-song-one')!.parts;
    const { sources } = pageSources(parts);
    // Both files have a source `mag`: INTERVIEW in First Player's, OTHER_MAG in Second Player's.
    expect(sources.filter((source) => source.url === INTERVIEW || source.url === OTHER_MAG).map((source) => source.number)).toEqual([2, 3]);
  });

  it('the order of the parts given decides the numbers', () => {
    const { catalogue } = catalogueOf();
    const parts = [...catalogue.songBySlug('test-band-song-one')!.parts].reverse();
    const { sources, cites } = pageSources(parts);
    expect(sources.map((source) => [source.number, source.url, source.title])).toEqual([
      [1, OTHER_MAG, 'Second Player: mag'],
      [2, INTERVIEW, 'Second Player: int'],
      [3, TAB, 'First Player: tab'],
    ]);
    expect(parts.map((part) => cites.get(part))).toEqual([[1, 2], [2], [2, 3]]);
  });

  it('a part that cites two ids of one URL in its own file has that number once', () => {
    const file = {
      name: 'Test Player',
      bands: ['Test Band'],
      genre: 'classic_rock',
      checked: '2026-12-03',
      status: 'sourced',
      sources: [
        { id: 'a', url: INTERVIEW, title: 'Part one', publisher: 'A magazine', read: '2026-12-03' },
        { id: 'b', url: INTERVIEW, title: 'Part two', publisher: 'A magazine', read: '2026-12-03', language: 'de' },
      ],
      tunings: [{ tuning: 'dropD', sources: ['a'] }],
      songs: [{ title: 'Song', tuning: 'dropD', band: 'Test Band', sources: ['b', 'a'] }],
      strings: [],
      gear: [],
      text: { summary: { en: 'S.', es: 'S.', de: 'S.', fr: 'S.', sources: ['a'] }, setup: [] },
    };
    const [artist] = loadArtistFiles({ 'src/data/artists/test-player.json': file }, context);
    const part = { artist, song: artist.songs[0] };
    const { sources, cites } = pageSources([part]);
    expect(sources).toEqual([{ number: 1, url: INTERVIEW, title: 'Part two', publisher: 'A magazine', read: '2026-12-03', language: 'de' }]);
    expect(cites.get(part)).toEqual([1]);
  });
});
