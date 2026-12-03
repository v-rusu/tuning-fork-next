import { describe, expect, it } from 'vitest';
import {
  analysisSize,
  decimationFactor,
  detectPitch,
  MAX_FREQUENCY,
  MIN_FREQUENCY,
  type PitchDetection,
} from '../../src/lib/tuner/pitch-detector';
import { centsBetween, frequencyToNote, noteFrequency } from '../../src/lib/tuner/notes';
import { instruments } from '../../src/lib/data/instruments';
import { harmonicTone, sine, TEST_TONES, whiteNoise } from './signals';

const SAMPLE_RATES = [44100, 48000];
const TOLERANCE_CENTS = 1.5;
const DETUNINGS = [-30, -10, 10, 30];

// The same pitch appears in many tunings: detect each signal once.
const cache = new Map<string, PitchDetection | null>();
function detectTone(type: string, frequency: number, sampleRate: number): PitchDetection | null {
  const key = `${type}|${sampleRate}|${frequency}`;
  if (!cache.has(key)) {
    const samples = TEST_TONES[type](frequency, sampleRate, analysisSize(sampleRate));
    cache.set(key, detectPitch(samples, sampleRate));
  }
  return cache.get(key)!;
}

/** Checks that `type` at `nominal` detuned by `detune` cents reads as `note``octave`, `detune` cents off. */
function expectReading(
  type: string,
  note: string,
  octave: number,
  detune: number,
  sampleRate: number,
  tolerance = TOLERANCE_CENTS
) {
  const nominal = noteFrequency(note, octave);
  const frequency = nominal * 2 ** (detune / 1200);
  const label = `${type}, ${note}${octave} ${detune >= 0 ? '+' : ''}${detune} cents at ${sampleRate} Hz`;
  const detection = detectTone(type, frequency, sampleRate);
  expect(detection, label).not.toBeNull();
  const reading = frequencyToNote(detection!.frequency);
  expect(`${reading.note}${reading.octave}`, label).toBe(`${note}${octave}`);
  expect(Math.abs(centsBetween(detection!.frequency, nominal) - detune), label).toBeLessThanOrEqual(tolerance);
}

describe('analysis size', () => {
  it('fits the analyser (a power of two from 32 to 32768) and holds the window', () => {
    for (const sampleRate of [8000, 16000, 22050, 32000, 44100, 48000, 88200, 96000]) {
      const size = analysisSize(sampleRate);
      expect(Math.log2(size) % 1).toBe(0);
      expect(size).toBeGreaterThanOrEqual(32);
      expect(size).toBeLessThanOrEqual(32768);
      expect(size).toBeGreaterThan(Math.ceil((sampleRate / MIN_FREQUENCY) * 2));
    }
    expect(analysisSize(44100)).toBe(8192);
    expect(analysisSize(48000)).toBe(8192);
    expect(decimationFactor(44100)).toBe(4);
    expect(decimationFactor(48000)).toBe(4);
    expect(decimationFactor(16000)).toBe(1);
  });
});

for (const sampleRate of SAMPLE_RATES) {
  describe(`every string of every tuning at ${sampleRate} Hz`, () => {
    for (const instrument of instruments) {
      for (const tuning of instrument.tunings) {
        tuning.strings.forEach(({ note, octave }, index) => {
          it(`${instrument.name} ${tuning.name}, string ${index + 1} (${note}${octave}): four signal types, in tune and detuned by ${DETUNINGS.join(', ')} cents`, () => {
            for (const type of Object.keys(TEST_TONES)) {
              for (const detune of [0, ...DETUNINGS]) expectReading(type, note, octave, detune, sampleRate);
            }
          });
        });
      }
    }
  });
}

