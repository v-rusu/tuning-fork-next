// The metronome's sound and clock, and the frame-by-frame state the
// pendulum is drawn from. The timing itself is the pure code in
// src/lib/metronome/; this file connects it to the browser.
//
// - Clock: the Web Audio clock (`AudioContext.currentTime`). Every click is
//   an AudioBufferSourceNode started at its beat time with `start(when)`, a
//   little ahead, so the audio thread plays it on the exact sample however
//   busy the page is. No click is ever fired from a timer.
// - Scheduling: a timer asks the scheduler every 25 ms for the beats due
//   before now + 0.2 s (2.5 s while the page is hidden) and starts a click
//   for each. The timer runs in a dedicated worker, whose timers browsers do
//   not throttle in background tabs the way they throttle the page's own
//   (Chrome checks a hidden page's timers once a second); the 2.5 s lookahead
//   covers a timer slowed to once a second as well. A beat that would start
//   in the past is skipped, never played late.
// - Changes (tempo, bar, accents, sound) take effect 50 ms ahead: clicks
//   scheduled after that point are cancelled (`stop()` before their start
//   time: they never sound) and the beats are handed out again.
// - Pendulum: on every animation frame the beat position is computed from
//   the audio clock as heard (`getOutputTimestamp()`, which pairs the audio
//   time being output with a `performance.now()` time) and the same
//   scheduler the clicks come from, so sight and sound cannot drift apart.
//   The animation stops while the page is hidden and resumes in phase.
// - Audio starts only from the visitor's press of Start. iOS can suspend
//   or interrupt the context while the page is hidden: it is resumed when the
//   page is shown again and on the next tap or key press.
// - The screen is kept awake while running (Screen Wake Lock), re-requested
//   when the page is shown again (the browser releases it when hidden), and
//   released on stop. Nothing is stored and nothing is sent.
// - While it runs with a sound, it holds a playback claim on the page's audio
//   session (`navigator.audioSession.type`, where the browser has it), so
//   that an iPhone set to silent plays the clicks; it gives the claim back on
//   stop, with the sound set to off, and on unmount. The page is on playback
//   only while a player sounds and the microphone is not in use:
//   src/lib/audio/audio-session.ts, shared with the other players and the
//   tuner, says why and what it costs.

import { useCallback, useEffect, useRef, useState } from 'react';
import { BeatScheduler, type Beat } from '@/lib/metronome/scheduler';
import { clampBpm, DEFAULT_BPM } from '@/lib/metronome/scale';
import { clampBeatsPerBar, DEFAULT_BEATS_PER_BAR } from '@/lib/metronome/bar';
import { addTap, tempoFromTaps } from '@/lib/metronome/tap';
import { bell, clickSamples, type ClickSound } from '@/lib/metronome/sounds';
import { armFraction, currentBeat, headingSide, type Side } from '@/lib/metronome/pendulum';
import { pageAudioSession } from '@/lib/audio/audio-session';
import { metronomeSessionClaim } from '@/lib/metronome/audio-session';

export type SoundChoice = ClickSound | 'off';

/** What the pendulum and the beat marks show on one frame. */
export interface MetronomeFrame {
  running: boolean;
  /** The arm as a fraction of the swing: -1 at the left end, +1 at the right end, 0 upright. */
  arm: number;
  /** Where the latest click falls in its bar (0 = first beat), or null before the first click. */
  beatInBar: number | null;
  /** Beats per bar at the latest click. */
  beatsPerBar: number;
  /** The end the arm is heading for (the next click), or null when stopped. */
  heading: Side | null;
}

export interface MetronomeSettings {
  bpm: number;
  beatsPerBar: number;
  accents: boolean;
  sound: SoundChoice;
  /** 0 to 1. */
  volume: number;
}

export const DEFAULT_SETTINGS: MetronomeSettings = {
  bpm: DEFAULT_BPM,
  beatsPerBar: DEFAULT_BEATS_PER_BAR,
  accents: true,
  sound: 'wood',
  volume: 0.8,
};

/** Timer period of the scheduling loop. */
const TICK_MS = 25;
/** How far ahead clicks are scheduled while the page is on screen, seconds. */
const LOOKAHEAD = 0.2;
/** ... and while it is hidden, when timers may be slowed to one a second. */
const HIDDEN_LOOKAHEAD = 2.5;
/** How far ahead of now a change takes effect: clicks after that point can still be cancelled. */
const CHANGE_DELAY = 0.05;
/** The first click is scheduled this far after the press of Start. */
const START_DELAY = 0.05;
/** A click that would start sooner than this is skipped: it would be late. */
const MIN_LEAD = 0.004;
/** A frame drawn now reaches the screen about one frame later. */
const FRAME_LEAD_MS = 16;

