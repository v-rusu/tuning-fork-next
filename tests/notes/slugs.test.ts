import { describe, expect, it } from 'vitest';
import { allNotes, noteFromName } from '../../src/lib/notes/pitch';
import { noteFromSlug, noteSlug } from '../../src/lib/notes/slugs';

describe('note slugs', () => {
  it('writes the letter in lower case, then the octave; a sharp as -sharp-', () => {
    expect(noteSlug(noteFromName('E2')!)).toBe('e2');
    expect(noteSlug(noteFromName('C4')!)).toBe('c4');
    expect(noteSlug(noteFromName('A4')!)).toBe('a4');
    expect(noteSlug(noteFromName('C#4')!)).toBe('c-sharp-4');
    expect(noteSlug(noteFromName('Db4')!)).toBe('c-sharp-4');
    expect(noteSlug(noteFromName('A#0')!)).toBe('a-sharp-0');
    expect(noteSlug(noteFromName('C8')!)).toBe('c8');
  });

  it('reads a slug back to its note', () => {
    expect(noteFromSlug('e2')?.name).toBe('E2');
    expect(noteFromSlug('b3')?.name).toBe('B3');
    expect(noteFromSlug('c-sharp-4')?.name).toBe('C#4');
    expect(noteFromSlug('f-sharp-3')?.name).toBe('F#3');
    expect(noteFromSlug('c0')?.name).toBe('C0');
    expect(noteFromSlug('c8')?.name).toBe('C8');
  });

  it('gives every note from C0 to C8 one slug that reads back to it', () => {
    const slugs = new Set<string>();
    for (const note of allNotes()) {
      const slug = noteSlug(note);
      expect(slug).toMatch(/^[a-g](\d|-sharp-\d)$/);
      expect(noteFromSlug(slug)).toEqual(note);
      slugs.add(slug);
    }
    expect(slugs.size).toBe(97);
  });

  it('rejects anything else', () => {
    for (const slug of [
      '',
      'C4',
      'c#4',
      'c-4',
      'd-flat-4',
      'e-sharp-4',
      'b-sharp-3',
      'h4',
      'c9',
      'b8',
      'c-sharp-8',
      'c04',
      'c-sharp-',
      'csharp4',
      'c4/',
    ]) {
      expect(noteFromSlug(slug), slug).toBeUndefined();
    }
  });
});