describe('range', () => {
  it('detects B0 at 30.87 Hz and up to 1200 Hz at 44100 and 48000 Hz', () => {
    for (const sampleRate of SAMPLE_RATES) {
      for (const type of Object.keys(TEST_TONES)) {
        expectReading(type, 'B', 0, 0, sampleRate);
        for (const frequency of [1000, 1200]) {
          const detection = detectTone(type, frequency, sampleRate);
          expect(detection, `${type} ${frequency} Hz at ${sampleRate} Hz`).not.toBeNull();
          expect(Math.abs(centsBetween(detection!.frequency, frequency))).toBeLessThanOrEqual(TOLERANCE_CENTS);
        }
      }
    }
  });

  it('works at 16000 Hz (a Bluetooth headset) on every string', () => {
    const pitches = new Map<string, { note: string; octave: number }>();
    for (const instrument of instruments) {
      for (const tuning of instrument.tunings) for (const s of tuning.strings) pitches.set(`${s.note}${s.octave}`, s);
    }
    for (const { note, octave } of pitches.values()) {
      for (const type of Object.keys(TEST_TONES)) {
        for (const detune of [-30, 0, 30]) expectReading(type, note, octave, detune, 16000);
      }
    }
  });

  it('reports nothing, rather than a wrong octave, for a pitch outside the range', () => {
    for (const sampleRate of SAMPLE_RATES) {
      const n = analysisSize(sampleRate);
      for (const frequency of [MAX_FREQUENCY * 1.1, 2000, 3000]) {
        expect(detectPitch(sine(frequency, sampleRate, n), sampleRate), `${frequency} Hz sine`).toBeNull();
        expect(detectPitch(harmonicTone(frequency, sampleRate, n), sampleRate), `${frequency} Hz harmonic`).toBeNull();
      }
      for (const frequency of [15, 20, MIN_FREQUENCY * 0.85]) {
        expect(detectPitch(sine(frequency, sampleRate, n), sampleRate), `${frequency} Hz sine`).toBeNull();
      }
    }
  });
});

describe('no pitch', () => {
  it('for silence', () => {
    for (const sampleRate of [16000, ...SAMPLE_RATES]) {
      expect(detectPitch(new Float32Array(analysisSize(sampleRate)), sampleRate)).toBeNull();
      // A constant offset is silence too.
      expect(detectPitch(new Float32Array(analysisSize(sampleRate)).fill(0.3), sampleRate)).toBeNull();
      // A tone below the silence threshold (RMS 0.0005).
      const quiet = sine(110, sampleRate, analysisSize(sampleRate)).map((v) => v * 0.005);
      expect(detectPitch(quiet, sampleRate)).toBeNull();
    }
  });

  it('for white noise at any level', () => {
    for (const sampleRate of [16000, ...SAMPLE_RATES]) {
      for (const level of [0.002, 0.01, 0.05, 0.2, 0.5]) {
        for (let seed = 1; seed <= 20; seed++) {
          const noise = whiteNoise(analysisSize(sampleRate), level, seed * 7919 + sampleRate);
          expect(detectPitch(noise, sampleRate), `noise ${level}, seed ${seed}, ${sampleRate} Hz`).toBeNull();
        }
      }
    }
  });

  it('for an empty or too short buffer', () => {
    expect(detectPitch(new Float32Array(0), 48000)).toBeNull();
    expect(detectPitch(sine(440, 48000, 100), 48000)).toBeNull();
  });
});

describe('robustness', () => {
  it('ignores a DC offset', () => {
    for (const sampleRate of SAMPLE_RATES) {
      const tone = harmonicTone(noteFrequency('E', 1), sampleRate, analysisSize(sampleRate)).map((v) => v + 0.2);
      const detection = detectPitch(tone, sampleRate);
      expect(detection).not.toBeNull();
      expect(Math.abs(centsBetween(detection!.frequency, noteFrequency('E', 1)))).toBeLessThanOrEqual(TOLERANCE_CENTS);
    }
  });

  it('uses only the most recent window of a longer buffer', () => {
    const sampleRate = 48000;
    const n = analysisSize(sampleRate);
    const old = sine(200, sampleRate, 3 * n);
    const recent = harmonicTone(noteFrequency('A', 1), sampleRate, n);
    const buffer = new Float32Array(4 * n);
    buffer.set(old, 0);
    buffer.set(recent, 3 * n);
    const detection = detectPitch(buffer, sampleRate);
    expect(frequencyToNote(detection!.frequency)).toMatchObject({ note: 'A', octave: 1 });
  });

  it('accepts any array-like of numbers', () => {
    const tone = Array.from(sine(220, 44100, analysisSize(44100)));
    expect(Math.abs(centsBetween(detectPitch(tone, 44100)!.frequency, 220))).toBeLessThanOrEqual(TOLERANCE_CENTS);
  });
});
