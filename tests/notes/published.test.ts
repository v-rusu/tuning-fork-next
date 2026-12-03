import { describe, expect, it } from 'vitest';
import { instruments } from '../../src/lib/data/instruments';
import { toneSources, wavelengthSource } from '../../src/lib/data/testTones';
import { FACTS, factsFor, NAMING_SOURCES, SOURCES, SPEED_OF_SOUND_SOURCES, sourcesFor } from '../../src/lib/notes/facts';
import { findTuning, openStrings } from '../../src/lib/notes/fretboard';
import { noteFromName, noteFromString } from '../../src/lib/notes/pitch';
import { isPublished, PUBLISHED_NOTES, publishedNotes } from '../../src/lib/notes/published';
import { noteSlug } from '../../src/lib/notes/slugs';
import en from '../../src/i18n/locales/en/notes.json';
import es from '../../src/i18n/locales/es/notes.json';
import de from '../../src/i18n/locales/de/notes.json';
import fr from '../../src/i18n/locales/fr/notes.json';

const guitarStandard = findTuning('guitar', 'standard').tuning.strings.map((s) => noteFromString(s).name);

describe('published notes', () => {
  it('are the open strings of a standard-tuned guitar, C4 and A4, low to high', () => {
    expect(publishedNotes().map((n) => n.name)).toEqual(['E2', 'A2', 'D3', 'G3', 'B3', 'C4', 'E4', 'A4']);
    expect([...guitarStandard].reverse()).toEqual(['E2', 'A2', 'D3', 'G3', 'B3', 'E4']);
    expect(publishedNotes().map(noteSlug)).toEqual(['e2', 'a2', 'd3', 'g3', 'b3', 'c4', 'e4', 'a4']);
    expect(isPublished(noteFromName('A4')!)).toBe(true);
    expect(isPublished(noteFromName('A3')!)).toBe(false);
    expect(new Set(PUBLISHED_NOTES).size).toBe(PUBLISHED_NOTES.length);
  });
});

describe('facts', () => {
  it('name real notes and real sources', () => {
    for (const fact of FACTS) {
      for (const name of fact.notes) expect(noteFromName(name)?.name, `${fact.id}: ${name}`).toBe(name);
      for (const ids of Object.values(fact.sources)) {
        expect(ids!.length).toBeGreaterThan(0);
        for (const id of ids!) expect(SOURCES).toHaveProperty(id);
      }
    }
    for (const [id, source] of Object.entries(SOURCES)) {
      if (id === 'hyperphysicsSoundSpeed') continue;
      expect(source.url).toMatch(/^https:\/\/[a-z]{2}\.wikipedia\.org\/wiki\//);
    }
    for (const ids of Object.values(NAMING_SOURCES)) for (const id of ids!) expect(SOURCES).toHaveProperty(id);
  });

  it('cite for the speed of sound the one page the test-tone pages cite, in every language', () => {
    for (const ids of Object.values(SPEED_OF_SOUND_SOURCES)) expect(ids).toEqual(['hyperphysicsSoundSpeed']);
    const source = SOURCES.hyperphysicsSoundSpeed;
    expect(source.url).toBe('https://hyperphysics.gsu.edu/hbase/Sound/souspe3.html');
    expect(source.url).toBe(toneSources[wavelengthSource].url);
    expect(source.title).toBe(toneSources[wavelengthSource].title);
    // An English document: the page marks it with `hreflang` and `lang`, as on the es, de and fr pages.
    expect(source.lang).toBe('en');
    for (const name of PUBLISHED_NOTES) {
      for (const locale of ['en', 'es', 'de', 'fr'] as const) {
        expect(sourcesFor(name, locale).at(-1)!.id).toBe('hyperphysicsSoundSpeed');
        expect(sourcesFor(name, locale).some((s) => /wikipedia\.org\/wiki\/(Speed_of_sound|Velocidad_del_sonido|Vitesse_du_son|Schallgeschwindigkeit)/.test(s.url))).toBe(false);
      }
    }
  });

  it('match the data they describe', () => {
    // "Guitar music is written an octave higher": on the pages of the six open strings.
    expect(FACTS.find((f) => f.id === 'guitarWritten')!.notes).toEqual(guitarStandard.toReversed());
    // E2 is the lowest open string of the guitar in standard tuning.
    const lowest = [...guitarStandard].sort((a, b) => noteFromName(a)!.midi - noteFromName(b)!.midi)[0];
    expect(FACTS.find((f) => f.id === 'lowestGuitarString')!.notes).toEqual([lowest]);
    expect(openStrings(noteFromName('E2')!).some((o) => o.instrument.id === 'guitar' && o.tuning.id === 'standard' && o.string === 6)).toBe(true);
    expect(instruments.find((i) => i.id === 'guitar')!.tunings[0].id).toBe('standard');
  });

  it('are listed per page and language with their sources, each once', () => {
    expect(factsFor('A4', 'en').map((f) => f.id)).toEqual(['iso16']);
    expect(factsFor('C4', 'fr')).toEqual([]);
    expect(factsFor('B3', 'de').map((f) => f.id)).toEqual(['guitarWritten', 'germanH']);
    expect(factsFor('B3', 'es').map((f) => f.id)).toEqual(['guitarWritten']);
    expect(sourcesFor('B3', 'de').map((s) => s.id)).toEqual(['deOktave', 'deGitarre', 'enBNote', 'hyperphysicsSoundSpeed']);
    expect(sourcesFor('A4', 'en').map((s) => s.id)).toEqual(['enA440', 'hyperphysicsSoundSpeed']);
    for (const name of PUBLISHED_NOTES) {
      for (const locale of ['en', 'es', 'de', 'fr'] as const) {
        const ids = sourcesFor(name, locale).map((s) => s.id);
        expect(new Set(ids).size).toBe(ids.length);
      }
    }
  });
});

describe('strings of the note pages', () => {
  const files = { en, es, de, fr } as Record<string, Record<string, any>>;

  it('word every fact in exactly the languages it has sources for', () => {
    for (const [locale, strings] of Object.entries(files)) {
      const sourced = FACTS.filter((fact) => fact.sources[locale as 'en'] !== undefined).map((fact) => fact.id);
      expect(Object.keys(strings.facts).sort(), locale).toEqual(sourced.sort());
      expect(strings.naming.note !== undefined, `${locale} naming.note`).toBe(NAMING_SOURCES[locale as 'en'] !== undefined);
    }
  });

  it('give nicknames only to real notes', () => {
    for (const strings of Object.values(files)) {
      for (const name of Object.keys(strings.nicknames)) expect(noteFromName(name)?.name).toBe(name);
    }
  });
});
