// The reference tone of the tuning fork (the home page, /tools/tuning-fork/
// and its pitch pages) and of the note pages' play button, through
// src/hooks/useToneGenerator.ts.
//
// Each tone is a voice of its own: one oscillator through one gain node.
// start() makes a voice and fades it in from silence. stop() fades the voice
// out from the gain it has at that moment (setTargetAtTime starts from the
// parameter's current value), has the oscillator stop itself on the audio
// clock once the fade is inaudible, and disconnects the voice's two nodes on
// its `ended`. A stopped voice is no longer the generator's: a start right
// after a stop makes a new voice, which sounds while the old one fades, and a
// frequency, waveform or volume change reaches only the voice that sounds.
// There is no timer, so nothing that fires later can reach a newer tone.
// FreeToneEngine (src/components/tone-generator/FreeToneEngine.ts) works the
// same way.
//
// Every gain change is scheduled at the context's current time, so no event
// lies ahead of a fade-out to undo it (a linear fade-in ramp ending 50 ms
// after the start would take a tone stopped within those 50 ms back up).
//
// start() waits while the context resumes. The generator keeps whether the
// visitor last asked for a tone: a start overtaken by stop() or dispose()
// makes no voice, and neither does a second start() while the first one
// waits, so there is never a second oscillator that nothing can stop.
//
// While a tone sounds the generator holds a playback claim on the page's
// audio session (src/lib/audio/audio-session.ts), so that an iPhone set to
// silent plays it; the page stays on auto while the microphone is in use. The
// claim is taken in start(), before the context resumes, and held while a
// tone is asked for, sounds or fades out: it is given back on the `ended` of
// the last voice to fade out, when that voice has fallen silent, so the switch
// back to auto cannot mute a tone still at full level. A tone started while another fades keeps the one
// claim, with no auto in between. If the browser suspends the context during
// a fade, `ended` waits with it, and the claim too; nothing sounds meanwhile.
// With no voice fading, a stop() before any voice exists (a start overtaken
// while the context resumes) and a start() whose context does not resume give
// it back at once; dispose() always does, fading voices included, as their
// context is closed and their `ended` may never come. A frequency, waveform
// or volume change keeps it.
//
// ToneControls, below, is what the player's buttons do (Play/Stop, the pitch
// select, and the string buttons with their two seconds); the hook drives it.

import { pageAudioSession, type Release } from '../audio/audio-session';

export type WaveformType = 'sine' | 'triangle' | 'sawtooth' | 'square';

export interface ToneGeneratorOptions {
  frequency?: number;
  waveform?: WaveformType;
  volume?: number;
}

/** Time constant, in seconds, of the fade-in: 95 % of the volume after 45 ms. */
const FADE_IN_TIME_CONSTANT = 0.015;

/** Time constant, in seconds, of the fade-out: 43 dB down after 50 ms. */
const FADE_OUT_TIME_CONSTANT = 0.01;

/** A voice is stopped this long after its fade-out starts: 12 time constants, when its gain is below -100 dB. */
const STOP_AFTER = FADE_OUT_TIME_CONSTANT * 12;

/** One tone: its oscillator and its gain node, which nothing else uses. */
interface Voice {
  oscillator: OscillatorNode;
  gain: GainNode;
}

export class ToneGenerator {
  private audioContext: AudioContext | null = null;
  /** The tone that sounds. A stopped one fades out and ends on its own, and is no longer here. */
  private voice: Voice | null = null;
  /** Stopped voices still fading out, until their `ended`. */
  private readonly fading = new Set<Voice>();
  /** Whether the visitor last asked for a tone (start) or for silence (stop, dispose). */
  private wanted = false;
  /** The playback claim on the page's audio session, held from start() until the last tone has faded out. */
  private releaseSession: Release | null = null;

  private frequency = 440;
  private waveform: WaveformType = 'sine';
  private volume = 0.5;

  constructor(options: ToneGeneratorOptions = {}) {
    this.frequency = options.frequency ?? 440;
    this.waveform = options.waveform ?? 'sine';
    this.volume = options.volume ?? 0.5;
  }

  private initAudioContext(): void {
    if (!this.audioContext) {
      this.audioContext = new (window.AudioContext ||
        (window as any).webkitAudioContext)();
    }
  }

  async start(): Promise<void> {
    this.wanted = true;
    if (this.voice) return;

    this.initAudioContext();
    const context = this.audioContext;
    if (!context) {
      throw new Error('AudioContext not available');
    }

    // Before the context resumes, inside the visitor's gesture, as the
    // metronome does: an iPhone set to silent then plays the tone from its start.
    this.releaseSession ??= pageAudioSession.playback();

    try {
      // Resume audio context if suspended (required for some browsers)
      if (context.state === 'suspended') {
        await context.resume();
      }
      // Overtaken while the context resumed: by stop() or dispose(), or by
      // another start() that has made the voice.
      if (!this.wanted || this.voice || this.audioContext !== context) return;
      this.voice = this.startVoice(context);
    } catch (error) {
      // No tone: the context did not resume. A voice that sounds all the same
      // (another start() got through) keeps the claim, and so does one fading out.
      if (!this.voice) {
        this.wanted = false;
        this.giveSessionBackIfSilent();
      }
      throw error;
    }
  }

