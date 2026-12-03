/**
 * Names, titles, descriptions and JSON-LD of the note pages (`/notes/`,
 * `/notes/{note}/`), built at build time from the `notes` namespace
 * (`src/i18n/locales/<locale>/notes.json`) and the pure logic in
 * `src/lib/notes/`. Pitch-class names come from `seo.noteNames` in the main
 * locale files (read only), as on the chord pages; the few spellings that
 * list lacks (Fb, Cb, E#, B#) from `notes.extraNoteNames`.
 *
 * How each language writes a note (see `src/lib/notes/naming.ts`):
 * en `A4` (scientific); es `La4`, scientific index, with the Franco-Belgian
 * `La3` beside it; fr `La3`, Franco-Belgian; de `a′`, Helmholtz, spoken
 * `eingestrichenes a`. es, fr and de show the scientific `A4` too.
 */
import type { Locale } from '@/i18n/utils';
import { fill, optional, pickDescription, pickTitle, required, templates, type PageMeta, type Params } from '@/lib/seo/meta-core';
import { breadcrumbList, homeTrail, itemList, type JsonLdNode, type PageRef } from '@/lib/seo/structured-data-core';
import { francoBelgianOctave, germanSpokenName, helmholtzName } from '@/lib/notes/naming';
import { noteFrequency, spellingKey, spellingName, type Note, type Spelling } from '@/lib/notes/pitch';
import { publishedNotes } from '@/lib/notes/published';
import { noteSlug } from '@/lib/notes/slugs';

/** The namespace of the note pages' strings. */
export const NOTES = 'notes';

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** A string of the notes namespace (`key` may be a dot path) with its placeholders filled; throws if missing. */
export const notesText = (locale: Locale, key: string, params: Params = {}) => fill(required(locale, NOTES, key), params);

/** A pitch class (`C#`, `Bb`, `Fb`) in the language: `seo.noteNames`, then `notes.extraNoteNames`, then the letters. */
function pitchClassName(locale: Locale, key: string): string {
  return optional(locale, 'seo', `noteNames.${key}`) ?? optional(locale, NOTES, `extraNoteNames.${key}`) ?? key;
}

/** Numbers as the language writes them: up to `digits` decimals, none for a whole number (440, 261.63, 261,63). */
export function formatNumber(locale: Locale, value: number, digits = 2): string {
  const whole = Math.abs(value - Math.round(value)) < 1e-9;
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: whole ? 0 : digits,
    maximumFractionDigits: whole ? 0 : digits,
  }).format(value);
}

/** A frequency in hertz, to 0.01 Hz; exact whole numbers without decimals. */
export const formatHz = (locale: Locale, hertz: number) => formatNumber(locale, hertz, 2);

/** A wavelength to three significant figures: in metres from 1 m, else in centimetres. */
export function formatWavelength(locale: Locale, metres: number): { value: string; unit: 'm' | 'cm' } {
  const significant = (value: number) =>
    new Intl.NumberFormat(locale, { minimumSignificantDigits: 3, maximumSignificantDigits: 3 }).format(value);
  return metres >= 1 ? { value: significant(metres), unit: 'm' } : { value: significant(metres * 100), unit: 'cm' };
}

/**
 * How the language writes a spelling (`Fb4`, `B#3`, `Db4`, or a note's own):
 * en scientific (`Fb4`); es scientific index (`Fab4`); fr Franco-Belgian
 * (`Fab3`, the bare name below octave 2, where the sources disagree); de
 * Helmholtz (`fes′`).
 */
export function spellingLabel(locale: Locale, spelling: Spelling): string {
  const pitchClass = pitchClassName(locale, spellingKey(spelling));
  switch (locale) {
    case 'en':
      return spellingName(spelling);
    case 'es':
      return `${pitchClass}${spelling.octave}`;
    case 'fr': {
      const octave = francoBelgianOctave(spelling.octave);
      return octave === null ? pitchClass : `${pitchClass}${octave}`;
    }
    case 'de':
      return helmholtzName(pitchClass, spelling.octave);
  }
}

/** Running-text form of a name: es and fr write note names in lower case in a sentence (el la4, le la3). */
const lowerInText = (locale: Locale, name: string) =>
  locale === 'es' || locale === 'fr' ? name.toLocaleLowerCase(locale) : name;

export interface NoteNaming {
  /** The name in the language, as a label writes it: `A4`, `La4`, `La3`, `a′`. */
  name: string;
  /** The same in running text: `la4`, `la3` (en and de unchanged). */
  nameLower: string;
  /** Scientific pitch notation: `A4`. */
  scientific: string;
  /** de: the spoken name, `eingestrichenes a`; other languages: `name`. */
  spoken: string;
  /** es: the Franco-Belgian name, `La3`; null in other languages and below octave 2. */
  francoBelgian: string | null;
  /** A sourced nickname in the language (`middle C`, `do central`, `Kammerton a′`), if any. */
  nickname?: string;
  /** How the page names the note in headings, breadcrumbs and lists: `Middle C (C4)`, `La3 (A4)`. */
  label: string;
  /** Rows of other names the page lists under the heading, label and value. */
  rows: { label: string; value: string }[];
  /** Every value as a template parameter. */
  params: Params;
}