/** The timer of the scheduling loop, in a worker: `postMessage(ms)` starts it, `postMessage(0)` stops it. */
const WORKER_SOURCE =
  'let timer = 0; onmessage = (e) => { clearInterval(timer); if (e.data > 0) timer = setInterval(() => postMessage(0), e.data); };';

const STOPPED_FRAME = (beatsPerBar: number): MetronomeFrame => ({
  running: false,
  arm: 0,
  beatInBar: null,
  beatsPerBar,
  heading: null,
});

/** Volume (0-1) to gain: squared, closer to how loudness is heard than a straight line. */
const gainFor = (volume: number) => volume * volume;

interface ScheduledClick {
  index: number;
  time: number;
  sources: AudioBufferSourceNode[];
}

type AudioContextClass = typeof AudioContext;

class MetronomeEngine {
  settings: MetronomeSettings;
  running = false;
  audioUnavailable = false;
  /** Counts for diagnostics: clicks scheduled, and beats skipped because they would have been late. */
  readonly stats = { scheduled: 0, skipped: 0 };

  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private buffers: Record<ClickSound | 'bell', AudioBuffer> | null = null;
  private scheduler: BeatScheduler | null = null;
  private clicks: ScheduledClick[] = [];
  private worker: Worker | null = null;
  private workerUrl: string | null = null;
  private fallbackTimer: ReturnType<typeof setInterval> | null = null;
  private wakeLock: WakeLockSentinel | null = null;
  private wantWakeLock = false;
  private suspendTimer: ReturnType<typeof setTimeout> | null = null;
  /** Smoothed difference between the audio clock as heard and performance.now(), seconds. */
  private clockOffset: number | null = null;
  /** The playback claim on the page's audio session, held while running with a sound. */
  private readonly audioSession = metronomeSessionClaim(pageAudioSession);

  constructor(settings: MetronomeSettings) {
    this.settings = { ...settings };
  }

  /** The audio clock (seconds), or performance.now() without Web Audio. */
  now(): number {
    return this.ctx ? this.ctx.currentTime : performance.now() / 1000;
  }

  /** Call from the visitor's gesture: creates or resumes the audio context there. */
  start(): void {
    if (this.running) return;
    const ctx = this.context();
    if (this.suspendTimer !== null) {
      clearTimeout(this.suspendTimer);
      this.suspendTimer = null;
    }
    // Before the context resumes, so that the first click already plays on an iPhone set to silent.
    this.updateAudioSession(true);
    if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
    this.scheduler = new BeatScheduler({
      startTime: this.now() + START_DELAY,
      bpm: this.settings.bpm,
      beatsPerBar: this.settings.beatsPerBar,
      accents: this.settings.accents,
    });
    this.running = true;
    this.clockOffset = null;
    this.pump();
    this.startTicks();
    void this.requestWakeLock();
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;
    const now = this.now();
    this.cancel((click) => click.time > now);
    // The clicks that have played need no tracking; a new start counts beats from 0 again.
    this.clicks = [];
    this.scheduler = null;
    this.stopTicks();
    this.releaseWakeLock();
    this.updateAudioSession(false);
    // Let the last click die away, then let the audio hardware sleep.
    const ctx = this.ctx;
    if (ctx) {
      this.suspendTimer = setTimeout(() => {
        this.suspendTimer = null;
        if (!this.running && ctx.state === 'running') ctx.suspend().catch(() => {});
      }, 1500);
    }
  }

  setBpm(bpm: number): void {
    this.settings.bpm = bpm;
    this.change((scheduler, at) => scheduler.setTempo(at, bpm));
  }

  setBeatsPerBar(beats: number): void {
    this.settings.beatsPerBar = beats;
    this.change((scheduler, at) => scheduler.setBeatsPerBar(at, beats));
  }

  setAccents(accents: boolean): void {
    this.settings.accents = accents;
    this.change((scheduler, at) => scheduler.setAccents(at, accents));
  }

  setSound(sound: SoundChoice): void {
    this.settings.sound = sound;
    this.updateAudioSession(this.running);
    this.change((scheduler, at) => scheduler.rewind(at));
  }