  stop(): void {
    this.wanted = false;
    const voice = this.voice;
    this.voice = null;
    if (voice && this.audioContext) this.releaseVoice(voice, this.audioContext);
    // Given back now only if no voice fades out; else on the last one's `ended`.
    this.giveSessionBackIfSilent();
  }

  setFrequency(frequency: number): void {
    this.frequency = frequency;
    if (this.voice && this.audioContext) {
      this.voice.oscillator.frequency.setValueAtTime(
        frequency,
        this.audioContext.currentTime
      );
    }
  }

  setWaveform(waveform: WaveformType): void {
    this.waveform = waveform;
    if (this.voice) {
      this.voice.oscillator.type = waveform;
    }
  }

  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.voice && this.audioContext) {
      this.voice.gain.gain.setValueAtTime(
        this.volume,
        this.audioContext.currentTime
      );
    }
  }

  /** Whether a tone sounds (a stopped one that still fades out does not count). */
  getIsPlaying(): boolean {
    return this.voice !== null;
  }

  getFrequency(): number {
    return this.frequency;
  }

  getWaveform(): WaveformType {
    return this.waveform;
  }

  getVolume(): number {
    return this.volume;
  }

  /** Gives the playback claim back, if this generator holds it. */
  private giveSessionBack(): void {
    this.releaseSession?.();
    this.releaseSession = null;
  }

  /** Gives the claim back once no tone is asked for, sounds or fades out. */
  private giveSessionBackIfSilent(): void {
    if (!this.wanted && !this.voice && this.fading.size === 0) this.giveSessionBack();
  }

  /** A new voice at the current settings, faded in from silence. */
  private startVoice(context: AudioContext): Voice {
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    oscillator.type = this.waveform;
    oscillator.frequency.setValueAtTime(this.frequency, now);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.setTargetAtTime(this.volume, now, FADE_IN_TIME_CONSTANT);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(now);
    return { oscillator, gain };
  }

  /**
   * Fades a voice out from the gain it has. It stops itself, and on its
   * `ended` lets go of its own two nodes and, if it was the last sound, of the claim.
   */
  private releaseVoice(voice: Voice, context: AudioContext): void {
    const { oscillator, gain } = voice;
    const now = context.currentTime;
    this.fading.add(voice);
    gain.gain.setTargetAtTime(0, now, FADE_OUT_TIME_CONSTANT);
    oscillator.addEventListener('ended', () => {
      oscillator.disconnect();
      gain.disconnect();
      this.fading.delete(voice);
      this.giveSessionBackIfSilent();
    });
    oscillator.stop(now + STOP_AFTER);
  }

  dispose(): void {
    this.stop();
    // The context closes, so a fading voice may never reach its `ended`: the
    // claim is given back now (a late `ended` finds nothing more to give back).
    this.fading.clear();
    this.giveSessionBack();
    const context = this.audioContext;
    this.audioContext = null;
    if (context && context.state !== 'closed') void context.close().catch(() => undefined);
  }
}

/** What a player shows: whether a tone sounds, and its frequency. */
export interface ToneView {
  isPlaying: boolean;
  frequency: number;
}

/** The part of a ToneGenerator that ToneControls drives. */
export type ToneSource = Pick<ToneGenerator, 'start' | 'stop' | 'setFrequency'>;

/** How long a string button sounds when nothing else sounded before it, in milliseconds. */
export const STRING_TONE_MS = 2000;

/**
 * What sounds: the fork's own pitch (Play), or a string, timed (two seconds)
 * or held (pressed while Play's tone sounded: until Stop).
 */
type Sounding = { kind: 'pitch' } | { kind: 'string'; frequency: number; timed: boolean };

