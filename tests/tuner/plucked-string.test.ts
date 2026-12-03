import { describe, expect, it } from 'vitest';
import { analysisSize, detectPitch } from '../../src/lib/tuner/pitch-detector';
import { ANALYSIS_INTERVAL_MS, createPitchTracker } from '../../src/lib/tuner/pitch-tracker';
import { frequencyToNote, noteFrequency } from '../../src/lib/tuner/notes';
import { instruments } from '../../src/lib/data/instruments';
import { pluckedString, seedFor, withNoise } from './signals';

// A plucked string held for 1.5 s, analysed every ANALYSIS_INTERVAL_MS as
// useTuner does: every analysis must name the string's note and octave, so
// the reading never jumps an octave from one analysis to the next.

const DURATION_SECONDS = 1.5;
const INHARMONICITY = 2e-4;

const VARIANTS: { name: string; fundamentalDb: number; snrDb?: number }[] = [
  { name: 'full fundamental', fundamentalDb: 0 },
  { name: 'fundamental -30 dB', fundamentalDb: -30 },
  { name: 'fundamental -30 dB, noise at 20 dB SNR', fundamentalDb: -30, snrDb: 20 },
];

const pitches = new Map<string, { note: string; octave: number }>();
for (const instrument of instruments) {
  for (const tuning of instrument.tunings) for (const s of tuning.strings) pitches.set(`${s.note}${s.octave}`, s);
}

for (const sampleRate of [44100, 48000]) {
  describe(`plucked string with stretched overtones (B = ${INHARMONICITY}) at ${sampleRate} Hz`, () => {
    for (const [key, { note, octave }] of pitches) {
      it(`${key}: every analysis over ${DURATION_SECONDS} s gives ${key}`, () => {
        const frequency = noteFrequency(note, octave);
        const size = analysisSize(sampleRate);
        const hop = Math.round((ANALYSIS_INTERVAL_MS / 1000) * sampleRate);
        for (const variant of VARIANTS) {
          const clean = pluckedString(frequency, sampleRate, Math.round(DURATION_SECONDS * sampleRate), 0, {
            inharmonicity: INHARMONICITY,
            fundamentalDb: variant.fundamentalDb,
            seed: seedFor(frequency),
          });
          const signal = variant.snrDb === undefined ? clean : withNoise(clean, variant.snrDb, seedFor(frequency) + 2);
          const tracker = createPitchTracker();
          let analyses = 0;
          let found = 0;
          for (let end = size, i = 0; end <= signal.length; end += hop, i++) {
            analyses++;
            const detection = detectPitch(signal.subarray(end - size, end), sampleRate);
            const shown = tracker.update(detection, i * ANALYSIS_INTERVAL_MS);
            const at = `${variant.name}, ${(end / sampleRate).toFixed(2)} s`;
            if (detection) {
              found++;
              const reading = frequencyToNote(detection.frequency);
              expect(`${reading.note}${reading.octave}`, at).toBe(key);
            }
            if (shown) {
              const reading = frequencyToNote(shown.frequency);
              expect(`${reading.note}${reading.octave}`, `shown, ${at}`).toBe(key);
            }
          }
          expect(found / analyses, `${variant.name}: share of analyses with a pitch`).toBeGreaterThanOrEqual(0.95);
        }
      });
    }
  });
}
