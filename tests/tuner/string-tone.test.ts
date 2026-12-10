// The tuner's string buttons (src/lib/tuner/string-tone.ts): a press plays
// the string's note through the tuning fork's ToneControls and a real
// ToneGenerator on the fake AudioContext of tests/audio/fakes.ts, with fake
// timers, and holds the display from the press until the note has stopped and
// HOLD_AFTER_TONE_MS more. "Sounding" means an oscillator started and not
// stopped. The last part replays a stopped tone through the detector and the
// tracker, as useTuner runs them, to show where the length of the hold comes from.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import en from '../../src/i18n/locales/en.json';
import es from '../../src/i18n/locales/es.json';
import de from '../../src/i18n/locales/de.json';
import fr from '../../src/i18n/locales/fr.json';
import { pageAudioSession } from '../../src/lib/audio/audio-session';
import { analysisSize, detectPitch, WINDOW_SECONDS } from '../../src/lib/tuner/pitch-detector';
import { ANALYSIS_INTERVAL_MS, createPitchTracker, HOLD_MS } from '../../src/lib/tuner/pitch-tracker';
import { frequencyToNote } from '../../src/lib/tuner/notes';
import { STRING_TONE_MS, ToneGenerator } from '../../src/lib/tuner/tone-generator';
import {
  AUDIO_PATH_MS,
  HOLD_AFTER_TONE_MS,
  playStringLabel,
  SILENT,
  STRING_TONE_WAVEFORM,
  StringTone,
  TONE_FADE_MS,
  type StringToneView,
} from '../../src/lib/tuner/string-tone';
import { createString } from '../../src/lib/data/instruments';
import { FakeAudioContext, fakeNavigator } from '../audio/fakes';

const [E2, A2, D3] = [createString('E', 2), createString('A', 2), createString('D', 3)];

let fake: ReturnType<typeof fakeNavigator>;
let getUserMedia: ReturnType<typeof vi.fn>;
/** The unmount of every island the test made, which may be called twice. */
const mounted: (() => void)[] = [];

beforeEach(() => {
  vi.useFakeTimers();
  FakeAudioContext.created = [];
  FakeAudioContext.resumeFails = false;
  FakeAudioContext.autoResumeDefault = true;
  fake = fakeNavigator();
  getUserMedia = vi.fn();
  vi.stubGlobal('navigator', { ...fake.navigator, mediaDevices: { getUserMedia } });
  vi.stubGlobal('window', { AudioContext: FakeAudioContext });
});

afterEach(() => {
  // Never left on playback after silence: the page instance lives for the whole file. A test that
  // failed before its unmount is cleaned up here, so that the next one starts from auto.
  const type = pageAudioSession.type;
  for (const unmount of mounted.splice(0)) unmount();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  expect(type).toBe('auto');
  // A press never asks for the microphone.
  expect(getUserMedia).not.toHaveBeenCalled();
});

/** Lets pending promises settle. */
const settle = () => vi.advanceTimersByTimeAsync(0);

/** Moves the timers and every context's audio clock on by `ms`, 10 ms at a time. */
async function advance(ms: number) {
  for (let left = ms; left > 0; left -= 10) {
    const step = Math.min(10, left);
    await vi.advanceTimersByTimeAsync(step);
    for (const context of FakeAudioContext.created) context.advance(step / 1000);
  }
}

/** The string buttons of one island, as useStringTone makes them, recording every view sent. */
function buttons() {
  const generator = new ToneGenerator({ waveform: STRING_TONE_WAVEFORM });
  const views: StringToneView[] = [];
  const tone = new StringTone(generator, (view) => views.push(view));
  const oscillators = () => FakeAudioContext.created[0]?.oscillators ?? [];
  /** What the island does on unmount. */
  const unmount = () => {
    tone.dispose();
    generator.dispose();
  };
  mounted.push(unmount);
  return {
    tone,
    views,
    oscillators,
    /** The frequencies of the oscillators that sound. */
    sounding: () => oscillators().filter((oscillator) => oscillator.running).map((oscillator) => oscillator.frequency.value),
    unmount,
  };
}

