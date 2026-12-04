/**
 * What the band pages and the band index show (`src/lib/songs/band.ts`), on
 * the fixtures of `./fixtures.ts`. Test Band's songs there:
 *   Song One    First Player Drop D, First Player Standard (live), Second Player Drop D
 *   Song Two    First Player Standard
 *   Song Three  Second Player CGDGCD
 * so its tunings, most songs first, are Standard (Song One, Song Two), Drop D
 * (Song One) and CGDGCD (Song Three).
 */
import { describe, expect, it } from 'vitest';
import type { TuningRef } from '../../src/lib/data/artistModel';
import type { SongPart } from '../../src/lib/songs/catalogue';
import { bandCounts, bandIndex, bandPageParts, bandPageSongs, guitaristsWithoutSetup, pairKey, rowArtists } from '../../src/lib/songs/band';
import { pageSources } from '../../src/lib/songs/sources';
import { bandTunings } from '../../src/lib/songs/tunings';
import { catalogueOf } from './fixtures';

const name = (ref: TuningRef) => (ref.kind === 'site' ? ref.tuning.id : ref.label);
const where = (part: SongPart) => `${part.artist.slug} ${part.artist.songs.indexOf(part.song)}`;

/** Each block's tuning and rows: the title and the guitarists the row names, or null. */
const rows = (tunings: ReturnType<typeof bandTunings>) =>
  tunings.map((tuning) => [
    name(tuning.ref),
    tuning.songs.map((entry) => [entry.song.title, rowArtists(entry)?.map((artist) => artist.name) ?? null]),
  ]);

describe('the band page', () => {
  it('the lead counts the songs (each once, however many rows) and the tunings of the list', () => {
    const { catalogue } = catalogueOf();
    const tunings = bandTunings(catalogue.bandBySlug('test-band')!);
    expect(bandCounts(tunings)).toEqual({ songs: 3, tunings: 3 });
    // Song One has two rows; the count of songs is still that of the band.
    expect(tunings.flatMap((tuning) => tuning.songs).length).toBe(4);
    expect(bandCounts(tunings).songs).toBe(catalogue.bandBySlug('test-band')!.songs.length);
  });

  it('a row names the guitarists only when the parts in its tuning are not all of the song', () => {
    const { catalogue } = catalogueOf();
    expect(rows(bandTunings(catalogue.bandBySlug('test-band')!))).toEqual([
      ['standard', [['Song One', ['First Player']], ['Song Two', null]]],
      ['dropD', [['Song One', ['First Player', 'Second Player']]]],
      ['CGDGCD', [['Song Three', null]]],
    ]);
  });

  it('a song that two guitarists played in different tunings stands under both, each time with the right name', () => {
    const { catalogue } = catalogueOf((files) => {
      delete files.first.songs[2].band; // the live part of Song One leaves the song
      files.second.songs[1].tuning = 'standard'; // Second Player's part of Song One is now in Standard
    });
    expect(rows(bandTunings(catalogue.bandBySlug('test-band')!))).toEqual([
      ['standard', [['Song One', ['Second Player']], ['Song Two', null]]],
      ['dropD', [['Song One', ['First Player']]]],
      ['CGDGCD', [['Song Three', null]]],
    ]);
  });

  it('two parts of one guitarist in a tuning that is not all of the song name the guitarist once', () => {
    const { catalogue } = catalogueOf((files) => {
      files.first.songs.push({ title: 'Song Three', tuning: 'dropD', band: 'Test Band', sources: ['mag'] });
      files.first.songs.push({ title: 'Song Three', tuning: 'dropD', band: 'Test Band', sources: ['tab'] });
    });
    const dropD = bandTunings(catalogue.bandBySlug('test-band')!).find((tuning) => name(tuning.ref) === 'dropD')!;
    const songThree = dropD.songs.find((entry) => entry.song.title === 'Song Three')!;
    expect(songThree.parts.map(where)).toEqual(['first-player 5', 'first-player 6']);
    expect(rowArtists(songThree)?.map((artist) => artist.name)).toEqual(['First Player']);
  });

  it('the parts in the order the page shows them, each once, so the Sources list numbers them in that order', () => {
    const { catalogue } = catalogueOf();
    const band = catalogue.bandBySlug('test-band')!;
    const parts = bandPageParts(bandTunings(band));
    expect(parts.map(where)).toEqual(['first-player 2', 'first-player 1', 'first-player 0', 'second-player 1', 'second-player 0']);
    expect(new Set(parts).size).toBe(band.songs.flatMap((song) => song.parts).length);
    // Standard's rows cite First Player's `mag` first, so it is number 1.
    expect(pageSources(parts).sources[0].title).toBe('First Player: mag');
  });

  it('the songs of the page, each once, in the order of their first row', () => {
    const { catalogue } = catalogueOf();
    const songs = bandPageSongs(bandTunings(catalogue.bandBySlug('test-band')!));
    expect(songs.map((song) => song.title)).toEqual(['Song One', 'Song Two', 'Song Three']);
  });

  it('a guitarist without strings and without setup is reported; strings or setup alone is enough', () => {
    const none = catalogueOf();
    expect(guitaristsWithoutSetup(none.catalogue.bandBySlug('test-band')!).map((artist) => artist.name)).toEqual([
      'First Player',
      'Second Player',
    ]);
    const some = catalogueOf((files) => {
      files.first.strings = [{ brand: 'A brand', gauges: [0.01, 0.046], range: true, sources: ['mag'] }];
      files.second.text.setup = [{ en: 'Setup.', es: 'Setup (es).', de: 'Setup (de).', fr: 'Setup (fr).', sources: ['int'] }];
    });
    expect(guitaristsWithoutSetup(some.catalogue.bandBySlug('test-band')!)).toEqual([]);
  });
});

describe('the key of a text with two numbers', () => {
  const keys = new Set(['lead.one.one', 'lead.one.other', 'lead.other.one', 'lead.other.other']);
  const has = (key: string) => keys.has(key);

  it('both forms when the file has them', () => {
    expect(pairKey('lead', 'one', 'one', has)).toBe('lead.one.one');
    expect(pairKey('lead', 'one', 'other', has)).toBe('lead.one.other');
    expect(pairKey('lead', 'other', 'one', has)).toBe('lead.other.one');
  });

  it('a form the file does not have falls back to other, the second number first', () => {
    // es and fr have a `many` form (a million), which the file leaves to `other`.
    expect(pairKey('lead', 'many', 'one', has)).toBe('lead.other.one');
    expect(pairKey('lead', 'one', 'many', has)).toBe('lead.one.other');
    expect(pairKey('lead', 'many', 'many', has)).toBe('lead.other.other');
    expect(pairKey('lead', 'one', 'one', () => false)).toBe('lead.other.other');
  });
});

describe('the band index', () => {
  it('every band by name in English collation, with the counts of its page', () => {
    const { catalogue } = catalogueOf((files) => (files.bands['src/data/bands/other-band.json'] = { name: 'Other Band' }));
    const index = bandIndex([...catalogue.bands].reverse());
    expect(index.map((entry) => [entry.band.name, entry.counts])).toEqual([
      ['Other Band', { songs: 1, tunings: 1 }],
      ['Test Band', { songs: 3, tunings: 3 }],
    ]);
  });
});
