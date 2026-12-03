// The metronome's sounds, synthesised as sample arrays (no audio files).
// Pure: the hook copies them into AudioBuffers at the context's sample rate.
//
// - wood: a short knock, a few damped partials of a wooden block with a
//   burst of noise for the strike, about 60 ms;
// - beep: a plain 1 kHz tone of 60 ms with soft edges;
// - bell: a small bell for the first beat of the bar, inharmonic partials
//   ringing for about a second, as on a wind-up metronome with a bell.
// Peaks are 0.62 at most (clicks) and 0.36 (bell), so a click and the bell
// together cannot clip at full volume.

export type ClickSound = 'wood' | 'beep';

interface Partial {
  frequency: number;
  amplitude: number;
  /** Time constant of the exponential decay, seconds. */
  decay: number;
}

/** A deterministic pseudo-random generator (mulberry32), so every build of the sound is the same. */
function noise(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1;
  };
}

function render(
  sampleRate: number,
  duration: number,
  partials: Partial[],
  strike: { amplitude: number; decay: number; seed: number },
  attack: number,
  peak: number,
): Float32Array {
  const length = Math.max(1, Math.round(duration * sampleRate));
  const samples = new Float32Array(length);
  const random = noise(strike.seed);
  const fade = Math.min(length, Math.round(0.005 * sampleRate));
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    let value = 0;
    for (const { frequency, amplitude, decay } of partials) {
      value += amplitude * Math.exp(-t / decay) * Math.sin(2 * Math.PI * frequency * t);
    }
    value += strike.amplitude * Math.exp(-t / strike.decay) * random();
    value *= 1 - Math.exp(-t / attack);
    const fromEnd = length - 1 - i;
    if (fromEnd < fade) value *= fromEnd / fade;
    samples[i] = value;
  }
  normalise(samples, peak);
  return samples;
}

function normalise(samples: Float32Array, peak: number): void {
  let max = 0;
  for (const value of samples) max = Math.max(max, Math.abs(value));
  if (max === 0) return;
  const gain = peak / max;
  for (let i = 0; i < samples.length; i++) samples[i] *= gain;
}

/** A short wooden knock. */
export function woodClick(sampleRate: number): Float32Array {
  return render(
    sampleRate,
    0.06,
    [
      { frequency: 1150, amplitude: 1, decay: 0.018 },
      { frequency: 2380, amplitude: 0.55, decay: 0.01 },
      { frequency: 3910, amplitude: 0.3, decay: 0.006 },
      { frequency: 640, amplitude: 0.25, decay: 0.025 },
    ],
    { amplitude: 0.35, decay: 0.0015, seed: 7 },
    0.0004,
    0.62,
  );
}

/** A plain 1 kHz beep. */
export function beep(sampleRate: number): Float32Array {
  const length = Math.round(0.06 * sampleRate);
  const samples = new Float32Array(length);
  const attack = Math.round(0.002 * sampleRate);
  const release = Math.round(0.03 * sampleRate);
  for (let i = 0; i < length; i++) {
    let envelope = 1;
    if (i < attack) envelope = i / attack;
    const fromEnd = length - 1 - i;
    if (fromEnd < release) envelope *= 0.5 - 0.5 * Math.cos((Math.PI * fromEnd) / release);
    samples[i] = envelope * Math.sin((2 * Math.PI * 1000 * i) / sampleRate);
  }
  normalise(samples, 0.5);
  return samples;
}

/** A small bell, struck once. */
export function bell(sampleRate: number): Float32Array {
  return render(
    sampleRate,
    1.2,
    [
      { frequency: 1760, amplitude: 1, decay: 0.32 },
      { frequency: 880, amplitude: 0.15, decay: 0.25 },
      { frequency: 4083, amplitude: 0.45, decay: 0.16 },
      { frequency: 7480, amplitude: 0.2, decay: 0.08 },
    ],
    { amplitude: 0.2, decay: 0.002, seed: 11 },
    0.0005,
    0.36,
  );
}

/** The click of `sound` at `sampleRate`. */
export function clickSamples(sound: ClickSound, sampleRate: number): Float32Array {
  return sound === 'wood' ? woodClick(sampleRate) : beep(sampleRate);
}
