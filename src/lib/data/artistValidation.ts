/**
 * Checks the artist files and turns them into `Artist` objects. Pure code: it
 * gets the parsed files and the site's guitar tunings and genres as arguments,
 * so the tests can feed it fixtures. `artists.ts` calls it on every file of
 * `src/data/artists/` at build time; any problem throws `ArtistDataError`,
 * which lists every problem as `<file>: <field>: <what is wrong>`, so the
 * build fails naming the file and the field.
 *
 * There is no fallback anywhere: a tuning id the site does not have is an
 * error, never "the closest one"; a fact without a source is an error, never
 * rendered without its citation. Every file has `"status": "sourced"`, and
 * every rule applies to every file.
 */
import {
  ARTIST_LOCALES,
  GEAR_KINDS,
  MAX_GEAR,
  tuningKey,
  type Artist,
  type ArtistGear,
  type ArtistSource,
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

const TOP_FIELDS = ['name', 'bands', 'genre', 'checked', 'status', 'sources', 'tunings', 'songs', 'strings', 'gear', 'text'];
const SOURCE_FIELDS = ['id', 'url', 'title', 'publisher', 'read', 'language'];
const TUNING_FIELDS = ['tuning', 'note', 'sources'];
const SONG_FIELDS = ['title', 'tuning', 'band', 'slug', 'note', 'sources'];
/** A song's `slug`: lower-case ASCII letters and digits in groups joined by single hyphens. */
const SONG_SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const STRINGS_FIELDS = ['brand', 'set', 'gauges', 'range', 'note', 'sources'];
const GEAR_FIELDS = ['kind', 'brand', 'model', 'note', 'sources'];
const GEAR_BRAND = 'who made it, as the company writes its name ("Fender", "Electro-Harmonix"), or the builder of a hand-built instrument';
const GEAR_MODEL = 'the product as the maker or the source names it, without the brand ("Jaguar", "DS-1 Distortion")';
/** Every kind of statement that must cite a source. */
const NEEDS_SOURCE = 'on a sourced artist every tuning, song, strings entry, gear entry, summary and paragraph cites a source';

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
  if (status !== 'sourced') problem('status', 'must be "sourced", the only status an artist file has (write "status": "sourced")');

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
      for (const field of ['title', 'publisher'] as const) {
        if (!isText(source[field])) problem(`${at}.${field}`, source[field] === undefined ? 'missing' : 'must be text');
      }
      if (!isDate(source.read)) {
        problem(`${at}.read`, source.read === undefined ? 'missing (the date the source was read, YYYY-MM-DD)' : 'must be a date, YYYY-MM-DD');
      }
      if (source.language !== undefined && (typeof source.language !== 'string' || !LANGUAGE.test(source.language) || source.language === 'en')) {
        problem(`${at}.language`, 'must be a language code such as "de", and only for a source not in English');
      }
      sources.push({
        id: String(source.id),
        number: index + 1,
        url: String(source.url),
        title: source.title as string,
        publisher: source.publisher as string,
        read: source.read as string,
        language: source.language as string | undefined,
      });
    });
  }

  const checks = { problem, sourceIds, tuningsById };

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
      if (ref) tunings.push({ ref, note, sources: cited });
    });
  }

  // Songs. Every song's tuning is one of the artist's `tunings`, so the page
  // can show each song under its tuning. Checked only when every tuning
  // loaded, so a broken tuning is reported once, not again for its songs.
  const tuningKeys = new Set(tunings.map((tuning) => tuningKey(tuning.ref)));
  const allTuningsLoaded = Array.isArray(data.tunings) && tunings.length > 0 && tunings.length === data.tunings.length;
  // A song's `band` is one of the file's `bands`, checked only when `bands`
  // is a valid list, so a broken `bands` is reported once.
  const bands = Array.isArray(data.bands) && data.bands.every(isText) ? (data.bands as string[]) : undefined;
  const songs: ArtistSong[] = [];
  if (!Array.isArray(data.songs)) {
    problem('songs', 'must be a list (an empty list if none)');
  } else {
    data.songs.forEach((entry, index) => {
      const at = `songs[${index}]`;
      if (!isObject(entry)) return problem(at, 'must be an object { title, tuning, note, sources }');
      unknownFields(entry, SONG_FIELDS, at, problem);
      if (!isText(entry.title)) problem(`${at}.title`, 'missing');
      const ref = checkTuningRef(entry.tuning, `${at}.tuning`, checks);
      const note = checkNote(entry.note, `${at}.note`, checks);
      const cited = checkSourceRefs(entry.sources, `${at}.sources`, checks);
      if (ref && allTuningsLoaded && !tuningKeys.has(tuningKey(ref))) {
        const name = ref.kind === 'site' ? ref.tuning.id : ref.label;
        problem(`${at}.tuning`, `"${name}" is not among the tunings of this file: a sourced artist lists every tuning its songs are in`);
      }
      const { band, slug } = checkSongBand(entry, at, bands, problem);
      if (ref) songs.push({ title: String(entry.title), ref, ...(band !== undefined && { band }), ...(slug !== undefined && { slug }), note, sources: cited });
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

  // Gear
  const gear = checkGear(data.gear, checks);

  // Texts
  let text: Artist['text'] | undefined;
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

  // Every source supports a statement: the numbered list has no entry nothing
  // points to. Read from the file as written, so an entry that failed another
  // check still counts its citations.
  const cited = new Set(citedIds(data));
  const seen = new Set<string>();
  (Array.isArray(data.sources) ? data.sources : []).forEach((source, index) => {
    if (!isObject(source) || !isText(source.id) || seen.has(source.id)) return;
    seen.add(source.id);
    if (!cited.has(source.id)) {
      problem(`sources[${index}].id`, `"${source.id}" is cited nowhere: on a sourced artist every source supports a statement of the file`);
    }
  });

  if (!genre || !isText(name) || tunings.length === 0 || status !== 'sourced' || !text) return undefined;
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
    status,
    sources,
    tunings,
    firstTuning: tunings[0],
    siteTunings: [...new Map(tunings.flatMap((t) => (t.ref.kind === 'site' ? [[t.ref.tuning.id, t.ref.tuning]] : []))).values()],
    songs,
    strings,
    gear,
    text,
  };
}

/**
 * The gear entries, in the file's order, of those that are valid. A file
 * whose `gear` has any problem is refused, so the list is whole whenever the
 * artist loads.
 */
function checkGear(value: unknown, checks: Checks): ArtistGear[] {
  const { problem } = checks;
  const gear: ArtistGear[] = [];
  if (!Array.isArray(value)) {
    problem('gear', 'must be a list (an empty list if none)');
    return gear;
  }
  if (value.length > MAX_GEAR) {
    problem(
      'gear',
      `${value.length} entries, more than the limit of ${MAX_GEAR}: keep those the sources tie most closely to the guitarist and list the others in the research note`,
    );
  }
  /** The first index of each kind, brand and model, compared exactly. */
  const firstIndex = new Map<string, number>();
  value.forEach((entry, index) => {
    const at = `gear[${index}]`;
    if (!isObject(entry)) return problem(at, 'must be an object { kind, brand, model, note, sources }');
    unknownFields(entry, GEAR_FIELDS, at, problem);
    const kinds = GEAR_KINDS.map((kind) => JSON.stringify(kind)).join(', ');
    const kind = GEAR_KINDS.find((known) => known === entry.kind);
    if (entry.kind === undefined) problem(`${at}.kind`, `missing: one of ${kinds}`);
    else if (!kind) problem(`${at}.kind`, `${JSON.stringify(entry.kind)} is not a kind of gear: write one of ${kinds}`);
    const { brand, model } = entry;
    if (!isText(brand)) problem(`${at}.brand`, `${brand === undefined ? 'missing' : 'must be text'}: ${GEAR_BRAND}`);
    if (!isText(model)) problem(`${at}.model`, `${model === undefined ? 'missing' : 'must be text'}: ${GEAR_MODEL}`);
    else if (isText(brand) && model.toLowerCase().startsWith(`${brand.toLowerCase()} `)) {
      problem(`${at}.model`, `"${model}" starts with the brand "${brand}": write the model without it ("${model.slice(brand.length + 1)}")`);
    }
    const note = checkNote(entry.note, `${at}.note`, checks);
    const sources = checkSourceRefs(entry.sources, `${at}.sources`, checks);
    if (!kind || !isText(brand) || !isText(model)) return;
    const key = JSON.stringify([kind, brand, model]);
    const first = firstIndex.get(key);
    if (first !== undefined) {
      problem(
        at,
        `the same kind, brand and model as gear[${first}] (${kind}, ${brand} ${model}): two instruments of one model are one entry, whose note tells them apart`,
      );
    } else {
      firstIndex.set(key, index);
    }
    gear.push({ kind, brand, model, ...(note !== undefined && { note }), sources });
  });
  return gear;
}

/** Every source id the file cites: on tunings, songs, strings, gear, the summary and the setup paragraphs. */
function citedIds(data: Json): string[] {
  const lists: unknown[] = [];
  for (const field of ['tunings', 'songs', 'strings', 'gear'] as const) {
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
  sourceIds: Set<string>;
  tuningsById: Map<string, Tuning>;
}

function unknownFields(object: Json, allowed: string[], at: string, problem: (field: string, message: string) => void) {
  for (const key of Object.keys(object)) {
    if (!allowed.includes(key)) problem(at ? `${at}.${key}` : key, `unknown field (allowed: ${allowed.join(', ')})`);
  }
}

function checkTuningRef(value: unknown, at: string, { problem, tuningsById }: Checks): TuningRef | undefined {
  if (typeof value === 'string') {
    const tuning = tuningsById.get(value);
    if (!tuning) {
      problem(at, `"${value}" is not the id of a guitar tuning of the site (instruments.ts); a tuning the site has no tuner for is written { "label": ..., "notes": [...] }`);
      return undefined;
    }
    return { kind: 'site', tuning };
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

/**
 * A song's `band` and `slug`, returned when they are valid. `bands` is the
 * file's list, undefined when it is broken (then `band` is not compared).
 */
function checkSongBand(
  entry: Json,
  at: string,
  bands: string[] | undefined,
  problem: (field: string, message: string) => void,
): { band?: string; slug?: string } {
  let band: string | undefined;
  if (entry.band !== undefined) {
    if (!isText(entry.band)) {
      problem(`${at}.band`, "must be text: the band that recorded the song, as one of the file's bands writes it (leave band out if none)");
    } else if (bands && !bands.includes(entry.band)) {
      problem(
        `${at}.band`,
        bands.length > 0
          ? `"${entry.band}" is not one of the file's bands (${bands.map((name) => JSON.stringify(name)).join(', ')}): write one of them exactly`
          : `"${entry.band}" is not one of the file's bands, which lists none: add the band to bands first`,
      );
    } else {
      band = entry.band;
    }
  }
  let slug: string | undefined;
  if (entry.slug !== undefined) {
    if (typeof entry.slug !== 'string' || !SONG_SLUG.test(entry.slug)) {
      problem(`${at}.slug`, `${JSON.stringify(entry.slug)} is not a slug: lower-case ASCII letters and digits in groups joined by single hyphens, such as "black-hole-sun"`);
    } else {
      slug = entry.slug;
    }
    if (entry.band === undefined) problem(`${at}.slug`, 'allowed only on a song with a band: add band, or leave slug out');
  }
  return { band, slug };
}

function checkLocalized(value: unknown, at: string, { problem }: Checks, extra: string[] = []): LocalizedText | undefined {
  if (!isObject(value)) {
    problem(at, 'must be { "en", "es", "de", "fr" }');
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
  for (const locale of ARTIST_LOCALES) {
    if (value[locale] === undefined) problem(`${at}.${locale}`, 'missing: every text and note needs en, es, de and fr');
  }
  return text;
}

function checkNote(value: unknown, at: string, checks: Checks): LocalizedText | undefined {
  return value === undefined ? undefined : checkLocalized(value, at, checks);
}

function checkSourceRefs(value: unknown, at: string, { problem, sourceIds }: Checks): string[] {
  if (value === undefined) {
    problem(at, `missing: ${NEEDS_SOURCE}`);
    return [];
  }
  if (!Array.isArray(value)) {
    problem(at, 'must be a list of source ids');
    return [];
  }
  if (value.length === 0) {
    problem(at, `empty: ${NEEDS_SOURCE}`);
  }
  value.forEach((id, index) => {
    if (typeof id !== 'string' || !sourceIds.has(id)) {
      problem(`${at}[${index}]`, `${JSON.stringify(id)} is not the id of a source of this file`);
    }
  });
  return value.filter((id): id is string => typeof id === 'string');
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
