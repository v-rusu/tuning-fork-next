import { describe, expect, it } from 'vitest';
import { gearName } from '../../src/lib/data/artistModel';
import { loadArtistFiles } from '../../src/lib/data/artistValidation';
import { bandGear, bandGearEntries, bandPageParts } from '../../src/lib/songs/band';
import { pageSources } from '../../src/lib/songs/sources';
import { bandTunings } from '../../src/lib/songs/tunings';
import { context } from '../artists/fixtures';
import {
  catalogueOf,
  FIRST,
  giveFirstGear,
  giveSecondGear,
  INTERVIEW,
  OTHER_MAG,
  PEDAL,
  RIG,
  TAB,
  type Fixture,
} from './fixtures';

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

  it('without gear (the song pages) there are no gear numbers', () => {
    const { catalogue } = catalogueOf();
    expect(pageSources(catalogue.songBySlug('test-band-song-one')!.parts).gearCites.size).toBe(0);
  });

  it('a part citing an id that is not a source of its own file throws, naming the file and the song', () => {
    const { catalogue, first } = catalogueOf();
    first.songs[0].sources = ['tab', 'int']; // `int` is an id of Second Player's file only
    expect(() => pageSources(catalogue.songBySlug('test-band-song-one')!.parts)).toThrow(
      `${FIRST}: song "Song One" cites "int", which is not a source of this file`,
    );
  });
});

/**
 * Test Band's page: the rows cite INTERVIEW, TAB and OTHER_MAG, numbered 1, 2
 * and 3 (`band.test.ts`); the gear is in the table of `./fixtures.ts`.
 */
describe('the sources of a band page with gear', () => {
  const both = (files: Fixture) => {
    giveFirstGear(files);
    giveSecondGear(files);
  };
  /** The rows' parts and the gear entries of Test Band's page, in page order, after `change`. */
  const pageOf = (change: (files: Fixture) => void) => {
    const { catalogue, first, second } = catalogueOf(change);
    const band = catalogue.bandBySlug('test-band')!;
    return { parts: bandPageParts(bandTunings(band)), gear: bandGearEntries(bandGear(band.artists)), first, second };
  };

  it('the rows are numbered first, exactly as without gear', () => {
    const { parts, gear } = pageOf(both);
    const rows = pageSources(parts);
    const page = pageSources(parts, gear);
    expect(rows.sources.map((source) => source.url)).toEqual([INTERVIEW, TAB, OTHER_MAG]);
    expect(page.sources.slice(0, rows.sources.length)).toEqual(rows.sources);
    for (const part of parts) expect(page.cites.get(part)).toEqual(rows.cites.get(part));
  });

  it('then the gear, in page order: a URL a row cited keeps its number, a new URL gets the next one', () => {
    const { parts, gear } = pageOf(both);
    const { sources, gearCites } = pageSources(parts, gear);
    expect(gear.map((entry) => [gearName(entry.gear), gearCites.get(entry)])).toEqual([
      ['Fender Jaguar', [1, 2]], // mag (INTERVIEW) and tab (TAB): the rows' numbers
      ['Gibson SG', [1, 4]], // rig: no row cites RIG, and this is its first citation on the page
      ['Vox AC30', [2]],
      ['Boss DS-1 Distortion', [4]], // gear[0] in the file, but after the guitars and the amp on the page
      ['Fender Jazzmaster', [3]],
      ['Electro-Harmonix Big Muff', [1, 5]],
    ]);
    expect(sources.map((source) => [source.number, source.url, source.title])).toEqual([
      [1, INTERVIEW, 'First Player: mag'],
      [2, TAB, 'First Player: tab'],
      [3, OTHER_MAG, 'Second Player: mag'],
      [4, RIG, 'First Player: rig'],
      [5, PEDAL, 'Second Player: pedal'],
    ]);
  });

  it('the same id in two files is two pages: each gear entry looks it up in its own file', () => {
    const { parts, gear, first, second } = pageOf(both);
    const { gearCites } = pageSources(parts, gear);
    const jaguar = gear.find((entry) => entry.gear === first.gear[1])!;
    const jazzmaster = gear.find((entry) => entry.gear === second.gear[1])!;
    expect([jaguar.gear.sources, jazzmaster.gear.sources]).toEqual([['mag', 'tab'], ['mag']]);
    expect(gearCites.get(jaguar)).toContain(1); // First Player's mag: INTERVIEW
    expect(gearCites.get(jazzmaster)).toEqual([3]); // Second Player's mag: OTHER_MAG
  });

  it("an entry's numbers are ascending, each once", () => {
    const { parts, gear, second } = pageOf(both);
    const bigMuff = gear.find((entry) => entry.gear === second.gear[0])!;
    // pedal (PEDAL, new: 5), then int and int2, both INTERVIEW (1).
    expect(bigMuff.gear.sources).toEqual(['pedal', 'int', 'int2']);
    expect(pageSources(parts, gear).gearCites.get(bigMuff)).toEqual([1, 5]);
  });

  it('with no gear given, the page is numbered as before', () => {
    const { parts, gear } = pageOf(() => {});
    expect(gear).toEqual([]);
    expect(pageSources(parts, gear)).toEqual(pageSources(parts));
  });

  it('a gear entry citing an id that is not a source of its own file throws, naming the file and the entry', () => {
    const { parts, gear, first } = pageOf(both);
    first.gear[2].sources = ['rig', 'pedal']; // `pedal` is an id of Second Player's file only
    expect(() => pageSources(parts, gear)).toThrow(`${FIRST}: gear[2] "Gibson SG" cites "pedal", which is not a source of this file`);
  });
});
