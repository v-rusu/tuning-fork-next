/**
 * The tuning addresses of the old site, `/tuner/{instrument}/{tuning}/` and its
 * `/es/`, `/de/` and `/fr/` copies: the redirect stubs
 * `src/pages/tuner/[instrument]/[tuning].astro` and
 * `src/pages/[locale]/tuner/[instrument]/[tuning].astro` build one page for each
 * entry, and nothing else. Do not add to it: a tuning added to `instruments.ts`
 * never had an old address, so it gets no stub. `tests/data/tuning-pages.test.ts`
 * checks the list and that each entry is still a tuning in `instruments.ts`.
 *
 * (A file in `src/pages` whose name starts with `_` is not a route.)
 */
export const LEGACY_TUNINGS: readonly { instrument: string; tuning: string }[] = [
  { instrument: 'guitar', tuning: 'standard' },
  { instrument: 'guitar', tuning: 'drop-d' },
  { instrument: 'guitar', tuning: 'open-g' },
  { instrument: 'guitar', tuning: 'open-d' },
  { instrument: 'guitar', tuning: 'dadgad' },
  { instrument: 'guitar', tuning: 'half-step-down' },
  { instrument: 'guitar', tuning: 'full-step-down' },
  { instrument: 'guitar', tuning: 'drop-c' },
  { instrument: 'guitar', tuning: 'open-e' },
  { instrument: 'guitar', tuning: 'open-a' },
  { instrument: 'bass', tuning: 'standard' },
  { instrument: 'bass', tuning: 'drop-d' },
  { instrument: 'bass', tuning: 'half-step-down' },
  { instrument: 'bass', tuning: 'full-step-down' },
  { instrument: 'bass-5-string', tuning: 'standard' },
  { instrument: 'bass-5-string', tuning: 'tenor' },
  { instrument: 'ukulele', tuning: 'standard' },
  { instrument: 'ukulele', tuning: 'low-g' },
  { instrument: 'ukulele', tuning: 'd-tuning' },
  { instrument: 'ukulele', tuning: 'baritone' },
  { instrument: 'banjo', tuning: 'open-g' },
  { instrument: 'banjo', tuning: 'double-c' },
  { instrument: 'banjo', tuning: 'sawmill' },
  { instrument: 'violin', tuning: 'standard' },
  { instrument: 'mandolin', tuning: 'standard' },
];
