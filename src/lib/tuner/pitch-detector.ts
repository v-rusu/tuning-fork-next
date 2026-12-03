// Pitch detection for the microphone tuner.
//
// Pure code: samples and a sample rate in, a frequency and a clarity (or
// null for "no pitch") out. No browser API, so the tests run it in Node.
// `src/hooks/useTuner.ts` feeds it from an AnalyserNode.
//
// Method: McLeod's normalised square difference function (NSDF; McLeod and
// Wyvill, "A smarter way to find pitch", 2005), in three steps, after two
// gates: silence (SILENCE_RMS), and a window that a note only partly fills
// (its level rises by more than MAX_RISE, or its last quarter falls by more
// than MAX_FALL), whose period would be biased.
//
//  1. Coarse search. The window (the last WINDOW_SECONDS) is low-passed at
//     0.4 times the coarse rate and decimated to 11-16 kHz (by 4 at 44.1 and
//     48 kHz). There the NSDF is computed for every lag up to one period of
//     MIN_FREQUENCY. Its "key maxima" are the tops of its positive lobes after
//     the first negative-going zero crossing.
//  2. Choice of period, at full rate. The NSDF of the low-passed signal at
//     the full sample rate is evaluated only near the key maxima: each is
//     followed uphill to its full-rate top, which gives its true height (the
//     coarse grid underestimates narrow peaks). The period is the first key
//     maximum that reaches PEAK_THRESHOLD of the highest. Taking the first,
//     not the highest, avoids reporting an octave too low. Requiring it to
//     come close to the highest avoids reporting an octave too high when the
//     fundamental is weak or missing (a phone microphone's low cut): the
//     waveform still repeats once per fundamental period, so that peak stays
//     near 1, while the peak at half the period does not.
//  3. Precision. The chosen peak is interpolated with a parabola. The peak at
//     a multiple of the period has the same absolute interpolation error, so
//     the period is re-measured at 2, 4, 8 ... periods and divided. For this
//     step the signal is low-passed at PRECISION_HARMONICS times the
//     fundamental, which keeps the stretched upper partials of a real string
//     (inharmonicity) from pulling the reading sharp.
//
// Cost: the only step that looks at every lag runs on the decimated signal
// (about 2000 samples and 430 lags at 44.1 and 48 kHz); the full-rate steps
// evaluate a few dozen lags.

export interface PitchDetection {
  /** Fundamental frequency in Hz. */
  frequency: number;
  /** Height of the chosen NSDF peak, 0 to 1: how periodic the window is. */
  clarity: number;
}

/** Lowest fundamental searched, in Hz. B0, the low string of a 5-string bass, is 30.87 Hz. */
export const MIN_FREQUENCY = 28;
/** Highest fundamental searched, in Hz. */
export const MAX_FREQUENCY = 1300;
/**
 * Length of the analysed window, in seconds. The longest lag (one period of
 * MIN_FREQUENCY) is 36 ms, which leaves about four periods of B0 overlapping.
 */
export const WINDOW_SECONDS = 0.165;
/** Below this RMS (about -60 dBFS) the window counts as silence. */
export const SILENCE_RMS = 0.001;
/** A key maximum is the period if its height reaches this fraction of the highest one. */
export const PEAK_THRESHOLD = 0.9;
/** Below this peak height the window counts as noise (white noise stays below 0.15). */
export const MIN_CLARITY = 0.6;
/**
 * A window that a note only partly fills gives a biased period (up to 25
 * cents on the bass strings), so it reports no pitch. The window is cut in
 * quarters: a quarter whose RMS is more than MAX_RISE times that of an
 * earlier one means the note starts inside the window; a last quarter more
 * than MAX_FALL times quieter than the loudest means it ends there (a muted
 * string). A plucked string's natural decay passes unless its amplitude falls
 * by MAX_FALL within about 120 ms.
 */
export const MAX_RISE = 2; // 6 dB
export const MAX_FALL = 4; // 12 dB

