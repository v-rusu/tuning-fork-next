/**
 * Checks the artist files and turns them into `Artist` objects. Pure code: it
 * gets the parsed files and the site's guitar tunings and genres as arguments,
 * so the tests can feed it fixtures. `artists.ts` calls it on every file of
 * `src/data/artists/` at build time; any problem throws `ArtistDataError`,
 * which lists every problem as `<file>: <field>: <what is wrong>`, so the
 * build fails naming the file and the field.
 *
 * There is no fallback anywhere: a tuning id the site does not have is an
 * error, never "the closest one"; a fact of a `sourced` artist without a
 * source is an error, never rendered without its citation. A `legacy` artist
 * is exempt from the source and language rules only.
 */
import {
  ARTIST_LOCALES,
  tuningKey,
  type Artist,
  type ArtistSource,
  type ArtistStatus,
  type ArtistStrings,
  type ArtistTuning,
  type ArtistSong,
  type CitedText,
  type LocalizedText,
  type TuningRef,
} from './artistModel';
import type { Tuning } from './instruments';
import type { Genre } from './genres';

export class ArtistDataError extends Error {
  constructor(public readonly problems: string[]) {
    super(`artist data: ${problems.length} problem${problems.length === 1 ? '' : 's'}:\n${problems.join('\n')}`);
    this.name = 'ArtistDataError';
  }
}

