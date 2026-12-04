/**
 * What the song pages and the song index show (`src/lib/songs/page.ts`), on
 * the fixtures of `./fixtures.ts`. Test Band's songs there:
 *   Song One    First Player Drop D, First Player Standard (live), Second Player Drop D
 *   Song Two    First Player Standard
 *   Song Three  Second Player CGDGCD
 */
import { describe, expect, it } from 'vitest';
import type { TuningRef } from '../../src/lib/data/artistModel';
import type { SongPart } from '../../src/lib/songs/catalogue';
import { boxStrings, citedNumbers, partArtists, sameTuningSongs, songIndex, songLead } from '../../src/lib/songs/page';
import { pageSources } from '../../src/lib/songs/sources';
import { catalogueOf, CGDGCD } from './fixtures';

const name = (ref: TuningRef) => (ref.kind === 'site' ? ref.tuning.id : ref.label);
const where = (part: SongPart) => `${part.artist.slug} ${part.artist.songs.indexOf(part.song)}`;

describe('the lead of a song page', () => {
  it('one part: the onePart case, with that part and its tuning', () => {
    const { catalogue } = catalogueOf();
    const lead = songLead(catalogue.songBySlug('test-band-song-two')!);
    expect(lead.kind).toBe('onePart');
    if (lead.kind !== 'onePart') return;
    expect(where(lead.part)).toBe('first-player 1');
    expect(name(lead.tuning.ref)).toBe('standard');
  });

  it('a described tuning counts like a site tuning: one part in CGDGCD is the onePart case', () => {
    const { catalogue } = catalogueOf();
    const lead = songLead(catalogue.songBySlug('test-band-song-three')!);
    expect(lead.kind === 'onePart' && name(lead.tuning.ref)).toBe('CGDGCD');
  });

  it('several parts in one tuning: the oneTuning case, with each guitarist once, in the song order', () => {
    const { catalogue } = catalogueOf((files) =>
      files.first.songs.push({ title: 'Song Three', tuning: CGDGCD(), band: 'Test Band', sources: ['tab'] }),
    );
    const lead = songLead(catalogue.songBySlug('test-band-song-three')!);
    expect(lead.kind).toBe('oneTuning');
    if (lead.kind !== 'oneTuning') return;
    expect(name(lead.tuning.ref)).toBe('CGDGCD');
    expect(lead.tuning.parts.map(where)).toEqual(['first-player 5', 'second-player 0']);
    expect(lead.artists.map((artist) => artist.name)).toEqual(['First Player', 'Second Player']);
  });

  it('two parts of one guitarist in one tuning (studio and live) are the oneTuning case naming the guitarist once', () => {
    const { catalogue } = catalogueOf((files) =>
      files.first.songs.push({ title: 'Song Two', tuning: 'standard', band: 'Test Band', note: { en: 'Live', es: 'En directo', de: 'Live', fr: 'En concert' }, sources: ['mag'] }),
    );
    const lead = songLead(catalogue.songBySlug('test-band-song-two')!);
    expect(lead.kind).toBe('oneTuning');
    if (lead.kind !== 'oneTuning') return;
    expect(lead.tuning.parts.map(where)).toEqual(['first-player 1', 'first-player 5']);
    expect(lead.artists.map((artist) => artist.name)).toEqual(['First Player']);
  });

  it('parts in different tunings: the tunings case, each tuning once, in the order of its first part', () => {
    const { catalogue } = catalogueOf();
    const lead = songLead(catalogue.songBySlug('test-band-song-one')!);
    expect(lead.kind).toBe('tunings');
    if (lead.kind !== 'tunings') return;
    expect(lead.tunings.map((tuning) => [name(tuning.ref), tuning.parts.map(where)])).toEqual([
      ['dropD', ['first-player 0', 'second-player 1']],
      ['standard', ['first-player 2']],
    ]);
  });

  it('the guitarists of several parts, each once, in the order of their first part', () => {
    const { catalogue } = catalogueOf();
    const parts = catalogue.songBySlug('test-band-song-one')!.parts;
    expect(partArtists(parts).map((artist) => artist.name)).toEqual(['First Player', 'Second Player']);
    expect(partArtists([...parts].reverse()).map((artist) => artist.name)).toEqual(['Second Player', 'First Player']);
  });
});

