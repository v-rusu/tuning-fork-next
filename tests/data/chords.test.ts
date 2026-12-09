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

/**
 * The starting fret's number on a chart that starts above the nut, at each
 * size: it stays at least 3 units of the viewBox clear of a barre or a dot on
 * the first string in the first row, and inside the drawing. The number is
 * drawn with `text-anchor="end"`, so its right edge is its `x`; its width is
 * estimated at 0.65 em a digit (Inter's digits measure about 0.62 em in
 * Chromium), from its `font-size` attribute, which is what applies as long as
 * no Tailwind text-size class overrides it.
 */
describe('the starting fret number', () => {
  const MIN_GAP = 3;
  const DIGIT_EM = 0.65;
  // A barre over every string at the first row, and a dot on the first string there: G minor at fret 3.
  const position = { frets: [3, 5, 5, 3, 3, 3], fingers: [1, 3, 4, 1, 1, 1], baseFret: 3, barres: [[3, 0, 5]] as [number, number, number][] };
  const startingFrets = [...new Set(libraries.flatMap(({ chords }) => chords.flatMap((chord) => chord.positions.map((p) => p.baseFret))))].filter((fret) => fret > 1);

  const render = (baseFret: number, size: 'sm' | 'md' | 'lg') =>
    renderToStaticMarkup(createElement(ChordDiagram, { label: 'Gm', ariaLabel: 'Gm', position: { ...position, baseFret, barres: [[baseFret, 0, 5]], frets: position.frets.map((fret) => fret - 3 + baseFret) }, size }));
  const numberOf = (svg: string) => {
    const match = svg.match(/<text x="([^"]+)" y="[^"]+" text-anchor="end" class="([^"]*)" font-size="([^"]+)">(\d+)<\/text>/);
    if (!match) throw new Error('no starting fret number in the chart');
    return { right: Number(match[1]), className: match[2], fontSize: Number(match[3]), text: match[4] };
  };

  for (const size of ['sm', 'md', 'lg'] as const) {
    it(`${size}: at least ${MIN_GAP} units between the number and a barre or dot on the first string`, () => {
      const svg = render(3, size);
      const number = numberOf(svg);
      const barreLeft = Math.min(...[...svg.matchAll(/<rect x="([^"]+)" y="[^"]+" width="[^"]+" height="[^"]+" rx="[^"]+"/g)].map((m) => Number(m[1])));
      const dotLeft = Math.min(...[...svg.matchAll(/<circle cx="([^"]+)" cy="[^"]+" r="([^"]+)"/g)].map((m) => Number(m[1]) - Number(m[2])));
      expect(Math.min(barreLeft, dotLeft) - number.right).toBeGreaterThanOrEqual(MIN_GAP);
    });

    it(`${size}: the number of every starting fret the charts use is drawn inside the chart, at the size its attribute gives`, () => {
      expect(startingFrets.length).toBeGreaterThan(0);
      for (const fret of startingFrets) {
        const number = numberOf(render(fret, size));
        expect(number.text).toBe(String(fret));
        expect(number.className.split(' ').filter((name) => /^text-(xs|sm|base|lg|\d?xl)$/.test(name)), 'a class that sets the font size').toEqual([]);
        expect(number.right - number.text.length * DIGIT_EM * number.fontSize, `left edge of ${fret}`).toBeGreaterThanOrEqual(0);
      }
    });
  }
});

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
