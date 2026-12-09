import { describe, expect, it } from 'vitest';
import { ArtistDataError, loadArtistFiles } from '../../src/lib/data/artistValidation';
import { context, FILE, RULE_CASES, SONG_FIELDS, validSourced } from './fixtures';

/** The problems `loadArtistFiles` reports for these files; none if they load. */
function problemsOf(files: Record<string, unknown>): string[] {
  try {
    loadArtistFiles(files, context);
    return [];
  } catch (error) {
    if (error instanceof ArtistDataError) return error.problems;
    throw error;
  }
}

describe('artist validation: one broken fixture per rule', () => {
  it.each(RULE_CASES.map((rule) => [rule.rule, rule] as const))('%s', (_name, rule) => {
    expect(problemsOf(rule.files())).toEqual([rule.message]);
  });

  it('the build error names every problem of every file, each with its file and field', () => {
    const broken = validSourced();
    broken.genre = 'shoegaze';
    delete broken.text.summary.fr;
    const error = (() => {
      try {
        loadArtistFiles({ [FILE]: broken }, context);
      } catch (caught) {
        return caught as ArtistDataError;
      }
    })();
    expect(error).toBeInstanceOf(ArtistDataError);
    expect(error!.message).toBe(
      [
        'artist data: 2 problems:',
        `${FILE}: genre: "shoegaze" is not a genre id of genres.ts (classic_rock, grunge_alt_rock, metal)`,
        `${FILE}: text.summary.fr: missing: every text and note needs en, es, de and fr`,
      ].join('\n'),
    );
  });
});

describe('artist validation: one status, and every rule for every file', () => {
  it('a file in the form of the first converted files ("status": "legacy") fails on every point, with no exemption', () => {
    // Bare source links, English-only notes, no citations, old labels, an
    // unresolved tuning, no `gear` and the old texts instead of `text`.
    const file = {
      name: 'Test Player',
      bands: ['Test Band'],
      genre: 'metal',
      checked: '2026-01-21',
      status: 'legacy',
      sources: [{ id: 's1', url: 'https://example.com/old' }],
      tunings: [
        { tuning: 'halfStepDown', asWritten: 'Eb Standard' },
        { tuning: { unresolved: 'Various extended range' }, asWritten: 'Various extended range' },
      ],
      songs: [{ title: 'Song one', tuning: 'halfStepDown', note: { en: 'Ozzy' }, asWritten: 'Eb Standard (Ozzy)' }],
      strings: [],
      legacy: { bio: 'Bio.', gearNotes: 'Gear notes.', stringBrand: 'Brand', stringGauge: '.010-.046' },
    };
    const NEEDS_SOURCE = 'on a sourced artist every tuning, song, strings entry, gear entry, summary and paragraph cites a source';
    const NEEDS_LANGUAGES = 'missing: every text and note needs en, es, de and fr';
    expect(problemsOf({ [FILE]: file })).toEqual(
      [
        'legacy: unknown field (allowed: name, bands, genre, checked, status, sources, tunings, songs, strings, gear, text)',
        'status: must be "sourced", the only status an artist file has (write "status": "sourced")',
        'sources[0].title: missing',
        'sources[0].publisher: missing',
        'sources[0].read: missing (the date the source was read, YYYY-MM-DD)',
        'tunings[0].asWritten: unknown field (allowed: tuning, note, sources)',
        `tunings[0].sources: missing: ${NEEDS_SOURCE}`,
        'tunings[1].asWritten: unknown field (allowed: tuning, note, sources)',
        'tunings[1].tuning: must be the id of a guitar tuning of the site ("dropD") or a described tuning { "label": ..., "notes": [...] }',
        `tunings[1].sources: missing: ${NEEDS_SOURCE}`,
        `songs[0].asWritten: unknown field (allowed: ${SONG_FIELDS})`,
        `songs[0].note.es: ${NEEDS_LANGUAGES}`,
        `songs[0].note.de: ${NEEDS_LANGUAGES}`,
        `songs[0].note.fr: ${NEEDS_LANGUAGES}`,
        `songs[0].sources: missing: ${NEEDS_SOURCE}`,
        'gear: must be a list (an empty list if none)',
        'text: missing: a sourced artist needs { summary, setup }',
        'sources[0].id: "s1" is cited nowhere: on a sourced artist every source supports a statement of the file',
      ].map((line) => `${FILE}: ${line}`),
    );
  });
});

