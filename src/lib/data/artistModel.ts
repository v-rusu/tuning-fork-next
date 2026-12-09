/**
 * The artist data model: what an artist file in `src/data/artists/<slug>.json`
 * holds (the `File*` types, as written in JSON) and what the loader gives the
 * pages after checking it (`Artist`). The field names are documented in
 * agents.md ("Data: artists"); `artistValidation.ts` checks every rule and
 * `artists.ts` loads the files. Also the small helpers on the model that
 * every page writes the same way: `tuningKey`, the gauges (`formatGauge`,
 * `gaugeSpan`), and the gear (`GEAR_KINDS`, `gearByKind`, `gearName`).
 *
 * Pure code, no Astro and no `@/` imports, so the tests import it directly,
 * and so does code under `src/lib/songs/`, with a relative path.
 */
import type { Tuning } from './instruments';
import type { Genre } from './genres';

/** The four languages every text of an artist is written in. */
export const ARTIST_LOCALES = ['en', 'es', 'de', 'fr'] as const;
export type ArtistLocale = (typeof ARTIST_LOCALES)[number];

/**
 * A text in the four languages. The loader refuses a file whose text lacks
 * one of them; the type stays partial because the loader builds it while
 * checking, and `localized` in `artistText.ts` throws on a missing language.
 */
export type LocalizedText = Partial<Record<ArtistLocale, string>>;

/** The status of every artist file: its facts come from the sources it lists. */
export type ArtistStatus = 'sourced';

/**
 * The kinds of a gear entry, in the order every page lists them. `amp` covers
 * heads, combos, preamps, power amps, speaker cabinets and amp modellers;
 * `effect` covers pedals and rack effects.
 */
export const GEAR_KINDS = ['guitar', 'pickup', 'amp', 'effect', 'tuner', 'pick'] as const;
export type GearKind = (typeof GEAR_KINDS)[number];

/** At most this many gear entries per artist file. */
export const MAX_GEAR = 12;

// ---------------------------------------------------------------- the file

/**
 * A tuning as a file names it:
 * - a string: the id of a guitar tuning of the site (`instruments.ts`), such as `"dropD"`;
 * - `{ label, notes }`: a tuning the site has no tuner for, its notes from the
 *   lowest string up (five, six or seven), each a letter with `#` or `b` and
 *   the octave where it is known (`"C2"`, `"F#"`).
 */
export type FileTuningRef = string | { label: string; notes: string[] };

export interface FileSource {
  id: string;
  url: string;
  title: string;
  publisher: string;
  /** The date the source was read, `YYYY-MM-DD`. */
  read: string;
  /** BCP 47 language code when the source is not in English (`"de"`). */
  language?: string;
}

export interface FileTuning {
  tuning: FileTuningRef;
  note?: LocalizedText;
  sources: string[];
}

export interface FileSong {
  title: string;
  tuning: FileTuningRef;
  /**
   * The band that recorded the song, written as one of the artist's `bands`.
   * Without it the entry is unassigned: it is on the artist page only, on no
   * band page and no song page (`src/lib/songs/catalogue.ts`).
   */
  band?: string;
  /**
   * The title's part of the song's address (`/songs/<band slug>-<slug>/`):
   * lower-case ASCII letters and digits in groups joined by single hyphens.
   * Only on an entry with `band`, and needed only when the title cannot make
   * its own (a character that is not plain ASCII, or no letter or digit).
   */
  slug?: string;
  note?: LocalizedText;
  sources: string[];
}

export interface FileStrings {
  brand: string;
  set?: string;
  /** Gauges in inches from the thinnest string, each at least the one before. */
  gauges: number[];
  /** True when the source names only the thinnest and the thickest gauge: `gauges` holds those two. */
  range?: boolean;
  note?: LocalizedText;
  sources: string[];
}

/**
 * A thing a source says the guitarist used (played, recorded with, toured
 * with). Two instruments of one model are one entry, whose note tells them
 * apart.
 */