/**
 * The buttons of a tone player, as src/hooks/useToneGenerator.ts hands them
 * to the islands: Play/Stop (toggle), the pitch select (setPitch) and the
 * string buttons (playString). It decides which tone sounds and what the
 * player shows, and drives one ToneGenerator, one tone at a time:
 *
 * - Nothing sounds, a string is pressed: that string sounds for two seconds,
 *   then stops. Meanwhile the player shows its frequency, which lights its
 *   button (StringToneButtons); afterwards it shows the fork's pitch again.
 * - A string is pressed during another string's two seconds: the tone moves to
 *   the new string at once, for two seconds from this press. The earlier
 *   press's timer is cancelled.
 * - Play's tone sounds, a string is pressed: the tone moves to the string and
 *   sounds until Stop; another string moves it again. After Stop the player
 *   shows the fork's pitch, and the next Play plays it.
 * - Play/Stop during a string's two seconds: the button shows Stop then, so
 *   it stops the tone at once and cancels the timer. Pressed again, it plays
 *   the fork's pitch until Stop.
 * - The pitch select sets the fork's pitch. Play's tone, or a string held
 *   after it, moves to the new pitch; a string's two seconds go on, and the
 *   player shows the new pitch after them.
 *
 * A press changes what the player shows at once, as the tone generator's
 * button does (FreeToneGenerator.tsx); the sound follows once the context has
 * resumed. A start that fails shows the player stopped again. dispose(), for
 * an island that unmounts, cancels the timer and sends no update afterwards.
 */
export class ToneControls {
  private readonly tone: ToneSource;
  private readonly onChange: (view: ToneView) => void;
  private readonly onError: (error: unknown) => void;
  /** The fork's own pitch: what Play plays, and what the player shows when no string sounds. */
  private pitch: number;
  private sounding: Sounding | null = null;
  /** The timer of a string's two seconds. */
  private timer: ReturnType<typeof setTimeout> | null = null;
  /** Counts the presses that started the tone, so that a failed start undoes only itself. */
  private starts = 0;
  private disposed = false;

  constructor(
    tone: ToneSource,
    pitch: number,
    onChange: (view: ToneView) => void,
    onError: (error: unknown) => void = () => undefined,
  ) {
    this.tone = tone;
    this.pitch = pitch;
    this.onChange = onChange;
    this.onError = onError;
  }

  get view(): ToneView {
    const sounding = this.sounding;
    return {
      isPlaying: sounding !== null,
      frequency: sounding?.kind === 'string' ? sounding.frequency : this.pitch,
    };
  }

  /** The Play/Stop button: stops whatever sounds, or plays the fork's pitch. */
  toggle(): Promise<void> {
    if (this.sounding) {
      this.stop();
      return Promise.resolve();
    }
    return this.play();
  }

  /** Plays the fork's pitch until stop(); a string that sounds moves to it. */
  play(): Promise<void> {
    this.cancelTimer();
    const silent = this.sounding === null;
    this.sounding = { kind: 'pitch' };
    this.tone.setFrequency(this.pitch);
    this.changed();
    return silent ? this.startTone() : Promise.resolve();
  }

  /** Stops the tone (it fades out); the player shows the fork's pitch. */
  stop(): void {
    this.cancelTimer();
    if (!this.sounding) return;
    this.sounding = null;
    this.tone.stop();
    this.tone.setFrequency(this.pitch);
    this.changed();
  }

  /** A string button. */
  playString(frequency: number, duration: number = STRING_TONE_MS): Promise<void> {
    this.cancelTimer();
    const before = this.sounding;
    const timed = before === null || (before.kind === 'string' && before.timed);
    this.sounding = { kind: 'string', frequency, timed };
    this.tone.setFrequency(frequency);
    if (timed) {
      this.timer = setTimeout(() => {
        this.timer = null;
        this.stop();
      }, duration);
    }
    this.changed();
    return before === null ? this.startTone() : Promise.resolve();
  }

  /** The pitch select: sets the fork's pitch. */
  setPitch(pitch: number): void {
    this.pitch = pitch;
    const sounding = this.sounding;
    if (sounding?.kind === 'string' && sounding.timed) return;
    if (sounding) this.sounding = { kind: 'pitch' };
    this.tone.setFrequency(pitch);
    this.changed();
  }

  /** The island unmounts: no timer fires and no update is sent afterwards. The generator is its owner's to dispose. */
  dispose(): void {
    this.disposed = true;
    this.cancelTimer();
  }

  private startTone(): Promise<void> {
    const start = ++this.starts;
    return this.tone.start().catch((error: unknown) => {
      if (this.disposed) return;
      this.onError(error);
      // Undone only if no later press has started the tone again.
      if (start !== this.starts || !this.sounding) return;
      this.cancelTimer();
      this.sounding = null;
      this.tone.setFrequency(this.pitch);
      this.changed();
    });
  }

  private cancelTimer(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }

  private changed(): void {
    if (!this.disposed) this.onChange(this.view);
  }
}

// Play a single tone for a specified duration
export async function playTone(
  frequency: number,
  duration: number = 1000,
  options: Omit<ToneGeneratorOptions, 'frequency'> = {}
): Promise<void> {
  const generator = new ToneGenerator({ ...options, frequency });
  await generator.start();
  return new Promise((resolve) => {
    setTimeout(() => {
      generator.stop();
      setTimeout(() => {
        generator.dispose();
        resolve();
      }, 100);
    }, duration);
  });
}
