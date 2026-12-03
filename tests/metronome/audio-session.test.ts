import { describe, expect, it } from 'vitest';
import { createAudioSession } from '../../src/lib/audio/audio-session';
import { holdsPlayback, metronomeSessionClaim } from '../../src/lib/metronome/audio-session';
import { fakeNavigator } from '../audio/fakes';

/** The metronome's claim on a page session whose navigator records every write. */
function metronomeOnPage() {
  const fake = fakeNavigator();
  const session = createAudioSession(() => fake.navigator);
  return { fake, session, update: metronomeSessionClaim(session) };
}

describe('the metronome as a player', () => {
  it('holds playback only while running with a sound', () => {
    expect(holdsPlayback(true, 'wood')).toBe(true);
    expect(holdsPlayback(true, 'beep')).toBe(true);
    expect(holdsPlayback(true, 'off')).toBe(false);
    expect(holdsPlayback(false, 'wood')).toBe(false);
    expect(holdsPlayback(false, 'off')).toBe(false);
  });

  it('sets playback on start and auto on stop where the API exists', () => {
    const { fake, update } = metronomeOnPage();
    update(true, 'wood');
    expect(fake.type()).toBe('playback');
    update(false, 'wood');
    expect(fake.type()).toBe('auto');
    expect(fake.writes).toEqual(['playback', 'auto']);
  });

  it('follows the sound while running: off gives the session back, a sound takes it again', () => {
    const { fake, update } = metronomeOnPage();
    update(true, 'wood');
    update(true, 'off');
    update(true, 'beep');
    expect(fake.writes).toEqual(['playback', 'auto', 'playback']);
  });

  it('writes nothing for a change that keeps it sounding or silent, and never claims twice', () => {
    const { fake, session, update } = metronomeOnPage();
    update(false, 'wood');
    update(true, 'off');
    expect(fake.writes).toEqual([]);
    update(true, 'wood');
    update(true, 'beep');
    update(true, 'beep');
    expect(fake.writes).toEqual(['playback']);
    // One claim only: a single stop gives the session back.
    update(false, 'beep');
    expect(session.type).toBe('auto');
    update(false, 'beep');
    expect(fake.writes).toEqual(['playback', 'auto']);
  });

  it('shares the page with the other players and gives way to the microphone', () => {
    const { fake, session, update } = metronomeOnPage();
    update(true, 'wood');
    const fork = session.playback();
    update(false, 'wood');
    expect(fake.type()).toBe('playback');
    const microphone = session.microphone();
    update(true, 'wood');
    expect(fake.type()).toBe('auto');
    microphone();
    fork();
    expect(fake.type()).toBe('playback');
    update(false, 'wood');
    expect(fake.writes).toEqual(['playback', 'auto', 'playback', 'auto']);
  });

  it('does nothing without the API', () => {
    const plain = { userAgent: 'test' };
    const update = metronomeSessionClaim(createAudioSession(() => plain));
    update(true, 'wood');
    update(false, 'wood');
    expect(plain).toEqual({ userAgent: 'test' });
  });
});
