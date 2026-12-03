import { describe, expect, it } from 'vitest';
import {
  allNotes,
  enharmonicSpellings,
  MAX_MIDI,
  MIN_MIDI,
  noteFrequency,
  noteFromMidi,
  noteFromName,
  octaveAbove,
  octaveBelow,
  parseSpelling,
  pianoKey,
  SPEED_OF_SOUND_20C,
  spellingMidi,
  spellingName,
  wavelength,
  type Note,
} from '../../src/lib/notes/pitch';
import { NOTE_FREQUENCIES } from '../../src/lib/data/instruments';
import { noteFrequency as tunerNoteFrequency } from '../../src/lib/tuner/notes';

const note = (name: string): Note => {
  const found = noteFromName(name);
  if (!found) throw new Error(`test: no note ${name}`);
  return found;
};

describe('notes and their numbers', () => {
  it('covers C0 to C8, as MIDI 12 to 108', () => {
    const notes = allNotes();
    expect(notes).toHaveLength(97);
    expect(notes[0].name).toBe('C0');
    expect(notes.at(-1)!.name).toBe('C8');
    expect([MIN_MIDI, MAX_MIDI]).toEqual([12, 108]);
    expect(noteFromMidi(11)).toBeUndefined();
    expect(noteFromMidi(109)).toBeUndefined();
    expect(noteFromMidi(60.5)).toBeUndefined();
    expect(noteFromName('B-1')).toBeUndefined();
    expect(noteFromName('C#8')).toBeUndefined();
    expect(noteFromName('H4')).toBeUndefined();
    expect(noteFromName('c4')).toBeUndefined();
  });

  it('gives the equal-tempered frequency at A4 = 440 Hz', () => {
    // Known values: A4 is the reference; C4 261.6256 Hz, E2 82.4069 Hz, C0 16.3516 Hz, C8 4186.009 Hz.
    expect(noteFrequency(note('A4'))).toBe(440);
    expect(noteFrequency(note('C4'))).toBeCloseTo(261.6256, 4);
    expect(noteFrequency(note('E2'))).toBeCloseTo(82.4069, 4);
    expect(noteFrequency(note('C0'))).toBeCloseTo(16.3516, 4);
    expect(noteFrequency(note('C8'))).toBeCloseTo(4186.009, 3);
    expect(noteFrequency(note('A0'))).toBe(27.5);
    expect(noteFrequency(note('A2'))).toBe(110);
  });

  it('scales with the reference pitch', () => {
    expect(noteFrequency(note('A4'), 415)).toBe(415);
    expect(noteFrequency(note('A4'), 442)).toBe(442);
    expect(noteFrequency(note('A3'), 432)).toBe(216);
    expect(noteFrequency(note('C4'), 432)).toBeCloseTo(256.8687, 4);
    expect(noteFrequency(note('E2'), 415)).toBeCloseTo(77.7247, 4);
    for (const n of allNotes()) {
      expect(noteFrequency(n, 442) / noteFrequency(n)).toBeCloseTo(442 / 440, 12);
    }
  });

  it('agrees with the tuner and with the rounded table of instruments.ts (B0 to A5)', () => {
    for (const n of allNotes()) {
      expect(noteFrequency(n)).toBeCloseTo(tunerNoteFrequency(n.pitchClass, n.octave), 9);
    }
    for (const [name, frequency] of Object.entries(NOTE_FREQUENCIES)) {
      expect(Math.abs(noteFrequency(note(name)) - frequency)).toBeLessThanOrEqual(0.005);
    }
  });

  it('numbers MIDI notes with middle C as 60 and A4 as 69', () => {
    expect(note('C0').midi).toBe(12);
    expect(note('E2').midi).toBe(40);
    expect(note('C4').midi).toBe(60);
    expect(note('A4').midi).toBe(69);
    expect(note('C8').midi).toBe(108);
    for (const n of allNotes()) expect(noteFromMidi(n.midi)).toEqual(n);
  });

  it('numbers piano keys from A0 = 1 to C8 = 88, and gives none off the keyboard', () => {
    expect(pianoKey(note('A0'))).toBe(1);
    expect(pianoKey(note('E2'))).toBe(20);
    expect(pianoKey(note('C4'))).toBe(40);
    expect(pianoKey(note('A4'))).toBe(49);
    expect(pianoKey(note('C8'))).toBe(88);
    expect(pianoKey(note('G#0'))).toBeNull();
    expect(pianoKey(note('C0'))).toBeNull();
    expect(allNotes().filter((n) => pianoKey(n) !== null)).toHaveLength(88);
  });

  it('computes the wavelength in air at 20 °C from 343 m/s', () => {
    expect(SPEED_OF_SOUND_20C).toBe(343);
    expect(wavelength(noteFrequency(note('A4')))).toBeCloseTo(0.7795, 4);
    expect(wavelength(noteFrequency(note('E2')))).toBeCloseTo(4.1623, 4);
    expect(wavelength(noteFrequency(note('C0')))).toBeCloseTo(20.977, 3);
    expect(wavelength(noteFrequency(note('C8')))).toBeCloseTo(0.08194, 5);
  });

  it('finds the octave neighbours, none below C0 or above C8', () => {
    expect(octaveBelow(note('A4'))?.name).toBe('A3');
    expect(octaveAbove(note('A4'))?.name).toBe('A5');
    expect(octaveBelow(note('E2'))?.name).toBe('E1');
    expect(octaveAbove(note('C#4'))?.name).toBe('C#5');
    expect(octaveBelow(note('C0'))).toBeUndefined();
    expect(octaveBelow(note('B0'))).toBeUndefined();
    expect(octaveBelow(note('C1'))?.name).toBe('C0');
    expect(octaveAbove(note('C8'))).toBeUndefined();
    expect(octaveAbove(note('B7'))).toBeUndefined();
    expect(octaveAbove(note('C7'))?.name).toBe('C8');
  });

  it('spells each note with sharps and gives its enharmonic spellings', () => {
    const names = (n: Note) => enharmonicSpellings(n).map(spellingName);
    expect(names(note('C#4'))).toEqual(['Db4']);
    expect(names(note('A#2'))).toEqual(['Bb2']);
    expect(names(note('E4'))).toEqual(['Fb4']);
    expect(names(note('E2'))).toEqual(['Fb2']);
    expect(names(note('F4'))).toEqual(['E#4']);
    // The octave number follows the letter: C4 is B#3, B3 is Cb4.
    expect(names(note('C4'))).toEqual(['B#3']);
    expect(names(note('B3'))).toEqual(['Cb4']);
    expect(names(note('A4'))).toEqual([]);
    expect(names(note('D3'))).toEqual([]);
    expect(names(note('G3'))).toEqual([]);
    expect(noteFromName('Db4')).toEqual(note('C#4'));
    expect(noteFromName('B#3')).toEqual(note('C4'));
    expect(noteFromName('Cb4')).toEqual(note('B3'));
    for (const n of allNotes()) {
      expect(n.name).toMatch(/^[A-G]#?\d$/);
      for (const spelling of enharmonicSpellings(n)) expect(spellingMidi(spelling)).toBe(n.midi);
    }
  });

  it('parses spellings', () => {
    expect(parseSpelling('Db4')).toEqual({ letter: 'D', accidental: -1, octave: 4 });
    expect(parseSpelling('E2')).toEqual({ letter: 'E', accidental: 0, octave: 2 });
    expect(parseSpelling('F#3')).toEqual({ letter: 'F', accidental: 1, octave: 3 });
    expect(parseSpelling('E##2')).toBeUndefined();
    expect(parseSpelling('')).toBeUndefined();
  });
});
