import { describe, expect, it } from 'vitest';
import { BarLayout, clampBeatsPerBar, isAccented } from '../../src/lib/metronome/bar';
import { addTap, TAP_RESET_MS, tempoFromTaps } from '../../src/lib/metronome/tap';

describe('bars and accents', () => {
  it('counts every number of beats from 1 to 12', () => {
    for (let beats = 1; beats <= 12; beats++) {
      const bars = new BarLayout(beats);
      const pattern = Array.from({ length: beats * 3 }, (_, n) => bars.beatInBar(n));
      const bar = Array.from({ length: beats }, (_, i) => i);
      expect(pattern).toEqual([...bar, ...bar, ...bar]);
      expect(bars.beatsPerBarAt(5)).toBe(beats);
    }
  });

  it('accents the first beat of the bar only, unless accents are off or the bar has one beat', () => {
    expect(isAccented(0, 4, true)).toBe(true);
    expect(isAccented(1, 4, true)).toBe(false);
    expect(isAccented(0, 4, false)).toBe(false);
    expect(isAccented(0, 1, true)).toBe(false);
    expect(isAccented(0, 12, true)).toBe(true);
    expect(isAccented(11, 12, true)).toBe(false);
  });

  it('keeps the number of beats within 1 to 12', () => {
    expect(clampBeatsPerBar(0)).toBe(1);
    expect(clampBeatsPerBar(13)).toBe(12);
    expect(clampBeatsPerBar(3.4)).toBe(3);
    expect(clampBeatsPerBar(Number.NaN)).toBe(4);
  });

  it('starts the new bar on the beat a change takes effect, and forgets old layouts', () => {
    const bars = new BarLayout(4);
    bars.set(6, 3);
    expect([4, 5, 6, 7, 8, 9].map((n) => bars.beatInBar(n))).toEqual([0, 1, 0, 1, 2, 0]);
    bars.set(10, 5);
    bars.set(8, 2); // a later change made before beat 10 sounded replaces it
    expect([7, 8, 9, 10, 11].map((n) => bars.beatInBar(n))).toEqual([1, 0, 1, 0, 1]);
    bars.prune(9);
    expect(bars.beatInBar(9)).toBe(1);
    expect(bars.beatsPerBarAt(9)).toBe(2);
  });
});

describe('tap tempo', () => {
  const series = (start: number, interval: number, count: number) =>
    Array.from({ length: count }, (_, i) => start + i * interval);
  const tapAll = (times: number[]) => times.reduce<number[]>((taps, time) => addTap(taps, time), []);

  it('needs two taps', () => {
    expect(tempoFromTaps([])).toBeNull();
    expect(tempoFromTaps(tapAll([1000]))).toBeNull();
    expect(tempoFromTaps(tapAll([1000, 1500]))).toBe(120);
  });

  it('averages the last four intervals', () => {
    expect(tempoFromTaps(tapAll(series(0, 500, 5)))).toBe(120);
    // Slow at first, then steady at 100 BPM: only the last four intervals count.
    expect(tempoFromTaps(tapAll([0, 900, 1800, ...series(2400, 600, 5)]))).toBe(100);
    // Uneven taps around 90 BPM (667 ms).
    expect(tempoFromTaps(tapAll([0, 650, 1340, 1990, 2668]))).toBe(90);
  });

  it('starts again after a long pause', () => {
    const taps = tapAll([...series(0, 500, 4), 1500 + TAP_RESET_MS + 1]);
    expect(taps).toHaveLength(1);
    expect(tempoFromTaps(taps)).toBeNull();
    expect(tempoFromTaps(addTap(taps, taps[0] + 750))).toBe(80);
    // A gap up to the limit still counts: 2.4 s is 25 BPM, held at the 30 BPM floor.
    expect(tempoFromTaps(tapAll([0, 2400]))).toBe(30);
  });

  it('keeps the result within 30 to 250 BPM and ignores taps out of order', () => {
    expect(tempoFromTaps(tapAll(series(0, 150, 5)))).toBe(250); // 400 BPM
    expect(addTap([1000], 1000)).toEqual([1000]);
    expect(addTap([1000], 900)).toEqual([900]);
  });
});
