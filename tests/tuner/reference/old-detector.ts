// Reference copy of the pitch detector that `src/hooks/useTuner.ts` ran
// before the detector moved to `src/lib/tuner/pitch-detector.ts` (base
// commit 06fb2b1). The regression test runs it next to the new detector.
//
// The detection code is copied unchanged from the hook's `detectPitch`
// callback. Only its plumbing differs: the buffer and sample rate come in as
// arguments instead of from the AnalyserNode and AudioContext, and the
// result is returned instead of being put in React state (null where the
// hook set `currentPitch: null` or left the state as it was). Do not
// "improve" this file: it is the yardstick.

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

function frequencyToNote(
  frequency: number,
  referenceA4: number = 440
): { note: string; octave: number; cents: number } {
  // Calculate semitones from A4
  const semitonesFromA4 = 12 * Math.log2(frequency / referenceA4);
  const roundedSemitones = Math.round(semitonesFromA4);

  // Calculate cents (deviation from nearest note)
  const cents = Math.round((semitonesFromA4 - roundedSemitones) * 100);

  // A4 is the 9th note (index 9) in octave 4
  const noteIndex = (roundedSemitones + 9 + 120) % 12;
  const octave = 4 + Math.floor((roundedSemitones + 9) / 12);

  return {
    note: NOTE_NAMES[noteIndex],
    octave,
    cents,
  };
}

/** The old hook's AnalyserNode had fftSize 4096: this many most recent samples. */
export const OLD_BUFFER_LENGTH = 4096;

export interface OldDetection {
  note: string;
  octave: number;
  frequency: number;
  cents: number;
}

/** `buffer` stands for `analyser.getFloatTimeDomainData` with fftSize 4096. */
export function oldDetectPitch(buffer: Float32Array, sampleRateIn: number): OldDetection | null {
  const referenceA4Ref = { current: 440 };
  const bufferLength = buffer.length;

  // Autocorrelation pitch detection
  const sampleRate = sampleRateIn || 44100;
  const minPeriod = Math.floor(sampleRate / 1200); // Max freq ~1200 Hz
  const maxPeriod = Math.floor(sampleRate / 50); // Min freq ~50 Hz

  let bestCorrelation = 0;
  let bestPeriod = 0;

  // Check if there's enough signal
  let rms = 0;
  for (let i = 0; i < bufferLength; i++) {
    rms += buffer[i] * buffer[i];
  }
  rms = Math.sqrt(rms / bufferLength);

  if (rms < 0.001) {
    // No significant signal
    return null;
  }

  // Normalized autocorrelation for better pitch detection
  // First, find the first zero crossing to avoid detecting the DC component
  let firstZeroCrossing = 0;
  for (let i = 1; i < bufferLength; i++) {
    if (buffer[i - 1] < 0 && buffer[i] >= 0) {
      firstZeroCrossing = i;
      break;
    }
  }

  // Autocorrelation with normalization
  for (let period = Math.max(minPeriod, firstZeroCrossing); period <= maxPeriod; period++) {
    let correlation = 0;
    let norm1 = 0;
    let norm2 = 0;

    for (let i = 0; i < bufferLength - period; i++) {
      correlation += buffer[i] * buffer[i + period];
      norm1 += buffer[i] * buffer[i];
      norm2 += buffer[i + period] * buffer[i + period];
    }

    // Normalize the correlation
    const normFactor = Math.sqrt(norm1 * norm2);
    if (normFactor > 0) {
      correlation /= normFactor;
    }

    if (correlation > bestCorrelation) {
      bestCorrelation = correlation;
      bestPeriod = period;
    }
  }

  if (bestCorrelation > 0.5 && bestPeriod > 0) {
    const frequency = sampleRate / bestPeriod;

    // Filter out unrealistic frequencies
    if (frequency >= 50 && frequency <= 1200) {
      const { note, octave, cents } = frequencyToNote(
        frequency,
        referenceA4Ref.current
      );

      return {
        note,
        octave,
        frequency,
        cents,
      };
    }
  }

  return null;
}

/** The old hook's note conversion, for comparison with src/lib/tuner/notes.ts. */
export const oldFrequencyToNote = frequencyToNote;
