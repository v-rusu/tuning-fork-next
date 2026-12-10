// The string buttons under the tuner's meter (StringIndicator): a press plays
// that string's note, so that a guitarist can tune by ear, with or without
// the microphone. One implementation for the four tuner islands, which use it
// through src/hooks/useStringTone.ts. Pure: no React, and no browser API but
// those of the ToneGenerator it is handed, so tests/tuner/ runs it on a fake
// AudioContext with fake timers.
//
// The tone is the tuning fork's: ToneControls.playString on a ToneGenerator
// (src/lib/tuner/tone-generator.ts). A press with nothing sounding plays the
// string for STRING_TONE_MS (two seconds); a press on another string during
// them moves the tone there, for two seconds from that press. The generator
// takes the page's playback claim itself; while the tuner listens, the page's
// audio session stays on auto (src/lib/audio/audio-session.ts). Nothing here
// touches the microphone.
//
// The display hold: with the microphone on, the tuner hears the page's own
// note from the speaker and would show that string as in tune. So `held` is
// true from a press until the note has stopped and HOLD_AFTER_TONE_MS more,
// and the islands then show no pitch, neither on the meter nor on the string
// buttons. The tuner goes on listening meanwhile; nothing is stopped.

import { ANALYSIS_INTERVAL_MS, HOLD_MS } from './pitch-tracker';
import { WINDOW_SECONDS } from './pitch-detector';
import { ToneControls, type ToneSource, type ToneView, type WaveformType } from './tone-generator';
import type { StringDefinition } from '../data/instruments';

/**
 * The string tone's waveform. A triangle wave, as on the note pages: its few
 * overtones make the low strings audible on a phone's speaker, where a sine at
 * 82 Hz (E2) or 41 Hz (E1) is hardly heard.
 */
export const STRING_TONE_WAVEFORM: WaveformType = 'triangle';

/**
 * How long a stopped tone still sounds, in ms: ToneGenerator fades a stopped
 * voice out with a 10 ms time constant and stops its oscillator 12 time
 * constants later (`STOP_AFTER` in tone-generator.ts).
 */
export const TONE_FADE_MS = 120;

/**
 * Room for the audio path, in ms: the time the tone takes to reach the
 * speaker, and the microphone's sound to reach the analyser, which the page
 * does not measure. A margin, not a measurement; a Bluetooth speaker can be
 * slower than that.
 */
export const AUDIO_PATH_MS = 100;

/**
 * How long the display stays held after the note stops, in ms: 785. Until
 * then the tuner may still show the note it heard from the speaker:
 * - the stopped tone fades out for TONE_FADE_MS (120);
 * - an analysis finds it as long as its window, the last WINDOW_SECONDS of
 *   sound (165 ms, pitch-detector.ts), holds it;
 * - pitch-tracker.ts keeps showing the last pitch found for HOLD_MS (300) and
 *   clears it at a later analysis: tests/tuner/note-on-off.test.ts checks that
 *   the display is clear one window, HOLD_MS and two ANALYSIS_INTERVAL_MS (100)
 *   after a note ends;
 * - AUDIO_PATH_MS (100) for the speaker's and the microphone's latency.
 */
export const HOLD_AFTER_TONE_MS =
  TONE_FADE_MS + Math.round(WINDOW_SECONDS * 1000) + HOLD_MS + 2 * ANALYSIS_INTERVAL_MS + AUDIO_PATH_MS;

/**
 * ToneControls' own pitch is what its Play button plays. The tuner has no Play
 * button, so it is never heard; it is A4 only because ToneControls needs one.
 */
const UNUSED_PITCH = 440;

/** What the string buttons and the display show. */
export interface StringToneView {
  /** The frequency of the string whose note sounds, or null. */
  sounding: number | null;
  /** From a press until the note has stopped and HOLD_AFTER_TONE_MS more: the tuner shows no pitch. */
  held: boolean;
}

/** Before any press, and once the hold is over: nothing sounds, nothing is held. The server render uses it. */
export const SILENT: StringToneView = { sounding: null, held: false };

/**
 * A string button's accessible name and tooltip, from `tuner.playString`
 * ("Play {note} ({frequency} Hz)"): "Play E2 (82.4 Hz)", the frequency to one
 * decimal with the language's decimal sign (`tools.decimalSeparator`).
 */
export function playStringLabel(template: string, string: StringDefinition, decimalSeparator = '.'): string {
  const values: Record<string, string> = {
    note: `${string.note}${string.octave}`,
    frequency: string.frequency.toFixed(1).replace('.', decimalSeparator),
  };
  return template.replace(/\{(\w+)\}/g, (placeholder: string, key: string) => values[key] ?? placeholder);
}

/**
 * The string buttons of one tuner: plays a string's note through ToneControls
 * and keeps the view (`sounding`, `held`), which it sends to `onChange` on
 * every change. The hold follows the tone as ToneControls reports it: it
 * starts with a press, and its HOLD_AFTER_TONE_MS start when the tone stops,
 * so a press on another string, during the tone or during the hold after it,
 * moves the end of the hold with the tone. dispose(), for an island that
 * unmounts, cancels both timers and sends no update afterwards; the
 * generator is its owner's to dispose, which stops the tone.
 */
export class StringTone {
  private readonly controls: ToneControls;
  private readonly onChange: (view: StringToneView) => void;
  private current: StringToneView = SILENT;
  /** The timer that ends the hold, running from the tone's stop. */
  private holdTimer: ReturnType<typeof setTimeout> | null = null;
  private disposed = false;

  constructor(
    tone: ToneSource,
    onChange: (view: StringToneView) => void,
    onError: (error: unknown) => void = () => undefined,
  ) {
    this.onChange = onChange;
    this.controls = new ToneControls(tone, UNUSED_PITCH, (view) => this.toneChanged(view), onError);
  }

  get view(): StringToneView {
    return this.current;
  }

  /** A string button: that string's note for STRING_TONE_MS (`ToneControls.playString`). */
  play(frequency: number): Promise<void> {
    if (this.disposed) return Promise.resolve();
    return this.controls.playString(frequency);
  }

  dispose(): void {
    this.disposed = true;
    this.cancelHoldTimer();
    this.controls.dispose();
  }

  private toneChanged({ isPlaying, frequency }: ToneView): void {
    this.cancelHoldTimer();
    if (isPlaying) {
      this.show({ sounding: frequency, held: true });
      return;
    }
    this.show({ sounding: null, held: true });
    this.holdTimer = setTimeout(() => {
      this.holdTimer = null;
      this.show(SILENT);
    }, HOLD_AFTER_TONE_MS);
  }

  private show(view: StringToneView): void {
    if (this.disposed) return;
    if (view.sounding === this.current.sounding && view.held === this.current.held) return;
    this.current = view;
    this.onChange(view);
  }

  private cancelHoldTimer(): void {
    if (this.holdTimer !== null) clearTimeout(this.holdTimer);
    this.holdTimer = null;
  }
}
