import { describe, expect, it } from 'vitest';
import { francoBelgianOctave, germanSpokenName, helmholtzName } from '../../src/lib/notes/naming';

describe('octave naming', () => {
  it('numbers Franco-Belgian octaves one lower from octave 2 up, and gives none below', () => {
    expect(francoBelgianOctave(4)).toBe(3); // A4 = la3, C4 = do3
    expect(francoBelgianOctave(2)).toBe(1); // E2 = mi1
    expect(francoBelgianOctave(3)).toBe(2);
    expect(francoBelgianOctave(8)).toBe(7); // C8 = do7, the top piano key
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
    expect(() => helmholtzName('C', 9)).toThrow();
    expect(() => helmholtzName('C', -1)).toThrow();
  });

  it('puts the octave name before the note in the spoken form', () => {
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
