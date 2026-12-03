import { describe, expect, it } from 'vitest';
import {
  ANALYSIS_INTERVAL_MS,
  createPitchTracker,
  HOLD_MS,
  isOctaveJump,
} from '../../src/lib/tuner/pitch-tracker';
import type { PitchDetection } from '../../src/lib/tuner/pitch-detector';

const pitch = (frequency: number): PitchDetection => ({ frequency, clarity: 0.95 });

/** Feeds one detection per analysis interval; returns the shown frequencies (null: nothing). */
function replay(sequence: (number | null)[]): (number | null)[] {
  const tracker = createPitchTracker();
  return sequence.map((f, i) => tracker.update(f === null ? null : pitch(f), i * ANALYSIS_INTERVAL_MS)?.frequency ?? null);
}

describe('pitch tracker', () => {
  it('updates at least ten times a second', () => {
    expect(1000 / ANALYSIS_INTERVAL_MS).toBeGreaterThanOrEqual(10);
    expect(HOLD_MS).toBeGreaterThanOrEqual(2 * ANALYSIS_INTERVAL_MS);
  });

  it('recognises octave jumps', () => {
    expect(isOctaveJump(41.2, 82.4)).toBe(true);
    expect(isOctaveJump(82.4, 41.3)).toBe(true);
    expect(isOctaveJump(41.2, 164.8)).toBe(true);
    expect(isOctaveJump(41.2, 41.5)).toBe(false);
    expect(isOctaveJump(41.2, 61.7)).toBe(false); // a fifth above the octave below
    expect(isOctaveJump(110, 146.8)).toBe(false);
  });

  it('never shows a single analysis an octave off a held note', () => {
    const shown = replay([41.2, 41.21, 82.4, 41.19, 41.2, 20.6, 41.2, 123.6, 41.2]);
    expect(shown).toEqual([41.2, 41.21, 41.21, 41.19, 41.2, 41.2, 41.2, 123.6, 41.2]);
    // 123.6 Hz is a twelfth, not an octave: a different note, shown at once.
  });

  it('shows a real change of octave once the next analysis confirms it', () => {
    expect(replay([110, 110, 220, 220.5, 220])).toEqual([110, 110, 110, 220.5, 220]);
  });

  it('shows a change to another note at once', () => {
    expect(replay([110, 110, 146.8, 146.8])).toEqual([110, 110, 146.8, 146.8]);
  });

  it('keeps the last pitch for HOLD_MS without a detection, then clears', () => {
    const holdAnalyses = Math.floor(HOLD_MS / ANALYSIS_INTERVAL_MS);
    const sequence = [196, ...Array(holdAnalyses + 2).fill(null)];
    const shown = replay(sequence);
    expect(shown.slice(0, holdAnalyses + 1).every((f) => f === 196)).toBe(true);
    expect(shown.at(-1)).toBeNull();
  });

  it('after the hold, any pitch is shown at once, an octave away or not', () => {
    const holdAnalyses = Math.floor(HOLD_MS / ANALYSIS_INTERVAL_MS);
    const shown = replay([110, ...Array(holdAnalyses + 1).fill(null), 220]);
    expect(shown.at(-1)).toBe(220);
  });

  it('starts empty and resets', () => {
    const tracker = createPitchTracker();
    expect(tracker.update(null, 0)).toBeNull();
    expect(tracker.update(pitch(440), 50)?.frequency).toBe(440);
    tracker.reset();
    expect(tracker.update(null, 100)).toBeNull();
    expect(tracker.update(pitch(880), 150)?.frequency).toBe(880);
  });
});