/** The coarse search runs at sampleRate / factor, the largest whole factor that keeps it at 11025 Hz or more. */
const COARSE_MIN_RATE = 11025;
/** Low-pass cutoff for the search, as a fraction of the coarse rate. */
const SEARCH_CUTOFF = 0.4;
/** Key maxima below the threshold are re-measured at full rate if their coarse height reaches this fraction of it. */
const REMEASURE_FLOOR = 0.4;
const MAX_REMEASURED = 6;
/** Low-pass cutoff for the precision step, in multiples of the fundamental. */
const PRECISION_HARMONICS = 6;
/** The precision step doubles the multiple of the period while it is below this lag, in samples. */
const PRECISION_LAG = 512;
/**
 * The low-pass filters start from rest, so their output is only used after
 * this many periods of the cutoff frequency. The samples before the window
 * are filtered first when the buffer has them; otherwise the start of the
 * window is skipped.
 */
const SETTLE_PERIODS = 3;
/** Samples before the window that `analysisSize` provides for the filters to settle. */
const PRE_ROLL = 64;

/** The number of samples to give `detectPitch`: the power of two that holds the window (8192 at 44.1 and 48 kHz). */
export function analysisSize(sampleRate: number): number {
  const needed = Math.ceil(sampleRate * WINDOW_SECONDS) + PRE_ROLL;
  let size = 1024;
  while (size < needed && size < 32768) size *= 2;
  return size;
}

/** Decimation factor of the coarse search: 4 at 44.1 and 48 kHz, 1 at 16 kHz. */
export function decimationFactor(sampleRate: number): number {
  return Math.max(1, Math.floor(sampleRate / COARSE_MIN_RATE));
}

interface Biquad {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
}

/** 4th-order Butterworth low-pass as two biquads (RBJ cookbook, bilinear transform). */
function butterworthLowPass(sampleRate: number, cutoff: number): Biquad[] {
  const w0 = (2 * Math.PI * cutoff) / sampleRate;
  const cos = Math.cos(w0);
  return [0.5411961, 1.306563].map((q) => {
    const alpha = Math.sin(w0) / (2 * q);
    const a0 = 1 + alpha;
    return {
      b0: (1 - cos) / 2 / a0,
      b1: (1 - cos) / a0,
      b2: (1 - cos) / 2 / a0,
      a1: (-2 * cos) / a0,
      a2: (1 - alpha) / a0,
    };
  });
}

interface Peak {
  /** Lag in samples at the full rate, interpolated. */
  lag: number;
  height: number;
}

/** Vertex of the parabola through (-1, a), (0, b), (1, c): offset from the middle point, and height. */
function parabolicPeak(a: number, b: number, c: number): { offset: number; height: number } {
  const curvature = a - 2 * b + c;
  if (!(curvature < 0)) return { offset: 0, height: b };
  const offset = (0.5 * (a - c)) / curvature;
  return { offset, height: b - 0.25 * (a - c) * offset };
}

interface FilteredWindow {
  samples: Float64Array;
  /** NSDF at one lag: 2 sum(x[j] x[j+lag]) / sum(x[j]^2 + x[j+lag]^2), over the overlap. */
  nsdf(lag: number): number;
  /** Follows the NSDF uphill from `estimate` to a local maximum and interpolates it. */
  climb(estimate: number, maxSteps: number): Peak;
}

/**
 * The last `windowLength` samples of `input` with their mean removed,
 * low-passed at `cutoff`. NSDF values are computed on demand and cached.
 */
