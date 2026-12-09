/**
 * Every chord chart fits its diagram. `ChordDiagram` draws a fixed number of
 * fret rows from the position's `baseFret` and puts a fretted note or a barre
 * at fret `f` in row `f - baseFret + 1`, so a position whose rows fall outside
 * 1 to that number draws dots below the last fret line or above the first.
 * The number of rows is read from the component's own drawing (its fret
 * lines, less one), so the check follows the component if it changes.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ChordDiagram } from '../../src/components/chords/ChordDiagram';
import { guitarChords, ukuleleChords, type Chord } from '../../src/lib/data/chords';

/** The strings of each instrument's charts, as the chord pages pass them (`instrumentConfig`). */
const libraries: { instrument: string; chords: Chord[]; stringCount: number }[] = [
  { instrument: 'guitar', chords: guitarChords, stringCount: 6 },
  { instrument: 'ukulele', chords: ukuleleChords, stringCount: 4 },
];

/** The fret rows `ChordDiagram` draws: its horizontal lines (the frets, the top one included), less one. */
function diagramRows(chord: Chord, stringCount: number, size: 'sm' | 'md' | 'lg'): number {
  const svg = renderToStaticMarkup(
    createElement(ChordDiagram, { label: chord.name, ariaLabel: chord.name, position: chord.positions[0], stringCount, size }),
  );
  const lines = [...svg.matchAll(/<line x1="([^"]+)" y1="([^"]+)" x2="([^"]+)" y2="([^"]+)"/g)];
  const fretLines = lines.filter(([, , y1, , y2]) => y1 === y2);
  return fretLines.length - 1;
}

describe('chord charts', () => {
  for (const { instrument, chords, stringCount } of libraries) {
    // The overview grid draws the charts small, the chord's own page large; both must have the same rows.
    const sizes = (['sm', 'lg'] as const).map((size) => diagramRows(chords[0], stringCount, size));
    const rows = sizes[0];

    it(`${instrument}: the diagram draws the same number of fret rows at every size`, () => {
      expect(rows).toBeGreaterThan(0);
      expect(sizes).toEqual([rows, rows]);
    });

    for (const chord of chords) {
      chord.positions.forEach((position, index) => {
        const name = `${instrument} ${chord.slug} position ${index + 1}`;

        it(`${name}: one fret and one finger per string`, () => {
          expect(position.frets).toHaveLength(stringCount);
          expect(position.fingers).toHaveLength(stringCount);
        });

        it(`${name}: every fretted note and barre is in a row of the diagram`, () => {
          const rowOf = (fret: number) => fret - position.baseFret + 1;
          position.frets.forEach((fret, string) => {
            if (fret <= 0) return;
            expect(rowOf(fret), `string index ${string}, fret ${fret}, baseFret ${position.baseFret}`).toBeGreaterThanOrEqual(1);
            expect(rowOf(fret), `string index ${string}, fret ${fret}, baseFret ${position.baseFret}`).toBeLessThanOrEqual(rows);
          });
          for (const [fret] of position.barres ?? []) {
            expect(rowOf(fret), `barre at fret ${fret}, baseFret ${position.baseFret}`).toBeGreaterThanOrEqual(1);
            expect(rowOf(fret), `barre at fret ${fret}, baseFret ${position.baseFret}`).toBeLessThanOrEqual(rows);
          }
        });

        it(`${name}: an open string has no finger`, () => {
          position.frets.forEach((fret, string) => {
            if (fret === 0) expect(position.fingers[string], `string index ${string}`).toBe(0);
          });
        });
      });
    }
  }
});