const sounding = (string: { frequency: number }): StringToneView => ({ sounding: string.frequency, held: true });
const heldAfter: StringToneView = { sounding: null, held: true };

describe('before any press', () => {
  it('nothing sounds and nothing is held, however long the page waits; no audio context is made', async () => {
    const b = buttons();
    expect(b.tone.view).toEqual(SILENT);
    expect(SILENT).toEqual({ sounding: null, held: false });
    await advance(5000);
    expect(b.tone.view).toEqual(SILENT);
    expect(b.views).toEqual([]);
    expect(FakeAudioContext.created).toHaveLength(0);
    b.unmount();
  });
});

describe('a press', () => {
  it('starts one oscillator at the string\'s frequency, a triangle wave, for two seconds', async () => {
    const b = buttons();
    void b.tone.play(E2.frequency);
    // The view changes with the press, before the context has resumed.
    expect(b.tone.view).toEqual(sounding(E2));
    await settle();
    expect(b.sounding()).toEqual([E2.frequency]);
    expect(b.oscillators()).toHaveLength(1);
    expect(b.oscillators()[0].type).toBe('triangle');
    expect(fake.writes).toEqual(['playback']);
    await advance(STRING_TONE_MS - 1);
    expect(b.sounding()).toEqual([E2.frequency]);
    await advance(1);
    expect(b.sounding()).toEqual([]);
    await advance(TONE_FADE_MS + 10);
    expect(fake.writes).toEqual(['playback', 'auto']);
    b.unmount();
  });
});

describe('the display hold', () => {
  it('lasts from the press until the tone has ended plus HOLD_AFTER_TONE_MS', async () => {
    const b = buttons();
    void b.tone.play(A2.frequency);
    expect(b.tone.view).toEqual(sounding(A2));
    await advance(STRING_TONE_MS - 1);
    expect(b.tone.view).toEqual(sounding(A2));
    await advance(1);
    // The tone has stopped: the button is back at rest, the display still held.
    expect(b.sounding()).toEqual([]);
    expect(b.tone.view).toEqual(heldAfter);
    await advance(HOLD_AFTER_TONE_MS - 1);
    expect(b.tone.view).toEqual(heldAfter);
    await advance(1);
    expect(b.tone.view).toEqual(SILENT);
    expect(b.views).toEqual([sounding(A2), heldAfter, SILENT]);
    expect(vi.getTimerCount()).toBe(0);
    b.unmount();
  });

  it('moves with a press on another string during the tone: two seconds from that press, then the hold', async () => {
    const b = buttons();
    void b.tone.play(E2.frequency);
    await advance(1500);
    void b.tone.play(A2.frequency);
    await settle();
    expect(b.sounding()).toEqual([A2.frequency]);
    expect(b.oscillators()).toHaveLength(1);
    expect(b.tone.view).toEqual(sounding(A2));
    // Past the first press's two seconds and its hold: A2 still sounds, the display is still held.
    await advance(STRING_TONE_MS - 1500 + HOLD_AFTER_TONE_MS);
    expect(b.tone.view).toEqual(sounding(A2));
    await advance(1500 - HOLD_AFTER_TONE_MS - 1);
    expect(b.tone.view).toEqual(sounding(A2));
    await advance(1);
    expect(b.sounding()).toEqual([]);
    expect(b.tone.view).toEqual(heldAfter);
    await advance(HOLD_AFTER_TONE_MS - 1);
    expect(b.tone.view).toEqual(heldAfter);
    await advance(1);
    expect(b.tone.view).toEqual(SILENT);
    b.unmount();
  });

  it('moves with a press during the hold after a tone: the earlier hold\'s end does nothing', async () => {
    const b = buttons();
    void b.tone.play(E2.frequency);
    await advance(STRING_TONE_MS + 300);
    expect(b.tone.view).toEqual(heldAfter);
    void b.tone.play(D3.frequency);
    await settle();
    expect(b.tone.view).toEqual(sounding(D3));
    expect(b.sounding()).toEqual([D3.frequency]);
    // Where the first hold would have ended.
    await advance(HOLD_AFTER_TONE_MS - 300);
    expect(b.tone.view).toEqual(sounding(D3));
    await advance(STRING_TONE_MS - (HOLD_AFTER_TONE_MS - 300));
    expect(b.tone.view).toEqual(heldAfter);
    await advance(HOLD_AFTER_TONE_MS - 1);
    expect(b.tone.view).toEqual(heldAfter);
    await advance(1);
    expect(b.tone.view).toEqual(SILENT);
    expect(b.views).toEqual([sounding(E2), heldAfter, sounding(D3), heldAfter, SILENT]);
    b.unmount();
  });

  it('a press on the string that sounds starts its two seconds again', async () => {
    const b = buttons();
    void b.tone.play(E2.frequency);
    await advance(1000);
    void b.tone.play(E2.frequency);
    await advance(STRING_TONE_MS - 1);
    expect(b.tone.view).toEqual(sounding(E2));
    expect(b.sounding()).toEqual([E2.frequency]);
    await advance(1);
    expect(b.tone.view).toEqual(heldAfter);
    await advance(HOLD_AFTER_TONE_MS);
    expect(b.tone.view).toEqual(SILENT);
    b.unmount();
  });
});

