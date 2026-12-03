// The beats to hand to the audio clock, in order, each exactly once. Pure:
// the hook asks for the beats due before "now plus the lookahead" on every
// tick and schedules a click for each on the Web Audio clock.
//
// A change (tempo, beats per bar, accents, sound) takes effect at a time
// `at` that the caller picks a little ahead of now. Beats after `at` that
// were already handed out are handed out again with the new settings; the
// caller cancels the clicks it had scheduled for them (`rewind` returns the
// first such beat). Beats up to `at` keep their clicks. So a change can
// neither double a click nor drop one.

import { BarLayout, isAccented } from './bar';
import { TempoTimeline } from './timeline';

export interface Beat {
  /** 0 for the first click after start. */
  index: number;
  /** When it sounds, on the caller's clock (seconds). */
  time: number;
  /** 0 for the first beat of the bar. */
  beatInBar: number;
  beatsPerBar: number;
  /** The first beat of the bar, with accents on: the bell. */
  accent: boolean;
}

export interface SchedulerOptions {
  startTime: number;
  bpm: number;
  beatsPerBar: number;
  accents: boolean;
}

export class BeatScheduler {
  readonly timeline: TempoTimeline;
  readonly bars: BarLayout;
  private accents: boolean;
  private next = 0;

  constructor({ startTime, bpm, beatsPerBar, accents }: SchedulerOptions) {
    this.timeline = new TempoTimeline(startTime, bpm);
    this.bars = new BarLayout(beatsPerBar);
    this.accents = accents;
  }

  /** The next beat that `take` will hand out. */
  get nextIndex(): number {
    return this.next;
  }

  /** Every beat not yet handed out whose time is before `until`, in order. */
  take(until: number): Beat[] {
    const due: Beat[] = [];
    while (this.timeline.timeOf(this.next) < until) {
      due.push(this.beat(this.next));
      this.next++;
    }
    return due;
  }

  /** Beat `index` with the settings it has now. */
  beat(index: number): Beat {
    const beatsPerBar = this.bars.beatsPerBarAt(index);
    const beatInBar = this.bars.beatInBar(index);
    return {
      index,
      time: this.timeline.timeOf(index),
      beatInBar,
      beatsPerBar,
      accent: isAccented(beatInBar, beatsPerBar, this.accents),
    };
  }

  /** Beat position at time `t` (see `TempoTimeline.positionAt`). */
  positionAt(t: number): number {
    return this.timeline.positionAt(t);
  }

  /**
   * Beats after time `at` will be handed out again. Returns the first of them:
   * the caller cancels the clicks it scheduled for that beat and later ones.
   */
  rewind(at: number): number {
    const first = Math.max(0, this.timeline.firstBeatAfter(at));
    if (first < this.next) this.next = first;
    return first;
  }

  /** New tempo from time `at`, phase kept (no jump). Returns the first beat to cancel and hand out again. */
  setTempo(at: number, bpm: number): number {
    const first = this.rewind(at);
    this.timeline.setTempo(at, bpm);
    return first;
  }

  /** Bars of `beatsPerBar` from the first beat after `at`, which becomes beat 1. Returns the first beat to cancel. */
  setBeatsPerBar(at: number, beatsPerBar: number): number {
    const first = this.rewind(at);
    this.bars.set(first, beatsPerBar);
    return first;
  }

  /** Accents on or off from the first beat after `at`. Returns the first beat to cancel. */
  setAccents(at: number, accents: boolean): number {
    const first = this.rewind(at);
    this.accents = accents;
    return first;
  }

  /** Forgets tempo and bar history before time `t`. */
  prune(t: number): void {
    this.timeline.prune(t);
    this.bars.prune(Math.floor(this.timeline.positionAt(t)));
  }
}
