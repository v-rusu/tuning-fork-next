// The string buttons of the tuning fork pages, the Play/Stop button and the
// pitch select, through ToneControls (what useToneGenerator drives) and a real
// ToneGenerator on the fake AudioContext, with fake timers. "Sounding" means
// an oscillator started and not stopped; "lit" is the rule of
// StringToneButtons: playing, and the shown frequency within 1 Hz of the
// string's. Every test also checks the page's audio session claim, which a
// stopped tone gives back when its faded voice ends: advance() moves the
// timers and the fake audio clock on together, 10 ms at a time.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pageAudioSession } from '../../src/lib/audio/audio-session';
import { STRING_TONE_MS, ToneControls, ToneGenerator, type ToneView } from '../../src/lib/tuner/tone-generator';
import { FakeAudioContext, fakeNavigator } from './fakes';

/** Standard tuning, as the buttons list it (string 1 first). */
const [E4, B3, G3, D3, A2, E2] = [329.63, 246.94, 196, 146.83, 110, 82.41];
const STRINGS = [E4, B3, G3, D3, A2, E2];

let fake: ReturnType<typeof fakeNavigator>;

beforeEach(() => {
  vi.useFakeTimers();
  FakeAudioContext.created = [];
  FakeAudioContext.resumeFails = false;
  FakeAudioContext.autoResumeDefault = true;
  fake = fakeNavigator();
  vi.stubGlobal('navigator', fake.navigator);
  vi.stubGlobal('window', { AudioContext: FakeAudioContext });
});