  setVolume(volume: number): void {
    this.settings.volume = volume;
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(gainFor(volume), this.ctx.currentTime, 0.015);
  }

  /** Schedules the clicks due before now + lookahead. Called by the timer, on visibility changes and on every frame. */
  pump = (): void => {
    if (!this.running || !this.scheduler) return;
    const now = this.now();
    const lookahead = document.visibilityState === 'hidden' ? HIDDEN_LOOKAHEAD : LOOKAHEAD;
    for (const beat of this.scheduler.take(now + lookahead)) this.schedule(beat, now);
    if (this.clicks.length > 64) this.clicks = this.clicks.filter((click) => click.time > now - 2);
    this.scheduler.prune(now - 2);
  };

  /** What to draw on a frame whose rAF timestamp is `frameMs`. */
  frame(frameMs: number): MetronomeFrame {
    const scheduler = this.scheduler;
    if (!this.running || !scheduler) return STOPPED_FRAME(this.settings.beatsPerBar);
    const position = scheduler.positionAt(this.heardTime(frameMs + FRAME_LEAD_MS));
    const beat = currentBeat(position);
    return {
      running: true,
      arm: armFraction(position),
      beatInBar: beat === null ? null : scheduler.bars.beatInBar(beat),
      beatsPerBar: scheduler.bars.beatsPerBarAt(beat ?? 0),
      heading: headingSide(position),
    };
  }

  /** The page was hidden or shown again. */
  visibilityChanged = (): void => {
    if (document.visibilityState !== 'hidden') {
      this.clockOffset = null;
      if (this.running) {
        this.resumeIfNeeded();
        void this.requestWakeLock();
      }
    }
    this.pump();
  };

  /** Any tap or key press: a context that iOS interrupted can only be resumed from a gesture. */
  gesture = (): void => {
    if (this.running) this.resumeIfNeeded();
  };

  dispose(): void {
    this.running = false;
    this.stopTicks();
    this.releaseWakeLock();
    this.updateAudioSession(false);
    if (this.suspendTimer !== null) clearTimeout(this.suspendTimer);
    this.worker?.terminate();
    this.worker = null;
    if (this.workerUrl) URL.revokeObjectURL(this.workerUrl);
    this.workerUrl = null;
    this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.master = null;
    this.buffers = null;
    this.clicks = [];
    this.scheduler = null;
  }

