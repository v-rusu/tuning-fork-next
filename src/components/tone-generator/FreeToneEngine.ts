import type { WaveformType } from '@/lib/tuner/tone-generator';
import { pageAudioSession, type Release } from '../../lib/audio/audio-session';

/**
 * Highest gain the tone generator can reach: the ceiling of the site's
 * existing `ToneGenerator` (src/lib/tuner/tone-generator.ts clamps its volume
 * to 0..1), so the generator is never louder than the tuning fork.
 */
export const MAX_GAIN = 1;

/** Time constant, in seconds, of every gain change: the tone fades in and out over a few milliseconds instead of clicking. */
const FADE_TIME_CONSTANT = 0.008;

/** Time constant, in seconds, of a frequency change while the tone plays: the pitch slides to the new value. */
const GLIDE_TIME_CONSTANT = 0.015;

/** A voice is stopped this long after its fade-out starts: 12 time constants, when its gain is below -100 dB. */
const STOP_AFTER = FADE_TIME_CONSTANT * 12;

interface Voice {
  oscillator: OscillatorNode;
  gain: GainNode;
}

export interface FreeToneSettings {
  frequency: number;
  waveform: WaveformType;
  /** 0 to 1, a fraction of `MAX_GAIN`. */
  volume: number;
}

type AudioContextConstructor = typeof AudioContext;

/** The browser's AudioContext, or undefined where the Web Audio API is missing. */
function audioContextClass(): AudioContextConstructor | undefined {
  if (typeof window === 'undefined') return undefined;
  return window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioContextConstructor }).webkitAudioContext;
}

/** Whether this browser has the Web Audio API. */
export const webAudioSupported = () => audioContextClass() !== undefined;

/**
 * The sound of the tone generator: one oscillator through one gain node.
 *
 * - Nothing touches the audio hardware before `start()`, which the page calls
 *   from a click or tap: the AudioContext is created there.
 * - Every change goes through `AudioParam.setTargetAtTime`, which starts from
 *   the parameter's current value: a start or stop fades over a few
 *   milliseconds, a new frequency glides there, and changes that arrive
 *   faster than the glide (a dragged slider) follow on without a jump. The
 *   oscillator's phase is the integral of its frequency, so the waveform
 *   stays continuous while the pitch moves.
 * - A new waveform cross-fades from the old oscillator to a new one.
 * - A stopped voice ends itself (`stop(when)` on the audio clock) and is
 *   disconnected on `ended`, so a quick stop and start cannot cut the new voice.
 * - From `start()` to `stop()` the engine holds a playback claim on the page's
 *   audio session (src/lib/audio/audio-session.ts), so that an iPhone set to
 *   silent plays the tone; the page stays on auto while the microphone is in
 *   use. The claim is taken before the context resumes and given back by
 *   `stop()` (as the fade-out starts), by `dispose()` and by a `start()` whose
 *   context does not resume. A frequency, volume or waveform change keeps it.
 */
export class FreeToneEngine {
  private context: AudioContext | null = null;
  private voice: Voice | null = null;
  /** Whether the visitor last asked to play; a start that resolves after a stop does nothing. */
  private wanted = false;
  private settings: FreeToneSettings;
  /** The playback claim on the page's audio session, held from `start()` to `stop()`. */
  private releaseSession: Release | null = null;

  constructor(settings: FreeToneSettings) {
    this.settings = { ...settings };
  }

  async start(): Promise<void> {
    this.wanted = true;
    if (!this.context) {
      const Context = audioContextClass();
      if (!Context) throw new Error('The Web Audio API is not available');
      this.context = new Context();
    }
    // Before the context resumes, inside the visitor's gesture, as the metronome does.
    this.releaseSession ??= pageAudioSession.playback();
    if (this.context.state !== 'running') {
      try {
        await this.context.resume();
      } catch (error) {
        this.giveSessionBack();
        throw error;
      }
    }
    if (!this.wanted || this.voice || !this.context) return;
    this.voice = this.startVoice(this.context);
  }

  stop(): void {
    this.wanted = false;
    if (this.voice && this.context) this.releaseVoice(this.voice, this.context);
    this.voice = null;
    this.giveSessionBack();
  }

  setFrequency(frequency: number): void {
    this.settings.frequency = frequency;
    if (this.voice && this.context) {
      this.voice.oscillator.frequency.setTargetAtTime(frequency, this.context.currentTime, GLIDE_TIME_CONSTANT);
    }
  }

  setVolume(volume: number): void {
    this.settings.volume = Math.min(1, Math.max(0, volume));
    if (this.voice && this.context) {
      this.voice.gain.gain.setTargetAtTime(this.gainValue(), this.context.currentTime, FADE_TIME_CONSTANT);
    }
  }

  setWaveform(waveform: WaveformType): void {
    if (waveform === this.settings.waveform) return;
    this.settings.waveform = waveform;
    if (this.voice && this.context) {
      this.releaseVoice(this.voice, this.context);
      this.voice = this.startVoice(this.context);
    }
  }

  /** Stops the tone and closes the AudioContext (when the island unmounts). */
  dispose(): void {
    this.stop();
    const context = this.context;
    this.context = null;
    if (context && context.state !== 'closed') void context.close().catch(() => undefined);
  }

  /** Gives the playback claim back, if the engine holds it. */
  private giveSessionBack(): void {
    this.releaseSession?.();
    this.releaseSession = null;
  }

  private gainValue(): number {
    return this.settings.volume * MAX_GAIN;
  }

  private startVoice(context: AudioContext): Voice {
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    oscillator.type = this.settings.waveform;
    oscillator.frequency.setValueAtTime(this.settings.frequency, now);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.setTargetAtTime(this.gainValue(), now, FADE_TIME_CONSTANT);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(now);
    return { oscillator, gain };
  }

  private releaseVoice({ oscillator, gain }: Voice, context: AudioContext): void {
    const now = context.currentTime;
    gain.gain.setTargetAtTime(0, now, FADE_TIME_CONSTANT);
    oscillator.addEventListener('ended', () => {
      oscillator.disconnect();
      gain.disconnect();
    });
    oscillator.stop(now + STOP_AFTER);
  }
}
