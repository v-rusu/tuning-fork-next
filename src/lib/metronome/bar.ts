// Bars: how many beats a bar has and which beat is accented. Pure.
//
// The first beat of the bar is accented (the bell) unless accents are off.
// With one beat per bar every click is the first beat, so none is accented:
// a bell on every click would only be a louder click.
// A change of the number of beats takes effect from a given beat, which
// becomes beat 1 of a new bar, so the bell marks the change at once.

export const MIN_BEATS_PER_BAR = 1;
export const MAX_BEATS_PER_BAR = 12;
export const DEFAULT_BEATS_PER_BAR = 4;

export function clampBeatsPerBar(beats: number): number {
  if (!Number.isFinite(beats)) return DEFAULT_BEATS_PER_BAR;
  return Math.min(MAX_BEATS_PER_BAR, Math.max(MIN_BEATS_PER_BAR, Math.round(beats)));
}

/** True if beat `beatInBar` (0 = the first) of a bar of `beatsPerBar` beats is accented. */
export function isAccented(beatInBar: number, beatsPerBar: number, accents: boolean): boolean {
  return accents && beatsPerBar > 1 && beatInBar === 0;
}

interface BarChange {
  /** The beat that starts the first bar of this layout. */
  fromBeat: number;
  beatsPerBar: number;
}

export class BarLayout {
  private changes: BarChange[];

  constructor(beatsPerBar: number) {
    this.changes = [{ fromBeat: 0, beatsPerBar: clampBeatsPerBar(beatsPerBar) }];
  }

  /** Bars of `beatsPerBar` beats from beat `fromBeat` on; `fromBeat` is beat 1 of the first of them. */
  set(fromBeat: number, beatsPerBar: number): void {
    const change = { fromBeat, beatsPerBar: clampBeatsPerBar(beatsPerBar) };
    this.changes = this.changes.filter((c) => c.fromBeat < fromBeat);
    this.changes.push(change);
  }

  /** Beats per bar at beat `n`. */
  beatsPerBarAt(n: number): number {
    return this.changeAt(n).beatsPerBar;
  }

  /** Where beat `n` falls in its bar: 0 for the first beat. */
  beatInBar(n: number): number {
    const change = this.changeAt(n);
    const offset = n - change.fromBeat;
    return ((offset % change.beatsPerBar) + change.beatsPerBar) % change.beatsPerBar;
  }

  /** Forgets layouts that no beat from `n` on uses. */
  prune(n: number): void {
    let keepFrom = 0;
    for (let i = 1; i < this.changes.length; i++) {
      if (this.changes[i].fromBeat <= n) keepFrom = i;
    }
    if (keepFrom > 0) this.changes = this.changes.slice(keepFrom);
  }

  private changeAt(n: number): BarChange {
    for (let i = this.changes.length - 1; i > 0; i--) {
      if (this.changes[i].fromBeat <= n) return this.changes[i];
    }
    return this.changes[0];
  }
}