export interface ArtistContext {
  /** The site's guitar tunings (`instruments.ts`): a tuning id must be one of theirs. */
  guitarTunings: Tuning[];
  /** `genres.ts`: an artist's genre must be one of their ids. */
  genres: Genre[];
  /** The slug of an artist name (`getArtistSlug`): the file name must be it. */
  slugOf: (name: string) => string;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
/** A note letter, an optional sharp or flat, and the octave where it is known: "C2", "F#", "Bb3". */
const NOTE = /^[A-G](#|b)?\d?$/;
const LANGUAGE = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;
const MAX_GAUGE = 0.2;

const TOP_FIELDS = ['name', 'bands', 'genre', 'checked', 'status', 'sources', 'tunings', 'songs', 'strings', 'text', 'legacy'];
const SOURCE_FIELDS = ['id', 'url', 'title', 'publisher', 'read', 'language'];
const TUNING_FIELDS = ['tuning', 'note', 'sources', 'asWritten'];
const SONG_FIELDS = ['title', 'tuning', 'note', 'sources', 'asWritten'];
const STRINGS_FIELDS = ['brand', 'set', 'gauges', 'range', 'note', 'sources'];
const LEGACY_FIELDS = ['bio', 'gearNotes', 'stringBrand', 'stringGauge'];

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';
const isDate = (value: unknown): value is string =>
  typeof value === 'string' && DATE.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
  new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;

/** The file name without directory and `.json`. */
const baseName = (path: string) => path.split('/').pop()!.replace(/\.json$/, '');

/**
 * Checks every file and returns the artists in the order of `files`' keys.
 * Throws `ArtistDataError` listing every problem found in every file.
 */
export function loadArtistFiles(files: Record<string, unknown>, context: ArtistContext): Artist[] {
  const problems: string[] = [];
  const artists: Artist[] = [];
  const tuningsById = new Map(context.guitarTunings.map((tuning) => [tuning.id, tuning]));
  const genresById = new Map(context.genres.map((genre) => [genre.id, genre]));
  const filesBySlug = new Map<string, string[]>();

  for (const [file, data] of Object.entries(files)) {
    let fileProblems = 0;
    const problem = (field: string, message: string) => {
      fileProblems += 1;
      problems.push(`${file}: ${field}: ${message}`);
    };
    const artist = checkArtist(file, data, problem, tuningsById, genresById, context);
    if (!artist || fileProblems > 0) continue;
    const list = filesBySlug.get(artist.slug) ?? [];
    list.push(file);
    filesBySlug.set(artist.slug, list);
    artists.push(artist);
  }

  for (const [slug, list] of filesBySlug) {
    if (list.length > 1) problems.push(`${list.join(', ')}: name: these files have the same slug "${slug}"`);
  }

  if (problems.length > 0) throw new ArtistDataError(problems);
  return artists;
}

function checkArtist(
  file: string,
  data: unknown,
  problem: (field: string, message: string) => void,
  tuningsById: Map<string, Tuning>,
  genresById: Map<string, Genre>,
  context: ArtistContext,
): Artist | undefined {
  if (!isObject(data)) {
    problem('(file)', 'must be a JSON object');
    return undefined;
  }
  unknownFields(data, TOP_FIELDS, '', problem);

  // Identity
  const name = data.name;
  if (!isText(name)) problem('name', 'missing (the artist name, as the page shows it)');
  const slug = isText(name) ? context.slugOf(name) : baseName(file);
  if (isText(name) && baseName(file) !== slug) {
    problem('name', `the file name must be the slug of "${name}": ${slug}.json, not ${baseName(file)}.json`);
  }
  if (!Array.isArray(data.bands) || !data.bands.every(isText)) {
    problem('bands', 'must be a list of band names (an empty list if none)');
  }
  const genre = typeof data.genre === 'string' ? genresById.get(data.genre) : undefined;
  if (!genre) {
    problem('genre', `${JSON.stringify(data.genre)} is not a genre id of genres.ts (${[...genresById.keys()].join(', ')})`);
  }
  if (!isDate(data.checked)) problem('checked', 'must be the date the facts were last checked, YYYY-MM-DD');
  const status = data.status;
  if (status !== 'sourced' && status !== 'legacy') problem('status', 'must be "sourced" or "legacy"');
  const sourced = status === 'sourced';

  // Sources
  const sourceIds = new Set<string>();
  const sources: ArtistSource[] = [];
  if (!Array.isArray(data.sources)) {
    problem('sources', 'must be a list (an empty list if none)');
  } else {
    data.sources.forEach((source, index) => {
      const at = `sources[${index}]`;
      if (!isObject(source)) return problem(at, 'must be an object { id, url, title, publisher, read }');
      unknownFields(source, SOURCE_FIELDS, at, problem);
      if (!isText(source.id)) problem(`${at}.id`, 'missing');
      else if (sourceIds.has(source.id)) problem(`${at}.id`, `"${source.id}" is used by two sources`);
      else sourceIds.add(source.id);
      if (!isText(source.url) || !/^https?:\/\/\S+$/.test(source.url)) problem(`${at}.url`, 'missing (an http or https address)');
      if (sourced) {
        if (!isText(source.title)) problem(`${at}.title`, 'missing');
        if (!isText(source.publisher)) problem(`${at}.publisher`, 'missing');
        if (!isDate(source.read)) problem(`${at}.read`, 'missing (the date the source was read, YYYY-MM-DD)');
      }
      for (const field of ['title', 'publisher'] as const) {
        if (source[field] !== undefined && !isText(source[field])) problem(`${at}.${field}`, 'must be text');
      }
      if (source.read !== undefined && !isDate(source.read)) problem(`${at}.read`, 'must be a date, YYYY-MM-DD');
      if (source.language !== undefined && (typeof source.language !== 'string' || !LANGUAGE.test(source.language) || source.language === 'en')) {
        problem(`${at}.language`, 'must be a language code such as "de", and only for a source not in English');
      }
      sources.push({
        id: String(source.id),
        number: index + 1,
        url: String(source.url),
        title: source.title as string | undefined,
        publisher: source.publisher as string | undefined,
        read: source.read as string | undefined,
        language: source.language as string | undefined,
      });
    });
  }

  const checks = { problem, sourced, sourceIds, tuningsById, legacy: status === 'legacy' };

  // Tunings
  const tunings: ArtistTuning[] = [];
  if (!Array.isArray(data.tunings) || data.tunings.length === 0) {
    problem('tunings', 'must list at least one tuning (the first is the one cards and the tuner box show)');
  } else {
    data.tunings.forEach((entry, index) => {
      const at = `tunings[${index}]`;
      if (!isObject(entry)) return problem(at, 'must be an object { tuning, note, sources }');
      unknownFields(entry, TUNING_FIELDS, at, problem);
      const ref = checkTuningRef(entry.tuning, `${at}.tuning`, checks);
      const note = checkNote(entry.note, `${at}.note`, checks);
      const cited = checkSourceRefs(entry.sources, `${at}.sources`, checks);
      const asWritten = checkAsWritten(entry.asWritten, at, checks);
      if (ref) tunings.push({ ref, note, sources: cited, asWritten });
    });
  }

  // Songs. On a sourced artist every song's tuning is one of its `tunings`, so
  // the page can show each song under its tuning. Checked only when every
  // tuning loaded, so a broken tuning is reported once, not again for its songs.
  const tuningKeys = new Set(tunings.map((tuning) => tuningKey(tuning.ref)));
  const allTuningsLoaded = Array.isArray(data.tunings) && tunings.length > 0 && tunings.length === data.tunings.length;
  const songs: ArtistSong[] = [];
  if (!Array.isArray(data.songs)) {
    problem('songs', 'must be a list (an empty list if none)');
  } else {
    const refByLabel = new Map<string, string>();
    data.songs.forEach((entry, index) => {
      const at = `songs[${index}]`;
      if (!isObject(entry)) return problem(at, 'must be an object { title, tuning, note, sources }');
      unknownFields(entry, SONG_FIELDS, at, problem);
      if (!isText(entry.title)) problem(`${at}.title`, 'missing');
      const ref = checkTuningRef(entry.tuning, `${at}.tuning`, checks);
      const note = checkNote(entry.note, `${at}.note`, checks);
      const cited = checkSourceRefs(entry.sources, `${at}.sources`, checks);
      const asWritten = checkAsWritten(entry.asWritten, at, checks);
      if (sourced && ref && allTuningsLoaded && !tuningKeys.has(tuningKey(ref))) {
        const name = ref.kind === 'site' ? ref.tuning.id : ref.kind === 'described' ? ref.label : '';
        problem(`${at}.tuning`, `"${name}" is not among the tunings of this file: a sourced artist lists every tuning its songs are in`);
      }
      if (ref && asWritten !== undefined) {
        // The legacy page groups songs by this label, so one label must mean one tuning.
        const known = refByLabel.get(asWritten);
        if (known !== undefined && known !== tuningKey(ref)) {
          problem(`${at}.tuning`, `another song with asWritten "${asWritten}" has a different tuning`);
        }
        refByLabel.set(asWritten, tuningKey(ref));
      }
      if (ref) songs.push({ title: String(entry.title), ref, note, sources: cited, asWritten });
    });
  }

  // Strings
  const strings: ArtistStrings[] = [];
  if (!Array.isArray(data.strings)) {
    problem('strings', 'must be a list (an empty list if none)');
  } else {
    data.strings.forEach((entry, index) => {
      const at = `strings[${index}]`;
      if (!isObject(entry)) return problem(at, 'must be an object { brand, set, gauges, note, sources }');
      unknownFields(entry, STRINGS_FIELDS, at, problem);
      if (!isText(entry.brand)) problem(`${at}.brand`, 'missing');
      if (entry.set !== undefined && !isText(entry.set)) problem(`${at}.set`, 'must be text (leave it out if the set is not known)');
      if (entry.range !== undefined && typeof entry.range !== 'boolean') problem(`${at}.range`, 'must be true or false');
      const range = entry.range === true;
      const gauges = checkGauges(entry.gauges, range, `${at}.gauges`, problem);
      const note = checkNote(entry.note, `${at}.note`, checks);
      const cited = checkSourceRefs(entry.sources, `${at}.sources`, checks);
      strings.push({ brand: String(entry.brand), set: entry.set as string | undefined, gauges, range, note, sources: cited });
    });
  }

  // Texts
  let text: Artist['text'];
  if (sourced) {
    if (!isObject(data.text)) {
      problem('text', 'missing: a sourced artist needs { summary, setup }');
    } else {
      unknownFields(data.text, ['summary', 'setup'], 'text', problem);
      const summary = checkCitedText(data.text.summary, 'text.summary', checks);
      const setup: CitedText[] = [];
      if (!Array.isArray(data.text.setup)) problem('text.setup', 'must be a list of paragraphs (an empty list if none)');
      else data.text.setup.forEach((entry, index) => {
        const paragraph = checkCitedText(entry, `text.setup[${index}]`, checks);
        if (paragraph) setup.push(paragraph);
      });
      if (summary) text = { summary, setup };
    }
    if (data.legacy !== undefined) problem('legacy', 'only a legacy artist keeps the old texts; a sourced artist has text instead');
  } else if (status === 'legacy') {
    if (data.text !== undefined) problem('text', 'only a sourced artist has text; a legacy artist keeps its old texts in legacy');
    if (!isObject(data.legacy)) problem('legacy', 'missing: a legacy artist keeps { bio, gearNotes, stringBrand, stringGauge }');
    else {
      unknownFields(data.legacy, LEGACY_FIELDS, 'legacy', problem);
      for (const field of LEGACY_FIELDS) if (typeof data.legacy[field] !== 'string') problem(`legacy.${field}`, 'missing');
    }
  }

  // On a sourced artist every source supports a statement: the numbered list
  // has no entry nothing points to. Read from the file as written, so an entry
  // that failed another check still counts its citations.
  if (sourced) {
    const cited = new Set(citedIds(data));
    const seen = new Set<string>();
    (Array.isArray(data.sources) ? data.sources : []).forEach((source, index) => {
      if (!isObject(source) || !isText(source.id) || seen.has(source.id)) return;
      seen.add(source.id);
      if (!cited.has(source.id)) {
        problem(`sources[${index}].id`, `"${source.id}" is cited nowhere: on a sourced artist every source supports a statement of the file`);
      }
    });
  }

  if (!genre || !isText(name) || tunings.length === 0 || (status !== 'sourced' && status !== 'legacy')) return undefined;
  return {
    file,
    slug,
    id: slug,
    name,
    bands: data.bands as string[],
    band: (data.bands as string[])[0],
    genreId: genre.id,
    genre,
    checked: data.checked as string,
    status: status as ArtistStatus,
    sources,
    tunings,
    firstTuning: tunings[0],
    siteTunings: [...new Map(tunings.flatMap((t) => (t.ref.kind === 'site' ? [[t.ref.tuning.id, t.ref.tuning]] : []))).values()],
    songs,
    strings,
    text,
    legacy: data.legacy as Artist['legacy'],
  };
}

/** Every source id the file cites: on tunings, songs, strings, the summary and the setup paragraphs. */
function citedIds(data: Json): string[] {
  const lists: unknown[] = [];
  for (const field of ['tunings', 'songs', 'strings'] as const) {
    const entries = data[field];
    if (Array.isArray(entries)) for (const entry of entries) if (isObject(entry)) lists.push(entry.sources);
  }
  if (isObject(data.text)) {
    if (isObject(data.text.summary)) lists.push(data.text.summary.sources);
    if (Array.isArray(data.text.setup)) for (const paragraph of data.text.setup) if (isObject(paragraph)) lists.push(paragraph.sources);
  }
  return lists.flatMap((list) => (Array.isArray(list) ? list.filter((id): id is string => typeof id === 'string') : []));
}

interface Checks {
  problem: (field: string, message: string) => void;
  sourced: boolean;
  legacy: boolean;
  sourceIds: Set<string>;
  tuningsById: Map<string, Tuning>;
}

function unknownFields(object: Json, allowed: string[], at: string, problem: (field: string, message: string) => void) {
  for (const key of Object.keys(object)) {
    if (!allowed.includes(key)) problem(at ? `${at}.${key}` : key, `unknown field (allowed: ${allowed.join(', ')})`);
  }
}

function checkTuningRef(value: unknown, at: string, { problem, tuningsById, legacy }: Checks): TuningRef | undefined {
  if (typeof value === 'string') {
    const tuning = tuningsById.get(value);
    if (!tuning) {
      problem(at, `"${value}" is not the id of a guitar tuning of the site (instruments.ts); a tuning the site has no tuner for is written { "label": ..., "notes": [...] }`);
      return undefined;
    }
    return { kind: 'site', tuning };
  }
  if (isObject(value) && 'unresolved' in value) {
    if (!legacy) {
      problem(at, 'an unresolved label is allowed in a legacy file only; give the id of a site tuning or { "label", "notes" }');
      return undefined;
    }
    unknownFields(value, ['unresolved'], at, problem);
    if (!isText(value.unresolved)) {
      problem(`${at}.unresolved`, 'must be the label of the old data');
      return undefined;
    }
    return { kind: 'unresolved', label: value.unresolved };
  }
  if (isObject(value) && ('label' in value || 'notes' in value)) {
    unknownFields(value, ['label', 'notes'], at, problem);
    let ok = true;
    if (!isText(value.label)) {
      problem(`${at}.label`, 'missing: a described tuning needs a label');
      ok = false;
    }
    if (value.notes === undefined) {
      problem(`${at}.notes`, 'missing: a described tuning needs its notes, from the lowest string up');
      return undefined;
    }
    if (!Array.isArray(value.notes) || value.notes.length < 5 || value.notes.length > 7) {
      problem(`${at}.notes`, 'must list the notes of five, six or seven strings, from the lowest string up');
      return undefined;
    }
    value.notes.forEach((note, index) => {
      if (typeof note !== 'string' || !NOTE.test(note)) {
        problem(`${at}.notes[${index}]`, `${JSON.stringify(note)} is not a note (a letter A-G, optionally # or b, then the octave if known: "D2", "F#")`);
        ok = false;
      }
    });
    return ok ? { kind: 'described', label: value.label as string, notes: value.notes as string[] } : undefined;
  }
  problem(at, 'must be the id of a guitar tuning of the site ("dropD") or a described tuning { "label": ..., "notes": [...] }');
  return undefined;
}

function checkLocalized(value: unknown, at: string, { problem, sourced }: Checks, extra: string[] = []): LocalizedText | undefined {
  if (!isObject(value)) {
    problem(at, sourced ? 'must be { "en", "es", "de", "fr" }' : 'must be { "en": ... } (a legacy note may be English only)');
    return undefined;
  }
  const text: LocalizedText = {};
  for (const key of Object.keys(value)) {
    if (extra.includes(key)) continue;
    if (!(ARTIST_LOCALES as readonly string[]).includes(key)) {
      problem(`${at}.${key}`, `unknown field (allowed: ${[...ARTIST_LOCALES, ...extra].join(', ')})`);
    } else if (!isText(value[key])) {
      problem(`${at}.${key}`, 'must be text');
    } else {
      text[key as keyof LocalizedText] = value[key] as string;
    }
  }
  if (sourced) {
    for (const locale of ARTIST_LOCALES) {
      if (value[locale] === undefined) problem(`${at}.${locale}`, 'missing: every text and note needs en, es, de and fr');
    }
  } else if (Object.keys(text).length === 0) {
    problem(at, 'has no text in any language');
  }
  return text;
}

function checkNote(value: unknown, at: string, checks: Checks): LocalizedText | undefined {
  return value === undefined ? undefined : checkLocalized(value, at, checks);
}

function checkSourceRefs(value: unknown, at: string, { problem, sourced, sourceIds }: Checks): string[] {
  if (value === undefined) {
    if (sourced) problem(at, 'missing: on a sourced artist every tuning, song, strings entry, summary and paragraph cites a source');
    return [];
  }
  if (!Array.isArray(value)) {
    problem(at, 'must be a list of source ids');
    return [];
  }
  if (value.length === 0 && sourced) {
    problem(at, 'empty: on a sourced artist every tuning, song, strings entry, summary and paragraph cites a source');
  }
  value.forEach((id, index) => {
    if (typeof id !== 'string' || !sourceIds.has(id)) {
      problem(`${at}[${index}]`, `${JSON.stringify(id)} is not the id of a source of this file`);
    }
  });
  return value.filter((id): id is string => typeof id === 'string');
}

function checkAsWritten(value: unknown, at: string, { problem, legacy }: Checks): string | undefined {
  if (legacy) {
    if (!isText(value)) problem(`${at}.asWritten`, 'missing: a legacy entry keeps the label of the old data');
    return isText(value) ? value : undefined;
  }
  if (value !== undefined) problem(`${at}.asWritten`, 'only a legacy file keeps the old labels');
  return undefined;
}

function checkCitedText(value: unknown, at: string, checks: Checks): CitedText | undefined {
  if (!isObject(value)) {
    checks.problem(at, 'must be { "en", "es", "de", "fr", "sources" }');
    return undefined;
  }
  const text = checkLocalized(value, at, checks, ['sources']);
  const sources = checkSourceRefs(value.sources, `${at}.sources`, checks);
  return text && { text, sources };
}

function checkGauges(value: unknown, range: boolean, at: string, problem: (field: string, message: string) => void): number[] {
  if (!Array.isArray(value) || value.length === 0) {
    problem(at, 'missing: the gauges in inches, from the thinnest string');
    return [];
  }
  if (!value.every((gauge) => typeof gauge === 'number' && Number.isFinite(gauge) && gauge > 0)) {
    problem(at, 'must be numbers (inches, such as 0.010)');
    return [];
  }
  const gauges = value as number[];
  if (gauges.some((gauge) => gauge >= MAX_GAUGE)) {
    problem(at, 'gauges are in inches: 0.010, not 10');
  }
  if (gauges.some((gauge, index) => index > 0 && gauge < gauges[index - 1])) {
    problem(at, 'must go from the thinnest string up, each gauge at least the one before');
  }
  if (range && (gauges.length !== 2 || gauges[0] >= gauges[1])) {
    problem(at, 'with "range": true, must hold the thinnest and the thickest gauge, in that order');
  }
  if (!range && gauges.length < 4) {
    problem(at, 'must list every string of the set; if the source gives only the thinnest and the thickest, add "range": true');
  }
  return gauges;
}
