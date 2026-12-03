// When each beat falls, as a piecewise-linear map between beat positions and
// times. Pure: no browser API; times are seconds on whatever clock the caller
// uses (the hook passes the Web Audio clock, `AudioContext.currentTime`).
//
// - Beat n's time is computed from the anchor of the tempo segment it belongs
//   to and n itself, `time + (n - beat) * 60 / bpm`, never by adding a beat
//   duration to the previous beat, so rounding errors cannot accumulate: over
//   ten minutes the error against the ideal grid stays at the size of one
//   floating-point rounding (about 1e-13 s).
// - A tempo change at time t keeps the phase: the beat position at t is the
//   same before and after the change (the pendulum does not jump), and the
//   rest of the beat in progress runs at the new tempo. Beats up to t keep
//   their times; the first whole beat after t is the first one that moves.

/** A stretch of constant tempo: beat position `beat` falls at time `time`, then `bpm` beats per minute follow. */
export interface TempoSegment {
  readonly time: number;
  readonly beat: number;
  readonly bpm: number;
}

/** Seconds per beat at `bpm`. */
export const secondsPerBeat = (bpm: number): number => 60 / bpm;

export class TempoTimeline {
  private segments: TempoSegment[];

  /** Beat 0 at `startTime`, then `bpm`. */
  constructor(startTime: number, bpm: number) {
    assertTempo(bpm);
    this.segments = [{ time: startTime, beat: 0, bpm }];
  }

  /** The tempo now in force (the latest change). */
  get bpm(): number {
    return this.last().bpm;
  }

  /** A copy of the segments, oldest first (for tests and diagnostics). */
  get history(): TempoSegment[] {
    return this.segments.slice();
  }

  /** The beat position at time `t`: 3.25 is a quarter of the way from beat 3 to beat 4. Negative before beat 0. */
  positionAt(t: number): number {
    const segment = this.segmentAtTime(t);
    return segment.beat + ((t - segment.time) * segment.bpm) / 60;
  }

  /** The time of beat position `n` (a whole beat or a fraction of one). */
  timeOf(n: number): number {
    const segment = this.segmentAtBeat(n);
    return segment.time + ((n - segment.beat) * 60) / segment.bpm;
  }

  /** The first whole beat strictly after time `t`. */
  firstBeatAfter(t: number): number {
    return Math.floor(this.positionAt(t)) + 1;
  }

  /**
   * Changes the tempo at time `at`, keeping the phase there. Returns the first
   * whole beat whose time changes (every beat before it keeps its time).
   * A change at or before the latest anchor (two changes within one tick of
   * the clock) replaces the latest tempo from that anchor on.
   */
  setTempo(at: number, bpm: number): number {
    assertTempo(bpm);
    const last = this.last();
    if (at <= last.time) {
      this.segments[this.segments.length - 1] = { ...last, bpm };
      return Math.floor(last.beat) + 1;
    }
    const beat = this.positionAt(at);
    this.segments.push({ time: at, beat, bpm });
    return Math.floor(beat) + 1;
  }

  /** Forgets segments that ended before time `t` (the one in force at `t` is kept). */
  prune(t: number): void {
    let keepFrom = 0;
    for (let i = 1; i < this.segments.length; i++) {
      if (this.segments[i].time <= t) keepFrom = i;
    }
    if (keepFrom > 0) this.segments = this.segments.slice(keepFrom);
  }

  private last(): TempoSegment {
    return this.segments[this.segments.length - 1];
  }

  private segmentAtTime(t: number): TempoSegment {
    for (let i = this.segments.length - 1; i > 0; i--) {
      if (this.segments[i].time <= t) return this.segments[i];
    }
    return this.segments[0];
  }

  private segmentAtBeat(n: number): TempoSegment {
    for (let i = this.segments.length - 1; i > 0; i--) {
      if (this.segments[i].beat <= n) return this.segments[i];
    }
    return this.segments[0];
  }
}

function assertTempo(bpm: number): void {
  if (!(bpm > 0) || !Number.isFinite(bpm)) throw new RangeError(`metronome: tempo must be a positive number, got ${bpm}`);
}
