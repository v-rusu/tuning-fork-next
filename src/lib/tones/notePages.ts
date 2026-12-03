// Whether the nearest note a tone page names links to that note's page.
// Pure functions: no browser API, no locale data. The pages pass in the note
// pages that exist (the notes `isPublished` accepts, `src/lib/notes/published.ts`)
// as a map from scientific name to path, built at build time by
// `notePagePaths` in `src/lib/seo/toneGenerator.ts`; the generator island gets
// the same map as a prop.
import { nearestNote } from './pitch';

/** Scientific name of the note nearest to `frequency` (in Hz, above 0): `A4`, `D#0`. */
export function nearestNoteName(frequency: number): string {
  const note = nearestNote(frequency);
  return `${note.pitchClass}${note.octave}`;
}

/**
 * The path of the page of the note nearest to `frequency`, or undefined if
 * that note has no page. `pages` maps the scientific name of each note that
 * has a page (`A4`) to the path of that page (`/es/notes/a4/`).
 */
export function nearestNotePage(frequency: number, pages: Readonly<Record<string, string>>): string | undefined {
  const name = nearestNoteName(frequency);
  return Object.prototype.hasOwnProperty.call(pages, name) ? pages[name] : undefined;
}
