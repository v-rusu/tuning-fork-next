import { describe, expect, it } from 'vitest';
import {
  bpmAtWeight,
  clampBpm,
  MAX_BPM,
  METRONOME_SCALE,
  MIN_BPM,
  nextScaleTempo,
  spreadLabels,
  tempoAtWeight,
  tempoName,
  TEMPO_NAMES,
  weightPosition,
} from '../../src/lib/metronome/scale';
import {
  armAngle,
  armFraction,
  currentBeat,
  headingSide,
  nextBeat,
  sideOfBeat,
  SWING_DEGREES,
} from '../../src/lib/metronome/pendulum';
import { BeatScheduler } from '../../src/lib/metronome/scheduler';
import { beep, bell, woodClick } from '../../src/lib/metronome/sounds';

describe('mechanical metronome scale', () => {
  it('has the 39 printed tempos, 40 to 208, in the printed steps', () => {
    expect(METRONOME_SCALE).toHaveLength(39);
    expect(METRONOME_SCALE[0]).toBe(40);
    expect(METRONOME_SCALE.at(-1)).toBe(208);
    const stepAt = (value: number) => METRONOME_SCALE[METRONOME_SCALE.indexOf(value) + 1] - value;
    expect([40, 58, 60, 69, 72, 116, 120, 138, 144, 200].map(stepAt)).toEqual([2, 2, 3, 3, 4, 4, 6, 6, 8, 8]);
    expect(METRONOME_SCALE).toEqual(expect.arrayContaining([63, 66, 76, 126, 132, 152, 184, 192]));
  });

  it('names tempos by the ranges printed beside the scale', () => {
    expect(TEMPO_NAMES.map((n) => n.name)).toEqual([
      'Largo', 'Larghetto', 'Adagio', 'Andante', 'Moderato', 'Allegro', 'Presto', 'Prestissimo',
    ]);
    expect(tempoName(39)).toBeUndefined();
    expect(tempoName(40)?.name).toBe('Largo');
    expect(tempoName(59)?.name).toBe('Largo');
    expect(tempoName(60)?.name).toBe('Larghetto');
    expect(tempoName(120)?.name).toBe('Allegro');
    expect(tempoName(199)?.name).toBe('Presto');
    expect(tempoName(208)?.name).toBe('Prestissimo');
    expect(tempoName(209)).toBeUndefined();
    // Every tempo of the scale has exactly one name.
    for (let bpm = 40; bpm <= 208; bpm++) expect(tempoName(bpm)).toBeDefined();
  });

  it('steps to the next printed tempo, and past the scale to the ends of the range', () => {
    expect(nextScaleTempo(120, 1)).toBe(126);
    expect(nextScaleTempo(121, 1)).toBe(126);
    expect(nextScaleTempo(120, -1)).toBe(116);
    expect(nextScaleTempo(35, 1)).toBe(40);
    expect(nextScaleTempo(35, -1)).toBe(MIN_BPM);
    expect(nextScaleTempo(208, 1)).toBe(MAX_BPM);
  });

  it('keeps the tempo whole and within 30 to 250', () => {
    expect(clampBpm(12)).toBe(30);
    expect(clampBpm(300)).toBe(250);
    expect(clampBpm(119.6)).toBe(120);
    expect(clampBpm(Number.NaN)).toBe(120);
  });
});

describe('weight on the arm', () => {
  it('maps weight to tempo and back for every tempo', () => {
    for (let bpm = MIN_BPM; bpm <= MAX_BPM; bpm++) {
      expect(bpmAtWeight(weightPosition(bpm))).toBe(bpm);
      expect(tempoAtWeight(weightPosition(bpm))).toBeCloseTo(bpm, 9);
    }
    for (let i = 0; i <= 1000; i++) {
      const position = i / 1000;
      expect(weightPosition(tempoAtWeight(position))).toBeCloseTo(position, 12);
    }
  });

  it('is slower higher up the arm, with the ends of the range at the ends of the travel', () => {
    expect(weightPosition(MAX_BPM)).toBe(0);
    expect(weightPosition(MIN_BPM)).toBeCloseTo(1, 12);
    expect(bpmAtWeight(0)).toBe(250);
    expect(bpmAtWeight(1)).toBe(30);
    expect(bpmAtWeight(-0.2)).toBe(250);
    expect(bpmAtWeight(1.3)).toBe(30);
    for (let bpm = MIN_BPM; bpm < MAX_BPM; bpm++) expect(weightPosition(bpm + 1)).toBeLessThan(weightPosition(bpm));
  });

  it('spaces the printed tempos almost evenly, as on a metronome', () => {
    const gaps = METRONOME_SCALE.slice(1).map((value, i) => weightPosition(METRONOME_SCALE[i]) - weightPosition(value));
    expect(Math.max(...gaps) / Math.min(...gaps)).toBeLessThan(1.7);
  });

  it('spreads overlapping labels apart within bounds', () => {
    const placed = spreadLabels([10, 12, 13, 40, 99], 8, 0, 100);
    for (let i = 1; i < placed.length; i++) expect(placed[i] - placed[i - 1]).toBeGreaterThanOrEqual(8 - 1e-6);
    expect(placed[0]).toBeGreaterThanOrEqual(0);
    expect(placed.at(-1)).toBeLessThanOrEqual(100);
    expect(placed[3]).toBe(40); // a label with room stays where it belongs
  });
});

