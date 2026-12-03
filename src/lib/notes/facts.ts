/**
 * The statements on the note pages that are not arithmetic, and where each
 * comes from. The wording is `facts.<id>` (and `naming.note`) in
 * `src/i18n/locales/<locale>/notes.json`; a fact is shown on a page only in
 * the languages it has sources for, and the page lists those sources. A
 * statement without a source does not go on the page.
 *
 * Every source below was read when the statement was written; agents.md
 * ("Note pages") says how to add one.
 */
import type { Locale } from '@/i18n/utils';
import { toneSources } from '../data/testTones';

export interface Source {
  url: string;
  /** The document's own title, in its language. */
  title: string;
  /** Language of the document, for the link's `hreflang`. */
  lang: Locale;
}

export const SOURCES = {
  enA440: { url: 'https://en.wikipedia.org/wiki/A440_(pitch_standard)', title: 'A440 (pitch standard)', lang: 'en' },
  esLa440: { url: 'https://es.wikipedia.org/wiki/La_440', title: 'La 440', lang: 'es' },
  frNote: { url: 'https://fr.wikipedia.org/wiki/Note_de_musique', title: 'Note de musique', lang: 'fr' },
  deKammerton: { url: 'https://de.wikipedia.org/wiki/Kammerton', title: 'Kammerton', lang: 'de' },
  enCNote: { url: 'https://en.wikipedia.org/wiki/C_(musical_note)', title: 'C (musical note)', lang: 'en' },
  esDoNota: { url: 'https://es.wikipedia.org/wiki/Do_(nota)', title: 'Do (nota)', lang: 'es' },
  esIndice: { url: 'https://es.wikipedia.org/wiki/%C3%8Dndice_ac%C3%BAstico', title: 'Índice acústico', lang: 'es' },
  esAnglosajon: {
    url: 'https://es.wikipedia.org/wiki/Sistema_de_notaci%C3%B3n_musical_anglosaj%C3%B3n',
    title: 'Sistema de notación musical anglosajón',
    lang: 'es',
  },
  deOktave: { url: 'https://de.wikipedia.org/wiki/Oktave', title: 'Oktave', lang: 'de' },
  enGuitarTunings: { url: 'https://en.wikipedia.org/wiki/Guitar_tunings', title: 'Guitar tunings', lang: 'en' },
  esGuitarra: { url: 'https://es.wikipedia.org/wiki/Guitarra', title: 'Guitarra', lang: 'es' },
  esTranspositor: {
    url: 'https://es.wikipedia.org/wiki/Instrumento_transpositor',
    title: 'Instrumento transpositor',
    lang: 'es',
  },
  frGuitare: { url: 'https://fr.wikipedia.org/wiki/Guitare', title: 'Guitare', lang: 'fr' },
  deGitarre: { url: 'https://de.wikipedia.org/wiki/Gitarre', title: 'Gitarre', lang: 'de' },
  enBNote: { url: 'https://en.wikipedia.org/wiki/B_(musical_note)', title: 'B (musical note)', lang: 'en' },
  // The speed of sound (343 m/s in dry air at 20 °C, `SPEED_OF_SOUND_20C` in `pitch.ts`): the HyperPhysics page the
  // test-tone pages cite for their wavelengths, the same document in every language. It is in English, which the
  // page marks with `hreflang` and `lang` on the item.
  hyperphysicsSoundSpeed: {
    url: toneSources.hyperphysicsSoundSpeed.url,
    title: toneSources.hyperphysicsSoundSpeed.title,
    lang: 'en',
  },
} satisfies Record<string, Source>;

export type SourceId = keyof typeof SOURCES;

export interface Fact {
  /** The key of its wording: `facts.<id>` in the notes namespace. */
  id: string;
  /** The notes whose pages state it (sharps, scientific octave). */
  notes: string[];
  /** Its sources in each language it is stated in; a language without an entry does not show the fact. */
  sources: Partial<Record<Locale, SourceId[]>>;
}

/** A guitar's open strings in standard tuning. */
const GUITAR_STANDARD_STRINGS = ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'];

export const FACTS: Fact[] = [
  {
    // A4 = 440 Hz is the standard pitch, ISO 16 (de: the Kammerton a′).
    id: 'iso16',
    notes: ['A4'],
    sources: { en: ['enA440'], es: ['esLa440'], fr: ['frNote'], de: ['deKammerton'] },
  },
  {
    // C4 is middle C (en: the fourth C key from the left; es: el do central, the C nearest the middle of the
    // keyboard; de: called Schloss-C). No French source names it, so fr states only the numbers.
    id: 'middleC',
    notes: ['C4'],
    sources: { en: ['enCNote'], es: ['esDoNota'], de: ['deOktave'] },
  },
  {
    // E2 is the guitar's lowest open string in standard tuning (the string number comes from instruments.ts).
    id: 'lowestGuitarString',
    notes: ['E2'],
    sources: { en: ['enGuitarTunings'], es: ['esGuitarra'], fr: ['frGuitare'], de: ['deGitarre'] },
  },
  {
    // Guitar music is written an octave higher than it sounds (the written note is computed).
    id: 'guitarWritten',
    notes: GUITAR_STANDARD_STRINGS,
    sources: { en: ['enGuitarTunings'], es: ['esTranspositor'], fr: ['frGuitare'], de: ['deGitarre'] },
  },
  {
    // German H is English B, German B is English B flat.
    id: 'germanH',
    notes: ['B3'],
    sources: { en: ['enBNote'], de: ['enBNote'] },
  },
];

/** Sources of the paragraph on how the language numbers octaves (`naming.note`), shown on every note page. */
export const NAMING_SOURCES: Partial<Record<Locale, SourceId[]>> = {
  es: ['esIndice', 'esDoNota', 'esAnglosajon'],
  fr: ['frNote', 'frGuitare', 'enA440'],
  de: ['deOktave'],
};

/** Source of the speed of sound the wavelength is computed from, shown on every note page: one document for every language. */
export const SPEED_OF_SOUND_SOURCES: Record<Locale, SourceId[]> = {
  en: ['hyperphysicsSoundSpeed'],
  es: ['hyperphysicsSoundSpeed'],
  fr: ['hyperphysicsSoundSpeed'],
  de: ['hyperphysicsSoundSpeed'],
};

/** The facts a note's page states in `locale`, in the order above. */
export const factsFor = (noteName: string, locale: Locale): Fact[] =>
  FACTS.filter((fact) => fact.notes.includes(noteName) && fact.sources[locale] !== undefined);

/**
 * Every source a note's page cites in `locale`, each once, in the order the
 * page uses them: naming, facts, then the speed of sound.
 */
export function sourcesFor(noteName: string, locale: Locale): (Source & { id: SourceId })[] {
  const ids = [
    ...(NAMING_SOURCES[locale] ?? []),
    ...factsFor(noteName, locale).flatMap((fact) => fact.sources[locale] ?? []),
    ...SPEED_OF_SOUND_SOURCES[locale],
  ];
  return [...new Set(ids)].map((id) => ({ id, ...SOURCES[id] }));
}
