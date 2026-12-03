import { describe, expect, it } from 'vitest';
import { testTones } from '../../src/lib/data/testTones';
import { writtenNote } from '../../src/lib/notes/naming';
import { midiFrequency as notesMidiFrequency, noteFrequency, noteFromName, PITCH_CLASSES as NOTE_PITCH_CLASSES, SPEED_OF_SOUND_20C } from '../../src/lib/notes/pitch';
import { isPublished, PUBLISHED_NOTES, publishedNotes } from '../../src/lib/notes/published';
import { noteSlug } from '../../src/lib/notes/slugs';
import { nearestNoteName, nearestNotePage } from '../../src/lib/tones/notePages';
import { midiFrequency, nearestNote, PITCH_CLASSES } from '../../src/lib/tones/pitch';
import { MAX_FREQUENCY, MIN_FREQUENCY } from '../../src/lib/tones/range';
import { wavelengthInAir } from '../../src/lib/tones/wavelength';

/** The map the pages pass in, as `notePagePaths` builds it (`/notes/{slug}/`, here without a locale prefix). */
const pages: Record<string, string> = Object.fromEntries(
  publishedNotes().map((note) => [note.name, `/notes/${noteSlug(note)}/`]),
);

/** `cents` away from a note, as a frequency. */
const offset = (name: string, cents: number) => noteFrequency(noteFromName(name)!) * 2 ** (cents / 1200);

describe('nearestNotePage', () => {
  it('links none of the nine test tones today: none of their nearest notes has a page', () => {
    expect(testTones.map((tone) => nearestNoteName(tone.frequency))).toEqual([
      'D#0',
      'G1',
      'B1',
      'G2',
      'C5',
      'B5',
      'B7',
      'D#9',
      'A#9',
    ]);
    for (const tone of testTones) expect(nearestNotePage(tone.frequency, pages), tone.id).toBeUndefined();
  });

  it('links the generator at 440 Hz, where it opens, to the A4 page', () => {
    expect(nearestNotePage(440, pages)).toBe('/notes/a4/');
    expect(nearestNotePage(440, { A4: '/es/notes/a4/' })).toBe('/es/notes/a4/');
  });

  it('links a tone to the page of its nearest note, also when it is up to 50 cents off', () => {
    expect(nearestNotePage(offset('E2', 0), pages)).toBe('/notes/e2/');
    expect(nearestNotePage(offset('E2', -49), pages)).toBe('/notes/e2/');
    expect(nearestNotePage(offset('E2', 50), pages)).toBe('/notes/e2/'); // a quarter-tone goes to the lower note
    expect(nearestNotePage(offset('E2', 51), pages)).toBeUndefined(); // F2 has no page
    expect(nearestNotePage(offset('C4', 21), pages)).toBe('/notes/c4/');
    expect(nearestNotePage(offset('A3', 0), pages)).toBeUndefined();
  });

  it('agrees with isPublished for every note the generator can reach', () => {
    for (let midi = 15; midi <= 135; midi++) {
      const frequency = midiFrequency(midi);
      const name = nearestNoteName(frequency);
      const note = noteFromName(name);
      expect(nearestNotePage(frequency, pages) !== undefined, name).toBe(note !== undefined && isPublished(note));
    }
    expect(Object.keys(pages).sort()).toEqual([...PUBLISHED_NOTES].sort());
  });

  it('links nothing without pages, and reads only the map’s own keys', () => {
    expect(nearestNotePage(440, {})).toBeUndefined();
    expect(nearestNotePage(440, Object.create({ A4: '/inherited/' }))).toBeUndefined();
  });
});

describe('the tone pages and the note pages', () => {
  it('compute notes, frequencies and wavelengths from one definition', () => {
    expect(PITCH_CLASSES).toBe(NOTE_PITCH_CLASSES);
    expect(midiFrequency).toBe(notesMidiFrequency);
    expect(wavelengthInAir(1000)).toBe(SPEED_OF_SOUND_20C / 1000);
    for (const note of publishedNotes()) expect(nearestNote(noteFrequency(note)).noteFrequency).toBe(noteFrequency(note));
  });

  it('can name every note the generator shows, from 20 to 20,000 Hz, in every language', () => {
    expect(nearestNoteName(MIN_FREQUENCY)).toBe('D#0');
    expect(nearestNoteName(MAX_FREQUENCY)).toBe('D#10');
    const names = { en: [...PITCH_CLASSES], es: ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'] };
    for (let midi = nearestNote(MIN_FREQUENCY).midi; midi <= nearestNote(MAX_FREQUENCY).midi; midi++) {
      expect(() => writtenNote('en', names.en, midi)).not.toThrow();
      expect(() => writtenNote('es', names.es, midi)).not.toThrow();
      expect(() => writtenNote('fr', names.es, midi)).not.toThrow();
      expect(() => writtenNote('de', names.es, midi)).not.toThrow();
    }
  });
});
