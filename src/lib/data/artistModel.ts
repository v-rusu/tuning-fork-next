/**
 * The artist data model: what an artist file in `src/data/artists/<slug>.json`
 * holds (the `File*` types, as written in JSON) and what the loader gives the
 * pages after checking it (`Artist`). The field names are documented in
 * agents.md ("Data: artists"); `artistValidation.ts` checks every rule and
 * `artists.ts` loads the files.
 *
 * Pure code, no Astro and no `@/` imports, so the tests import it directly.
 */
import type { Tuning } from './instruments';
import type { Genre } from './genres';

/** The four languages every text of a `sourced` artist is written in. */
export const ARTIST_LOCALES = ['en', 'es', 'de', 'fr'] as const;
export type ArtistLocale = (typeof ARTIST_LOCALES)[number];

/** A text in the four languages. A `legacy` file may hold English only. */
export type LocalizedText = Partial<Record<ArtistLocale, string>>;

export type ArtistStatus = 'sourced' | 'legacy';

// ---------------------------------------------------------------- the file

/**
 * A tuning as a file names it:
 * - a string: the id of a guitar tuning of the site (`instruments.ts`), such as `"dropD"`;
 * - `{ label, notes }`: a tuning the site has no tuner for, its notes from the
 *   lowest string up (five, six or seven), each a letter with `#` or `b` and
 *   the octave where it is known (`"C2"`, `"F#"`);
 * - `{ unresolved }`, legacy files only: a label of the old data that is not one
 *   tuning ("Various extended range"), kept as it was, with no notes and no link.
 */
export type FileTuningRef = string | { label: string; notes: string[] } | { unresolved: string };

export interface FileSource {
  id: string;
  url: string;
  title?: string;
  publisher?: string;
  /** The date the source was read, `YYYY-MM-DD`. */
  read?: string;
  /** BCP 47 language code when the source is not in English (`"de"`). */
  language?: string;
}

export interface FileTuning {
  tuning: FileTuningRef;
  note?: LocalizedText;
  sources?: string[];
  /** Legacy files only: the label of the old data, which the legacy page shows. */
  asWritten?: string;
}

export interface FileSong {
  title: string;
  tuning: FileTuningRef;
  note?: LocalizedText;
  sources?: string[];
  asWritten?: string;
}

export interface FileStrings {
  brand: string;
  set?: string;
  /** Gauges in inches from the thinnest string, each at least the one before. */
  gauges: number[];
  /** True when the source names only the thinnest and the thickest gauge: `gauges` holds those two. */
  range?: boolean;
  note?: LocalizedText;
  sources?: string[];
}

/** A statement in the four languages and the ids of the sources that support it. */
export type FileCitedText = LocalizedText & { sources?: string[] };

export interface FileArtist {
  name: string;
  bands: string[];
  genre: string;
  /** The date the facts were last checked, `YYYY-MM-DD`. */
  checked: string;
  status: ArtistStatus;
  sources: FileSource[];
  tunings: FileTuning[];
  songs: FileSong[];
  strings: FileStrings[];
  /** `sourced` only: the summary that answers the search, and the setup notes. */
  text?: { summary: FileCitedText; setup: FileCitedText[] };
  /** `legacy` only: the English texts of the old data, kept as they were. */
  legacy?: { bio: string; gearNotes: string; stringBrand: string; stringGauge: string };
}

// ---------------------------------------------------------------- the loaded artist

/** A tuning after loading: a site tuning (with its `Tuning`), a described one, or a legacy label. */
export type TuningRef =
  | { kind: 'site'; tuning: Tuning }
  | { kind: 'described'; label: string; notes: string[] }
  | { kind: 'unresolved'; label: string };

export interface ArtistSource {
  id: string;
  /** 1-based position in the artist's Sources list: the number a citation shows. */
  number: number;
  url: string;
  title?: string;
  publisher?: string;
  read?: string;
  language?: string;
}

export interface ArtistTuning {
  ref: TuningRef;
  note?: LocalizedText;
  sources: string[];
  asWritten?: string;
}

export interface ArtistSong {
  title: string;
  ref: TuningRef;
  note?: LocalizedText;
  sources: string[];
  asWritten?: string;
}

export interface ArtistStrings {
  brand: string;
  set?: string;
  gauges: number[];
  range: boolean;
  note?: LocalizedText;
  sources: string[];
}

export interface CitedText {
  text: LocalizedText;
  sources: string[];
}

export interface Artist {
  /** The file it was loaded from, for error messages. */
  file: string;
  slug: string;
  /** Same as `slug`. */
  id: string;
  name: string;
  bands: string[];
  /** The first band, which the page title names. */
  band?: string;
  genreId: string;
  genre: Genre;
  checked: string;
  status: ArtistStatus;
  sources: ArtistSource[];
  /**
   * In the file's order. The first is the one cards, the sidebar tuner box and
   * "similar artists" show: a legacy page calls it the main tuning, as the old
   * data did; a sourced page never labels any tuning the main one.
   */
  tunings: ArtistTuning[];
  /** `tunings[0]`. */
  firstTuning: ArtistTuning;
  /** The site tunings among `tunings`, each once, in order. */
  siteTunings: Tuning[];
  songs: ArtistSong[];
  strings: ArtistStrings[];
  text?: { summary: CitedText; setup: CitedText[] };
  legacy?: { bio: string; gearNotes: string; stringBrand: string; stringGauge: string };
}

/** A key that is the same for two references to the same tuning (songs are grouped by it). */
export function tuningKey(ref: TuningRef): string {
  if (ref.kind === 'site') return `site:${ref.tuning.id}`;
  if (ref.kind === 'described') return `described:${ref.label}:${ref.notes.join(' ')}`;
  return `unresolved:${ref.label}`;
}

/** A gauge in inches as guitarists write it: 0.01 is ".010", 0.0105 is ".0105". */
export function formatGauge(gauge: number): string {
  const decimals = Math.max(3, (String(gauge).split('.')[1] ?? '').length);
  return gauge.toFixed(decimals).replace(/^0/, '');
}

/** ".010-.052": the thinnest and the thickest gauge of a strings entry. */
export const gaugeSpan = (strings: { gauges: number[] }) =>
  `${formatGauge(strings.gauges[0])}-${formatGauge(strings.gauges[strings.gauges.length - 1])}`;