describe('the source numbers of several parts', () => {
  it('every number any of them cites, ascending, each once', () => {
    const { catalogue } = catalogueOf();
    const parts = catalogue.songBySlug('test-band-song-one')!.parts;
    const { cites } = pageSources(parts);
    // The parts cite [1, 2], [2] and [2, 3] (tests/songs/sources.test.ts).
    expect(citedNumbers(cites, parts)).toEqual([1, 2, 3]);
    expect(citedNumbers(cites, [parts[2], parts[1]])).toEqual([2, 3]);
    expect(citedNumbers(cites, [])).toEqual([]);
  });

  it('a part the page does not list is an error, not an empty citation', () => {
    const { catalogue } = catalogueOf();
    const { cites } = pageSources(catalogue.songBySlug('test-band-song-one')!.parts);
    const other = catalogue.songBySlug('test-band-song-two')!.parts[0];
    expect(() => citedNumbers(cites, [other])).toThrow('is not a part of this page');
  });
});

describe("the band's other songs in each of the song's tunings", () => {
  const summary = (entries: ReturnType<typeof sameTuningSongs>) =>
    entries.map((entry) => [name(entry.tuning.ref), entry.songs.map((song) => song.title)]);

  it('for each tuning of the song, the other songs with a part in it; a tuning that no other song has is left out', () => {
    const { catalogue } = catalogueOf();
    const band = catalogue.bandBySlug('test-band')!;
    // Song One is in Drop D and Standard; only Song Two shares one (Standard).
    expect(summary(sameTuningSongs(catalogue.songBySlug('test-band-song-one')!, band))).toEqual([['standard', ['Song Two']]]);
    // Song Two's Standard is the tuning of one part of Song One, which counts.
    expect(summary(sameTuningSongs(catalogue.songBySlug('test-band-song-two')!, band))).toEqual([['standard', ['Song One']]]);
  });

  it('nothing to show is an empty list', () => {
    const { catalogue } = catalogueOf();
    expect(sameTuningSongs(catalogue.songBySlug('test-band-song-three')!, catalogue.bandBySlug('test-band')!)).toEqual([]);
  });

  it("the songs come in the band's order (by title), the song itself never, each once however many parts it has in the tuning", () => {
    const { catalogue } = catalogueOf((files) => {
      files.second.songs.push({ title: 'A Song', tuning: 'dropD', band: 'Test Band', sources: ['int'] });
      files.second.songs.push({ title: 'Zed Song', tuning: 'dropD', band: 'Test Band', sources: ['int'] });
      files.first.songs.push({ title: 'Zed Song', tuning: 'dropD', band: 'Test Band', sources: ['mag'] });
    });
    const band = catalogue.bandBySlug('test-band')!;
    expect(summary(sameTuningSongs(catalogue.songBySlug('test-band-song-one')!, band))).toEqual([
      ['dropD', ['A Song', 'Zed Song']],
      ['standard', ['Song Two']],
    ]);
    expect(summary(sameTuningSongs(catalogue.songBySlug('test-band-zed-song')!, band))).toEqual([['dropD', ['A Song', 'Song One']]]);
  });

  it('a described tuning matches by label and notes', () => {
    const { catalogue } = catalogueOf((files) => {
      files.first.songs.push({ title: 'Song Four', tuning: CGDGCD(), band: 'Test Band', sources: ['mag'] });
      files.first.songs.push({ title: 'Song Five', tuning: { label: 'CGDGCD', notes: ['C2', 'G2', 'D3', 'G3', 'C4', 'E4'] }, band: 'Test Band', sources: ['mag'] });
      files.first.tunings.push({ tuning: { label: 'CGDGCD', notes: ['C2', 'G2', 'D3', 'G3', 'C4', 'E4'] }, sources: ['mag'] });
    });
    const band = catalogue.bandBySlug('test-band')!;
    expect(summary(sameTuningSongs(catalogue.songBySlug('test-band-song-three')!, band))).toEqual([['CGDGCD', ['Song Four']]]);
  });

  it("a band that is not the song's is an error", () => {
    const { catalogue } = catalogueOf((files) => (files.bands['src/data/bands/other-band.json'] = { name: 'Other Band' }));
    expect(() => sameTuningSongs(catalogue.songBySlug('test-band-song-one')!, catalogue.bandBySlug('other-band')!)).toThrow(
      'is a song of Test Band, not of Other Band',
    );
  });
});