/** The names of `note` in `locale`. */
export function noteNaming(locale: Locale, note: Note): NoteNaming {
  const name = spellingLabel(locale, note.spelling);
  const scientific = note.name;
  const pitchClass = pitchClassName(locale, note.pitchClass);
  const spoken = locale === 'de' ? germanSpokenName(pitchClass, note.octave) : name;
  const fbOctave = francoBelgianOctave(note.octave);
  const francoBelgian = locale === 'es' && fbOctave !== null ? `${pitchClass}${fbOctave}` : null;
  const nickname = optional(locale, NOTES, `nicknames.${note.name}`);
  const params: Params = {
    name,
    nameLower: lowerInText(locale, name),
    scientific,
    spoken,
    Spoken: capitalise(spoken),
    midi: note.midi,
    frequency: formatHz(locale, noteFrequency(note)),
    ...(nickname ? { nickname, Nickname: capitalise(nickname) } : {}),
    ...(francoBelgian ? { francoBelgian } : {}),
  };
  const label = notesText(locale, nickname ? 'note.labelNickname' : 'note.label', params);
  const rows: { label: string; value: string }[] = [];
  if (locale === 'es') {
    rows.push({ label: notesText(locale, 'names.scientificIndex'), value: name });
    if (francoBelgian) rows.push({ label: notesText(locale, 'names.francoBelgian'), value: francoBelgian });
  }
  if (locale === 'de') rows.push({ label: notesText(locale, 'names.spoken'), value: spoken });
  if (locale !== 'en') rows.push({ label: notesText(locale, 'names.scientific'), value: scientific });
  return {
    name,
    nameLower: lowerInText(locale, name),
    scientific,
    spoken,
    francoBelgian,
    nickname,
    label,
    rows,
    params: { ...params, label },
  };
}

/** The English path of a note page. */
export const notePath = (note: Note) => `/notes/${noteSlug(note)}`;

/** The section's own page, named as its link and breadcrumb show it. */
const notesTrail = (locale: Locale): PageRef[] => [
  ...homeTrail(locale),
  { name: notesText(locale, 'section'), path: '/notes' },
];

/** The `<h1>` of a note page: `Middle C (C4): 261.63 Hz`. */
export const noteHeading = (locale: Locale, note: Note) =>
  notesText(locale, 'note.heading', noteNaming(locale, note).params);

/** The templates of an optional key: none if it is absent. */
function optionalTemplates(locale: Locale, key: string): string[] {
  try {
    return templates(locale, NOTES, key);
  } catch {
    return [];
  }
}

/**
 * `/notes/{note}/`. Candidates, preferred first: the note's own templates
 * (`note.titleFor.A4`, `note.descriptionFor.A4`, where the general wording
 * reads wrong for that note), then the nickname templates when the note has a
 * nickname in the language, then the general ones.
 */
export function noteMeta(locale: Locale, note: Note): PageMeta {
  const { params, nickname } = noteNaming(locale, note);
  const list = (key: string) => [
    ...optionalTemplates(locale, `note.${key}For.${note.name}`),
    ...(nickname ? optionalTemplates(locale, `note.${key}Nickname`) : []),
    ...templates(locale, NOTES, `note.${key}`),
  ];
  return {
    title: pickTitle(list('title').map((template) => fill(template, params))),
    description: pickDescription(list('description').map((template) => fill(template, params))),
  };
}

/** `/notes/` */
export function notesIndexMeta(locale: Locale): PageMeta {
  const params = { count: publishedNotes().length };
  return {
    title: pickTitle(templates(locale, NOTES, 'index.title').map((template) => fill(template, params))),
    description: pickDescription(templates(locale, NOTES, 'index.description').map((template) => fill(template, params))),
  };
}

/** `/notes/`: Home › Notes, and the note pages it lists, in its order. */
export function notesIndexJsonLd(site: URL | undefined, locale: Locale): JsonLdNode[] {
  return [
    breadcrumbList(site, locale, notesTrail(locale)),
    itemList(
      site,
      locale,
      publishedNotes().map((note) => ({ name: noteNaming(locale, note).label, path: notePath(note) })),
    ),
  ];
}

/** `/notes/{note}/`: Home › Notes › A4, each level named as the page shows it. */
export function noteJsonLd(site: URL | undefined, locale: Locale, note: Note): JsonLdNode[] {
  return [
    breadcrumbList(site, locale, [
      ...notesTrail(locale),
      { name: noteNaming(locale, note).label, path: notePath(note) },
    ]),
  ];
}
