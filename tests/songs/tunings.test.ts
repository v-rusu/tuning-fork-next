import { describe, expect, it } from 'vitest';
import type { TuningRef } from '../../src/lib/data/artistModel';
import type { SongPart } from '../../src/lib/songs/catalogue';
import { bandTunings, songTunings } from '../../src/lib/songs/tunings';
import { catalogueOf, CGDGCD } from './fixtures';

const name = (ref: TuningRef) => (ref.kind === 'site' ? ref.tuning.id : ref.label);
const where = (part: SongPart) => `${part.artist.slug} ${part.artist.songs.indexOf(part.song)}`;

describe('the tunings of a song', () => {
  it('each distinct tuning with its parts, in the order of the first part in each', () => {
    const { catalogue } = catalogueOf();
    const tunings = songTunings(catalogue.songBySlug('test-band-song-one')!);
    expect(tunings.map((tuning) => [name(tuning.ref), tuning.parts.map(where)])).toEqual([
      ['dropD', ['first-player 0', 'second-player 1']],
      ['standard', ['first-player 2']],
    ]);
  });

  it('two parts with one described tuning, from two files, are in one tuning', () => {
    const { catalogue } = catalogueOf((files) =>
      files.first.songs.push({ title: 'Song Three', tuning: CGDGCD(), band: 'Test Band', sources: ['tab'] }),
    );
    const tunings = songTunings(catalogue.songBySlug('test-band-song-three')!);
    expect(tunings.map((tuning) => [name(tuning.ref), tuning.parts.map(where)])).toEqual([['CGDGCD', ['first-player 5', 'second-player 0']]]);
  });
});

describe('the tunings of a band', () => {
  const summary = (tunings: ReturnType<typeof bandTunings>) =>
    tunings.map((tuning) => [name(tuning.ref), tuning.songs.map((entry) => [entry.song.title, entry.parts.map(where), entry.allParts])]);

  it('most songs first; a tie in the order of first appearance; a song in two tunings is under both, not with all its parts', () => {
    const { catalogue } = catalogueOf();
    // Songs by title: Song One (Drop D, Standard, Drop D), Song Three (CGDGCD), Song Two (Standard).
    expect(summary(bandTunings(catalogue.bandBySlug('test-band')!))).toEqual([
      ['standard', [['Song One', ['first-player 2'], false], ['Song Two', ['first-player 1'], true]]],
      ['dropD', [['Song One', ['first-player 0', 'second-player 1'], false]]],
      ['CGDGCD', [['Song Three', ['second-player 0'], true]]],
    ]);
  });

  it('the tie follows the first appearance, not the name of the tuning: with CGDGCD in the first song it comes before Drop D', () => {
    const { catalogue } = catalogueOf((files) => (files.second.songs[0].title = 'A Song Three'));
    expect(bandTunings(catalogue.bandBySlug('test-band')!).map((tuning) => name(tuning.ref))).toEqual(['standard', 'CGDGCD', 'dropD']);
  });

  it('the order is a count of songs, not of parts', () => {
    // Drop D gets three parts of one song; Standard keeps two songs.
    const { catalogue } = catalogueOf((files) =>
      files.first.songs.push({ title: 'Song One', tuning: 'dropD', band: 'Test Band', sources: ['tab'] }),
    );
    const tunings = bandTunings(catalogue.bandBySlug('test-band')!);
    expect(tunings.map((tuning) => [name(tuning.ref), tuning.songs.length])).toEqual([
      ['standard', 2],
      ['dropD', 1],
      ['CGDGCD', 1],
    ]);
    expect(tunings[1].songs[0].parts.map(where)).toEqual(['first-player 0', 'first-player 5', 'second-player 1']);
  });
});
