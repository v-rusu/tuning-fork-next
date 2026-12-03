import { describe, expect, it } from 'vitest';
import { ArtistDataError, loadArtistFiles } from '../../src/lib/data/artistValidation';
import { context, FILE, RULE_CASES, validLegacy, validSourced } from './fixtures';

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

describe('artist validation: a legacy file is exempt from the source and language rules only', () => {
  it('loads with English-only notes, no source ids and bare source URLs', () => {
    expect(problemsOf({ [FILE]: validLegacy() })).toEqual([]);
  });

  it('a legacy file whose sources have no title, publisher or date loads', () => {
    const file = validLegacy();
    file.sources = [{ id: 's1', url: 'https://example.com/a' }, { id: 's2', url: 'https://example.com/b' }];
    expect(problemsOf({ [FILE]: file })).toEqual([]);
  });

  it('a legacy file still needs a URL for each source', () => {
    const file = validLegacy();
    delete file.sources[0].url;
    expect(problemsOf({ [FILE]: file })).toEqual([`${FILE}: sources[0].url: missing (an http or https address)`]);
  });

  it('a legacy file still needs described tunings with notes, ascending gauges and a known genre', () => {
    const file = validLegacy();
    delete file.songs[1].tuning.notes;
    file.genre = 'jazz';
    file.strings = [{ brand: 'Brand', gauges: [0.046, 0.01, 0.013, 0.017] }];
    expect(problemsOf({ [FILE]: file })).toEqual([
      `${FILE}: genre: "jazz" is not a genre id of genres.ts (classic_rock, grunge_alt_rock, metal)`,
      `${FILE}: songs[1].tuning.notes: missing: a described tuning needs its notes, from the lowest string up`,
      `${FILE}: strings[0].gauges: must go from the thinnest string up, each gauge at least the one before`,
    ]);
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
    expect(artist.text?.setup).toHaveLength(1);
    expect(artist.legacy).toBeUndefined();
  });

  it('turns a legacy file into an Artist that keeps the old labels and texts', () => {
    const [artist] = loadArtistFiles({ [FILE]: validLegacy() }, context);
    expect(artist.status).toBe('legacy');
    expect(artist.firstTuning).toMatchObject({ asWritten: 'Eb Standard', ref: { kind: 'site', tuning: { id: 'halfStepDown' } } });
    expect(artist.tunings[1].ref).toEqual({ kind: 'unresolved', label: 'Various extended range' });
    expect(artist.siteTunings.map((tuning) => tuning.id)).toEqual(['halfStepDown']);
    expect(artist.songs[0].note).toEqual({ en: 'Ozzy' });
    expect(artist.legacy?.stringGauge).toBe('.010-.046');
    expect(artist.text).toBeUndefined();
  });
});
