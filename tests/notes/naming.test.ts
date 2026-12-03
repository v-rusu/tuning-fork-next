import { describe, expect, it } from 'vitest';
import {
  francoBelgianOctave,
  germanSpokenName,
  helmholtzName,
  localNoteName,
  MAX_NAMED_OCTAVE,
  MIN_NAMED_OCTAVE,
  nameInText,
  writtenNote,
} from '../../src/lib/notes/naming';
import { allNotes, enharmonicSpellings, noteFromName, PITCH_CLASSES, spellingKey, spellingName } from '../../src/lib/notes/pitch';
import enMain from '../../src/i18n/locales/en.json';
import esMain from '../../src/i18n/locales/es.json';
import deMain from '../../src/i18n/locales/de.json';
import frMain from '../../src/i18n/locales/fr.json';
import enNotes from '../../src/i18n/locales/en/notes.json';
import esNotes from '../../src/i18n/locales/es/notes.json';
import deNotes from '../../src/i18n/locales/de/notes.json';
import frNotes from '../../src/i18n/locales/fr/notes.json';
// Every name the note pages produced before the naming rule moved into naming.ts, dumped from
// `noteNaming` and `spellingLabel` of src/lib/seo/notes.ts at that commit (origin/ticket/workspace-l28).
import before from './fixtures/note-names.json';

const LOCALES = ['en', 'es', 'de', 'fr'] as const;
type Locale = (typeof LOCALES)[number];

/** The pitch-class names the pages read: `seo.noteNames`, then `notes.extraNoteNames`, then the letters (en). */
const files: Record<Locale, { main: any; notes: any }> = {
  en: { main: enMain, notes: enNotes },
  es: { main: esMain, notes: esNotes },
  de: { main: deMain, notes: deNotes },
  fr: { main: frMain, notes: frNotes },
};
const pitchClass = (locale: Locale, key: string): string =>
  files[locale].main.seo?.noteNames?.[key] ?? files[locale].notes.extraNoteNames?.[key] ?? key;
/** The twelve names from C with sharps, as the tone pages pass them. */
const names = (locale: Locale) => PITCH_CLASSES.map((key) => pitchClass(locale, key));

