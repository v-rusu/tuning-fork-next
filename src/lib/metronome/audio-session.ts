// The page's audio session type: whether an iPhone set to silent plays the
// clicks. Pure: the caller passes the navigator.
//
// Safari on iOS mutes Web Audio with the silent switch unless the page
// declares a playback audio session (`navigator.audioSession.type`, from the
// W3C Audio Session draft, https://w3c.github.io/audio-session/). The draft
// says of the two types used here:
// - playback: "Playback audio, which is used for video or music playback,
//   podcasts, etc. They should not mix with other playback audio. (Maybe)
//   they should pause all other audio indefinitely."
// - auto: "Auto lets the user agent choose the best audio session type
//   according the use of audio by the web page. This is the default type of
//   AudioSession."
// In WebKit (DOMAudioSession.cpp, MediaSessionManagerCocoa.mm and
// AudioSessionIOS.mm) playback sets the iOS Playback category without the
// option to mix, which keeps playing with the silent switch on and
// interrupts other audio on the phone; under auto a page that only plays Web
// Audio gets the Ambient category, which the switch silences and which mixes
// with other audio. So the metronome asks for playback only while it clicks
// and goes back to auto when it stops or its sound is set to off.
//
// Browsers without the API are left alone. Nothing here may throw: WebKit's
// setter throws InvalidStateError in a document that has no page.

import type { ClickSound } from './sounds';

export type AudioSessionType = 'playback' | 'auto';

/** The part of `navigator.audioSession` used here: the API is not in TypeScript's DOM types. */
interface AudioSessionLike {
  type: string;
}

/** The type the page should declare: playback while the metronome runs with a sound, auto otherwise. */
export function audioSessionType(running: boolean, sound: ClickSound | 'off'): AudioSessionType {
  return running && sound !== 'off' ? 'playback' : 'auto';
}

/**
 * Sets `nav.audioSession.type` to `type` where the API exists and the type
 * differs; returns whether it set it. Without the API, or if reading or
 * setting fails, it changes nothing and returns false.
 */
export function setAudioSessionType(nav: unknown, type: AudioSessionType): boolean {
  try {
    if (nav === null || typeof nav !== 'object') return false;
    const session = (nav as { audioSession?: unknown }).audioSession;
    if (session === null || typeof session !== 'object' || !('type' in session)) return false;
    const audioSession = session as AudioSessionLike;
    if (audioSession.type === type) return false;
    audioSession.type = type;
    return true;
  } catch {
    return false;
  }
}
