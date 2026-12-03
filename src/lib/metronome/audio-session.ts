// The metronome's part in the page's audio session: it is a player, and holds
// a playback claim while it runs with a sound, so that an iPhone set to
// silent plays the clicks. The session itself (what playback and auto do, why
// the microphone wins, the feature detection) is src/lib/audio/audio-session.ts,
// shared with the tone players and the tuner. Pure: the caller passes the
// session.

import type { AudioSession, Release } from '../audio/audio-session';
import type { ClickSound } from './sounds';

/** Whether the metronome holds a playback claim: while it runs with a sound. */
export function holdsPlayback(running: boolean, sound: ClickSound | 'off'): boolean {
  return running && sound !== 'off';
}

/**
 * The metronome's claim on `session`. Call the returned function with the
 * metronome's state after every change (start, stop, sound, dispose): it takes
 * the claim when the metronome starts sounding and gives it back when it
 * stops; a call that changes nothing does nothing.
 */
export function metronomeSessionClaim(session: AudioSession): (running: boolean, sound: ClickSound | 'off') => void {
  let release: Release | null = null;
  return (running, sound) => {
    if (holdsPlayback(running, sound)) {
      release ??= session.playback();
    } else {
      release?.();
      release = null;
    }
  };
}