  private context(): AudioContext | null {
    if (this.ctx || this.audioUnavailable) return this.ctx;
    try {
      const Context: AudioContextClass | undefined =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioContextClass }).webkitAudioContext;
      if (!Context) throw new Error('no Web Audio');
      const ctx = new Context({ latencyHint: 'interactive' });
      const master = ctx.createGain();
      master.gain.value = gainFor(this.settings.volume);
      master.connect(ctx.destination);
      const buffer = (samples: Float32Array) => {
        const audioBuffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
        audioBuffer.getChannelData(0).set(samples);
        return audioBuffer;
      };
      this.buffers = {
        wood: buffer(clickSamples('wood', ctx.sampleRate)),
        beep: buffer(clickSamples('beep', ctx.sampleRate)),
        bell: buffer(bell(ctx.sampleRate)),
      };
      this.ctx = ctx;
      this.master = master;
    } catch {
      // The pendulum still runs, on performance.now().
      this.audioUnavailable = true;
    }
    return this.ctx;
  }

  private change(apply: (scheduler: BeatScheduler, at: number) => number): void {
    if (!this.running || !this.scheduler) return;
    const now = this.now();
    const first = apply(this.scheduler, now + CHANGE_DELAY);
    // Those clicks are all later than now + CHANGE_DELAY: none has started.
    this.cancel((click) => click.index >= first && click.time > now);
    this.pump();
  }

  private schedule(beat: Beat, now: number): void {
    const { ctx, master, buffers } = this;
    if (!ctx || !master || !buffers || this.settings.sound === 'off') return;
    if (beat.time < now + MIN_LEAD) {
      this.stats.skipped++;
      return;
    }
    const play = (audioBuffer: AudioBuffer) => {
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(master);
      source.onended = () => source.disconnect();
      source.start(beat.time);
      return source;
    };
    const sources = [play(buffers[this.settings.sound as ClickSound])];
    if (beat.accent) sources.push(play(buffers.bell));
    this.clicks.push({ index: beat.index, time: beat.time, sources });
    this.stats.scheduled++;
  }

  /** Cancels the scheduled clicks that `which` selects. Only clicks that have not started are ever selected. */
  private cancel(which: (click: ScheduledClick) => boolean): void {
    const keep: ScheduledClick[] = [];
    for (const click of this.clicks) {
      if (!which(click)) {
        keep.push(click);
        continue;
      }
      for (const source of click.sources) {
        source.onended = null;
        // A stop time reached before the start time: the source never sounds.
        source.stop(0);
        source.disconnect();
      }
    }
    this.clicks = keep;
  }

  /** The audio time being heard at performance time `ms`. */
  private heardTime(ms: number): number {
    const ctx = this.ctx;
    if (!ctx) return ms / 1000;
    const latency = (ctx.outputLatency || 0) + (ctx.baseLatency || 0);
    if (ctx.state !== 'running') return ctx.currentTime - latency; // a suspended clock stands still
    let heard = ctx.currentTime - latency;
    if (typeof ctx.getOutputTimestamp === 'function') {
      const stamp = ctx.getOutputTimestamp();
      const contextTime = stamp.contextTime ?? 0;
      const performanceTime = stamp.performanceTime ?? 0;
      if (performanceTime > 0 && contextTime > 0) {
        const estimate = contextTime + (ms - performanceTime) / 1000;
        // Trust it only when it is close to what the context reports.
        if (estimate <= ctx.currentTime + 0.05 && estimate >= ctx.currentTime - 0.5) heard = estimate;
      }
    }
    const offset = heard - ms / 1000;
    if (this.clockOffset === null || Math.abs(offset - this.clockOffset) > 0.03) this.clockOffset = offset;
    else this.clockOffset += (offset - this.clockOffset) * 0.05;
    return ms / 1000 + this.clockOffset;
  }

  /** Holds the page's playback claim while running with a sound, and gives it back otherwise. */
  private updateAudioSession(running: boolean): void {
    this.audioSession(running, this.settings.sound);
  }

  private resumeIfNeeded(): void {
    if (this.ctx && this.ctx.state !== 'running' && this.ctx.state !== 'closed') this.ctx.resume().catch(() => {});
  }

  private startTicks(): void {
    if (!this.worker && typeof Worker !== 'undefined') {
      try {
        this.workerUrl = URL.createObjectURL(new Blob([WORKER_SOURCE], { type: 'text/javascript' }));
        this.worker = new Worker(this.workerUrl);
        this.worker.onmessage = this.pump;
      } catch {
        this.worker = null;
      }
    }
    if (this.worker) this.worker.postMessage(TICK_MS);
    else if (this.fallbackTimer === null) this.fallbackTimer = setInterval(this.pump, TICK_MS);
  }

  private stopTicks(): void {
    this.worker?.postMessage(0);
    if (this.fallbackTimer !== null) clearInterval(this.fallbackTimer);
    this.fallbackTimer = null;
  }

  private async requestWakeLock(): Promise<void> {
    this.wantWakeLock = true;
    if (this.wakeLock || !('wakeLock' in navigator) || document.visibilityState === 'hidden') return;
    try {
      const sentinel = await navigator.wakeLock.request('screen');
      if (!this.wantWakeLock || this.wakeLock) {
        void sentinel.release();
        return;
      }
      this.wakeLock = sentinel;
      sentinel.addEventListener('release', () => {
        if (this.wakeLock === sentinel) this.wakeLock = null;
      });
    } catch {
      // Refused (battery saver, not allowed here): the metronome runs anyway.
    }
  }

  private releaseWakeLock(): void {
    this.wantWakeLock = false;
    const sentinel = this.wakeLock;
    this.wakeLock = null;
    sentinel?.release().catch(() => {});
  }
}

export interface UseMetronome extends MetronomeSettings {
  running: boolean;
  /** True once Web Audio turned out to be missing: the pendulum runs without sound. */
  audioUnavailable: boolean;
  start: () => void;
  stop: () => void;
  toggle: () => void;
  setBpm: (bpm: number) => void;
  /** Adds `delta` BPM to the current tempo (for held buttons and keys, which must not read a stale value). */
  nudgeBpm: (delta: number) => void;
  setBeatsPerBar: (beats: number) => void;
  setAccents: (accents: boolean) => void;
  setSound: (sound: SoundChoice) => void;
  setVolume: (volume: number) => void;
  /** A tap of the tap-tempo button at `timeMs` (performance.now() time base). */
  tap: (timeMs: number) => void;
}

/**
 * The metronome. `onFrame` is called on every animation frame while it runs
 * and the page is on screen, and once when it stops; draw the pendulum from it
 * directly (no React state per frame).
 */
