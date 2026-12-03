import { describe, expect, it } from 'vitest';
import { instruments } from '../../src/lib/data/instruments';
import {
  findTuning,
  FRETTED_INSTRUMENTS,
  fretboard,
  fretPositions,
  MAX_FRET,
  NO_FRET_POSITIONS,
  openStrings,
  tunerPagePath,
} from '../../src/lib/notes/fretboard';
import { allNotes, noteFromName, noteFromString, type Note } from '../../src/lib/notes/pitch';

const note = (name: string): Note => noteFromName(name)!;
const positions = (name: string, instrumentId: string, tuningId: string) =>
  fretPositions(note(name), findTuning(instrumentId, tuningId).tuning).map(({ string, fret }) => [string, fret]);
const openList = (name: string) =>
  openStrings(note(name)).map(({ instrument, tuning, string }) => `${instrument.id}/${tuning.id}/${string}`);

describe('fret positions', () => {
  it('finds every position of E4 on a guitar in standard tuning up to fret 15', () => {
    // String 1 (E4) open, string 2 (B3) fret 5, string 3 (G3) fret 9, string 4 (D3) fret 14; A2 would need fret 19.
    expect(positions('E4', 'guitar', 'standard')).toEqual([
      [1, 0],
      [2, 5],
      [3, 9],
      [4, 14],
    ]);
  });

  it('finds an open string as fret 0', () => {
    expect(positions('E2', 'guitar', 'standard')).toEqual([[6, 0]]);
    expect(positions('A2', 'guitar', 'standard')).toEqual([
      [5, 0],
      [6, 5],
    ]);
    expect(positions('D2', 'guitar', 'dropD')).toEqual([[6, 0]]);
    expect(positions('A4', 'ukulele', 'standard')).toEqual([
      [1, 0],
      [2, 5],
      [3, 9],
      [4, 2],
    ]);
  });

  it('stops at fret 15 and does not go below the open string', () => {
    expect(MAX_FRET).toBe(15);
    expect(positions('G4', 'guitar', 'standard')).toEqual([
      [1, 3],
      [2, 8],
      [3, 12],
    ]);
    expect(positions('D#2', 'guitar', 'standard')).toEqual([]);
    expect(positions('E4', 'bass', 'standard')).toEqual([]);
    expect(positions('A2', 'bass', 'standard')).toEqual([
      [1, 2],
      [2, 7],
      [3, 12],
    ]);
    expect(fretPositions(note('E4'), findTuning('guitar', 'standard').tuning, 9).map((p) => p.fret)).toEqual([0, 5, 9]);
  });

  it('does not assume that strings descend in pitch (re-entrant ukulele)', () => {
    // Standard ukulele: A4 E4 C4 G4, string 4 is the high G.
    expect(positions('G4', 'ukulele', 'standard')).toEqual([
      [2, 3],
      [3, 7],
      [4, 0],
    ]);
    expect(positions('C4', 'ukulele', 'standard')).toEqual([[3, 0]]);
    expect(positions('E2', 'ukulele', 'standard')).toEqual([]);
  });

  it('reports the open note of each string', () => {
    const [first] = fretPositions(note('B3'), findTuning('guitar', 'standard').tuning);
    expect(first).toMatchObject({ string: 2, fret: 0 });
    expect(first.open.name).toBe('B3');
  });

  it('covers every fretted tuning and leaves out the banjo and the violin', () => {
    for (const instrument of instruments) {
      const fretted = (FRETTED_INSTRUMENTS as readonly string[]).includes(instrument.id);
      expect(fretted !== instrument.id in NO_FRET_POSITIONS, `classify ${instrument.id}`).toBe(true);
    }
    const listed = fretboard(note('A4')).map(({ instrument, tuning }) => `${instrument.id}/${tuning.id}`);
    expect(listed).toContain('guitar/standard');
    expect(listed).toContain('bass5/tenor');
    expect(listed).toContain('mandolin/standard');
    expect(listed.some((id) => id.startsWith('banjo/') || id.startsWith('violin/'))).toBe(false);
    const expectedCount = instruments
      .filter((i) => (FRETTED_INSTRUMENTS as readonly string[]).includes(i.id))
      .reduce((sum, i) => sum + i.tunings.length, 0);
    expect(listed).toHaveLength(expectedCount);
  });

  it('agrees with a brute-force search on every note and fretted tuning', () => {
    for (const n of allNotes()) {
      for (const { tuning, positions: found } of fretboard(n)) {
        const expected: [number, number][] = [];
        tuning.strings.forEach((string, index) => {
          for (let fret = 0; fret <= 15; fret++) {
            if (noteFromString(string).midi + fret === n.midi) expected.push([index + 1, fret]);
          }
        });
        expect(found.map((p) => [p.string, p.fret])).toEqual(expected);
      }
    }
  });
});

describe('open strings', () => {
  it('lists every open string of any instrument that is exactly the note, banjo and violin included', () => {
    expect(openList('E2')).toEqual(['guitar/standard/6', 'guitar/openE/6', 'guitar/openA/6']);
    expect(openList('C4')).toEqual(['ukulele/standard/3', 'ukulele/lowG/3', 'banjo/doubleC/2', 'banjo/sawmill/2']);
    expect(openList('A4')).toEqual([
      'ukulele/standard/1',
      'ukulele/lowG/1',
      'ukulele/dTuning/4',
      'violin/standard/2',
      'mandolin/standard/2',
    ]);
    expect(openList('G4')).toEqual([
      'ukulele/standard/4',
      'banjo/openG/5',
      'banjo/doubleC/5',
      'banjo/sawmill/5',
    ]);
    // Same octave only: E1 (bass) is not E2.
    expect(openList('E1')).toEqual(['bass/standard/4', 'bass5/standard/4', 'bass5/tenor/5']);
    expect(openList('C#0')).toEqual([]);
  });

  it('finds every open string of every tuning exactly once', () => {
    const total = instruments.reduce((sum, i) => sum + i.tunings.reduce((s, t) => s + t.strings.length, 0), 0);
    const found = allNotes().reduce((sum, n) => sum + openStrings(n).length, 0);
    expect(found).toBe(total);
  });

  it('links to the tuning’s tuner page', () => {
    const { instrument, tuning } = findTuning('bass5', 'standard');
    expect(tunerPagePath(instrument, tuning)).toBe('/tools/tuner/bass-5-string/standard');
    expect(() => findTuning('guitar', 'nope')).toThrow();
  });
});
