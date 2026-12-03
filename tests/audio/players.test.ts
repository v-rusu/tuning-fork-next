// The two tone engines take the page's playback claim when a tone starts and
// give it back exactly once on every path that ends it: for a stopped tone, on
// the `ended` of its faded voice (the fake's audio clock reaches the stop time
// with `context.advance()` or `oscillator.end()`), so the page is still on
// playback while the tone fades out. They use the page
// instance, which reads the global navigator: each test gives it a fresh fake
// and ends with no claim held.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pageAudioSession } from '../../src/lib/audio/audio-session';
import { ToneGenerator, playTone } from '../../src/lib/tuner/tone-generator';
import { FreeToneEngine } from '../../src/components/tone-generator/FreeToneEngine';
import { FakeAudioContext, fakeNavigator } from './fakes';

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
  // No test may leave a claim behind: the page instance lives for the whole file.
  expect(pageAudioSession.type).toBe('auto');
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Lets pending promises settle. */
const settle = () => vi.advanceTimersByTimeAsync(0);

describe('ToneGenerator (tuning fork, pitch pages, note pages)', () => {
  /** The oscillators of a context that sound: started and not stopped. */
  const running = (context: FakeAudioContext) => context.oscillators.filter((oscillator) => oscillator.running);

  it('takes playback before the context resumes, keeps it while the stopped tone fades out, and gives it back on its ended', async () => {
    const generator = new ToneGenerator();
    FakeAudioContext.autoResumeDefault = false;
    const started = generator.start();
    const context = FakeAudioContext.created[0];
    // The context is still resuming: the claim is already taken.
    expect(fake.writes).toEqual(['playback']);
    expect(context.oscillators).toHaveLength(0);
    context.finishResume();
    await started;
    const [oscillator] = context.oscillators;
    expect(oscillator.started).toBe(true);
    generator.stop();
    // Fading out: still playback, until the stop time on the audio clock.
    expect(fake.type()).toBe('playback');
    context.advance(oscillator.stopAt! - 0.001);
    expect(fake.writes).toEqual(['playback']);
    context.advance(0.001);
    expect(oscillator.ended).toBe(true);
    expect(fake.writes).toEqual(['playback', 'auto']);
    await vi.advanceTimersByTimeAsync(100);
    generator.dispose();
    expect(fake.writes).toEqual(['playback', 'auto']);
  });

  it('a frequency, waveform or volume change while sounding writes nothing', async () => {
    const generator = new ToneGenerator();
    await generator.start();
    generator.setFrequency(432);
    generator.setWaveform('triangle');
    generator.setVolume(0.9);
    expect(fake.writes).toEqual(['playback']);
    generator.stop();
    generator.stop();
    expect(fake.writes).toEqual(['playback']);
    FakeAudioContext.created[0].advance(1);
    expect(fake.writes).toEqual(['playback', 'auto']);
    generator.dispose();
    expect(fake.writes).toEqual(['playback', 'auto']);
  });

  it('a start while sounding adds no oscillator and no claim', async () => {
    const generator = new ToneGenerator();
    await generator.start();
    await generator.start();
    expect(FakeAudioContext.created[0].oscillators).toHaveLength(1);
    expect(fake.writes).toEqual(['playback']);
    generator.dispose();
    expect(fake.writes).toEqual(['playback', 'auto']);
  });

  it('a tone fades in from silence and a stop fades it out from the gain it has, on the audio clock, with no timer', async () => {
    const generator = new ToneGenerator({ volume: 0.5 });
    await generator.start();
    const context = FakeAudioContext.created[0];
    const [oscillator] = context.oscillators;
    const [gain] = context.gains;
    expect(gain.gain.events).toEqual([
      { method: 'setValueAtTime', value: 0, time: 0 },
      { method: 'setTargetAtTime', value: 0.5, time: 0, timeConstant: expect.any(Number) },
    ]);
    context.currentTime = 3;
    generator.stop();
    // setTargetAtTime starts from the value the gain has at that time, and no
    // event after it remains to override it (a ramp of the fade-in ending later would).
    expect(gain.gain.events.at(-1)).toEqual({ method: 'setTargetAtTime', value: 0, time: 3, timeConstant: expect.any(Number) });
    expect(gain.gain.events.every((event) => event.time <= 3)).toBe(true);
    // The oscillator ends itself once the fade is inaudible, later on the audio clock: no timer.
    const { timeConstant } = gain.gain.events.at(-1)!;
    expect(oscillator.stopAt).toBeCloseTo(3 + 12 * timeConstant!, 9);
    expect(vi.getTimerCount()).toBe(0);
    expect(oscillator.disconnected).toBe(false);
    oscillator.end();
    expect(oscillator.disconnected).toBe(true);
    expect(gain.disconnected).toBe(true);
    generator.dispose();
  });

  it('a start right after a stop keeps its tone: each tone owns its nodes, and the old one ends on its own', async () => {
    const generator = new ToneGenerator();
    await generator.start();
    const context = FakeAudioContext.created[0];
    generator.stop();
    await generator.start();
    const [first, second] = context.oscillators;
    // The start came within the first tone's fade: the page stayed on playback throughout.
    expect(fake.writes).toEqual(['playback']);
    // Long after any fade the second tone sounds; the first was stopped once, ahead on the audio clock.
    await vi.advanceTimersByTimeAsync(5000);
    expect(second.running).toBe(true);
    expect(first.stops).toBe(1);
    expect(generator.getIsPlaying()).toBe(true);
    // The first tone's `ended` disconnects its own nodes and nothing else, and keeps the claim.
    context.advance(1);
    expect(first.ended).toBe(true);
    expect([first.disconnected, context.gains[0].disconnected]).toEqual([true, true]);
    expect([second.disconnected, context.gains[1].disconnected]).toEqual([false, false]);
    expect(fake.writes).toEqual(['playback']);
    generator.stop();
    expect(running(context)).toHaveLength(0);
    expect(fake.writes).toEqual(['playback']);
    context.advance(1);
    expect(fake.writes).toEqual(['playback', 'auto']);
    generator.dispose();
    expect(fake.writes).toEqual(['playback', 'auto']);
  });

  it('dispose during a fade-out gives the claim back at once; a late ended writes nothing more', async () => {
    const generator = new ToneGenerator();
    await generator.start();
    const context = FakeAudioContext.created[0];
    generator.stop();
    expect(fake.writes).toEqual(['playback']);
    generator.dispose();
    expect(fake.writes).toEqual(['playback', 'auto']);
    context.oscillators[0].end();
    expect(fake.writes).toEqual(['playback', 'auto']);
  });

  it('the microphone wins at every moment, the fade-out included', async () => {
    const generator = new ToneGenerator();
    await generator.start();
    const context = FakeAudioContext.created[0];
    generator.stop();
    // Fading out on playback; the tuner starts: auto at once.
    const microphone = pageAudioSession.microphone();
    expect(fake.writes).toEqual(['playback', 'auto']);
    // The fade's end changes nothing while the microphone is in use...
    context.advance(1);
    expect(fake.writes).toEqual(['playback', 'auto']);
    // ...nor does the tuner stopping afterwards: nothing sounds.
    microphone();
    expect(fake.writes).toEqual(['playback', 'auto']);
    generator.dispose();
  });

  it('a change after a stop leaves the fading tone alone and goes to the next one', async () => {
    const generator = new ToneGenerator({ frequency: 440 });
    await generator.start();
    const context = FakeAudioContext.created[0];
    generator.stop();
    const fadeOut = context.gains[0].gain.events.at(-1);
    generator.setFrequency(82.41);
    generator.setWaveform('square');
    generator.setVolume(0.9);
    const [first] = context.oscillators;
    expect(first.frequency.value).toBe(440);
    expect(first.type).toBe('sine');
    expect(context.gains[0].gain.events.at(-1)).toBe(fadeOut);
    await generator.start();
    const second = context.oscillators[1];
    expect([second.frequency.value, second.type]).toEqual([82.41, 'square']);
    expect(context.gains[1].gain.events.at(-1)).toMatchObject({ method: 'setTargetAtTime', value: 0.9 });
    generator.dispose();
  });

  it('dispose while sounding gives the claim back once and closes the context', async () => {
    const generator = new ToneGenerator();
    await generator.start();
    generator.dispose();
    generator.dispose();
    await vi.advanceTimersByTimeAsync(100);
    expect(fake.writes).toEqual(['playback', 'auto']);
    expect(FakeAudioContext.created[0].state).toBe('closed');
  });

  it('dispose while the context is still resuming gives the claim back once, and the late start makes no tone', async () => {
    const generator = new ToneGenerator();
    FakeAudioContext.autoResumeDefault = false;
    const started = generator.start();
    const context = FakeAudioContext.created[0];
    generator.dispose();
    expect(fake.writes).toEqual(['playback', 'auto']);
    context.finishResume();
    // The start was overtaken: it makes nothing, and it is not an error.
    await expect(started).resolves.toBeUndefined();
    expect(context.oscillators).toHaveLength(0);
    expect(fake.writes).toEqual(['playback', 'auto']);
  });

  it('a context that does not resume gives the claim back and the error goes on to the caller', async () => {
    FakeAudioContext.resumeFails = true;
    const generator = new ToneGenerator();
    await expect(generator.start()).rejects.toThrow('not allowed');
    expect(fake.writes).toEqual(['playback', 'auto']);
    generator.dispose();
    expect(fake.writes).toEqual(['playback', 'auto']);
  });

  it('two starts while the context resumes leave one oscillator and one claim, and a stop silences it', async () => {
    const generator = new ToneGenerator();
    FakeAudioContext.autoResumeDefault = false;
    const first = generator.start();
    const second = generator.start();
    const context = FakeAudioContext.created[0];
    context.finishResume();
    await Promise.all([first, second]);
    expect(context.oscillators).toHaveLength(1);
    expect(fake.writes).toEqual(['playback']);
    generator.stop();
    expect(running(context)).toHaveLength(0);
    context.advance(1);
    expect(fake.writes).toEqual(['playback', 'auto']);
    generator.dispose();
  });

  it('a stop while the context resumes gives the claim back at once, and no tone starts afterwards', async () => {
    const generator = new ToneGenerator();
    FakeAudioContext.autoResumeDefault = false;
    const started = generator.start();
    const context = FakeAudioContext.created[0];
    generator.stop();
    expect(fake.writes).toEqual(['playback', 'auto']);
    context.finishResume();
    await started;
    expect(context.oscillators).toHaveLength(0);
    expect(generator.getIsPlaying()).toBe(false);
    generator.dispose();
    expect(fake.writes).toEqual(['playback', 'auto']);
  });

  it('a stop, then a start while the context resumes: the new tone sounds and keeps its claim', async () => {
    const generator = new ToneGenerator();
    await generator.start();
    const context = FakeAudioContext.created[0];
    generator.stop();
    context.state = 'suspended';
    context.autoResume = false;
    const started = generator.start();
    await vi.advanceTimersByTimeAsync(60);
    context.finishResume();
    await started;
    expect(context.oscillators[1].running).toBe(true);
    // The first tone was still fading when the second was asked for: one claim throughout.
    expect(fake.writes).toEqual(['playback']);
    generator.stop();
    generator.dispose();
    expect(fake.writes).toEqual(['playback', 'auto']);
  });

  it('a stop, its fade ending, then a start: auto between the two tones, playback again for the second', async () => {
    const generator = new ToneGenerator();
    await generator.start();
    const context = FakeAudioContext.created[0];
    generator.stop();
    context.advance(1);
    await generator.start();
    expect(fake.writes).toEqual(['playback', 'auto', 'playback']);
    generator.dispose();
    expect(fake.writes).toEqual(['playback', 'auto', 'playback', 'auto']);
  });

  it('start, stop, start while the context resumes: one tone sounds, with the claim of the last start', async () => {
    const generator = new ToneGenerator();
    await generator.start();
    const context = FakeAudioContext.created[0];
    generator.stop();
    context.state = 'suspended';
    context.autoResume = false;
    const first = generator.start();
    generator.stop();
    const second = generator.start();
    context.finishResume();
    await Promise.all([first, second]);
    expect(context.oscillators).toHaveLength(2);
    expect(running(context)).toEqual([context.oscillators[1]]);
    // The first tone's fade held the claim while the others were asked for: no auto in between.
    expect(fake.writes).toEqual(['playback']);
    generator.stop();
    expect(running(context)).toHaveLength(0);
    context.advance(1);
    expect(fake.writes).toEqual(['playback', 'auto']);
    generator.dispose();
    expect(fake.writes).toEqual(['playback', 'auto']);
  });

  it('two generators: one stopping keeps playback while the other sounds, and auto comes after the last fade', async () => {
    const fork = new ToneGenerator();
    const note = new ToneGenerator({ waveform: 'triangle' });
    await fork.start();
    await note.start();
    fork.stop();
    FakeAudioContext.created[0].advance(1);
    expect(fake.type()).toBe('playback');
    note.stop();
    expect(fake.writes).toEqual(['playback']);
    FakeAudioContext.created[1].advance(1);
    expect(fake.writes).toEqual(['playback', 'auto']);
    fork.dispose();
    note.dispose();
    expect(fake.writes).toEqual(['playback', 'auto']);
  });

  it('playTone with a duration: playback for the duration and the fade-out, then auto, once', async () => {
    const done = playTone(440, 1000);
    await settle();
    expect(fake.writes).toEqual(['playback']);
    await vi.advanceTimersByTimeAsync(1000);
    // Stopped, fading out.
    expect(fake.writes).toEqual(['playback']);
    // Disposed 100 ms later (the fake's clock has not reached the stop time): auto then.
    await vi.advanceTimersByTimeAsync(100);
    expect(fake.writes).toEqual(['playback', 'auto']);
    await vi.advanceTimersByTimeAsync(200);
    await done;
    expect(fake.writes).toEqual(['playback', 'auto']);
  });

  it('with the microphone in use, a tone writes nothing and still starts', async () => {
    const microphone = pageAudioSession.microphone();
    const generator = new ToneGenerator();
    await generator.start();
    expect(FakeAudioContext.created[0].oscillators[0].started).toBe(true);
    expect(fake.writes).toEqual([]);
    microphone();
    expect(fake.writes).toEqual(['playback']);
    generator.dispose();
    expect(fake.writes).toEqual(['playback', 'auto']);
  });

  it('without the API the tone still starts and nothing is written', async () => {
    const plain = { userAgent: 'test' };
    vi.stubGlobal('navigator', plain);
    const generator = new ToneGenerator();
    await generator.start();
    expect(FakeAudioContext.created[0].oscillators[0].started).toBe(true);
    generator.dispose();
    expect(plain).toEqual({ userAgent: 'test' });
  });
});


