import { describe, expect, it } from 'vitest';
import { referenceFrequencies } from '../../src/lib/data/frequencies';
import { isReferenceNote, shownEnharmonics, tuningForkOrder } from '../../src/lib/notes/display';
import { allNotes, enharmonicSpellings, noteFromName, spellingName } from '../../src/lib/notes/pitch';
import { publishedNotes } from '../../src/lib/notes/published';

describe('note page rules', () => {
  it('lists enharmonic spellings only for notes written with an accidental', () => {
    expect(shownEnharmonics(noteFromName('C#4')!).map(spellingName)).toEqual(['Db4']);
    expect(shownEnharmonics(noteFromName('A#2')!).map(spellingName)).toEqual(['Bb2']);
    expect(shownEnharmonics(noteFromName('E2')!)).toEqual([]);
    expect(shownEnharmonics(noteFromName('C4')!)).toEqual([]);
    expect(shownEnharmonics(noteFromName('B3')!)).toEqual([]);
    for (const note of allNotes()) {
      expect(shownEnharmonics(note)).toEqual(note.pitchClass.length > 1 ? enharmonicSpellings(note) : []);
    }
    // None of the published notes has an accidental, so none of their pages lists one.
    for (const note of publishedNotes()) expect(shownEnharmonics(note)).toEqual([]);
  });

  it('treats A4 as the reference note', () => {
    expect(allNotes().filter(isReferenceNote).map((note) => note.name)).toEqual(['A4']);
  });

  it('lists the tuning-fork pitches of frequencies.ts, 440 Hz first, then low to high', () => {
    // Every pitch of the data, each once, 440 Hz first, the rest rising (holds whatever pitches the data has).
    const ordered = tuningForkOrder(referenceFrequencies).map((pitch) => pitch.frequency);
    expect([...ordered].sort((a, b) => a - b)).toEqual(referenceFrequencies.map((pitch) => pitch.frequency).sort((a, b) => a - b));
    expect(ordered[0]).toBe(440);
    expect(ordered.slice(1)).toEqual([...ordered.slice(1)].sort((a, b) => a - b));
    // With today's data, and with pitches added to it: they appear in their place without a change to the page code.
    const today = [
      { slug: '440', frequency: 440 },
      { slug: '432', frequency: 432 },
      { slug: '415', frequency: 415 },
      { slug: '442', frequency: 442 },
      { slug: '444', frequency: 444 },
    ];
    expect(tuningForkOrder(today).map((pitch) => pitch.slug)).toEqual(['440', '415', '432', '442', '444']);
    const added = [...today, { slug: '430', frequency: 430 }, { slug: '435', frequency: 435 }];
    expect(tuningForkOrder(added).map((pitch) => pitch.slug)).toEqual(['440', '415', '430', '432', '435', '442', '444']);
    expect(today.map((pitch) => pitch.slug)).toEqual(['440', '432', '415', '442', '444']); // the input is not reordered
  });
});
