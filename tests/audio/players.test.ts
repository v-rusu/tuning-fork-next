// The two tone engines take the page's playback claim when a tone starts and
// give it back exactly once on every path that ends it. They use the page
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
  it('takes playback before the context resumes and gives it back on stop', async () => {
    const generator = new ToneGenerator();
    FakeAudioContext.autoResumeDefault = false;
    const started = generator.start();
    const context = FakeAudioContext.created[0];
    // The context is still resuming: the claim is already taken.
    expect(fake.writes).toEqual(['playback']);
    expect(context.oscillators).toHaveLength(0);
    context.finishResume();
    await started;
    expect(context.oscillators[0].started).toBe(true);
    generator.stop();
    expect(fake.writes).toEqual(['playback', 'auto']);
    await vi.advanceTimersByTimeAsync(100);
    expect(fake.writes).toEqual(['playback', 'auto']);
    generator.dispose();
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
    expect(fake.writes).toEqual(['playback', 'auto']);
    generator.dispose();
    expect(fake.writes).toEqual(['playback', 'auto']);
  });

  it('dispose while sounding gives the claim back once', async () => {
    const generator = new ToneGenerator();
    await generator.start();
    generator.dispose();
    generator.dispose();
    await vi.advanceTimersByTimeAsync(100);
    expect(fake.writes).toEqual(['playback', 'auto']);
  });

  it('dispose while the context is still resuming gives the claim back once, and the late start adds nothing', async () => {
    const generator = new ToneGenerator();
    FakeAudioContext.autoResumeDefault = false;
    const started = generator.start();
    const context = FakeAudioContext.created[0];
    const outcome = started.then(
      () => 'resolved',
      () => 'rejected',
    );
    generator.dispose();
    expect(fake.writes).toEqual(['playback', 'auto']);
    context.finishResume();
    // As before this change, the start finds its context gone and fails.
    expect(await outcome).toBe('rejected');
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

  it('a start within 60 ms of a stop: the earlier timer stops the new tone (as it always has), and its claim ends with it', async () => {
    const generator = new ToneGenerator();
    await generator.start();
    const context = FakeAudioContext.created[0];
    generator.stop();
    await generator.start();
    expect(fake.writes).toEqual(['playback', 'auto', 'playback']);
    await vi.advanceTimersByTimeAsync(60);
    // The timer of the first stop has stopped the second oscillator...
    expect(context.oscillators[1].stopAt).not.toBeNull();
    // ...and the page is back on auto.
    expect(fake.writes).toEqual(['playback', 'auto', 'playback', 'auto']);
    // The generator still believes it plays, as before: stop and start do nothing, and write nothing.
    expect(generator.getIsPlaying()).toBe(true);
    generator.stop();
    await generator.start();
    generator.dispose();
    expect(fake.writes).toEqual(['playback', 'auto', 'playback', 'auto']);
  });

  it('a stop and a start while the context resumes: the old timer does not end the new tone or its claim', async () => {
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
    expect(context.oscillators[1].stopAt).toBeNull();
    expect(fake.writes).toEqual(['playback', 'auto', 'playback']);
    generator.stop();
    generator.dispose();
    expect(fake.writes).toEqual(['playback', 'auto', 'playback', 'auto']);
  });

  it('a second press while the context resumes takes no second claim', async () => {
    const generator = new ToneGenerator();
    FakeAudioContext.autoResumeDefault = false;
    const first = generator.start();
    const second = generator.start();
    FakeAudioContext.created[0].finishResume();
    await Promise.all([first, second]);
    expect(fake.writes).toEqual(['playback']);
    generator.stop();
    expect(fake.writes).toEqual(['playback', 'auto']);
    generator.dispose();
  });

  it('two generators: one stopping keeps playback while the other sounds', async () => {
    const fork = new ToneGenerator();
    const note = new ToneGenerator({ waveform: 'triangle' });
    await fork.start();
    await note.start();
    fork.dispose();
    expect(fake.type()).toBe('playback');
    note.dispose();
    expect(fake.writes).toEqual(['playback', 'auto']);
  });

  it('playTone with a duration: playback for the duration, then auto, once', async () => {
    const done = playTone(440, 1000);
    await settle();
    expect(fake.writes).toEqual(['playback']);
    await vi.advanceTimersByTimeAsync(999);
    expect(fake.writes).toEqual(['playback']);
    await vi.advanceTimersByTimeAsync(1);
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

  it('takes playback before the context resumes and gives it back on stop, as the fade-out starts', async () => {
    const engine = new FreeToneEngine(settings);
    FakeAudioContext.autoResumeDefault = false;
    const started = engine.start();
    const context = FakeAudioContext.created[0];
    expect(fake.writes).toEqual(['playback']);
    expect(context.oscillators).toHaveLength(0);
    context.finishResume();
    await started;
    expect(context.oscillators[0].started).toBe(true);
    engine.stop();
    expect(fake.writes).toEqual(['playback', 'auto']);
    // The voice ends itself later on the audio clock (`stop(when)`): nothing more is written.
    expect(context.oscillators[0].stopAt).not.toBeNull();
    context.oscillators[0].end();
    expect(fake.writes).toEqual(['playback', 'auto']);
    engine.dispose();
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
    expect(fake.writes).toEqual(['playback', 'auto']);
    engine.dispose();
  });

  it('a start while already sounding takes no second claim', async () => {
    const engine = new FreeToneEngine(settings);
    await engine.start();
    await engine.start();
    expect(FakeAudioContext.created[0].oscillators).toHaveLength(1);
    engine.stop();
    expect(fake.writes).toEqual(['playback', 'auto']);
    engine.dispose();
  });

  it('a stop while the context resumes gives the claim back, and no voice starts afterwards', async () => {
    const engine = new FreeToneEngine(settings);
    await engine.start();
    engine.stop();
    const context = FakeAudioContext.created[0];
    context.state = 'suspended';
    context.autoResume = false;
    const started = engine.start();
    engine.stop();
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
    expect(fake.type()).toBe('auto');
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
    expect(fake.writes).toEqual(['playback', 'auto']);
    engine.dispose();
  });
});
