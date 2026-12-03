// Wavelength of a tone in air. Pure functions: no browser API.
//
// The speed of sound is `SPEED_OF_SOUND_20C` of `src/lib/notes/pitch.ts`
// (343 m/s in dry air at 20 °C, from HyperPhysics), the value the note pages'
// wavelengths come from too. The test-tone pages cite that page as
// `wavelengthSource` (`src/lib/data/testTones.ts`).
import { SPEED_OF_SOUND_20C } from '../notes/pitch';

/** Wavelength in metres of a tone of `frequency` Hz in air at 20 °C. */
export function wavelengthInAir(frequency: number): number {
  if (!Number.isFinite(frequency) || frequency <= 0) {
    throw new RangeError(`wavelengthInAir: the frequency must be a positive number, not ${frequency}`);
  }
  return SPEED_OF_SOUND_20C / frequency;
}
