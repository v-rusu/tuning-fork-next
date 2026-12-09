/**
 * The instrument addresses of the old site, `/tuner/{instrument}/` and its
 * `/es/`, `/de/` and `/fr/` copies: the redirect stubs
 * `src/pages/tuner/[instrument]/index.astro` and
 * `src/pages/[locale]/tuner/[instrument]/index.astro` build one page for each
 * entry, and nothing else. Do not add to it: an instrument added to
 * `instruments.ts` never had an old address, so it gets no stub.
 * `tests/data/legacy-stubs.test.ts` checks the list and that each entry is
 * still an instrument in `instruments.ts`.
 *
 * (A file in `src/pages` whose name starts with `_` is not a route.)
 */
export const LEGACY_INSTRUMENTS: readonly string[] = [
  'guitar',
  'bass',
  'bass-5-string',
  'ukulele',
  'banjo',
  'violin',
  'mandolin',
];