describe('FreeToneEngine (tone generator, test tones)', () => {
  const settings = { frequency: 1000, waveform: 'sine' as const, volume: 0.25 };

  it('takes playback before the context resumes, keeps it while the stopped voice fades out, and gives it back on its ended', async () => {
    const engine = new FreeToneEngine(settings);
    FakeAudioContext.autoResumeDefault = false;
    const started = engine.start();
    const context = FakeAudioContext.created[0];
    expect(fake.writes).toEqual(['playback']);
    expect(context.oscillators).toHaveLength(0);
    context.finishResume();
    await started;
    const [oscillator] = context.oscillators;
    expect(oscillator.started).toBe(true);
    engine.stop();
    // The voice ends itself later on the audio clock (`stop(when)`); until then, playback.
    expect(oscillator.stopAt).toBeGreaterThan(context.currentTime);
    context.advance(oscillator.stopAt! - 0.001);
    expect(fake.writes).toEqual(['playback']);
    context.advance(0.001);
    expect(fake.writes).toEqual(['playback', 'auto']);
    engine.dispose();
    expect(fake.writes).toEqual(['playback', 'auto']);
  });

  it('a start during the fade-out keeps playback, with no auto in between', async () => {
    const engine = new FreeToneEngine(settings);
    await engine.start();
    const context = FakeAudioContext.created[0];
    engine.stop();
    await engine.start();
    expect(context.oscillators).toHaveLength(2);
    context.advance(1);
    expect(context.oscillators[0].ended).toBe(true);
    expect(fake.writes).toEqual(['playback']);
    engine.stop();
    context.advance(1);
    expect(fake.writes).toEqual(['playback', 'auto']);
    engine.dispose();
  });

  it('the microphone wins during the fade-out too', async () => {
    const engine = new FreeToneEngine(settings);
    await engine.start();
    engine.stop();
    const microphone = pageAudioSession.microphone();
    expect(fake.writes).toEqual(['playback', 'auto']);
    FakeAudioContext.created[0].advance(1);
    microphone();
    expect(fake.writes).toEqual(['playback', 'auto']);
    engine.dispose();
  });

  it('dispose during a fade-out gives the claim back at once; a late ended writes nothing more', async () => {
    const engine = new FreeToneEngine(settings);
    await engine.start();
    engine.stop();
    expect(fake.writes).toEqual(['playback']);
    engine.dispose();
    expect(fake.writes).toEqual(['playback', 'auto']);
    FakeAudioContext.created[0].oscillators[0].end();
    expect(fake.writes).toEqual(['playback', 'auto']);
  });

  it('a frequency, volume or waveform change while sounding writes nothing, the cross-fade included', async () => {
    const engine = new FreeToneEngine(settings);
    await engine.start();
    engine.setFrequency(2000);
    engine.setVolume(0.8);
    engine.setWaveform('square');
    engine.setWaveform('sawtooth');
    const context = FakeAudioContext.created[0];
    expect(context.oscillators).toHaveLength(3);
    context.oscillators[0].end();
    context.oscillators[1].end();
    expect(fake.writes).toEqual(['playback']);
    engine.stop();
    engine.stop();
    expect(fake.writes).toEqual(['playback']);
    context.oscillators[2].end();
    expect(fake.writes).toEqual(['playback', 'auto']);
    engine.dispose();
  });

  it('a start while already sounding takes no second claim', async () => {
    const engine = new FreeToneEngine(settings);
    await engine.start();
    await engine.start();
    expect(FakeAudioContext.created[0].oscillators).toHaveLength(1);
    engine.stop();
    FakeAudioContext.created[0].advance(1);
    expect(fake.writes).toEqual(['playback', 'auto']);
    engine.dispose();
  });

  it('a stop while the context resumes gives the claim back, and no voice starts afterwards', async () => {
    const engine = new FreeToneEngine(settings);
    await engine.start();
    engine.stop();
    const context = FakeAudioContext.created[0];
    // The first voice's fade has ended.
    context.advance(1);
    context.state = 'suspended';
    context.autoResume = false;
    const started = engine.start();
    engine.stop();
    // No voice exists and none fades: given back at once.
    expect(fake.writes).toEqual(['playback', 'auto', 'playback', 'auto']);
    context.finishResume();
    await started;
    expect(context.oscillators).toHaveLength(1);
    expect(fake.writes).toEqual(['playback', 'auto', 'playback', 'auto']);
    engine.dispose();
  });

  it('a stop and a new start while the context resumes: one voice, one claim', async () => {
    const engine = new FreeToneEngine(settings);
    await engine.start();
    engine.stop();
    const context = FakeAudioContext.created[0];
    context.state = 'suspended';
    context.autoResume = false;
    const first = engine.start();
    engine.stop();
    const second = engine.start();
    context.finishResume();
    await Promise.all([first, second]);
    expect(context.oscillators.filter((oscillator) => oscillator.stopAt === null)).toHaveLength(1);
    expect(fake.type()).toBe('playback');
    engine.stop();
    expect(fake.type()).toBe('playback');
    context.advance(1);
    expect(fake.type()).toBe('auto');
    expect(fake.writes).toEqual(['playback', 'auto']);
    engine.dispose();
  });

  it('dispose while sounding, or while the context resumes, gives the claim back once', async () => {
    const engine = new FreeToneEngine(settings);
    await engine.start();
    engine.dispose();
    engine.dispose();
    expect(fake.writes).toEqual(['playback', 'auto']);

    const other = new FreeToneEngine(settings);
    FakeAudioContext.autoResumeDefault = false;
    const started = other.start();
    other.dispose();
    FakeAudioContext.created.at(-1)!.finishResume();
    await started;
    expect(FakeAudioContext.created.at(-1)!.oscillators).toHaveLength(0);
    expect(fake.writes).toEqual(['playback', 'auto', 'playback', 'auto']);
  });

  it('a context that does not resume gives the claim back and the error goes on to the caller', async () => {
    FakeAudioContext.resumeFails = true;
    const engine = new FreeToneEngine(settings);
    await expect(engine.start()).rejects.toThrow('not allowed');
    expect(fake.writes).toEqual(['playback', 'auto']);
    engine.dispose();
    expect(fake.writes).toEqual(['playback', 'auto']);
  });

  it('without Web Audio it throws before claiming anything', async () => {
    vi.stubGlobal('window', {});
    const engine = new FreeToneEngine(settings);
    await expect(engine.start()).rejects.toThrow('not available');
    engine.dispose();
    expect(fake.writes).toEqual([]);
  });

  it('with the microphone in use a tone writes nothing; the tuner stopping hands playback to it', async () => {
    const microphone = pageAudioSession.microphone();
    const engine = new FreeToneEngine(settings);
    await engine.start();
    expect(fake.writes).toEqual([]);
    microphone();
    expect(fake.type()).toBe('playback');
    engine.stop();
    expect(fake.writes).toEqual(['playback']);
    FakeAudioContext.created[0].advance(1);
    expect(fake.writes).toEqual(['playback', 'auto']);
    engine.dispose();
  });
});
