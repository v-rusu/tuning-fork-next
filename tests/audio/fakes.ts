// Fakes for the audio tests: a navigator with the Audio Session API that
// records every write, and just enough of an AudioContext for the players,
// recording what the players schedule on its clock.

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

/** One automation call on a parameter: the method, the value and the time on the context's clock. */
export interface ParamEvent {
  method: 'setValueAtTime' | 'linearRampToValueAtTime' | 'setTargetAtTime' | 'cancelScheduledValues';
  value?: number;
  time: number;
  timeConstant?: number;
}

/** An AudioParam whose value jumps to each value set, and which records every call. */
class FakeParam {
  value = 0;
  events: ParamEvent[] = [];
  setValueAtTime(value: number, time: number) {
    this.value = value;
    this.events.push({ method: 'setValueAtTime', value, time });
  }
  linearRampToValueAtTime(value: number, time: number) {
    this.value = value;
    this.events.push({ method: 'linearRampToValueAtTime', value, time });
  }
  setTargetAtTime(value: number, time: number, timeConstant: number) {
    this.value = value;
    this.events.push({ method: 'setTargetAtTime', value, time, timeConstant });
  }
  cancelScheduledValues(time: number) {
    this.events.push({ method: 'cancelScheduledValues', time });
  }
}

class FakeNode {
  /** The nodes connected to, in order. */
  outputs: unknown[] = [];
  disconnected = false;
  connect<T>(destination: T): T {
    this.outputs.push(destination);
    return destination;
  }
  disconnect() {
    this.disconnected = true;
  }
}

export class FakeOscillator extends FakeNode {
  type = 'sine';
  frequency = new FakeParam();
  started = false;
  /** The time passed to `stop`, or null while it has not been stopped. */
  stopAt: number | null = null;
  /** How many times `stop` was called. */
  stops = 0;
  /** Whether `ended` has fired. */
  ended = false;
  private listeners: (() => void)[] = [];
  start() {
    this.started = true;
  }
  /** Started and not stopped: what a test calls a sounding oscillator. */
  get running() {
    return this.started && this.stopAt === null;
  }
  stop(when = 0) {
    this.stopAt = when;
    this.stops++;
  }
  addEventListener(_type: 'ended', listener: () => void) {
    this.listeners.push(listener);
  }
  /** What the audio thread does when the stop time is reached: `ended`, once. */
  end() {
    if (this.ended) return;
    this.ended = true;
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
  gains: FakeGain[] = [];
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

  /** Moves the audio clock on: every oscillator whose stop time is reached fires `ended`, once. */
  advance(seconds: number) {
    this.currentTime += seconds;
    for (const oscillator of this.oscillators) {
      if (oscillator.stopAt !== null && oscillator.stopAt <= this.currentTime) oscillator.end();
    }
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
    const gain = new FakeGain();
    this.gains.push(gain);
    return gain;
  }
}