describe('pendulum', () => {
  it('is at an end point on every beat, alternating sides, starting on the left', () => {
    for (let n = 0; n <= 2000; n++) {
      const expected = n % 2 === 0 ? -SWING_DEGREES : SWING_DEGREES;
      expect(Math.abs(armAngle(n) - expected)).toBeLessThan(1e-9);
      expect(sideOfBeat(n)).toBe(n % 2 === 0 ? 'left' : 'right');
    }
  });

  it('is at the centre half way between two beats, and moves like a pendulum', () => {
    for (let n = 0; n < 2000; n++) expect(Math.abs(armAngle(n + 0.5))).toBeLessThan(1e-9);
    expect(armFraction(0.25)).toBeCloseTo(-Math.SQRT1_2, 12);
    expect(armFraction(1.25)).toBeCloseTo(Math.SQRT1_2, 12); // a quarter of the way back from the right end
  });

  it('waits at the starting side before the first click', () => {
    expect(armFraction(-0.3)).toBe(-1);
    expect(armFraction(0)).toBe(-1);
    expect(nextBeat(-0.3)).toBe(0);
    expect(headingSide(-0.3)).toBe('left');
    expect(currentBeat(-0.3)).toBeNull();
  });

  it('heads for the end where the next click lands', () => {
    expect(headingSide(0)).toBe('right');
    expect(headingSide(0.99)).toBe('right');
    expect(headingSide(1)).toBe('left');
    expect(nextBeat(6.5)).toBe(7);
    expect(currentBeat(6.5)).toBe(6);
  });

  it('is at an end point at the scheduled click times and at the centre midway, through tempo changes', () => {
    const scheduler = new BeatScheduler({ startTime: 0.1, bpm: 120, beatsPerBar: 4, accents: true });
    scheduler.setTempo(3.33, 77);
    scheduler.setTempo(8.01, 208);
    for (const beat of scheduler.take(30)) {
      expect(Math.abs(Math.abs(armFraction(scheduler.positionAt(beat.time))) - 1)).toBeLessThan(1e-9);
      const after = scheduler.timeline.timeOf(beat.index + 1);
      const midway = (beat.time + after) / 2;
      // Midway in time is the centre when the tempo is constant across the beat.
      const segmentChange = scheduler.timeline.history.some((s) => s.time > beat.time && s.time < after);
      if (!segmentChange) expect(Math.abs(armFraction(scheduler.positionAt(midway)))).toBeLessThan(1e-9);
    }
  });
});

describe('sounds', () => {
  it.each([44100, 48000])('are short, soft-edged and cannot clip together at %i Hz', (rate) => {
    const wood = woodClick(rate);
    const tone = beep(rate);
    const ring = bell(rate);
    expect(wood.length).toBe(Math.round(0.06 * rate));
    expect(tone.length).toBe(Math.round(0.06 * rate));
    expect(ring.length).toBe(Math.round(1.2 * rate));
    const peak = (s: Float32Array) => s.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    expect(peak(wood) + peak(ring)).toBeLessThan(1);
    expect(peak(tone) + peak(ring)).toBeLessThan(1);
    for (const s of [wood, tone, ring]) {
      expect(Math.abs(s[0])).toBeLessThan(0.01);
      expect(Math.abs(s[s.length - 1])).toBeLessThan(1e-6);
    }
    expect(woodClick(rate)).toEqual(wood); // the same every time
  });
});
