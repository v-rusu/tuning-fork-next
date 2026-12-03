import { describe, expect, it } from 'vitest';
import { BeatScheduler, type Beat } from '../../src/lib/metronome/scheduler';
import { armFraction } from '../../src/lib/metronome/pendulum';

const TICK = 0.025; // the hook's timer period
const LOOKAHEAD = 0.2; // how far ahead the hook schedules while the page is visible
const CHANGE_DELAY = 0.05; // how far ahead of now a change takes effect
const START = 0.05; // the first click is scheduled this far ahead of the press of start

type Change = { at: number; apply: (s: BeatScheduler, at: number) => number };

/**
 * Runs the scheduler as the hook does: every tick, take the beats due before
 * now + lookahead and "schedule" them; on a change, cancel the scheduled
 * beats from the one the scheduler returns. Returns the beats that would
 * sound, in the order they were scheduled.
 */
function run(scheduler: BeatScheduler, until: number, changes: Change[]): Beat[] {
  let scheduled: Beat[] = [];
  const pending = [...changes].sort((a, b) => a.at - b.at);
  for (let now = 0; now < until; now += TICK) {
    while (pending.length > 0 && pending[0].at <= now) {
      const change = pending.shift()!;
      const first = change.apply(scheduler, now + CHANGE_DELAY);
      // Only clicks that have not started may be cancelled.
      for (const beat of scheduled) {
        if (beat.index >= first) expect(beat.time).toBeGreaterThan(now + CHANGE_DELAY - 1e-12);
      }
      scheduled = scheduled.filter((beat) => beat.index < first);
    }
    for (const beat of scheduler.take(now + LOOKAHEAD)) {
      expect(beat.time).toBeGreaterThan(now); // never late
      scheduled.push(beat);
    }
  }
  return scheduled;
}

function expectOneClickPerBeat(beats: Beat[]): void {
  beats.forEach((beat, i) => expect(beat.index).toBe(i));
  for (let i = 1; i < beats.length; i++) expect(beats[i].time).toBeGreaterThan(beats[i - 1].time);
}

