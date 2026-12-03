// Fakes for the audio session tests: a navigator with the Audio Session API
// that records every write, and just enough of an AudioContext for the
// players.

/** A navigator with the Audio Session API, recording every value set. */
export function fakeNavigator(type = 'auto') {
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

class FakeParam {
  value = 0;
  setValueAtTime(value: number) {
    this.value = value;
  }
  linearRampToValueAtTime(value: number) {
    this.value = value;
  }
  setTargetAtTime(value: number) {
    this.value = value;
  }
}

class FakeNode {
  connect() {}
  disconnect() {}
}

export class FakeOscillator extends FakeNode {
  type = 'sine';
  frequency = new FakeParam();
  started = false;
  /** The time passed to `stop`, or null while it has not been stopped. */
  stopAt: number | null = null;
  private listeners: (() => void)[] = [];
  start() {
    this.started = true;
  }
  stop(when = 0) {
    this.stopAt = when;
  }
  addEventListener(_type: 'ended', listener: () => void) {
    this.listeners.push(listener);
  }
  /** What the audio thread does when the stop time is reached. */
  end() {
    for (const listener of this.listeners) listener();
  }
}

export class FakeGain extends FakeNode {
  gain = new FakeParam();
}

/** An AudioContext whose `resume()` waits for the test unless `autoResume` is set. */
export class FakeAudioContext {
  static created: FakeAudioContext[] = [];
  /** Set to make every new context reject `resume()`. */
  static resumeFails = false;
  /** Cleared to make every new context wait in `resume()` until `finishResume()`. */
  static autoResumeDefault = true;
  state: 'suspended' | 'running' | 'closed' = 'suspended';
  currentTime = 0;
  destination = new FakeNode();
  oscillators: FakeOscillator[] = [];
  /** Settle the pending `resume()` calls. */
  private pendingResumes: (() => void)[] = [];
  autoResume = FakeAudioContext.autoResumeDefault;

  constructor() {
    FakeAudioContext.created.push(this);
  }

  resume(): Promise<void> {
    if (FakeAudioContext.resumeFails) return Promise.reject(new DOMException('not allowed', 'NotAllowedError'));
    if (this.autoResume) {
      this.state = 'running';
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this.pendingResumes.push(() => {
        this.state = 'running';
        resolve();
      });
    });
  }

  /** Lets the pending `resume()` calls finish. */
  finishResume() {
    for (const finish of this.pendingResumes.splice(0)) finish();
  }

  close(): Promise<void> {
    this.state = 'closed';
    return Promise.resolve();
  }

  createOscillator() {
    const oscillator = new FakeOscillator();
    this.oscillators.push(oscillator);
    return oscillator;
  }

  createGain() {
    return new FakeGain();
  }
}