afterEach(() => {
  // Never left on playback after silence: the page instance lives for the whole file.
  expect(pageAudioSession.type).toBe('auto');
  vi.useRealTimers();
  vi.unstubAllGlobals();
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

/** How long a stopped tone takes to fade out and end, in ms: ToneGenerator stops the oscillator 120 ms after the fade-out starts. */
const FADE_MS = 130;

/** A player at `pitch`, as the hook makes it, recording every view it is sent. */
function player(pitch = 440) {
  const generator = new ToneGenerator({ frequency: pitch });
  const views: ToneView[] = [];
  const errors: unknown[] = [];
  const controls = new ToneControls(generator, pitch, (view) => views.push(view), (error) => errors.push(error));
  // The context this generator will create on its first start.
  const index = FakeAudioContext.created.length;
  const oscillators = () => FakeAudioContext.created[index]?.oscillators ?? [];
  return {
    generator,
    controls,
    views,
    errors,
    oscillators,
    /** The frequencies of the oscillators that sound. */
    sounding: () => oscillators().filter((oscillator) => oscillator.running).map((oscillator) => oscillator.frequency.value),
    /** The string buttons lit, by frequency. */
    lit: () => STRINGS.filter((string) => controls.view.isPlaying && Math.abs(string - controls.view.frequency) < 1),
    dispose: () => {
      controls.dispose();
      generator.dispose();
    },
  };
}

describe('a string pressed with nothing sounding', () => {
  it('sounds two seconds and stops; meanwhile the player shows its frequency and lights its button, afterwards the fork pitch', async () => {
    const p = player(440);
    void p.controls.playString(E2);
    // The player changes with the press, before the context has resumed.
    expect(p.controls.view).toEqual({ isPlaying: true, frequency: E2 });
    await settle();
    expect(p.sounding()).toEqual([E2]);
    expect(p.lit()).toEqual([E2]);
    await advance(STRING_TONE_MS - 1);
    expect(p.sounding()).toEqual([E2]);
    await advance(1);
    expect(p.sounding()).toEqual([]);
    expect(p.controls.view).toEqual({ isPlaying: false, frequency: 440 });
    expect(p.lit()).toEqual([]);
    // The stop fades out: the oscillator ends later on the audio clock, and the page stays on playback until then.
    expect(p.oscillators()[0].stopAt).toBeGreaterThan(FakeAudioContext.created[0].currentTime);
    expect(fake.writes).toEqual(['playback']);
    await advance(FADE_MS);
    expect(p.oscillators()[0].ended).toBe(true);
    expect(fake.writes).toEqual(['playback', 'auto']);
    // The next Play plays the fork pitch, not the string's.
    await p.controls.toggle();
    expect(p.sounding()).toEqual([440]);
    p.dispose();
    expect(fake.writes).toEqual(['playback', 'auto', 'playback', 'auto']);
  });
});

describe('a string pressed during another string\'s two seconds', () => {
  it('moves the tone at once, for two seconds from this press; the earlier timer does nothing', async () => {
    const p = player(440);
    void p.controls.playString(E2);
    await advance(1500);
    void p.controls.playString(A2);
    await settle();
    expect(p.sounding()).toEqual([A2]);
    expect(p.oscillators()).toHaveLength(1);
    expect(p.lit()).toEqual([A2]);
    // Past the first press's two seconds: A2 still sounds.
    await advance(600);
    expect(p.sounding()).toEqual([A2]);
    expect(p.controls.view).toEqual({ isPlaying: true, frequency: A2 });
    await advance(STRING_TONE_MS - 600 - 1);
    expect(p.sounding()).toEqual([A2]);
    await advance(1);
    expect(p.sounding()).toEqual([]);
    expect(p.controls.view).toEqual({ isPlaying: false, frequency: 440 });
    await advance(FADE_MS);
    expect(fake.writes).toEqual(['playback', 'auto']);
    p.dispose();
  });

  it('six strings 300 ms apart: one tone after each press, at that string; none two seconds after the last; one playback, one auto', async () => {
    const p = player(432);
    for (const [index, string] of STRINGS.entries()) {
      if (index > 0) await advance(300);
      void p.controls.playString(string);
      await settle();
      expect(p.sounding()).toEqual([string]);
      expect(p.lit()).toEqual([string]);
      expect(p.controls.view).toEqual({ isPlaying: true, frequency: string });
    }
    expect(fake.writes).toEqual(['playback']);
    await advance(STRING_TONE_MS - 1);
    expect(p.sounding()).toEqual([E2]);
    await advance(1);
    expect(p.sounding()).toEqual([]);
    expect(p.controls.view).toEqual({ isPlaying: false, frequency: 432 });
    expect(fake.writes).toEqual(['playback']);
    await advance(FADE_MS);
    expect(fake.writes).toEqual(['playback', 'auto']);
    p.dispose();
  });
});

describe('a string pressed while Play\'s tone sounds', () => {
  it('moves the tone to the string until Stop, another string moves it again; Stop shows the fork pitch, and Play plays it', async () => {
    const p = player(432);
    await p.controls.toggle();
    expect(p.sounding()).toEqual([432]);
    void p.controls.playString(E2);
    expect(p.sounding()).toEqual([E2]);
    expect(p.controls.view).toEqual({ isPlaying: true, frequency: E2 });
    expect(p.lit()).toEqual([E2]);
    await advance(5000);
    expect(p.sounding()).toEqual([E2]);
    void p.controls.playString(A2);
    await advance(5000);
    expect(p.sounding()).toEqual([A2]);
    expect(p.oscillators()).toHaveLength(1);
    await p.controls.toggle();
    expect(p.sounding()).toEqual([]);
    expect(p.controls.view).toEqual({ isPlaying: false, frequency: 432 });
    expect(fake.writes).toEqual(['playback']);
    await advance(FADE_MS);
    expect(fake.writes).toEqual(['playback', 'auto']);
    await p.controls.toggle();
    expect(p.sounding()).toEqual([432]);
    p.dispose();
    expect(fake.writes).toEqual(['playback', 'auto', 'playback', 'auto']);
  });
});

describe('Play or Stop during a string\'s two seconds', () => {
  it('the button shows Stop, so a press stops the tone at once, and the timer then does nothing', async () => {
    const p = player(440);
    void p.controls.playString(E2);
    await advance(500);
    expect(p.controls.view.isPlaying).toBe(true);
    await p.controls.toggle();
    expect(p.sounding()).toEqual([]);
    expect(p.controls.view).toEqual({ isPlaying: false, frequency: 440 });
    expect(vi.getTimerCount()).toBe(0);
    const views = p.views.length;
    const [oscillator] = p.oscillators();
    await advance(FADE_MS);
    expect(fake.writes).toEqual(['playback', 'auto']);
    await advance(3000);
    expect(p.views).toHaveLength(views);
    expect(p.oscillators()).toHaveLength(1);
    expect(oscillator.stops).toBe(1);
    expect(fake.writes).toEqual(['playback', 'auto']);
    p.dispose();
  });

  it('pressed again, it plays the fork pitch until Stop, past the string\'s two seconds', async () => {
    const p = player(440);
    void p.controls.playString(E2);
    await advance(500);
    await p.controls.toggle();
    await advance(500);
    await p.controls.toggle();
    expect(p.sounding()).toEqual([440]);
    expect(p.controls.view).toEqual({ isPlaying: true, frequency: 440 });
    expect(p.lit()).toEqual([]);
    await advance(3000);
    expect(p.sounding()).toEqual([440]);
    // E2 was stopped at 500 ms and its fade had ended by 1000 ms: auto between the two tones.
    expect(fake.writes).toEqual(['playback', 'auto', 'playback']);
    await p.controls.toggle();
    expect(p.sounding()).toEqual([]);
    await advance(FADE_MS);
    expect(fake.writes).toEqual(['playback', 'auto', 'playback', 'auto']);
    p.dispose();
  });

  it('the hook\'s start() during a string moves the tone to the fork pitch until Stop', async () => {
    const p = player(440);
    void p.controls.playString(E2);
    await advance(500);
    await p.controls.play();
    expect(p.sounding()).toEqual([440]);
    await advance(3000);
    expect(p.sounding()).toEqual([440]);
    expect(p.controls.view).toEqual({ isPlaying: true, frequency: 440 });
    p.controls.stop();
    await advance(FADE_MS);
    expect(fake.writes).toEqual(['playback', 'auto']);
    p.dispose();
  });
});

describe('the pitch select', () => {
  it('during a string\'s two seconds: the string goes on; afterwards the player shows the new pitch and Play plays it', async () => {
    const p = player(440);
    void p.controls.playString(E2);
    await settle();
    p.controls.setPitch(432);
    expect(p.sounding()).toEqual([E2]);
    expect(p.controls.view).toEqual({ isPlaying: true, frequency: E2 });
    await advance(STRING_TONE_MS);
    expect(p.controls.view).toEqual({ isPlaying: false, frequency: 432 });
    await advance(FADE_MS);
    await p.controls.toggle();
    expect(p.sounding()).toEqual([432]);
    p.dispose();
    expect(fake.writes).toEqual(['playback', 'auto', 'playback', 'auto']);
  });

  it('with Play\'s tone, or a string held after it: the tone moves to the new pitch', async () => {
    const p = player(440);
    await p.controls.toggle();
    p.controls.setPitch(432);
    expect(p.sounding()).toEqual([432]);
    void p.controls.playString(A2);
    p.controls.setPitch(415);
    expect(p.sounding()).toEqual([415]);
    expect(p.controls.view).toEqual({ isPlaying: true, frequency: 415 });
    expect(p.lit()).toEqual([]);
    await advance(5000);
    expect(p.sounding()).toEqual([415]);
    expect(fake.writes).toEqual(['playback']);
    p.dispose();
    expect(fake.writes).toEqual(['playback', 'auto']);
  });

  it('with nothing sounding: the player shows it and Play plays it', async () => {
    const p = player(440);
    p.controls.setPitch(444);
    expect(p.controls.view).toEqual({ isPlaying: false, frequency: 444 });
    await p.controls.toggle();
    expect(p.sounding()).toEqual([444]);
    p.dispose();
  });
});

describe('fades and the claim', () => {
  it('a string pressed while the last tone fades out is not cut by it, and the page stays on playback', async () => {
    const p = player(440);
    void p.controls.playString(E2);
    await advance(STRING_TONE_MS);
    const [fading] = p.oscillators();
    expect(fading.stopAt).not.toBeNull();
    expect(fading.ended).toBe(false);
    void p.controls.playString(A2);
    await settle();
    expect(p.sounding()).toEqual([A2]);
    await advance(FADE_MS);
    expect(fading.ended).toBe(true);
    const [, next] = p.oscillators();
    expect(next.running).toBe(true);
    expect(next.disconnected).toBe(false);
    expect(fake.writes).toEqual(['playback']);
    await advance(STRING_TONE_MS);
    expect(p.sounding()).toEqual([]);
    await advance(FADE_MS);
    expect(fake.writes).toEqual(['playback', 'auto']);
    p.dispose();
  });

  it('Play pressed twice quickly (a double click) is on, then off: no tone is left, while the context resumes or not', async () => {
    const p = player(440);
    FakeAudioContext.autoResumeDefault = false;
    void p.controls.toggle();
    void p.controls.toggle();
    expect(p.controls.view).toEqual({ isPlaying: false, frequency: 440 });
    FakeAudioContext.created[0].finishResume();
    await settle();
    expect(p.oscillators()).toHaveLength(0);
    expect(fake.writes).toEqual(['playback', 'auto']);
    p.dispose();

    FakeAudioContext.autoResumeDefault = true;
    const q = player(440);
    await q.controls.toggle();
    await q.controls.toggle();
    expect(q.oscillators()).toHaveLength(1);
    expect(q.sounding()).toEqual([]);
    await advance(FADE_MS);
    expect(fake.writes).toEqual(['playback', 'auto', 'playback', 'auto']);
    q.dispose();
  });

  it('a start that fails shows the player stopped again and cancels the string\'s timer', async () => {
    FakeAudioContext.resumeFails = true;
    const p = player(440);
    void p.controls.playString(E2);
    expect(p.controls.view.isPlaying).toBe(true);
    await settle();
    expect(p.controls.view).toEqual({ isPlaying: false, frequency: 440 });
    expect(p.errors).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);
    expect(fake.writes).toEqual(['playback', 'auto']);
    p.dispose();
  });
});

describe('unmount (dispose)', () => {
  it('during a string\'s two seconds: the timer never fires, no update follows, the tone stops once', async () => {
    const p = player(440);
    void p.controls.playString(E2);
    await settle();
    const views = p.views.length;
    p.dispose();
    expect(vi.getTimerCount()).toBe(0);
    // Given back at once: the context is closed.
    expect(fake.writes).toEqual(['playback', 'auto']);
    await advance(3000);
    expect(p.views).toHaveLength(views);
    expect(p.oscillators()[0].stops).toBe(1);
    expect(fake.writes).toEqual(['playback', 'auto']);
  });

  it('while the context resumes: no tone, no update, no error', async () => {
    FakeAudioContext.autoResumeDefault = false;
    const p = player(440);
    void p.controls.playString(E2);
    const views = p.views.length;
    p.dispose();
    FakeAudioContext.created[0].finishResume();
    await advance(3000);
    expect(p.oscillators()).toHaveLength(0);
    expect(p.views).toHaveLength(views);
    expect(p.errors).toHaveLength(0);
    expect(fake.writes).toEqual(['playback', 'auto']);
  });
});
