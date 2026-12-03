// The page's audio session type (`navigator.audioSession.type`), decided in
// one place for every player and every microphone user on the page.
//
// Why: Safari on iOS mutes Web Audio when the iPhone is set to silent, unless
// the page declares a playback audio session. The W3C Audio Session draft
// (https://w3c.github.io/audio-session/, section 3.1) says of the two types
// used here:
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
// with other audio. So the page asks for playback only while something sounds.
//
// The microphone wins. Of a microphone track the draft says (section 6.3):
// "If audioSession.[[type]] is not play-and-record or auto, end track." So
// the type is:
// - playback while at least one player sounds and the microphone is not in use;
// - auto otherwise: nothing sounds, or the microphone is in use, whatever the
//   players do.
//
// How to use it (agents.md says the same):
// - A player calls `pageAudioSession.playback()` when a tone starts, inside
//   the visitor's gesture and before its AudioContext resumes, and calls the
//   function it got back once on every path that ends the tone. A tone that
//   fades out has ended when its last voice's `ended` fires, not when the
//   fade begins: on an iPhone set to silent the switch back to `'auto'`
//   could cut the fade at full level, a click. So `ToneGenerator` and
//   `FreeToneEngine` hold one claim while a tone is asked for, sounds or
//   fades out, keep it with no `'auto'` in between when a tone starts during
//   a fade, and give it back on the `ended` of the last fading voice; with
//   no voice fading, a stop before any sound and a start that fails give it
//   back at once, and dispose or unmount always does, as the context is
//   closed and `ended` may never come. A context suspended by the browser
//   during a fade holds the claim until its `ended`, and nothing sounds
//   meanwhile. The metronome, whose clicks are short and not faded, gives
//   its claim back on stop.
// - A microphone user calls `pageAudioSession.microphone()` before
//   `getUserMedia`, and calls the function it got back on stop, on every
//   error and on unmount.
// Each call is a claim, counted, so one player stopping does not give the
// session back while another still sounds. The function a claim returns gives
// it back once; calling it again does nothing.
//
// The type is written only when it differs from the one the browser reports,
// so a claim that does not change the decision writes nothing. Browsers
// without the API are left alone: no write, no log. Nothing here may throw:
// WebKit's setter throws InvalidStateError in a document that has no page.

export type AudioSessionType = 'playback' | 'auto';

/** Gives a claim back. Only the first call counts; later calls do nothing. */
export type Release = () => void;

/** The part of `navigator.audioSession` used here: the API is not in TypeScript's DOM types. */
interface AudioSessionLike {
  type: string;
}

/** The type the page should declare, from the number of players sounding and of microphone users. */
export function audioSessionType(players: number, microphones: number): AudioSessionType {
  return players > 0 && microphones === 0 ? 'playback' : 'auto';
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

/** The claims of one page and the type they give. */
export interface AudioSession {
  /** A player starts sounding. Returns the function that gives the claim back. */
  playback(): Release;
  /** The microphone is about to be used. Returns the function that gives the claim back. */
  microphone(): Release;
  /** The type the current claims give. */
  readonly type: AudioSessionType;
}

/**
 * The claims of one page. `getNavigator` is called at each change, never at
 * creation, so an instance can be created where there is no navigator.
 */
export function createAudioSession(getNavigator: () => unknown): AudioSession {
  const counts = { players: 0, microphones: 0 };
  const decide = () => audioSessionType(counts.players, counts.microphones);
  const apply = () => {
    let nav: unknown;
    try {
      nav = getNavigator();
    } catch {
      return;
    }
    setAudioSessionType(nav, decide());
  };
  const claim = (kind: keyof typeof counts): Release => {
    counts[kind]++;
    apply();
    let held = true;
    return () => {
      if (!held) return;
      held = false;
      counts[kind]--;
      apply();
    };
  };
  return {
    playback: () => claim('players'),
    microphone: () => claim('microphones'),
    get type() {
      return decide();
    },
  };
}

/**
 * The page's one instance, used by every player and microphone user. Module
 * state lasts as long as the page load, and the islands of a page share the
 * one chunk this module is built into.
 */
export const pageAudioSession: AudioSession = /* @__PURE__ */ createAudioSession(() =>
  typeof navigator === 'undefined' ? undefined : navigator,
);
