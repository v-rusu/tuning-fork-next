// Wavelength of a tone in air. Pure functions: no browser API.

/**
 * Speed of sound in air at 20 °C, in metres per second. Wikipedia, "Speed of
 * sound": "At 20 °C (68 °F), the speed of sound in air is about 343 m/s".
 * The test-tone pages list that article among their sources.
 */
export const SPEED_OF_SOUND_20C = 343;

/** Wavelength in metres of a tone of `frequency` Hz in air at 20 °C. */
export function wavelengthInAir(frequency: number): number {
  if (!Number.isFinite(frequency) || frequency <= 0) {
    throw new RangeError(`wavelengthInAir: the frequency must be a positive number, not ${frequency}`);
  }
  return SPEED_OF_SOUND_20C / frequency;
}
