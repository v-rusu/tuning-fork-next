// Tap tempo. Pure: the caller passes the tap times in milliseconds.
//
// The tempo is the mean of the last TAP_INTERVALS intervals between taps.
// A tap that comes more than TAP_RESET_MS after the previous one starts a new
// series, so a tap after a pause is not averaged with the old taps. The limit
// is longer than the slowest beat (2 s at 30 BPM).

import { MAX_BPM, MIN_BPM } from './scale';

/** A gap longer than this starts a new series of taps. */
export const TAP_RESET_MS = 2500;
/** How many of the latest intervals are averaged. */
export const TAP_INTERVALS = 4;

/** The taps to keep after a tap at `time` (ms): the current series, at most TAP_INTERVALS + 1 taps. */
export function addTap(taps: readonly number[], time: number): number[] {
  const previous = taps[taps.length - 1];
  if (previous === undefined || time - previous > TAP_RESET_MS || time <= previous) return [time];
  return [...taps, time].slice(-(TAP_INTERVALS + 1));
}

/** The tempo the taps give, in whole BPM within the metronome's range, or null with fewer than two taps. */
export function tempoFromTaps(taps: readonly number[]): number | null {
  if (taps.length < 2) return null;
  const recent = taps.slice(-(TAP_INTERVALS + 1));
  const meanInterval = (recent[recent.length - 1] - recent[0]) / (recent.length - 1);
  if (!(meanInterval > 0)) return null;
  const bpm = Math.round(60000 / meanInterval);
  return Math.min(MAX_BPM, Math.max(MIN_BPM, bpm));
}
