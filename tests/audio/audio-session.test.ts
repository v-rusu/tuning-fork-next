import { describe, expect, it } from 'vitest';
import {
  audioSessionType,
  createAudioSession,
  setAudioSessionType,
  type AudioSession,
  type Release,
} from '../../src/lib/audio/audio-session';
import { fakeNavigator } from './fakes';

/** Every ordering of `items`. */
function permutations<T>(items: T[]): T[][] {
  if (items.length <= 1) return [items];
  return items.flatMap((item, i) => permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [item, ...rest]));
}

/** Takes `players` playback claims and, if asked, one microphone claim. */
function claims(session: AudioSession, players: number, microphone: boolean): Release[] {
  const releases = Array.from({ length: players }, () => session.playback());
  if (microphone) releases.push(session.microphone());
  return releases;
}

describe('the type of the page', () => {
  it('is playback only while a player sounds and the microphone is not in use', () => {
    const table = [0, 1, 2].flatMap((players) => [0, 1, 2].map((microphones) => [players, microphones, audioSessionType(players, microphones)]));
    expect(table).toEqual([
      [0, 0, 'auto'],
      [0, 1, 'auto'],
      [0, 2, 'auto'],
      [1, 0, 'playback'],
      [1, 1, 'auto'],
      [1, 2, 'auto'],
      [2, 0, 'playback'],
      [2, 1, 'auto'],
      [2, 2, 'auto'],
    ]);
  });

  it('follows the claims, for 0, 1 and 2 players with the microphone in use or not', () => {
    for (const players of [0, 1, 2]) {
      for (const microphone of [false, true]) {
        const fake = fakeNavigator();
        const session = createAudioSession(() => fake.navigator);
        claims(session, players, microphone);
        const expected = players > 0 && !microphone ? 'playback' : 'auto';
        expect(session.type, `${players} players, microphone ${microphone}`).toBe(expected);
        expect(fake.type(), `${players} players, microphone ${microphone}`).toBe(expected);
        // The players are taken first, then the microphone.
        expect(fake.writes).toEqual(players === 0 ? [] : microphone ? ['playback', 'auto'] : ['playback']);
      }
    }
  });
});

describe('claims', () => {
  it('in any order of taking and giving back, end at auto and write only when the type changes', () => {
    const kinds = ['player', 'player', 'microphone'] as const;
    let orders = 0;
    for (const takeOrder of permutations([0, 1, 2])) {
      for (const releaseOrder of permutations([0, 1, 2])) {
        const fake = fakeNavigator();
        const session = createAudioSession(() => fake.navigator);
        const decided: string[] = [];
        const releases: Release[] = [];
        for (const i of takeOrder) {
          releases[i] = kinds[i] === 'player' ? session.playback() : session.microphone();
          decided.push(session.type);
        }
        for (const i of releaseOrder) {
          releases[i]();
          decided.push(session.type);
        }
        // One write for each change of the decided type, starting from auto, and none otherwise.
        const changes = decided.filter((type, i) => type !== (i === 0 ? 'auto' : decided[i - 1]));
        expect(fake.writes, `take ${takeOrder}, release ${releaseOrder}`).toEqual(changes);
        expect(fake.type()).toBe('auto');
        expect(session.type).toBe('auto');
        orders++;
      }
    }
    expect(orders).toBe(36);
  });

  it('two players: one stopping does not give the session back while the other sounds', () => {
    const fake = fakeNavigator();
    const session = createAudioSession(() => fake.navigator);
    const fork = session.playback();
    const other = session.playback();
    fork();
    expect(fake.type()).toBe('playback');
    other();
    expect(fake.writes).toEqual(['playback', 'auto']);
  });

  it('the microphone wins: playback goes to auto before the microphone opens, and comes back after', () => {
    const fake = fakeNavigator();
    const session = createAudioSession(() => fake.navigator);
    const fork = session.playback();
    const microphone = session.microphone();
    expect(fake.type()).toBe('auto');
    const second = session.playback();
    expect(fake.type()).toBe('auto');
    second();
    microphone();
    expect(fake.type()).toBe('playback');
    fork();
    expect(fake.writes).toEqual(['playback', 'auto', 'playback', 'auto']);
  });

  it('a double release does nothing', () => {
    const fake = fakeNavigator();
    const session = createAudioSession(() => fake.navigator);
    const fork = session.playback();
    const other = session.playback();
    fork();
    fork();
    expect(session.type).toBe('playback');
    expect(fake.writes).toEqual(['playback']);
    other();
    other();
    fork();
    expect(fake.writes).toEqual(['playback', 'auto']);

    const microphone = session.microphone();
    microphone();
    microphone();
    const player = session.playback();
    expect(session.type).toBe('playback');
    player();
    expect(fake.writes).toEqual(['playback', 'auto', 'playback', 'auto']);
  });

  it('corrects a type left by something else on the next change', () => {
    const fake = fakeNavigator('playback');
    const session = createAudioSession(() => fake.navigator);
    session.microphone();
    expect(fake.writes).toEqual(['auto']);
  });

  it('does not read the navigator until a claim changes', () => {
    let reads = 0;
    const session = createAudioSession(() => {
      reads++;
      return undefined;
    });
    expect(reads).toBe(0);
    expect(session.type).toBe('auto');
    expect(reads).toBe(0);
    session.playback()();
    expect(reads).toBe(2);
  });
});

