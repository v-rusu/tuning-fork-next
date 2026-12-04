/**
 * Fixtures for the artist validation tests: a valid `sourced` file, a valid
 * `legacy` file, the context the loader gets in the build, and one broken
 * fixture per validation rule with the exact error line it must produce.
 */
import { instruments } from '../../src/lib/data/instruments';
import { genres } from '../../src/lib/data/genres';
import { getArtistSlug } from '../../src/lib/data/artistSlugs';
import type { ArtistContext } from '../../src/lib/data/artistValidation';

export const context: ArtistContext = {
  guitarTunings: instruments.find((instrument) => instrument.id === 'guitar')!.tunings,
  genres,
  slugOf: getArtistSlug,
};

export const FILE = 'src/data/artists/test-player.json';

const four = (text: string) => ({ en: text, es: `${text} (es)`, de: `${text} (de)`, fr: `${text} (fr)` });
const CGDGCD = () => ({ label: 'CGDGCD', notes: ['C2', 'G2', 'D3', 'G3', 'C4', 'D4'] });

// The fixtures are plain JSON, as an artist file is; `any` lets a case break any field.
export function validSourced(): any {
  return {
    name: 'Test Player',
    bands: ['Test Band'],
    genre: 'classic_rock',
    checked: '2026-12-03',
    status: 'sourced',
    sources: [
      { id: 'mag', url: 'https://example.com/interview', title: 'An interview', publisher: 'A magazine', read: '2026-12-03' },
      { id: 'heft', url: 'https://example.de/interview', title: 'Ein Interview', publisher: 'Ein Magazin', read: '2026-12-03', language: 'de' },
    ],
    tunings: [
      { tuning: 'dropD', note: four('Live, from 1991'), sources: ['mag'] },
      { tuning: CGDGCD(), sources: ['heft'] },
    ],
    songs: [
      { title: 'Song one', tuning: 'dropD', sources: ['mag'] },
      { title: 'Song two', tuning: CGDGCD(), note: four('Capo 2'), sources: ['heft'] },
    ],
    strings: [
      { brand: 'Brand', set: 'Set', gauges: [0.01, 0.013, 0.017, 0.026, 0.036, 0.046], note: four('Studio'), sources: ['mag'] },
      { brand: 'Brand', gauges: [0.011, 0.049], range: true, sources: ['heft'] },
    ],
    text: {
      summary: { ...four('The summary.'), sources: ['mag', 'heft'] },
      setup: [{ ...four('A paragraph.'), sources: ['mag'] }],
    },
  };
}

export function validLegacy(): any {
  return {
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
    songs: [
      { title: 'Song one', tuning: 'halfStepDown', note: { en: 'Ozzy' }, asWritten: 'Eb Standard (Ozzy)' },
      { title: 'Song two', tuning: { label: 'Open Dm', notes: ['D', 'A', 'D', 'F', 'A', 'D'] }, asWritten: 'Open Dm (DADFAD)' },
    ],
    strings: [],
    legacy: { bio: 'Bio.', gearNotes: 'Gear notes.', stringBrand: 'Brand', stringGauge: '.010-.046' },
  };
}

export interface RuleCase {
  /** The rule of the bead (item 2) or of agents.md the case breaks. */
  rule: string;
  /** The files to load: the broken file, under its path. */
  files: () => Record<string, unknown>;
  /** The error line the build must print for it. */
  message: string;
}

const sourcedWith = (change: (file: any) => void, path = FILE) => () => {
  const file = validSourced();
  change(file);
  return { [path]: file };
};
const legacyWith = (change: (file: any) => void) => () => {
  const file = validLegacy();
  change(file);
  return { [FILE]: file };
};
const at = (field: string, message: string) => `${FILE}: ${field}: ${message}`;
const NEEDS_SOURCE = 'on a sourced artist every tuning, song, strings entry, summary and paragraph cites a source';
const NEEDS_LANGUAGES = 'missing: every text and note needs en, es, de and fr';

