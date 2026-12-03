// What the tuner shows from one analysis to the next. Pure: the caller
// passes the detection and the time, so the tests can replay a sequence.
//
// - An octave jump (the same note one or more octaves away from the pitch
//   on screen) is shown only when the next analysis confirms it. A genuine
//   change of string waits one analysis; a single analysis that lands on the
//   wrong octave never reaches the screen.
// - When the detector finds no pitch (silence, noise, the end of a decay),
//   the last pitch stays for HOLD_MS, then the display clears.

import type { PitchDetection } from './pitch-detector';

/** Time between analyses in `useTuner`: 20 per second. */
export const ANALYSIS_INTERVAL_MS = 50;
/** How long a pitch stays on screen after the last analysis that found it. */
export const HOLD_MS = 300;

export interface PitchTracker {
  /** Feeds one analysis (null: no pitch) made at time `now` (ms); returns the pitch to show. */
  update(detection: PitchDetection | null, now: number): PitchDetection | null;
  reset(): void;
}

/** Semitones from `a` to `b`. */
function semitones(a: number, b: number): number {
  return 12 * Math.log2(b / a);
}

/** True if `b` is within a semitone of a whole number of octaves (not zero) away from `a`. */
export function isOctaveJump(a: number, b: number): boolean {
  const s = semitones(a, b);
  const octaves = Math.round(s / 12);
  return octaves !== 0 && Math.abs(s - 12 * octaves) < 1;
}

export function createPitchTracker(): PitchTracker {
  let shown: PitchDetection | null = null;
  let shownAt = -Infinity;
  let pending: PitchDetection | null = null;

  return {
    update(detection, now) {
      if (!detection) {
        pending = null;
        if (shown && now - shownAt > HOLD_MS) shown = null;
        return shown;
      }
      if (shown && now - shownAt <= HOLD_MS && isOctaveJump(shown.frequency, detection.frequency)) {
        const confirmed = pending !== null && Math.abs(semitones(pending.frequency, detection.frequency)) < 0.5;
        if (!confirmed) {
          pending = detection;
          return shown;
        }
      }
      pending = null;
      shown = detection;
      shownAt = now;
      return shown;
    },
    reset() {
      shown = null;
      shownAt = -Infinity;
      pending = null;
    },
  };
}