function filteredWindow(
  input: ArrayLike<number>,
  windowLength: number,
  mean: number,
  sampleRate: number,
  cutoff: number
): FilteredWindow {
  const start = input.length - windowLength;
  const settle = Math.ceil((SETTLE_PERIODS * sampleRate) / cutoff);
  const preRoll = Math.min(start, settle);
  const skip = Math.min(settle - preRoll, Math.floor(windowLength / 4));
  const length = windowLength - skip;
  const buffer = new Float64Array(preRoll + windowLength);
  for (let i = 0; i < buffer.length; i++) buffer[i] = input[start - preRoll + i] - mean;
  for (const f of butterworthLowPass(sampleRate, cutoff)) {
    let x1 = 0;
    let x2 = 0;
    let y1 = 0;
    let y2 = 0;
    for (let i = 0; i < buffer.length; i++) {
      const x = buffer[i];
      const y = f.b0 * x + f.b1 * x1 + f.b2 * x2 - f.a1 * y1 - f.a2 * y2;
      x2 = x1;
      x1 = x;
      y2 = y1;
      y1 = y;
      buffer[i] = y;
    }
  }
  const x = buffer.subarray(preRoll + skip);
  let prefix: Float64Array | null = null;
  const cache = new Map<number, number>();

  const nsdf = (lag: number): number => {
    if (lag <= 0 || lag >= length) return -Infinity;
    let value = cache.get(lag);
    if (value === undefined) {
      if (!prefix) {
        prefix = new Float64Array(length + 1);
        for (let i = 0; i < length; i++) prefix[i + 1] = prefix[i] + x[i] * x[i];
      }
      let acf = 0;
      for (let j = 0, k = lag; k < length; j++, k++) acf += x[j] * x[k];
      const energy = prefix[length - lag] + (prefix[length] - prefix[lag]);
      value = energy > 0 ? (2 * acf) / energy : 0;
      cache.set(lag, value);
    }
    return value;
  };

  const climb = (estimate: number, maxSteps: number): Peak => {
    let best = Math.round(estimate);
    for (let step = 0; step < maxSteps; step++) {
      if (nsdf(best + 1) > nsdf(best)) best++;
      else if (nsdf(best - 1) > nsdf(best)) best--;
      else break;
    }
    const { offset, height } = parabolicPeak(nsdf(best - 1), nsdf(best), nsdf(best + 1));
    return { lag: best + offset, height };
  };

  return { samples: x, nsdf, climb };
}

/**
 * Detects the fundamental frequency in the most recent WINDOW_SECONDS of
 * `samples` (give it `analysisSize(sampleRate)` samples). Returns null for
 * silence, for noise, for a window that a note only partly fills (MAX_RISE, MAX_FALL),
 * and for a pitch outside MIN_FREQUENCY..MAX_FREQUENCY.
 */
