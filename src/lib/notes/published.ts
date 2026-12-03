/**
 * The note pages that are built: `/notes/{slug}/` and its es, de and fr
 * copies, and the entries of `/notes/`. To publish a note, add its name here
 * (sharps, scientific octave: `C#4`), write its facts in `facts.ts` if it has
 * any, and build: titles, descriptions, links between octave neighbours and
 * the index follow from this list.
 */
import { noteFromName, type Note } from './pitch';

export const PUBLISHED_NOTES = ['E2', 'A2', 'D3', 'G3', 'B3', 'C4', 'E4', 'A4'] as const;

/** The published notes, low to high; throws if the list has a name that is not a note from C0 to C8 spelled with sharps. */
export function publishedNotes(): Note[] {
  return PUBLISHED_NOTES.map((name) => {
    const note = noteFromName(name);
    if (!note || note.name !== name) throw new Error(`notes: "${name}" in PUBLISHED_NOTES is not a note spelled with sharps`);
    return note;
  }).sort((a, b) => a.midi - b.midi);
}

/** Whether `note` has a page. */
export const isPublished = (note: Note) => (PUBLISHED_NOTES as readonly string[]).includes(note.name);
