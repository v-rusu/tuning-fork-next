import { describe, expect, it } from 'vitest';
import { audioSessionType, setAudioSessionType } from '../../src/lib/metronome/audio-session';

/** A navigator with the Audio Session API, recording every value set. */
function fakeNavigator(type = 'auto') {
  const writes: string[] = [];
  let current = type;
  const audioSession = {
    get type() {
      return current;
    },
    set type(value: string) {
      writes.push(value);
      current = value;
    },
  };
  return { navigator: { audioSession, userAgent: 'test' }, writes, type: () => current };
}

describe('audio session type', () => {
  it('is playback only while running with a sound', () => {
    expect(audioSessionType(true, 'wood')).toBe('playback');
    expect(audioSessionType(true, 'beep')).toBe('playback');
    expect(audioSessionType(true, 'off')).toBe('auto');
    expect(audioSessionType(false, 'wood')).toBe('auto');
    expect(audioSessionType(false, 'off')).toBe('auto');
  });
});

describe('setting the audio session type', () => {
  it('sets playback on start and auto on stop where the API exists', () => {
    const fake = fakeNavigator();
    expect(setAudioSessionType(fake.navigator, audioSessionType(true, 'wood'))).toBe(true);
    expect(fake.type()).toBe('playback');
    expect(setAudioSessionType(fake.navigator, audioSessionType(false, 'wood'))).toBe(true);
    expect(fake.type()).toBe('auto');
    expect(fake.writes).toEqual(['playback', 'auto']);
  });

  it('follows the sound while running: off gives the session back, a sound takes it again', () => {
    const fake = fakeNavigator();
    setAudioSessionType(fake.navigator, audioSessionType(true, 'wood'));
    setAudioSessionType(fake.navigator, audioSessionType(true, 'off'));
    setAudioSessionType(fake.navigator, audioSessionType(true, 'beep'));
    expect(fake.writes).toEqual(['playback', 'auto', 'playback']);
  });

  it('writes nothing when the type is already the one wanted', () => {
    const fake = fakeNavigator();
    expect(setAudioSessionType(fake.navigator, 'auto')).toBe(false);
    setAudioSessionType(fake.navigator, 'playback');
    expect(setAudioSessionType(fake.navigator, 'playback')).toBe(false);
    expect(fake.writes).toEqual(['playback']);
  });

  it('does nothing without the API', () => {
    const plain = { userAgent: 'test' };
    expect(setAudioSessionType(plain, 'playback')).toBe(false);
    expect(plain).toEqual({ userAgent: 'test' });
    for (const nav of [undefined, null, 42, 'navigator', { audioSession: null }, { audioSession: 'x' }]) {
      expect(setAudioSessionType(nav, 'playback')).toBe(false);
    }
    const noType = { audioSession: {} };
    expect(setAudioSessionType(noType, 'playback')).toBe(false);
    expect(noType).toEqual({ audioSession: {} });
  });

  it('never throws, whether reading or setting fails', () => {
    const throwingSetter = {
      audioSession: {
        get type() {
          return 'auto';
        },
        set type(_value: string) {
          throw new DOMException('no page', 'InvalidStateError');
        },
      },
    };
    expect(setAudioSessionType(throwingSetter, 'playback')).toBe(false);

    const throwingGetter = {
      get audioSession(): unknown {
        throw new Error('blocked');
      },
    };
    expect(setAudioSessionType(throwingGetter, 'playback')).toBe(false);
  });
});
