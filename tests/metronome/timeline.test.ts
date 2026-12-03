import { describe, expect, it } from 'vitest';
import { TempoTimeline, secondsPerBeat } from '../../src/lib/metronome/timeline';

const TEN_MINUTES = 600;
const TEMPOS = [30, 60, 120, 208, 250];

/**
 * The exact error, in seconds, of `value` against the ideal time
 * `anchorTime + (n - anchorBeat) * 60 / bpm`, computed with integers: a double
 * times 2^64 is an integer for every value used here, so nothing is rounded.
 */
function exactError(value: number, anchorTime: number, anchorBeat: number, bpm: number, n: number): number {
  const SCALE = 2 ** 64;
  const toInt = (x: number) => {
    const scaled = x * SCALE;
    if (!Number.isInteger(scaled)) throw new Error(`not exact: ${x}`);
    return BigInt(scaled);
  };
  const big = BigInt(SCALE);
  const B = BigInt(bpm);
  // value - anchorTime - (n - anchorBeat) * 60 / bpm, times 2^64 * bpm
  const numerator = toInt(value) * B - toInt(anchorTime) * B - (BigInt(n) * big - toInt(anchorBeat)) * 60n;
  return Number(numerator) / (SCALE * bpm);
}

/** One unit in the last place of `x`. */
const ulp = (x: number) => 2 ** (Math.floor(Math.log2(Math.abs(x))) - 52);

describe('beat times', () => {
  it.each(TEMPOS)('stay on the ideal grid for ten minutes at %i BPM', (bpm) => {
    const start = 0.0537109375; // 55/1024 s: a start time like the audio clock gives, exactly representable
    const timeline = new TempoTimeline(start, bpm);
    const beats = Math.floor((TEN_MINUTES * bpm) / 60);
    let maxError = 0;
    let maxFirstMinute = 0;
    let maxLastMinute = 0;
    for (let n = 0; n <= beats; n++) {
      const time = timeline.timeOf(n);
      const error = Math.abs(exactError(time, start, 0, bpm, n));
      maxError = Math.max(maxError, error);
      if (time - start < 60) maxFirstMinute = Math.max(maxFirstMinute, error);
      if (time - start > TEN_MINUTES - 60) maxLastMinute = Math.max(maxLastMinute, error);
      // Correctly rounded to within one unit in the last place: nothing accumulates.
      expect(error).toBeLessThanOrEqual(ulp(time));
    }
    expect(timeline.timeOf(beats) - start).toBeGreaterThan(TEN_MINUTES - secondsPerBeat(bpm) - 1e-9);
    expect(maxError).toBeLessThan(1e-4); // a tenth of a millisecond: the acceptance bound
    expect(maxError).toBeLessThan(1e-12); // in fact, rounding only
    // The last minute is no worse than the first beyond the size of the numbers themselves.
    expect(maxLastMinute).toBeLessThanOrEqual(Math.max(maxFirstMinute, ulp(start + TEN_MINUTES)));
  });

  it('stay exact after tempo changes, counted from the last change', () => {
    const timeline = new TempoTimeline(1.5, 96);
    timeline.setTempo(4.3172, 97);
    timeline.setTempo(9.0001, 133);
    timeline.setTempo(12.75, 120);
    const anchor = timeline.history.at(-1)!;
    const first = Math.floor(anchor.beat) + 1;
    for (let n = first; n < first + 1200; n++) {
      const time = timeline.timeOf(n);
      expect(Math.abs(exactError(time, anchor.time, anchor.beat, 120, n))).toBeLessThanOrEqual(2 * ulp(time));
    }
  });

  it('agree with positions both ways', () => {
    const timeline = new TempoTimeline(0.2, 72);
    timeline.setTempo(5.55, 150);
    for (const n of [0, 1, 2.5, 6, 6.66, 7, 30, 31.25]) {
      expect(timeline.positionAt(timeline.timeOf(n))).toBeCloseTo(n, 9);
    }
    expect(timeline.positionAt(0.2)).toBe(0);
    expect(timeline.positionAt(0.2 - 60 / 72)).toBeCloseTo(-1, 12);
  });
});

describe('tempo change while running', () => {
  it('keeps the phase at the moment of the change', () => {
    const timeline = new TempoTimeline(0, 60);
    const at = 10.3; // 30 % into beat 10
    const before = timeline.positionAt(at);
    const first = timeline.setTempo(at, 120);
    expect(first).toBe(11);
    expect(timeline.positionAt(at)).toBeCloseTo(before, 12);
    expect(timeline.positionAt(at - 1e-6)).toBeCloseTo(before, 5);
    expect(timeline.positionAt(at + 1e-6)).toBeCloseTo(before, 5);
    // Beats up to the change keep their times; the rest of beat 10 runs at the new tempo.
    expect(timeline.timeOf(10)).toBeCloseTo(10, 12);
    expect(timeline.timeOf(11)).toBeCloseTo(at + 0.7 * 0.5, 12);
    expect(timeline.timeOf(12)).toBeCloseTo(at + 0.7 * 0.5 + 0.5, 12);
  });

  it('treats a change exactly on a beat as starting after it', () => {
    const timeline = new TempoTimeline(0, 120);
    expect(timeline.setTempo(2, 60)).toBe(5); // beat 4 is at 2 s and keeps its time
    expect(timeline.timeOf(4)).toBeCloseTo(2, 12);
    expect(timeline.timeOf(5)).toBeCloseTo(3, 12);
  });

  it('replaces the latest change when two fall in the same tick of the clock', () => {
    const timeline = new TempoTimeline(0, 100);
    timeline.setTempo(3, 110);
    timeline.setTempo(3, 140);
    expect(timeline.history).toHaveLength(2);
    expect(timeline.bpm).toBe(140);
    expect(timeline.positionAt(3)).toBeCloseTo(5, 12);
    expect(timeline.timeOf(6)).toBeCloseTo(3 + 60 / 140, 12);
  });

  it('rejects a tempo that is not a positive number', () => {
    expect(() => new TempoTimeline(0, 0)).toThrow(RangeError);
    expect(() => new TempoTimeline(0, 120).setTempo(1, Number.NaN)).toThrow(RangeError);
  });

  it('forgets old segments without moving the beats', () => {
    const timeline = new TempoTimeline(0, 60);
    timeline.setTempo(2.5, 90);
    timeline.setTempo(7.25, 200);
    const later = [20, 21, 40].map((n) => timeline.timeOf(n));
    timeline.prune(8);
    expect(timeline.history).toHaveLength(1);
    expect([20, 21, 40].map((n) => timeline.timeOf(n))).toEqual(later);
  });
});