describe('without a working API', () => {
  it('no API: nothing changes, nothing throws, the claims are still counted', () => {
    for (const nav of [undefined, null, 42, 'navigator', { userAgent: 'test' }, { audioSession: null }, { audioSession: 'x' }, { audioSession: {} }]) {
      const before = JSON.stringify(nav);
      const session = createAudioSession(() => nav);
      const release = session.playback();
      expect(session.type).toBe('playback');
      const microphone = session.microphone();
      expect(session.type).toBe('auto');
      microphone();
      release();
      expect(session.type).toBe('auto');
      expect(JSON.stringify(nav)).toBe(before);
    }
  });

  it('a throwing getter changes nothing and does not throw', () => {
    const throwingGetter = {
      get audioSession(): unknown {
        throw new Error('blocked');
      },
    };
    const typeGetterThrows = {
      audioSession: {
        get type(): string {
          throw new Error('blocked');
        },
        set type(_value: string) {
          throw new Error('must not be reached');
        },
      },
    };
    for (const nav of [throwingGetter, typeGetterThrows]) {
      const session = createAudioSession(() => nav);
      expect(() => {
        const release = session.playback();
        release();
      }).not.toThrow();
      expect(session.type).toBe('auto');
    }
    const session = createAudioSession(() => {
      throw new Error('no navigator');
    });
    expect(() => session.playback()()).not.toThrow();
  });

  it('a throwing setter changes nothing and does not throw', () => {
    let attempts = 0;
    const throwingSetter = {
      audioSession: {
        get type() {
          return 'auto';
        },
        set type(_value: string) {
          attempts++;
          throw new DOMException('no page', 'InvalidStateError');
        },
      },
    };
    const session = createAudioSession(() => throwingSetter);
    expect(() => {
      const release = session.playback();
      release();
    }).not.toThrow();
    expect(attempts).toBe(1);
    expect(throwingSetter.audioSession.type).toBe('auto');
  });
});

describe('setting the type directly', () => {
  it('sets playback and auto where the API exists, and writes nothing when the type is already the one wanted', () => {
    const fake = fakeNavigator();
    expect(setAudioSessionType(fake.navigator, 'auto')).toBe(false);
    expect(setAudioSessionType(fake.navigator, 'playback')).toBe(true);
    expect(setAudioSessionType(fake.navigator, 'playback')).toBe(false);
    expect(setAudioSessionType(fake.navigator, 'auto')).toBe(true);
    expect(fake.writes).toEqual(['playback', 'auto']);
  });

  it('does nothing without the API and never throws', () => {
    for (const nav of [undefined, null, 42, 'navigator', { audioSession: null }, { audioSession: 'x' }]) {
      expect(setAudioSessionType(nav, 'playback')).toBe(false);
    }
    const noType = { audioSession: {} };
    expect(setAudioSessionType(noType, 'playback')).toBe(false);
    expect(noType).toEqual({ audioSession: {} });
    const throwingGetter = {
      get audioSession(): unknown {
        throw new Error('blocked');
      },
    };
    expect(setAudioSessionType(throwingGetter, 'playback')).toBe(false);
  });
});
