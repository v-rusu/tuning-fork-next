// Tempo range, the scale of a mechanical metronome, the Italian tempo names,
// and where the weight sits on the arm for a tempo. Pure.
//
// Scale: the numbers printed on Maelzel-type metronomes, 40 to 208: by 2 to
// 60, by 3 to 72, by 4 to 120, by 6 to 144, by 8 to 208 (Wikipedia,
// "Metronome": https://en.wikipedia.org/wiki/Metronome).
// Names: the guide ranges Wittner prints in the instructions of its Taktell
// metronomes ("Richtwerte", "Indications of beats according to tempo":
// Largo 40-60, Larghetto 60-66, Adagio 66-76, Andante 76-108, Moderato
// 108-120, Allegro 120-168, Presto 168-200, Prestissimo 200-208; Wittner
// GmbH, Taktell Piccolo Serie 830 leaflet). Other references give other
// ranges: they are a convention, not definitions.
//
// Weight: up the arm is slower, as on the real thing. The position is
// proportional to the logarithm of the tempo, so each millimetre is the same
// percentage of tempo, and the printed steps (about 4 % apart everywhere on
// the scale) come out almost evenly spaced, as they are on a metronome.

export const MIN_BPM = 30;
export const MAX_BPM = 250;
export const DEFAULT_BPM = 120;

/** A whole tempo within 30-250 BPM. */
export function clampBpm(bpm: number): number {
  if (!Number.isFinite(bpm)) return DEFAULT_BPM;
  return Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(bpm)));
}

function steps(from: number, to: number, step: number): number[] {
  const values: number[] = [];
  for (let value = from; value <= to; value += step) values.push(value);
  return values;
}

/** The 39 tempos printed on a mechanical metronome, 40 to 208. */
export const METRONOME_SCALE: readonly number[] = [
  ...steps(40, 58, 2),
  ...steps(60, 69, 3),
  ...steps(72, 116, 4),
  ...steps(120, 138, 6),
  ...steps(144, 208, 8),
];

export interface TempoName {
  name: string;
  from: number;
  to: number;
}

/** Italian tempo names with the ranges printed beside a metronome's scale (Wittner); the same in every language. */
export const TEMPO_NAMES: readonly TempoName[] = [
  { name: 'Largo', from: 40, to: 60 },
  { name: 'Larghetto', from: 60, to: 66 },
  { name: 'Adagio', from: 66, to: 76 },
  { name: 'Andante', from: 76, to: 108 },
  { name: 'Moderato', from: 108, to: 120 },
  { name: 'Allegro', from: 120, to: 168 },
  { name: 'Presto', from: 168, to: 200 },
  { name: 'Prestissimo', from: 200, to: 208 },
];

/**
 * The name whose range holds `bpm`, or undefined outside 40-208. Neighbouring
 * ranges share their limit (Largo 40-60, Larghetto 60-66); the limit goes to
 * the faster name, except 208, the top of the scale.
 */
export function tempoName(bpm: number): TempoName | undefined {
  return TEMPO_NAMES.find(
    (range, i) => bpm >= range.from && (bpm < range.to || (i === TEMPO_NAMES.length - 1 && bpm === range.to)),
  );
}

/** The printed tempo above (`+1`) or below (`-1`) `bpm`; past the ends of the scale, to the end of the range. */
export function nextScaleTempo(bpm: number, direction: 1 | -1): number {
  if (direction > 0) return METRONOME_SCALE.find((value) => value > bpm) ?? MAX_BPM;
  return [...METRONOME_SCALE].reverse().find((value) => value < bpm) ?? MIN_BPM;
}

const RANGE_LOG = Math.log(MAX_BPM / MIN_BPM);

/** Where the weight sits for `bpm`: 0 at the bottom of its travel (250 BPM), 1 at the top (30 BPM). */
export function weightPosition(bpm: number): number {
  const clamped = Math.min(MAX_BPM, Math.max(MIN_BPM, bpm));
  return Math.log(MAX_BPM / clamped) / RANGE_LOG;
}

/** The tempo (not rounded) for a weight at `position` (0 bottom, 1 top), clamped to the travel. */
export function tempoAtWeight(position: number): number {
  const clamped = Math.min(1, Math.max(0, position));
  return MAX_BPM * Math.exp(-clamped * RANGE_LOG);
}

/** The whole tempo for a weight at `position`. */
export function bpmAtWeight(position: number): number {
  return clampBpm(tempoAtWeight(position));
}

/**
 * Vertical positions for labels that would overlap: each label wants to sit
 * at its `ideal` coordinate (sorted ascending); labels closer than `gap` are
 * pushed apart as little as possible, within `min`..`max`.
 */
export function spreadLabels(ideal: readonly number[], gap: number, min: number, max: number): number[] {
  const n = ideal.length;
  const fit = (y: number, i: number) => Math.min(max - (n - 1 - i) * gap, Math.max(min + i * gap, y));
  const placed = ideal.map(fit);
  for (let pass = 0; pass < 200; pass++) {
    let moved = false;
    for (let i = 1; i < n; i++) {
      const overlap = gap - (placed[i] - placed[i - 1]);
      if (overlap > 1e-6) {
        placed[i - 1] -= overlap / 2;
        placed[i] += overlap / 2;
        moved = true;
      }
    }
    for (let i = 0; i < n; i++) placed[i] = fit(placed[i], i);
    if (!moved) break;
  }
  return placed;
}