export interface FileGear {
  kind: GearKind;
  /** Who made it, as the company writes its name ("Fender", "Mesa/Boogie"), or the builder of a hand-built instrument. */
  brand: string;
  /** The product as the maker or the source names it, without the brand ("Jaguar", "DS-1 Distortion"). */
  model: string;
  /** When or on what the guitarist used it; year, finish and modifications go here, not in `model`. */
  note?: LocalizedText;
  sources: string[];
}

/** A statement in the four languages and the ids of the sources that support it. */
export type FileCitedText = LocalizedText & { sources: string[] };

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
  /** At most `MAX_GEAR` entries, an empty list if none. */
  gear: FileGear[];
  /** The summary that answers the search, and the setup notes. */
  text: { summary: FileCitedText; setup: FileCitedText[] };
}

// ---------------------------------------------------------------- the loaded artist

/** A tuning after loading: a site tuning (with its `Tuning`) or a described one. */
export type TuningRef =
  | { kind: 'site'; tuning: Tuning }
  | { kind: 'described'; label: string; notes: string[] };

export interface ArtistSource {
  id: string;
  /** 1-based position in the artist's Sources list: the number a citation shows. */
  number: number;
  url: string;
  title: string;
  publisher: string;
  read: string;
  language?: string;
}

export interface ArtistTuning {
  ref: TuningRef;
  note?: LocalizedText;
  sources: string[];
}

export interface ArtistSong {
  title: string;
  ref: TuningRef;
  /** One of the artist's `bands`; absent on an unassigned entry. */
  band?: string;
  /** The title's part of the song's address, when the file gives one. */
  slug?: string;
  note?: LocalizedText;
  sources: string[];
}

export interface ArtistStrings {
  brand: string;
  set?: string;
  gauges: number[];
  range: boolean;
  note?: LocalizedText;
  sources: string[];
}

export interface ArtistGear {
  kind: GearKind;
  brand: string;
  model: string;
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
   * "similar artists" show; no page labels any tuning the main one.
   */
  tunings: ArtistTuning[];
  /** `tunings[0]`. */
  firstTuning: ArtistTuning;
  /** The site tunings among `tunings`, each once, in order. */
  siteTunings: Tuning[];
  songs: ArtistSong[];
  strings: ArtistStrings[];
  /** In the file's order; `gearByKind` groups it as a page shows it. No entry is labelled the main one. */
  gear: ArtistGear[];
  text: { summary: CitedText; setup: CitedText[] };
}

/** A key that is the same for two references to the same tuning (songs are grouped by it). */
export function tuningKey(ref: TuningRef): string {
  if (ref.kind === 'site') return `site:${ref.tuning.id}`;
  return `described:${ref.label}:${ref.notes.join(' ')}`;
}

/** A gauge in inches as guitarists write it: 0.01 is ".010", 0.0105 is ".0105". */
export function formatGauge(gauge: number): string {
  const decimals = Math.max(3, (String(gauge).split('.')[1] ?? '').length);
  return gauge.toFixed(decimals).replace(/^0/, '');
}

/** ".010-.052": the thinnest and the thickest gauge of a strings entry. */
export const gaugeSpan = (strings: { gauges: number[] }) =>
  `${formatGauge(strings.gauges[0])}-${formatGauge(strings.gauges[strings.gauges.length - 1])}`;

/** The entries of one kind, in the order they were given. */
export interface GearGroup<Entry extends { kind: GearKind } = ArtistGear> {
  kind: GearKind;
  entries: Entry[];
}

/**
 * Gear entries grouped by kind, in the order of `GEAR_KINDS`, each group in
 * the order the entries were given; a kind without entries is left out, so an
 * empty list gives no group. Generic, so a page can group entries that carry
 * more than the model's fields (the guitarist of each, on a band page).
 */
export function gearByKind<Entry extends { kind: GearKind }>(gear: readonly Entry[]): GearGroup<Entry>[] {
  return GEAR_KINDS.map((kind) => ({ kind, entries: gear.filter((entry) => entry.kind === kind) })).filter(
    (group) => group.entries.length > 0,
  );
}

/** A gear entry's name as a page writes it: "Fender Jaguar". */
export const gearName = (entry: { brand: string; model: string }) => `${entry.brand} ${entry.model}`;
