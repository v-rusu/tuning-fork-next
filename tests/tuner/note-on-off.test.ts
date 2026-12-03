import { describe, expect, it } from 'vitest';
import { analysisSize, detectPitch, WINDOW_SECONDS } from '../../src/lib/tuner/pitch-detector';
import { ANALYSIS_INTERVAL_MS, createPitchTracker, HOLD_MS } from '../../src/lib/tuner/pitch-tracker';
import { centsBetween, frequencyToNote, noteFrequency } from '../../src/lib/tuner/notes';
import { harmonicTone, pluckedString, seedFor } from './signals';

// What the display shows while a note starts and stops, replayed as useTuner
// runs: silence, a steady tone, silence, analysed every ANALYSIS_INTERVAL_MS
// on the most recent analysisSize samples. A window that the note only
// partly fills gives a biased period; the detector must not report it, so
// every reading shown is close to the true pitch (in a browser with a fake
// microphone, B0 read -10 cents and A2 +12 cents read "in tune" for one
// analysis before this was handled).

const SAMPLE_RATE = 48000;
const LEAD_S = 0.5;
const TONE_S = 2;
const TAIL_S = 1;

function replay(frequency: number) {
  const fade = Math.round(0.02 * SAMPLE_RATE);
  const tone = harmonicTone(frequency, SAMPLE_RATE, Math.round(TONE_S * SAMPLE_RATE), { seed: seedFor(frequency) });
  for (let i = 0; i < fade; i++) {
    tone[i] *= i / fade;
    tone[tone.length - 1 - i] *= i / fade;
  }
  const lead = Math.round(LEAD_S * SAMPLE_RATE);
  const signal = new Float32Array(lead + tone.length + Math.round(TAIL_S * SAMPLE_RATE));
  signal.set(tone, lead);

  const size = analysisSize(SAMPLE_RATE);
  const hop = (ANALYSIS_INTERVAL_MS / 1000) * SAMPLE_RATE;
  const tracker = createPitchTracker();
  const shown: { ms: number; frequency: number | null }[] = [];
  for (let i = 0; ; i++) {
    const end = Math.round(size + i * hop);
    if (end > signal.length) break;
    const ms = (end / SAMPLE_RATE) * 1000; // time of the newest sample
    shown.push({ ms, frequency: tracker.update(detectPitch(signal.subarray(end - size, end), SAMPLE_RATE), ms)?.frequency ?? null });
  }
  return { shown, onsetMs: LEAD_S * 1000, endMs: (LEAD_S + TONE_S) * 1000 };
}

const CASES: { name: string; note: string; octave: number; detune: number }[] = [
  { name: 'B0', note: 'B', octave: 0, detune: 0 },
  { name: 'E1', note: 'E', octave: 1, detune: 0 },
  { name: 'E2', note: 'E', octave: 2, detune: 0 },
  { name: 'A2 +12 cents', note: 'A', octave: 2, detune: 12 },
  { name: 'E4', note: 'E', octave: 4, detune: 0 },
  { name: 'A4', note: 'A', octave: 4, detune: 0 },
];

describe('note on and off, as shown on the display', () => {
  for (const c of CASES) {
    it(`${c.name}: every reading within 3 cents, shown within ${Math.round(WINDOW_SECONDS * 1000) + 2 * ANALYSIS_INTERVAL_MS} ms, cleared after the note`, () => {
      const nominal = noteFrequency(c.note, c.octave);
      const frequency = nominal * 2 ** (c.detune / 1200);
      const { shown, onsetMs, endMs } = replay(frequency);
      const readings = shown.filter((s) => s.frequency !== null);
      expect(readings.length).toBeGreaterThan(0);
      for (const { ms, frequency: f } of readings) {
        const reading = frequencyToNote(f!);
        const label = `${c.name} at ${ms.toFixed(0)} ms`;
        expect(`${reading.note}${reading.octave}`, label).toBe(`${c.note}${c.octave}`);
        expect(Math.abs(centsBetween(f!, frequency)), label).toBeLessThanOrEqual(3);
        // The display's states: within 5 cents is in tune, so +12 must always read sharp.
        if (c.detune === 12) expect(reading.cents, label).toBeGreaterThan(5);
      }
      expect(readings[0].ms - onsetMs).toBeLessThanOrEqual(WINDOW_SECONDS * 1000 + 2 * ANALYSIS_INTERVAL_MS);
      expect(shown.filter((s) => s.ms < onsetMs).every((s) => s.frequency === null)).toBe(true);
      const clearedBy = endMs + WINDOW_SECONDS * 1000 + HOLD_MS + 2 * ANALYSIS_INTERVAL_MS;
      expect(shown.filter((s) => s.ms > clearedBy).every((s) => s.frequency === null)).toBe(true);
    });
  }

  it('a quickly decaying pluck (banjo, ukulele: amplitude time constant 0.15 s) is still read while it sounds', () => {
    const size = analysisSize(SAMPLE_RATE);
    for (const [note, octave] of [['G', 4], ['D', 3], ['C', 4], ['A', 4]] as const) {
      const f = noteFrequency(note, octave);
      const signal = pluckedString(f, SAMPLE_RATE, Math.round(0.6 * SAMPLE_RATE), 0, { decay: 0.15, seed: seedFor(f) });
      let found = 0;
      for (let end = size; end <= signal.length; end += (ANALYSIS_INTERVAL_MS / 1000) * SAMPLE_RATE) {
        const detection = detectPitch(signal.subarray(end - size, end), SAMPLE_RATE);
        if (!detection) continue;
        found++;
        expect(frequencyToNote(detection.frequency)).toMatchObject({ note, octave });
      }
      expect(found, `${note}${octave}`).toBeGreaterThanOrEqual(5);
    }
  });
});