describe('unmount', () => {
  it('during the tone: the tone stops, no timer is left and no update follows', async () => {
    const b = buttons();
    void b.tone.play(E2.frequency);
    await settle();
    const views = b.views.length;
    b.unmount();
    expect(b.sounding()).toEqual([]);
    expect(b.oscillators()[0].stops).toBe(1);
    expect(vi.getTimerCount()).toBe(0);
    expect(fake.writes).toEqual(['playback', 'auto']);
    await advance(STRING_TONE_MS + HOLD_AFTER_TONE_MS + 1000);
    expect(b.views).toHaveLength(views);
    // A press after unmount does nothing.
    await b.tone.play(A2.frequency);
    expect(b.oscillators()).toHaveLength(1);
    expect(b.views).toHaveLength(views);
  });

  it('during the hold after the tone: no timer is left and no update follows', async () => {
    const b = buttons();
    void b.tone.play(E2.frequency);
    await advance(STRING_TONE_MS + 100);
    const views = b.views.length;
    b.unmount();
    expect(vi.getTimerCount()).toBe(0);
    await advance(HOLD_AFTER_TONE_MS);
    expect(b.views).toHaveLength(views);
  });
});

describe('the labels', () => {
  const files = { en, es, de, fr } as const;

  it('say what a press does, as the tuning fork\'s string buttons word it, with each language\'s decimal sign', () => {
    const expected = {
      en: 'Play E2 (82.4 Hz)',
      es: 'Reproducir E2 (82,4 Hz)',
      de: 'E2 abspielen (82,4 Hz)',
      fr: 'Écouter E2 (82,4 Hz)',
    };
    for (const [locale, file] of Object.entries(files)) {
      expect(file.tuner.playString, locale).toBe(file.tuningFork.playString);
      expect(playStringLabel(file.tuner.playString, E2, file.tools.decimalSeparator), locale).toBe(
        expected[locale as keyof typeof expected]
      );
    }
  });

  it('the how-to text of the tuner pages says that a press plays the note for two seconds', () => {
    expect(STRING_TONE_MS).toBe(2000);
    const words = { en: 'two seconds', es: 'dos segundos', de: 'zwei Sekunden', fr: 'deux secondes' };
    for (const [locale, file] of Object.entries(files)) {
      expect(file.tools.tunerPages.howToText, locale).toContain(words[locale as keyof typeof words]);
    }
  });
});