export function useMetronome(onFrame: (frame: MetronomeFrame) => void, initial: MetronomeSettings = DEFAULT_SETTINGS): UseMetronome {
  const engineRef = useRef<MetronomeEngine | null>(null);
  const onFrameRef = useRef(onFrame);
  onFrameRef.current = onFrame;
  const tapsRef = useRef<number[]>([]);
  const [settings, setSettings] = useState<MetronomeSettings>(initial);
  const [running, setRunning] = useState(false);
  const [audioUnavailable, setAudioUnavailable] = useState(false);

  const engine = useCallback((): MetronomeEngine => {
    engineRef.current ??= new MetronomeEngine(initial);
    return engineRef.current;
    // `initial` is read once, like useState's initial value.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Page visibility, gestures (to resume an interrupted context) and cleanup.
  useEffect(() => {
    const metronome = engine();
    document.addEventListener('visibilitychange', metronome.visibilityChanged);
    document.addEventListener('pointerdown', metronome.gesture, true);
    document.addEventListener('keydown', metronome.gesture, true);
    return () => {
      document.removeEventListener('visibilitychange', metronome.visibilityChanged);
      document.removeEventListener('pointerdown', metronome.gesture, true);
      document.removeEventListener('keydown', metronome.gesture, true);
      metronome.dispose();
      engineRef.current = null;
    };
  }, [engine]);

  // The animation: every frame while running and on screen; one still frame when stopped.
  useEffect(() => {
    const metronome = engine();
    if (!running) {
      onFrameRef.current(metronome.frame(performance.now()));
      return;
    }
    let id = 0;
    const draw = (timestamp: number) => {
      metronome.pump();
      onFrameRef.current(metronome.frame(timestamp));
      id = requestAnimationFrame(draw);
    };
    const play = () => {
      cancelAnimationFrame(id);
      if (document.visibilityState !== 'hidden') id = requestAnimationFrame(draw);
    };
    play();
    document.addEventListener('visibilitychange', play);
    return () => {
      cancelAnimationFrame(id);
      document.removeEventListener('visibilitychange', play);
    };
  }, [running, engine]);

  const start = useCallback(() => {
    const metronome = engine();
    metronome.start();
    setAudioUnavailable(metronome.audioUnavailable);
    setRunning(metronome.running);
  }, [engine]);

  const stop = useCallback(() => {
    engine().stop();
    setRunning(false);
  }, [engine]);

  const toggle = useCallback(() => {
    if (engine().running) stop();
    else start();
  }, [engine, start, stop]);

  const update = useCallback(<K extends keyof MetronomeSettings>(key: K, value: MetronomeSettings[K]) => {
    setSettings((previous) => (previous[key] === value ? previous : { ...previous, [key]: value }));
  }, []);

  const setBpm = useCallback(
    (bpm: number) => {
      const value = clampBpm(bpm);
      const metronome = engine();
      if (metronome.settings.bpm !== value) metronome.setBpm(value);
      update('bpm', value);
    },
    [engine, update],
  );

  const nudgeBpm = useCallback((delta: number) => setBpm(engine().settings.bpm + delta), [engine, setBpm]);

  const setBeatsPerBar = useCallback(
    (beats: number) => {
      const value = clampBeatsPerBar(beats);
      engine().setBeatsPerBar(value);
      update('beatsPerBar', value);
    },
    [engine, update],
  );

  const setAccents = useCallback(
    (accents: boolean) => {
      engine().setAccents(accents);
      update('accents', accents);
    },
    [engine, update],
  );

  const setSound = useCallback(
    (sound: SoundChoice) => {
      engine().setSound(sound);
      update('sound', sound);
    },
    [engine, update],
  );

  const setVolume = useCallback(
    (volume: number) => {
      const value = Math.min(1, Math.max(0, volume));
      engine().setVolume(value);
      update('volume', value);
    },
    [engine, update],
  );

  const tap = useCallback(
    (timeMs: number) => {
      tapsRef.current = addTap(tapsRef.current, timeMs);
      const bpm = tempoFromTaps(tapsRef.current);
      if (bpm !== null) setBpm(bpm);
    },
    [setBpm],
  );

  return {
    ...settings,
    running,
    audioUnavailable,
    start,
    stop,
    toggle,
    setBpm,
    nudgeBpm,
    setBeatsPerBar,
    setAccents,
    setSound,
    setVolume,
    tap,
  };
}