describe('beat scheduler', () => {
  it('hands out every beat once, in order', () => {
    const scheduler = new BeatScheduler({ startTime: 0.05, bpm: 120, beatsPerBar: 4, accents: true });
    const beats = run(scheduler, 60, []);
    expectOneClickPerBeat(beats);
    beats.forEach((beat, i) => expect(beat.time).toBeCloseTo(0.05 + i * 0.5, 12));
    expect(beats[0].time).toBe(0.05); // the first click at start
  });

  it('changes tempo mid-beat with no jump, no double and no missing beat', () => {
    const scheduler = new BeatScheduler({ startTime: START, bpm: 60, beatsPerBar: 4, accents: true });
    const changeAt = 10.3; // beat 10 is 30 % through
    const beats = run(scheduler, 20, [{ at: changeAt, apply: (s, at) => s.setTempo(at, 120) }]);
    expectOneClickPerBeat(beats);
    const anchor = scheduler.timeline.history.at(-1)!;
    expect(anchor.bpm).toBe(120);
    // Up to the change, one beat a second; then the rest of the beat in progress at the new tempo; then half a second.
    for (const beat of beats) {
      if (beat.time <= anchor.time) expect(beat.time).toBeCloseTo(START + beat.index, 9);
    }
    const next = beats.find((beat) => beat.time > anchor.time)!;
    expect(next.index).toBe(11);
    expect(next.time).toBeCloseTo(anchor.time + (11 - anchor.beat) * 0.5, 9);
    for (const beat of beats.filter((b) => b.index > 11)) expect(beat.time - beats[beat.index - 1].time).toBeCloseTo(0.5, 9);
    // The change takes effect CHANGE_DELAY after the tick on which it was made.
    expect(anchor.time).toBeGreaterThanOrEqual(changeAt + CHANGE_DELAY);
    expect(anchor.time).toBeLessThan(changeAt + CHANGE_DELAY + TICK);
    expect(anchor.beat).toBeCloseTo(anchor.time - START, 9); // beat 10, a little over 30 % through
    // The pendulum does not jump: its position is continuous through the change.
    const eps = 1e-7;
    expect(armFraction(scheduler.positionAt(anchor.time + eps))).toBeCloseTo(armFraction(scheduler.positionAt(anchor.time - eps)), 5);
  });

  it('survives many changes in a row, as while dragging the weight', () => {
    const scheduler = new BeatScheduler({ startTime: START, bpm: 120, beatsPerBar: 4, accents: true });
    const changes: Change[] = [];
    for (let i = 0; i < 120; i++) {
      const bpm = 30 + ((i * 37) % 221); // jumps all over 30-250
      changes.push({ at: 2 + i * 0.016, apply: (s, at) => s.setTempo(at, bpm) });
    }
    changes.push({ at: 6.1, apply: (s, at) => s.setTempo(at, 250) });
    const beats = run(scheduler, 15, changes);
    expectOneClickPerBeat(beats);
    // Position (and so the arm) never goes backwards and never jumps.
    let previous = scheduler.positionAt(0);
    for (let t = 0; t < 15; t += 0.001) {
      const position = scheduler.positionAt(t);
      expect(position).toBeGreaterThanOrEqual(previous);
      expect(position - previous).toBeLessThan((250 / 60) * 0.001 + 1e-9);
      previous = position;
    }
  });

  it('jumps from 30 to 250 BPM and back without a late beat', () => {
    const scheduler = new BeatScheduler({ startTime: START, bpm: 30, beatsPerBar: 4, accents: false });
    const beats = run(scheduler, 12, [
      { at: 1.99, apply: (s, at) => s.setTempo(at, 250) },
      { at: 4.0, apply: (s, at) => s.setTempo(at, 30) },
    ]);
    expectOneClickPerBeat(beats);
  });

  it('starts a new bar on the next beat when the beats per bar change', () => {
    const scheduler = new BeatScheduler({ startTime: START, bpm: 120, beatsPerBar: 4, accents: true });
    const beats = run(scheduler, 6, [{ at: 2.6, apply: (s, at) => s.setBeatsPerBar(at, 3) }]);
    expectOneClickPerBeat(beats);
    const pattern = beats.map((beat) => beat.beatInBar);
    // Beats 0-5 in 4/4 (beat 5 is at 2.5 s), then 3/4 from beat 6.
    expect(pattern.slice(0, 12)).toEqual([0, 1, 2, 3, 0, 1, 0, 1, 2, 0, 1, 2]);
    expect(beats.filter((b) => b.accent).map((b) => b.index)).toEqual([0, 4, 6, 9, 12]);
    expect(beats[7].beatsPerBar).toBe(3);
  });

  it('turns the accent off from the next beat', () => {
    const scheduler = new BeatScheduler({ startTime: START, bpm: 120, beatsPerBar: 2, accents: true });
    const beats = run(scheduler, 4, [{ at: 1.05, apply: (s, at) => s.setAccents(at, false) }]);
    expectOneClickPerBeat(beats);
    expect(beats.filter((b) => b.accent).map((b) => b.index)).toEqual([0, 2]);
  });

  it('can be rewound to hand out beats again (sound switched on or changed)', () => {
    const scheduler = new BeatScheduler({ startTime: START, bpm: 60, beatsPerBar: 4, accents: true });
    expect(scheduler.take(3.5).map((b) => b.index)).toEqual([0, 1, 2, 3]);
    expect(scheduler.rewind(2.2)).toBe(3);
    expect(scheduler.nextIndex).toBe(3);
    expect(scheduler.take(3.5).map((b) => b.index)).toEqual([3]);
    expect(scheduler.rewind(10)).toBe(10); // nothing handed out after 10 s: nothing to cancel
    expect(scheduler.nextIndex).toBe(4);
  });
});
