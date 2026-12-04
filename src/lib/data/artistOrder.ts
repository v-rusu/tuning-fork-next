/**
 * The order of the artist lists (`/artists/`, the browse pages, the home page's
 * cards, ties among "similar artists"): first the 30 artists of the old single
 * data file, in its order, so that those lists did not change when the data
 * was split into one file per artist; then every other artist, by name.
 * `LEGACY_ORDER` is named for that old order of the lists only: it says
 * nothing about an artist's data or its `status`.
 *
 * Do not add to this list: a new artist needs only its file. A slug listed here
 * without a file fails the build (`artists.ts`).
 */
export const LEGACY_ORDER: readonly string[] = [
  'jimi-hendrix',
  'eric-clapton',
  'jimmy-page',
  'david-gilmour',
  'eddie-van-halen',
  'stevie-ray-vaughan',
  'keith-richards',
  'carlos-santana',
  'jeff-beck',
  'brian-may',
  'kurt-cobain',
  'jerry-cantrell',
  'stone-gossard-mike-mccready',
  'billy-corgan',
  'dave-grohl',
  'tom-morello',
  'chris-cornell',
  'j-mascis',
  'kim-thayil',
  'thurston-moore',
  'james-hetfield',
  'kirk-hammett',
  'tony-iommi',
  'dimebag-darrell',
  'randy-rhoads',
  'zakk-wylde',
  'dave-mustaine',
  'kerry-king',
  'adam-jones',
  'john-petrucci',
];

/** Sorts artists: the legacy order first, then by name (`en` collation). */
export function compareArtistOrder(a: { slug: string; name: string }, b: { slug: string; name: string }): number {
  const ia = LEGACY_ORDER.indexOf(a.slug);
  const ib = LEGACY_ORDER.indexOf(b.slug);
  if (ia !== -1 || ib !== -1) {
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  }
  return a.name.localeCompare(b.name, 'en');
}
