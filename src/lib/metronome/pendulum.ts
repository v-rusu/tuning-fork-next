// The pendulum's angle at any time, from the beat position. Pure.
//
// The click sounds when the arm reaches the end of its swing: beat 0 (the
// first click, as start is pressed) at the starting end on the left, beat 1
// at the right end, beat 2 back on the left. Between two beats the arm moves
// like a pendulum, a half cosine: fastest through the centre (half way
// between two clicks) and slowing into the end where the next click lands.
//
// A wind-up metronome ticks elsewhere: its escapement gives the pendulum a
// kick, with the tick, as the arm passes a fixed angle on its way out, about
// 14 degrees of a 45-degree swing (Goldsztein et al., "Coupled metronomes on
// a moving platform with Coulomb friction", arXiv:2201.06161), so about a
// tenth of a beat after the centre. Here the click is at the end of the
// swing instead, because a fixed point where the arm turns is the easiest
// place to see the next beat coming.
//
// The caller computes the beat position from the audio clock on every
// animation frame, with the same `BeatScheduler` the clicks come from, so
// the arm cannot drift from the sound.

/** The swing to each side of the centre, in degrees. */
export const SWING_DEGREES = 30;

export type Side = 'left' | 'right';

/** The end the arm is at on beat `index`: even beats left (the starting side), odd beats right. */
export function sideOfBeat(index: number): Side {
  return Math.abs(Math.round(index)) % 2 === 0 ? 'left' : 'right';
}

/**
 * Where the arm is at beat position `position`, as a fraction of the swing:
 * -1 at the left end, 0 at the centre, +1 at the right end. Before beat 0 the
 * arm waits at the starting (left) end.
 */
export function armFraction(position: number): number {
  if (!(position > 0)) return -1;
  return -Math.cos(Math.PI * position);
}

/** The arm's angle in degrees (negative to the left) at beat position `position`. */
export function armAngle(position: number, amplitude = SWING_DEGREES): number {
  return amplitude * armFraction(position);
}

/** The beat the arm is heading for: the next click. */
export function nextBeat(position: number): number {
  return position < 0 ? 0 : Math.floor(position) + 1;
}

/** The end the arm is heading for, where the next click lands. */
export function headingSide(position: number): Side {
  return sideOfBeat(nextBeat(position));
}

/** The beat whose click was the latest at `position`, or null before the first. */
export function currentBeat(position: number): number | null {
  return position < 0 ? null : Math.floor(position);
}
