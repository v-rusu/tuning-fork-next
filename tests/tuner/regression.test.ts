import { afterAll, describe, expect, it } from 'vitest';
import { analysisSize, detectPitch } from '../../src/lib/tuner/pitch-detector';
import { frequencyToNote, NOTE_NAMES, noteFrequency } from '../../src/lib/tuner/notes';
import { OLD_BUFFER_LENGTH, oldDetectPitch } from './reference/old-detector';
import { pluckedString, seedFor, TEST_TONES } from './signals';

// Regression guard: the old detector (tests/tuner/reference) and the new one
// on the same guitar-range signals. Each gets the buffer its analyser gave
// it: the old one the last 4096 samples, the new one analysisSize samples.
// "Right" means the right note and octave. The new detector must be right
// wherever the old one was.

const SAMPLE_RATES = [44100, 48000];
const DETUNINGS = [-30, -10, 0, 10, 30];

/** Every semitone from E2 (82 Hz, a guitar's low E) to D6 (1175 Hz, below the old 1200 Hz limit). */
const NOTES: { note: string; octave: number }[] = [];
for (let octave = 2; octave <= 6; octave++) {
  for (const note of NOTE_NAMES) {
    const f = noteFrequency(note, octave);
    if (f >= noteFrequency('E', 2) - 0.01 && f <= noteFrequency('D', 6) + 0.01) NOTES.push({ note, octave });
  }
}

type Counts = { bothRight: number; onlyNewRight: number; onlyOldRight: number; bothWrong: number };
const total: Counts = { bothRight: 0, onlyNewRight: 0, onlyOldRight: 0, bothWrong: 0 };

describe('regression guard: old and new detector on guitar-range signals', () => {
  for (const sampleRate of SAMPLE_RATES) {
    it(`the new detector is right wherever the old one was, at ${sampleRate} Hz`, { timeout: 60_000 }, () => {
      const counts: Counts = { bothRight: 0, onlyNewRight: 0, onlyOldRight: 0, bothWrong: 0 };
      const onlyOld: string[] = [];
      const length = Math.max(analysisSize(sampleRate), OLD_BUFFER_LENGTH);
      for (const { note, octave } of NOTES) {
        const nominal = noteFrequency(note, octave);
        const signals: [string, Float32Array][] = [];
        for (const detune of DETUNINGS) {
          const f = nominal * 2 ** (detune / 1200);
          for (const [type, make] of Object.entries(TEST_TONES)) signals.push([`${type} ${detune} cents`, make(f, sampleRate, length)]);
        }
        signals.push(['plucked', pluckedString(nominal, sampleRate, length, 0.3, { inharmonicity: 1e-4, seed: seedFor(nominal) })]);

        for (const [name, x] of signals) {
          const old = oldDetectPitch(x.slice(length - OLD_BUFFER_LENGTH), sampleRate);
          const detection = detectPitch(x.subarray(length - analysisSize(sampleRate)), sampleRate);
          const fresh = detection && frequencyToNote(detection.frequency);
          const oldRight = !!old && old.note === note && old.octave === octave;
          const newRight = !!fresh && fresh.note === note && fresh.octave === octave;
          if (oldRight && newRight) counts.bothRight++;
          else if (newRight) counts.onlyNewRight++;
          else if (oldRight) {
            counts.onlyOldRight++;
            onlyOld.push(`${note}${octave} ${name}`);
          } else counts.bothWrong++;
        }
      }
      for (const k of Object.keys(total) as (keyof Counts)[]) total[k] += counts[k];
      console.log(`regression guard at ${sampleRate} Hz:`, JSON.stringify(counts));
      expect(onlyOld).toEqual([]);
    });
  }

  afterAll(() => console.log('regression guard, both sample rates:', JSON.stringify(total)));
});