describe('artist loader on a valid file', () => {
  it('turns a sourced file into an Artist', () => {
    const [artist] = loadArtistFiles({ [FILE]: validSourced() }, context);
    expect(artist.file).toBe(FILE);
    expect(artist.slug).toBe('test-player');
    expect(artist.name).toBe('Test Player');
    expect(artist.bands).toEqual(['Test Band']);
    expect(artist.band).toBe('Test Band');
    expect(artist.genre.id).toBe('classic_rock');
    expect(artist.status).toBe('sourced');
    expect(artist.checked).toBe('2026-12-03');
    expect(artist.sources.map((source) => [source.id, source.number, source.language])).toEqual([
      ['mag', 1, undefined],
      ['heft', 2, 'de'],
    ]);
    // `firstTuning` is the first of `tunings`; a site tuning carries the site's Tuning.
    expect(artist.firstTuning).toBe(artist.tunings[0]);
    expect(artist.firstTuning.ref).toMatchObject({ kind: 'site', tuning: { id: 'dropD', slug: 'drop-d' } });
    expect(artist.firstTuning.note?.de).toBe('Live, from 1991 (de)');
    expect(artist.tunings[1].ref).toEqual({ kind: 'described', label: 'CGDGCD', notes: ['C2', 'G2', 'D3', 'G3', 'C4', 'D4'] });
    expect(artist.siteTunings.map((tuning) => tuning.id)).toEqual(['dropD']);
    expect(artist.songs.map((song) => [song.title, song.ref.kind, song.sources])).toEqual([
      ['Song one', 'site', ['mag']],
      ['Song two', 'described', ['heft']],
    ]);
    expect(artist.strings[0]).toMatchObject({ brand: 'Brand', set: 'Set', range: false, gauges: [0.01, 0.013, 0.017, 0.026, 0.036, 0.046] });
    expect(artist.strings[1]).toMatchObject({ range: true, gauges: [0.011, 0.049] });
    expect(artist.text?.summary).toEqual({
      text: { en: 'The summary.', es: 'The summary. (es)', de: 'The summary. (de)', fr: 'The summary. (fr)' },
      sources: ['mag', 'heft'],
    });
    expect(artist.text.setup).toHaveLength(1);
    // Gear in the file's order, a note only where the file has one.
    expect(artist.gear).toEqual([
      { kind: 'amp', brand: 'Amp Maker', model: 'Head 100', sources: ['heft'] },
      {
        kind: 'guitar',
        brand: 'Fender',
        model: 'Jaguar',
        note: { en: 'Studio, from 1991', es: 'Studio, from 1991 (es)', de: 'Studio, from 1991 (de)', fr: 'Studio, from 1991 (fr)' },
        sources: ['mag'],
      },
      { kind: 'guitar', brand: 'A Builder', model: 'Custom', sources: ['mag', 'heft'] },
    ]);
    expect('note' in artist.gear[0]).toBe(false);
  });

  it('loads a file whose gear is an empty list', () => {
    const file = validSourced();
    file.gear = [];
    const [artist] = loadArtistFiles({ [FILE]: file }, context);
    expect(artist.gear).toEqual([]);
  });

  it('loads twelve gear entries, and two entries of one model that differ in kind or brand', () => {
    const file = validSourced();
    file.gear.push({ kind: 'pickup', brand: 'Fender', model: 'Jaguar', sources: ['mag'] });
    file.gear.push({ kind: 'guitar', brand: 'Squier', model: 'Jaguar', sources: ['mag'] });
    for (let n = 1; file.gear.length < 12; n += 1) file.gear.push({ kind: 'effect', brand: 'Pedal Maker', model: `Pedal ${n}`, sources: ['mag'] });
    const [artist] = loadArtistFiles({ [FILE]: file }, context);
    expect(artist.gear).toHaveLength(12);
  });

  it('refuses a model only when the brand and a space start it: "Fenderbender" under "Fender" loads', () => {
    const file = validSourced();
    file.gear[1].model = 'Fenderbender';
    const [artist] = loadArtistFiles({ [FILE]: file }, context);
    expect(artist.gear[1].model).toBe('Fenderbender');
  });

  it('a source cited only by a gear entry is a cited source', () => {
    const file = validSourced();
    file.sources.push({ id: 'maker', url: 'https://example.com/artist', title: 'Artist page', publisher: 'A maker', read: '2026-12-09' });
    file.gear[0].sources = ['maker'];
    expect(problemsOf({ [FILE]: file })).toEqual([]);
    file.gear.shift();
    expect(problemsOf({ [FILE]: file })).toEqual([
      `${FILE}: sources[2].id: "maker" is cited nowhere: on a sourced artist every source supports a statement of the file`,
    ]);
  });
});