const midi = (name: string) => {
  const [, letters, octave] = /^([A-G]#?)(-?\d+)$/.exec(name)!;
  return (Number(octave) + 1) * 12 + PITCH_CLASSES.indexOf(letters as (typeof PITCH_CLASSES)[number]);
};
const label = (locale: Locale, name: string) => writtenNote(locale, names(locale), midi(name)).label;

describe('octave naming', () => {
  it('numbers Franco-Belgian octaves one lower from octave 2 up, and gives none below', () => {
    expect(francoBelgianOctave(4)).toBe(3); // A4 = la3, C4 = do3
    expect(francoBelgianOctave(2)).toBe(1); // E2 = mi1
    expect(francoBelgianOctave(3)).toBe(2);
    expect(francoBelgianOctave(8)).toBe(7); // C8 = do7, the top piano key
    expect(francoBelgianOctave(10)).toBe(9); // D#10, the generator's top note
    expect(francoBelgianOctave(1)).toBeNull();
    expect(francoBelgianOctave(0)).toBeNull();
  });

  it('writes Helmholtz names as German does', () => {
    // A guitar in standard tuning: E A d g h e′.
    expect(['E', 'A', 'D', 'G', 'H', 'E'].map((name, i) => helmholtzName(name, [2, 2, 3, 3, 3, 4][i]))).toEqual([
      'E',
      'A',
      'd',
      'g',
      'h',
      'e′',
    ]);
    expect(helmholtzName('C', 4)).toBe('c′');
    expect(helmholtzName('A', 4)).toBe('a′');
    expect(helmholtzName('C', 5)).toBe('c′′');
    expect(helmholtzName('C', 8)).toBe('c′′′′′');
    expect(helmholtzName('C', 1)).toBe('‚C');
    expect(helmholtzName('C', 0)).toBe('‚‚C');
    expect(helmholtzName('Fis', 2)).toBe('Fis');
    expect(helmholtzName('Fis', 5)).toBe('fis′′');
    expect(helmholtzName('B', 3)).toBe('b'); // the German B is English B flat
    // One stroke per octave above the kleine Oktave, up to the generator's top note.
    expect(helmholtzName('Dis', 9)).toBe('dis′′′′′′');
    expect(helmholtzName('Dis', 10)).toBe('dis′′′′′′′');
    expect(() => helmholtzName('C', 11)).toThrow();
    expect(() => helmholtzName('C', -1)).toThrow();
  });

  it('puts the octave name before the note in the spoken form, from octave 0 to 8 only', () => {
    expect(germanSpokenName('E', 2)).toBe('großes e');
    expect(germanSpokenName('H', 3)).toBe('kleines h');
    expect(germanSpokenName('A', 4)).toBe('eingestrichenes a');
    expect(germanSpokenName('C', 4)).toBe('eingestrichenes c');
    expect(germanSpokenName('Cis', 5)).toBe('zweigestrichenes cis');
    expect(germanSpokenName('C', 8)).toBe('fünfgestrichenes c');
    expect(germanSpokenName('E', 1)).toBe('Kontra-E');
    expect(germanSpokenName('C', 0)).toBe('Subkontra-C');
    expect(() => germanSpokenName('C', 9)).toThrow();
  });
});

describe('a note in each language', () => {
  // The notes the bead names: the generator's lowest (20 Hz) and highest (20,000 Hz) nearest notes,
  // the guitar's low E, A4, the top piano key, and both sides of the French and German special cases.
  const table: Record<string, Record<Locale, string>> = {
    'D#0': { en: 'D#0', es: 'Re#0 (D#0)', fr: 'Ré# (D#0)', de: '‚‚Dis (D#0)' },
    B1: { en: 'B1', es: 'Si1 (B1)', fr: 'Si (B1)', de: '‚H (B1)' },
    E2: { en: 'E2', es: 'Mi2 (E2)', fr: 'Mi1 (E2)', de: 'E (E2)' },
    A4: { en: 'A4', es: 'La4 (A4)', fr: 'La3 (A4)', de: 'a′ (A4)' },
    C8: { en: 'C8', es: 'Do8 (C8)', fr: 'Do7 (C8)', de: 'c′′′′′ (C8)' },
    'D#9': { en: 'D#9', es: 'Re#9 (D#9)', fr: 'Ré#8 (D#9)', de: 'dis′′′′′′ (D#9)' },
    'D#10': { en: 'D#10', es: 'Re#10 (D#10)', fr: 'Ré#9 (D#10)', de: 'dis′′′′′′′ (D#10)' },
  };

  it('is the local name with the scientific one in brackets (English: once)', () => {
    for (const [name, row] of Object.entries(table)) {
      for (const locale of LOCALES) expect(label(locale, name), `${locale} ${name}`).toBe(row[locale]);
    }
  });

  it('gives each part on its own, and the running-text form in lower case in Spanish and French', () => {
    expect(writtenNote('es', names('es'), midi('A4'))).toEqual({
      name: 'La4',
      scientific: 'A4',
      nameInText: 'la4',
      label: 'La4 (A4)',
      labelInText: 'la4 (A4)',
    });
    expect(writtenNote('fr', names('fr'), midi('C5'))).toMatchObject({ name: 'Do4', labelInText: 'do4 (C5)' });
    expect(writtenNote('fr', names('fr'), midi('G1'))).toMatchObject({ name: 'Sol', labelInText: 'sol (G1)' });
    expect(writtenNote('de', names('de'), midi('C5'))).toMatchObject({ name: 'c′′', nameInText: 'c′′', labelInText: 'c′′ (C5)' });
    expect(writtenNote('en', names('en'), midi('A#9'))).toMatchObject({ name: 'A#9', label: 'A#9', labelInText: 'A#9' });
    expect(nameInText('es', 'Re#9')).toBe('re#9');
    expect(nameInText('de', '‚H')).toBe('‚H');
  });

  it('names the reference A as each language does', () => {
    expect(LOCALES.map((locale) => writtenNote(locale, names(locale), 69).name)).toEqual(['A4', 'La4', 'a′', 'La3']);
  });

  it('never shows a French octave number below scientific octave 2', () => {
    for (let m = 12; m < 36; m++) {
      const written = writtenNote('fr', names('fr'), m);
      expect(written.name, written.scientific).toMatch(/^[A-Za-zé#]+$/);
    }
    expect(writtenNote('fr', names('fr'), 36).name).toBe('Do1'); // C2
  });

  it('throws outside C0 to B10 rather than guess, and without twelve names', () => {
    expect([MIN_NAMED_OCTAVE, MAX_NAMED_OCTAVE]).toEqual([0, 10]);
    for (const locale of LOCALES) {
      expect(() => writtenNote(locale, names(locale), 11)).toThrow(); // B-1
      expect(() => writtenNote(locale, names(locale), 12)).not.toThrow(); // C0
      expect(() => writtenNote(locale, names(locale), 143)).not.toThrow(); // B10
      expect(() => writtenNote(locale, names(locale), 144)).toThrow(); // C11
      expect(() => localNoteName(locale, 'C', -1)).toThrow();
    }
    expect(() => writtenNote('es', names('es').slice(1), 69)).toThrow();
    expect(() => writtenNote('es', names('es'), 69.5)).toThrow();
  });
});

describe('names of the note pages', () => {
  it('stay exactly what they were before the rule moved into naming.ts', () => {
    for (const locale of LOCALES) {
      const old = (before as any)[locale];
      // Every note from C0 to C8: its name, running-text name and Spanish Franco-Belgian name.
      expect(Object.keys(old.notes)).toEqual(allNotes().map((note) => note.name));
      for (const note of allNotes()) {
        const was = old.notes[note.name];
        const name = localNoteName(locale, pitchClass(locale, note.pitchClass), note.octave);
        expect(name, `${locale} ${note.name}`).toBe(was.name);
        expect(nameInText(locale, name)).toBe(was.nameLower);
        expect(note.name).toBe(was.scientific);
        const fb = francoBelgianOctave(note.octave);
        expect(locale === 'es' && fb !== null ? `${pitchClass(locale, note.pitchClass)}${fb}` : null).toBe(was.francoBelgian);
        if (locale === 'de') expect(germanSpokenName(pitchClass(locale, note.pitchClass), note.octave)).toBe(was.spoken);
      }
      // Every spelling of those notes with at most one accidental (Db4, Fb4, B#3), as `spellingLabel` writes it.
      const spellings = allNotes()
        .flatMap((note) => [note.spelling, ...enharmonicSpellings(note)])
        .filter((spelling) => spelling.octave >= 0 && spelling.octave <= 8);
      expect(spellings.map(spellingName).sort()).toEqual(Object.keys(old.spellings).sort());
      for (const spelling of spellings) {
        expect(localNoteName(locale, pitchClass(locale, spellingKey(spelling)), spelling.octave), `${locale} ${spellingName(spelling)}`).toBe(
          old.spellings[spellingName(spelling)],
        );
      }
    }
  });

  it('label a note as the tone pages do, wherever the note page uses its plain label (no nickname)', () => {
    // en `{name}`, es and fr `{name} ({scientific})`: the tone pages write the same. German note pages
    // lead with the spoken name (`Eingestrichenes a (a′, A4)`); the tone pages use the written form (`a′ (A4)`).
    for (const locale of ['en', 'es', 'fr'] as const) {
      for (const note of allNotes()) {
        const was = (before as any)[locale].notes[note.name];
        if (was.nickname) continue;
        expect(label(locale, note.name), `${locale} ${note.name}`).toBe(was.label);
      }
    }
    expect(noteFromName('A4')!.midi).toBe(midi('A4'));
  });
});