/** One broken fixture per rule, with the exact error line. */
export const RULE_CASES: RuleCase[] = [
  // The rules of the bead, item 2, in its order.
  {
    rule: 'a tuning id the site does not have',
    files: sourcedWith((file) => (file.tunings[0].tuning = 'dropDb')),
    message: at('tunings[0].tuning', '"dropDb" is not the id of a guitar tuning of the site (instruments.ts); a tuning the site has no tuner for is written { "label": ..., "notes": [...] }'),
  },
  {
    rule: 'a song whose tuning is neither a site tuning nor a described one',
    files: sourcedWith((file) => (file.songs[0].tuning = { name: 'Drop D' })),
    message: at('songs[0].tuning', 'must be the id of a guitar tuning of the site ("dropD") or a described tuning { "label": ..., "notes": [...] }'),
  },
  {
    rule: 'a described tuning without notes',
    files: sourcedWith((file) => delete file.tunings[1].tuning.notes),
    message: at('tunings[1].tuning.notes', 'missing: a described tuning needs its notes, from the lowest string up'),
  },
  {
    rule: 'a text missing one of the four languages',
    files: sourcedWith((file) => delete file.text.summary.fr),
    message: at('text.summary.fr', NEEDS_LANGUAGES),
  },
  {
    rule: 'a note missing one of the four languages',
    files: sourcedWith((file) => delete file.songs[1].note.de),
    message: at('songs[1].note.de', NEEDS_LANGUAGES),
  },
  {
    rule: 'a source id that is not defined',
    files: sourcedWith((file) => (file.songs[0].sources = ['gw'])),
    message: at('songs[0].sources[0]', '"gw" is not the id of a source of this file'),
  },
  {
    rule: 'a source without URL',
    files: sourcedWith((file) => delete file.sources[0].url),
    message: at('sources[0].url', 'missing (an http or https address)'),
  },
  {
    rule: 'a source without title',
    files: sourcedWith((file) => delete file.sources[0].title),
    message: at('sources[0].title', 'missing'),
  },
  {
    rule: 'a source without publisher',
    files: sourcedWith((file) => delete file.sources[1].publisher),
    message: at('sources[1].publisher', 'missing'),
  },
  {
    rule: 'a source without date',
    files: sourcedWith((file) => delete file.sources[0].read),
    message: at('sources[0].read', 'missing (the date the source was read, YYYY-MM-DD)'),
  },
  {
    rule: 'gauges that are not ascending',
    files: sourcedWith((file) => (file.strings[0].gauges = [0.01, 0.013, 0.017, 0.036, 0.026, 0.046])),
    message: at('strings[0].gauges', 'must go from the thinnest string up, each gauge at least the one before'),
  },
  {
    rule: 'gauges that are not numbers',
    files: sourcedWith((file) => (file.strings[0].gauges = ['.010', '.013', '.017', '.026', '.036', '.046'])),
    message: at('strings[0].gauges', 'must be numbers (inches, such as 0.010)'),
  },
  {
    rule: 'a file name that is not the slug of its name',
    files: sourcedWith(() => {}, 'src/data/artists/test-guitarist.json'),
    message: 'src/data/artists/test-guitarist.json: name: the file name must be the slug of "Test Player": test-player.json, not test-guitarist.json',
  },
  {
    rule: 'two files with one slug',
    files: () => ({ [FILE]: validSourced(), 'src/data/more-artists/test-player.json': validSourced() }),
    message: `${FILE}, src/data/more-artists/test-player.json: name: these files have the same slug "test-player"`,
  },
  {
    rule: 'an unknown genre',
    files: sourcedWith((file) => (file.genre = 'shoegaze')),
    message: at('genre', '"shoegaze" is not a genre id of genres.ts (classic_rock, grunge_alt_rock, metal)'),
  },
  {
    rule: 'sourced: a tuning without a source',
    files: sourcedWith((file) => delete file.tunings[1].sources),
    message: at('tunings[1].sources', `missing: ${NEEDS_SOURCE}`),
  },
  {
    rule: 'sourced: a song without a source',
    files: sourcedWith((file) => (file.songs[1].sources = [])),
    message: at('songs[1].sources', `empty: ${NEEDS_SOURCE}`),
  },
  {
    rule: 'sourced: a strings entry without a source',
    files: sourcedWith((file) => delete file.strings[0].sources),
    message: at('strings[0].sources', `missing: ${NEEDS_SOURCE}`),
  },
  {
    rule: 'sourced: a summary without a source',
    files: sourcedWith((file) => delete file.text.summary.sources),
    message: at('text.summary.sources', `missing: ${NEEDS_SOURCE}`),
  },
  {
    rule: 'sourced: a setup paragraph without a source',
    files: sourcedWith((file) => delete file.text.setup[0].sources),
    message: at('text.setup[0].sources', `missing: ${NEEDS_SOURCE}`),
  },
  {
    rule: 'sourced: a song in a tuning that is not among the tunings',
    files: sourcedWith((file) => (file.songs[0].tuning = 'standard')),
    message: at('songs[0].tuning', '"standard" is not among the tunings of this file: a sourced artist lists every tuning its songs are in'),
  },
  {
    rule: 'sourced: a source cited nowhere',
    files: sourcedWith((file) =>
      file.sources.push({ id: 'unused', url: 'https://example.com/unused', title: 'Unused', publisher: 'A magazine', read: '2026-12-03' }),
    ),
    message: at('sources[2].id', '"unused" is cited nowhere: on a sourced artist every source supports a statement of the file'),
  },
  // The model's own rules (agents.md, "Data: artists").
  {
    rule: 'a field the model does not have',
    files: sourcedWith((file) => (file.bio = 'Old bio.')),
    message: at('bio', 'unknown field (allowed: name, bands, genre, checked, status, sources, tunings, songs, strings, text, legacy)'),
  },
  {
    rule: 'a missing name',
    files: sourcedWith((file) => delete file.name),
    message: at('name', 'missing (the artist name, as the page shows it)'),
  },
  {
    rule: 'bands not a list',
    files: sourcedWith((file) => (file.bands = 'Test Band')),
    message: at('bands', 'must be a list of band names (an empty list if none)'),
  },
  {
    rule: 'a checked date that is not a date',
    files: sourcedWith((file) => (file.checked = '2026-13-01')),
    message: at('checked', 'must be the date the facts were last checked, YYYY-MM-DD'),
  },
  {
    rule: 'an unknown status',
    files: sourcedWith((file) => (file.status = 'draft')),
    message: at('status', 'must be "sourced" or "legacy"'),
  },
  {
    rule: 'two sources with one id',
    files: sourcedWith((file) => file.sources.push({ ...file.sources[0], url: 'https://example.com/other' })),
    message: at('sources[2].id', '"mag" is used by two sources'),
  },
  {
    rule: 'a source language given as English or not as a code',
    files: sourcedWith((file) => (file.sources[1].language = 'German')),
    message: at('sources[1].language', 'must be a language code such as "de", and only for a source not in English'),
  },
  {
    rule: 'no tunings',
    files: sourcedWith((file) => (file.tunings = [])),
    message: at('tunings', 'must list at least one tuning (the first is the one cards and the tuner box show)'),
  },
  {
    rule: 'a described tuning without a label',
    files: sourcedWith((file) => delete file.songs[1].tuning.label),
    message: at('songs[1].tuning.label', 'missing: a described tuning needs a label'),
  },
  {
    rule: 'a described tuning with four notes',
    files: sourcedWith((file) => (file.tunings[1].tuning.notes = ['C2', 'G2', 'D3', 'G3'])),
    message: at('tunings[1].tuning.notes', 'must list the notes of five, six or seven strings, from the lowest string up'),
  },
  {
    rule: 'a described tuning with a note that is not a note',
    files: sourcedWith((file) => (file.tunings[1].tuning.notes[4] = 'H3')),
    message: at('tunings[1].tuning.notes[4]', '"H3" is not a note (a letter A-G, optionally # or b, then the octave if known: "D2", "F#")'),
  },
  {
    rule: 'an unresolved label in a sourced file',
    files: sourcedWith((file) => (file.tunings[1].tuning = { unresolved: 'Various' })),
    message: at('tunings[1].tuning', 'an unresolved label is allowed in a legacy file only; give the id of a site tuning or { "label", "notes" }'),
  },
  {
    rule: 'an old label (asWritten) in a sourced file',
    files: sourcedWith((file) => (file.songs[0].asWritten = 'Drop D')),
    message: at('songs[0].asWritten', 'only a legacy file keeps the old labels'),
  },
  {
    rule: 'gauges in thousandths instead of inches',
    files: sourcedWith((file) => (file.strings[0].gauges = [10, 13, 17, 26, 36, 46])),
    message: at('strings[0].gauges', 'gauges are in inches: 0.010, not 10'),
  },
  {
    rule: 'a range that is not two gauges',
    files: sourcedWith((file) => (file.strings[1].gauges = [0.011, 0.014, 0.049])),
    message: at('strings[1].gauges', 'with "range": true, must hold the thinnest and the thickest gauge, in that order'),
  },
  {
    rule: 'two gauges without "range": true',
    files: sourcedWith((file) => delete file.strings[1].range),
    message: at('strings[1].gauges', 'must list every string of the set; if the source gives only the thinnest and the thickest, add "range": true'),
  },
  {
    rule: 'a sourced artist without text',
    files: sourcedWith((file) => delete file.text),
    message: at('text', 'missing: a sourced artist needs { summary, setup }'),
  },
  {
    rule: 'a sourced artist with the old texts',
    files: sourcedWith((file) => (file.legacy = validLegacy().legacy)),
    message: at('legacy', 'only a legacy artist keeps the old texts; a sourced artist has text instead'),
  },
  {
    rule: 'a legacy artist without the old texts',
    files: legacyWith((file) => delete file.legacy),
    message: at('legacy', 'missing: a legacy artist keeps { bio, gearNotes, stringBrand, stringGauge }'),
  },
  {
    rule: 'a legacy artist with text',
    files: legacyWith((file) => (file.text = validSourced().text)),
    message: at('text', 'only a sourced artist has text; a legacy artist keeps its old texts in legacy'),
  },
  {
    rule: 'a legacy entry without its old label',
    files: legacyWith((file) => delete file.tunings[0].asWritten),
    message: at('tunings[0].asWritten', 'missing: a legacy entry keeps the label of the old data'),
  },
  {
    rule: 'one old label for two tunings in a legacy file',
    files: legacyWith((file) => file.songs.push({ title: 'Song three', tuning: 'standard', asWritten: 'Eb Standard (Ozzy)' })),
    message: at('songs[2].tuning', 'another song with asWritten "Eb Standard (Ozzy)" has a different tuning'),
  },
  {
    rule: 'legacy: a tuning id the site does not have (no exemption)',
    files: legacyWith((file) => (file.songs[0].tuning = 'dropDb')),
    message: at('songs[0].tuning', '"dropDb" is not the id of a guitar tuning of the site (instruments.ts); a tuning the site has no tuner for is written { "label": ..., "notes": [...] }'),
  },
];