export function detectPitch(samples: ArrayLike<number>, sampleRate: number): PitchDetection | null {
  const length = Math.min(samples.length, Math.round(sampleRate * WINDOW_SECONDS));
  if (!(sampleRate > 0) || length < 256) return null;
  const start = samples.length - length;

  // Silence: the level of the window without its DC offset.
  let sum = 0;
  let sumSquares = 0;
  for (let i = start; i < samples.length; i++) {
    const v = samples[i];
    sum += v;
    sumSquares += v * v;
  }
  const mean = sum / length;
  if (!(sumSquares / length - mean * mean >= SILENCE_RMS * SILENCE_RMS)) return null;

  // A note starting or ending inside the window (MAX_RISE, MAX_FALL).
  const quarter = Math.floor(length / 4);
  const power = [0, 0, 0, 0];
  for (let q = 0; q < 4; q++) {
    for (let i = start + q * quarter, end = i + quarter; i < end; i++) power[q] += (samples[i] - mean) ** 2;
  }
  let quietestSoFar = power[0];
  for (let q = 1; q < 4; q++) {
    if (power[q] > MAX_RISE * MAX_RISE * quietestSoFar) return null;
    quietestSoFar = Math.min(quietestSoFar, power[q]);
  }
  if (power[3] * MAX_FALL * MAX_FALL < Math.max(...power)) return null;

  const factor = decimationFactor(sampleRate);
  const searchCutoff = SEARCH_CUTOFF * (sampleRate / factor);
  const search = filteredWindow(samples, length, mean, sampleRate, searchCutoff);

  // Lags, in full-rate samples: one period of MAX_FREQUENCY to one period
  // of MIN_FREQUENCY, and at most half the window.
  const maxLag = Math.min(Math.ceil(sampleRate / MIN_FREQUENCY), Math.floor(length / 2));
  const minLag = sampleRate / MAX_FREQUENCY;

  // 1. Coarse search: NSDF of the decimated signal at every lag.
  const n = Math.floor(search.samples.length / factor);
  const coarse = new Float64Array(n);
  for (let i = 0; i < n; i++) coarse[i] = search.samples[i * factor];
  const lastLag = Math.min(Math.ceil(maxLag / factor) + 1, n - 1);
  const nsdf = new Float64Array(lastLag + 1);
  let energy = 0;
  for (let i = 0; i < n; i++) energy += coarse[i] * coarse[i];
  energy *= 2;
  for (let lag = 0; lag <= lastLag; lag++) {
    if (lag > 0) energy -= coarse[n - lag] * coarse[n - lag] + coarse[lag - 1] * coarse[lag - 1];
    let acf = 0;
    for (let j = 0, k = lag; k < n; j++, k++) acf += coarse[j] * coarse[k];
    nsdf[lag] = energy > 0 ? (2 * acf) / energy : 0;
  }

  // Key maxima: the top of each positive lobe after the first negative-going
  // zero crossing. A lobe cut off by the end of the range counts only if its
  // top is inside it. Lags below minLag stay candidates, so that a pitch
  // above MAX_FREQUENCY gives null rather than an octave below it.
  const keyMaxima: Peak[] = [];
  let lag = 1;
  while (lag <= lastLag && nsdf[lag] > 0) lag++;
  while (lag <= lastLag) {
    while (lag <= lastLag && nsdf[lag] <= 0) lag++;
    if (lag > lastLag) break;
    let top = lag;
    while (lag <= lastLag && nsdf[lag] > 0) {
      if (nsdf[lag] > nsdf[top]) top = lag;
      lag++;
    }
    if (top >= lastLag) break;
    const { offset, height } = parabolicPeak(nsdf[top - 1], nsdf[top], nsdf[top + 1]);
    const peakLag = (top + offset) * factor;
    if (peakLag <= maxLag + factor) keyMaxima.push({ lag: peakLag, height });
  }
  if (keyMaxima.length === 0) return null;

  // 2. Choice of period, on full-rate heights.
  const climbSteps = 4 * factor + 4;
  let highest = keyMaxima[0];
  for (const p of keyMaxima) if (p.height > highest.height) highest = p;
  const highestFine = search.climb(highest.lag, climbSteps);
  // Noise: not even the most periodic lag is clear enough.
  if (Math.max(highestFine.height, highest.height) < MIN_CLARITY) return null;
  const threshold = PEAK_THRESHOLD * Math.max(highestFine.height, highest.height);
  let chosen = highestFine;
  let remeasured = 0;
  for (const p of keyMaxima) {
    if (p === highest) break;
    if (p.height >= threshold) {
      chosen = search.climb(p.lag, climbSteps);
      break;
    }
    if (p.height >= REMEASURE_FLOOR * threshold && remeasured < MAX_REMEASURED) {
      remeasured++;
      const candidate = search.climb(p.lag, climbSteps);
      if (candidate.height >= threshold) {
        chosen = candidate;
        break;
      }
    }
  }
  if (chosen.height < MIN_CLARITY || chosen.lag < minLag || chosen.lag > maxLag) return null;

  // 3. Precision: re-measure on a signal low-passed near the fundamental
  // (unless that peak is weak or has moved, e.g. when the low partials are
  // missing), then on multiples of the period.
  let view = search;
  let peak = chosen;
  const precisionCutoff = (PRECISION_HARMONICS * sampleRate) / chosen.lag;
  if (precisionCutoff < 0.8 * searchCutoff) {
    const narrow = filteredWindow(samples, length, mean, sampleRate, precisionCutoff);
    const narrowPeak = narrow.climb(chosen.lag, climbSteps);
    if (narrowPeak.height >= 0.5 * chosen.height && Math.abs(narrowPeak.lag - chosen.lag) <= 0.02 * chosen.lag) {
      view = narrow;
      peak = narrowPeak;
    }
  }
  let period = peak.lag;
  let multiple = 1;
  while (2 * multiple * period <= maxLag && multiple * period < PRECISION_LAG) {
    const expected = 2 * multiple * period;
    const next = view.climb(expected, climbSteps);
    if (next.height < 0.5 * peak.height || Math.abs(next.lag - expected) > 0.25 * period) break;
    multiple *= 2;
    period = next.lag / multiple;
  }

  const frequency = sampleRate / period;
  if (!(frequency >= MIN_FREQUENCY && frequency <= MAX_FREQUENCY)) return null;
  return { frequency, clarity: Math.min(1, chosen.height) };
}