describe('the song index', () => {
  const withOtherBand = () =>
    catalogueOf((files) => {
      files.bands['src/data/bands/other-band.json'] = { name: 'Other Band' };
      files.first.songs[1].title = 'another song';
    });
  const summary = (index: ReturnType<typeof songIndex>) =>
    index.map((group) => [group.band.name, group.songs.map(({ song, tunings }) => [song.title, tunings.map(name)])]);

  it('bands by name, songs by title in English collation (lower case does not sort after upper case), each with its tunings in the song order', () => {
    const { catalogue } = withOtherBand();
    expect(summary(songIndex(catalogue.bands))).toEqual([
      ['Other Band', [['Other Song', ['dropD']]]],
      [
        'Test Band',
        [
          ['another song', ['standard']],
          ['Song One', ['dropD', 'standard']],
          ['Song Three', ['CGDGCD']],
        ],
      ],
    ]);
  });

  it('the order does not depend on the order of the bands or songs given', () => {
    const { catalogue } = withOtherBand();
    const shuffled = [...catalogue.bands].reverse().map((band) => ({ ...band, songs: [...band.songs].reverse() }));
    expect(summary(songIndex(shuffled))).toEqual(summary(songIndex(catalogue.bands)));
  });
});

describe('the strings of the tuner box', () => {
  it('a site tuning: from string 1 (the highest) to the lowest, with octaves, as the tuner numbers them', () => {
    const { catalogue } = catalogueOf();
    const ref = catalogue.songBySlug('test-band-song-one')!.parts[0].song.ref;
    expect(boxStrings(ref)).toEqual([
      { note: 'E', octave: '4' },
      { note: 'B', octave: '3' },
      { note: 'G', octave: '3' },
      { note: 'D', octave: '3' },
      { note: 'A', octave: '2' },
      { note: 'D', octave: '2' },
    ]);
  });

  it('a described tuning: its notes, written from the lowest string up, turned round', () => {
    expect(boxStrings({ kind: 'described', ...CGDGCD() })).toEqual([
      { note: 'D', octave: '4' },
      { note: 'C', octave: '4' },
      { note: 'G', octave: '3' },
      { note: 'D', octave: '3' },
      { note: 'G', octave: '2' },
      { note: 'C', octave: '2' },
    ]);
  });

  it('a note without an octave has none, and a sharp or flat stays with its letter', () => {
    expect(boxStrings({ kind: 'described', label: 'EbAbDbGbBbEb', notes: ['Eb', 'Ab', 'Db', 'Gb', 'Bb', 'Eb4'] })).toEqual([
      { note: 'Eb', octave: '4' },
      { note: 'Bb' },
      { note: 'Gb' },
      { note: 'Db' },
      { note: 'Ab' },
      { note: 'Eb' },
    ]);
    expect(boxStrings({ kind: 'described', label: 'X', notes: ['C#2', 'G#2', 'C#3', 'F#3', 'A#3', 'D#4'] })[5]).toEqual({ note: 'C#', octave: '2' });
  });

  it('a note that is not a note is an error', () => {
    expect(() => boxStrings({ kind: 'described', label: 'X', notes: ['H2', 'A2', 'D3', 'G3', 'B3', 'E4'] })).toThrow('"H2" in the tuning X is not a note');
  });
});
