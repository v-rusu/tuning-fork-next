/**
 * The chord addresses of the old site, `/chords/{instrument}/{chord}/` and its
 * `/es/`, `/de/` and `/fr/` copies: the redirect stubs
 * `src/pages/chords/[instrument]/[chord].astro` and
 * `src/pages/[locale]/chords/[instrument]/[chord].astro` build one page for
 * each entry, and nothing else. Do not add to it: a chord added to `chords.ts`
 * never had an old address, so it gets no stub.
 * `tests/data/legacy-stubs.test.ts` checks the list and that each entry is
 * still a chord in `chords.ts`.
 *
 * (A file in `src/pages` whose name starts with `_` is not a route.)
 */
export const LEGACY_CHORDS: readonly { instrument: string; chord: string }[] = [
  { instrument: 'guitar', chord: 'c-major' },
  { instrument: 'guitar', chord: 'c-minor' },
  { instrument: 'guitar', chord: 'c-7' },
  { instrument: 'guitar', chord: 'c-maj7' },
  { instrument: 'guitar', chord: 'd-major' },
  { instrument: 'guitar', chord: 'd-minor' },
  { instrument: 'guitar', chord: 'd-7' },
  { instrument: 'guitar', chord: 'e-major' },
  { instrument: 'guitar', chord: 'e-minor' },
  { instrument: 'guitar', chord: 'e-7' },
  { instrument: 'guitar', chord: 'f-major' },
  { instrument: 'guitar', chord: 'f-minor' },
  { instrument: 'guitar', chord: 'g-major' },
  { instrument: 'guitar', chord: 'g-minor' },
  { instrument: 'guitar', chord: 'g-7' },
  { instrument: 'guitar', chord: 'a-major' },
  { instrument: 'guitar', chord: 'a-minor' },
  { instrument: 'guitar', chord: 'a-7' },
  { instrument: 'guitar', chord: 'a-min7' },
  { instrument: 'guitar', chord: 'b-major' },
  { instrument: 'guitar', chord: 'b-minor' },
  { instrument: 'guitar', chord: 'b-7' },
  { instrument: 'ukulele', chord: 'c-major' },
  { instrument: 'ukulele', chord: 'c-minor' },
  { instrument: 'ukulele', chord: 'd-major' },
  { instrument: 'ukulele', chord: 'e-minor' },
  { instrument: 'ukulele', chord: 'f-major' },
  { instrument: 'ukulele', chord: 'g-major' },
  { instrument: 'ukulele', chord: 'a-major' },
  { instrument: 'ukulele', chord: 'a-minor' },
];
