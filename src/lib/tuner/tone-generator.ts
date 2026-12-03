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
// lies ahead of a fade-out to undo it: a linear fade-in ending 50 ms later,
// as before, took the gain of a tone stopped within those 50 ms back up.
//
// start() waits while the context resumes. The generator keeps whether the
// visitor last asked for a tone: a start overtaken by stop() or dispose()
// makes no voice, and neither does a second start() while the first one
// waits, so there is never a second oscillator that nothing can stop.
//
// While a tone sounds the generator holds a playback claim on the page's
// audio session (src/lib/audio/audio-session.ts), so that an iPhone set to
// silent plays it; the page stays on auto while the microphone is in use. The
// claim is taken in start(), before the context resumes, and given back by
// stop() (as the fade-out begins), by dispose() and by a start() whose
// context does not resume. A frequency, waveform or volume change keeps it.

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
  /** Whether the visitor last asked for a tone (start) or for silence (stop, dispose). */
  private wanted = false;
  /** The playback claim on the page's audio session, held from start() until the tone ends. */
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
      // (another start() got through) keeps the claim.
      if (!this.voice) this.giveSessionBack();
      throw error;
    }
  }

  stop(): void {
    this.wanted = false;
    const voice = this.voice;
    this.voice = null;
    if (voice && this.audioContext) this.releaseVoice(voice, this.audioContext);
    this.giveSessionBack();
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

  /** Fades a voice out from the gain it has; it stops itself and lets go of its own two nodes. */
  private releaseVoice({ oscillator, gain }: Voice, context: AudioContext): void {
    const now = context.currentTime;
    gain.gain.setTargetAtTime(0, now, FADE_OUT_TIME_CONSTANT);
    oscillator.addEventListener('ended', () => {
      oscillator.disconnect();
      gain.disconnect();
    });
    oscillator.stop(now + STOP_AFTER);
  }

  dispose(): void {
    // stop() also gives back the claim of a start() still waiting for the context.
    this.stop();
    const context = this.audioContext;
    this.audioContext = null;
    if (context && context.state !== 'closed') void context.close().catch(() => undefined);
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