describe('where HOLD_AFTER_TONE_MS comes from', () => {
  it('TONE_FADE_MS is how long a real ToneGenerator lets a stopped tone fade before its oscillator stops', async () => {
    const generator = new ToneGenerator();
    await generator.start();
    const context = FakeAudioContext.created[0];
    context.advance(1);
    generator.stop();
    const [oscillator] = context.oscillators;
    expect(Math.round((oscillator.stopAt! - context.currentTime) * 1000)).toBe(TONE_FADE_MS);
    generator.dispose();
  });

  it('is the fade, one analysis window, the tracker\'s HOLD_MS, two analysis intervals and the audio path', () => {
    expect(HOLD_AFTER_TONE_MS).toBe(TONE_FADE_MS + WINDOW_SECONDS * 1000 + HOLD_MS + 2 * ANALYSIS_INTERVAL_MS + AUDIO_PATH_MS);
    expect(HOLD_AFTER_TONE_MS).toBe(785);
  });

  // The page's tone as the microphone gets it, at 48 kHz: a triangle wave at
  // the string's frequency, faded in and out as ToneGenerator fades it (time
  // constants of 15 and 10 ms, silent after TONE_FADE_MS), analysed every
  // ANALYSIS_INTERVAL_MS on the latest analysisSize samples through the
  // tracker, as useTuner does, the first analysis `offsetMs` later than the
  // buffer allows. No room, no latency.
  const SAMPLE_RATE = 48000;

  function replayStoppedTone(frequency: number, offsetMs: number) {
    const leadMs = 500;
    const tailMs = 1500;
    const at = (ms: number) => Math.round((ms / 1000) * SAMPLE_RATE);
    const signal = new Float32Array(at(leadMs + STRING_TONE_MS + tailMs));
    const stop = at(leadMs + STRING_TONE_MS);
    const silentFrom = stop + at(TONE_FADE_MS);
    for (let i = at(leadMs); i < silentFrom; i++) {
      const t = (i - at(leadMs)) / SAMPLE_RATE;
      const triangle = 1 - 4 * Math.abs(((t * frequency) % 1) - 0.5);
      const fadeIn = 1 - Math.exp(-t / 0.015);
      const fadeOut = i < stop ? 1 : Math.exp(-(i - stop) / SAMPLE_RATE / 0.01);
      signal[i] = 0.3 * triangle * fadeIn * fadeOut;
    }
    const size = analysisSize(SAMPLE_RATE);
    const tracker = createPitchTracker();
    const shown: { ms: number; frequency: number | null }[] = [];
    for (let ms = (size / SAMPLE_RATE) * 1000 + offsetMs; at(ms) <= signal.length; ms += ANALYSIS_INTERVAL_MS) {
      const end = at(ms);
      shown.push({ ms, frequency: tracker.update(detectPitch(signal.subarray(end - size, end), SAMPLE_RATE), ms)?.frequency ?? null });
    }
    return { shown, stopMs: leadMs + STRING_TONE_MS };
  }

  for (const string of [createString('B', 0), createString('E', 1), E2, A2, createString('G', 3), createString('E', 4)]) {
    it(`${string.note}${string.octave}: the tuner shows the page's tone in tune, goes on showing it after the stop, and never once the hold is over`, () => {
      for (const offsetMs of [0, 10, 20, 30, 40]) {
        const label = `${string.note}${string.octave}, analyses offset by ${offsetMs} ms`;
        const { shown, stopMs } = replayStoppedTone(string.frequency, offsetMs);
        const heard = shown.filter((s) => s.frequency !== null);
        // Without the hold the tuner would show the string, in tune.
        expect(heard.length, label).toBeGreaterThan(10);
        for (const { frequency } of heard) {
          const reading = frequencyToNote(frequency!);
          expect(`${reading.note}${reading.octave}`, label).toBe(`${string.note}${string.octave}`);
          expect(Math.abs(reading.cents), label).toBeLessThanOrEqual(5);
        }
        // The tracker goes on showing it for most of HOLD_MS after the stop: a hold that ended with the tone would let it through.
        const lastShown = Math.max(...heard.map((s) => s.ms));
        expect(lastShown - stopMs, label).toBeGreaterThanOrEqual(HOLD_MS - 2 * ANALYSIS_INTERVAL_MS);
        // From the end of the hold (less the audio path's latency, which this replay does not have) nothing is shown.
        const holdEnd = stopMs + HOLD_AFTER_TONE_MS - AUDIO_PATH_MS;
        expect(shown.filter((s) => s.ms >= holdEnd).every((s) => s.frequency === null), label).toBe(true);
      }
    });
  }
});
