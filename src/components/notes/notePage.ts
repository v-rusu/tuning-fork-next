/**
 * Everything a note page and the notes index show, in the page's language,
 * computed at build time from `src/lib/notes/` (numbers, positions, open
 * strings) and worded from the `notes` namespace. `NotePage.astro` and
 * `NotesIndexPage.astro` only lay it out. Build-time only: islands must not
 * import this module (it reads every locale file through `meta-core.ts`).
 */
import { getLocalizedPath, type Locale } from '@/i18n/utils';
import { optional, required } from '@/lib/seo/meta-core';
import { instrumentParams, tuningName } from '@/lib/seo/meta';
import {
  formatHz,
  formatNumber,
  formatWavelength,
  noteHeading,
  noteNaming,
  notePath,
  notesText,
  NOTES,
  spellingLabel,
} from '@/lib/seo/notes';
import { TONE_GENERATOR_PATH } from '@/lib/seo/toneGenerator';
import { referenceFrequencies } from '@/lib/data/frequencies';
import { isReferenceNote, shownEnharmonics, tuningForkOrder } from '@/lib/notes/display';
import { factsFor, sourcesFor, type Source } from '@/lib/notes/facts';
import { findTuning, fretPositions, openStrings, tunerPagePath } from '@/lib/notes/fretboard';
import {
  noteFrequency,
  noteFromName,
  octaveAbove,
  octaveBelow,
  pianoKey,
  SPEED_OF_SOUND_20C,
  wavelength,
  type Note,
} from '@/lib/notes/pitch';
import { isPublished, publishedNotes } from '@/lib/notes/published';
import type { NotePlayerText } from './NotePlayer';

/** The reference pitches a note page shows, the standard first. */
export const REFERENCE_PITCHES = [440, 415, 432, 442];

/** The tunings a note page gives string and fret for. */
export const PAGE_TUNINGS: [instrumentId: string, tuningId: string][] = [
  ['guitar', 'standard'],
  ['bass', 'standard'],
  ['ukulele', 'standard'],
];

const A4 = noteFromName('A4')!;

const instrumentName = (locale: Locale, instrument: { id: string; name: string }) =>
  String(instrumentParams(locale, instrument.id, instrument.name).instrument);

/** The parameters every note string can use: the note's names and numbers, and the name of A4. */
function noteParams(locale: Locale, note: Note) {
  const naming = noteNaming(locale, note);
  const a4 = spellingLabel(locale, A4.spelling);
  return {
    naming,
    params: {
      ...naming.params,
      a4,
      a4Lower: locale === 'es' || locale === 'fr' ? a4.toLocaleLowerCase(locale) : a4,
    },
  };
}

/** A sentence with one link: the text around it, the address and the link text. */
export interface LinkedSentence {
  before: string;
  after: string;
  href: string;
  text: string;
}

/**
 * The sentence under the player and under the index list: the tone generator
 * plays any other frequency. `generator.text` is cut at its `{link}`; the build
 * fails unless it is there exactly once.
 */
function generatorSentence(locale: Locale): LinkedSentence {
  const parts = required(locale, NOTES, 'generator.text').split('{link}');
  if (parts.length !== 2) throw new Error(`notes: generator.text in the ${locale} notes.json must contain {link} once`);
  return {
    before: parts[0],
    after: parts[1],
    href: getLocalizedPath(TONE_GENERATOR_PATH, locale),
    text: required(locale, NOTES, 'generator.link'),
  };
}

export interface NoteLink {
  label: string;
  frequency: string;
  /** Only for a published note. */
  href?: string;
}

function noteLink(locale: Locale, note: Note): NoteLink {
  return {
    label: noteNaming(locale, note).label,
    frequency: formatHz(locale, noteFrequency(note)),
    href: isPublished(note) ? getLocalizedPath(notePath(note), locale) : undefined,
  };
}

export interface NotePageModel {
  heading: string;
  breadcrumb: { section: string; sectionHref: string; current: string };
  names: { label: string; value: string }[];
  facts: string[];
  player: { frequency: number; text: NotePlayerText };
  /** Under the player: the tone generator, for any other frequency. */
  generator: LinkedSentence;
  numbers: { label: string; value: string; note?: string }[];
  /** Every note but A4: the note's frequency at each reference pitch. A4: links to the tuning-fork pages. */
  reference:
    | { heading: string; intro: string; rows: { pitch: string; value: string; standard: boolean }[]; links?: undefined }
    | { heading: string; intro: string; links: { text: string; href: string }[]; rows?: undefined };
  fretboard: {
    heading: string;
    intro: string;
    tunings: { heading: string; positions: string[]; none?: string }[];
  };
  openStrings: {
    heading: string;
    intro: string;
    groups: { instrument: string; tunings: { name: string; href: string; string: string }[] }[];
    none?: string;
  };
  octaves: { heading: string; rows: { label: string; text: string; href?: string }[] };
  naming?: { heading: string; text: string };
  sources: { heading: string; list: Source[] };
}

/** The content of `/notes/{note}/` in `locale`. */
export function notePageModel(locale: Locale, note: Note): NotePageModel {
  const { naming, params } = noteParams(locale, note);
  const t = (key: string, extra: Record<string, string | number> = {}) =>
    notesText(locale, key, { ...params, ...extra });
  const frequency = noteFrequency(note);
  const key = pianoKey(note);
  const length = formatWavelength(locale, wavelength(frequency));
  const enharmonics = shownEnharmonics(note).map((spelling) => spellingLabel(locale, spelling));
  const above = octaveAbove(note);
  const below = octaveBelow(note);

  const factParams = (id: string): Record<string, string | number> => {
    if (id === 'lowestGuitarString') {
      const open = openStrings(note).find((o) => o.instrument.id === 'guitar' && o.tuning.id === 'standard');
      if (!open) throw new Error(`notes: fact "${id}" on ${note.name}, which is not an open string of the guitar`);
      return { string: open.string };
    }
    if (id === 'guitarWritten') {
      if (!above) throw new Error(`notes: fact "${id}" on ${note.name}, which has no octave above`);
      const written = spellingLabel(locale, above.spelling);
      return { written, writtenLower: locale === 'es' || locale === 'fr' ? written.toLocaleLowerCase(locale) : written };
    }
    return {};
  };

  const byInstrument = new Map<string, NotePageModel['openStrings']['groups'][number]>();
  for (const { instrument, tuning, string } of openStrings(note)) {
    if (!byInstrument.has(instrument.id)) {
      byInstrument.set(instrument.id, { instrument: instrumentName(locale, instrument), tunings: [] });
    }
    byInstrument.get(instrument.id)!.tunings.push({
      name: tuningName(locale, tuning),
      href: getLocalizedPath(tunerPagePath(instrument, tuning), locale),
      string: t('openStrings.string', { string }),
    });
  }
  const groups = [...byInstrument.values()];

  const namingText = optional(locale, NOTES, 'naming.note');

  return {
    heading: noteHeading(locale, note),
    breadcrumb: {
      section: t('section'),
      sectionHref: getLocalizedPath('/notes', locale),
      current: naming.label,
    },
    names: naming.rows,
    facts: factsFor(note.name, locale).map((fact) => t(`facts.${fact.id}`, factParams(fact.id))),
    player: { frequency, text: { play: t('player.play'), stop: t('player.stop') } },
    generator: generatorSentence(locale),
    numbers: [
      { label: t('numbers.midi'), value: String(note.midi) },
      { label: t('numbers.pianoKey'), value: key === null ? t('numbers.offPiano') : t('numbers.pianoKeyValue', { key }) },
      {
        label: t('numbers.wavelength'),
        value: t('numbers.wavelengthValue', length),
        note: t('numbers.speed', { speed: formatNumber(locale, SPEED_OF_SOUND_20C) }),
      },
      ...(enharmonics.length > 0 ? [{ label: t('numbers.enharmonic'), value: enharmonics.join(', ') }] : []),
    ],
    reference: isReferenceNote(note)
      ? {
          heading: t('reference.forkHeading'),
          intro: t('reference.forkIntro'),
          links: tuningForkOrder(referenceFrequencies).map((pitch) => ({
            text: t('reference.pitch', { frequency: formatHz(locale, pitch.frequency) }),
            href: getLocalizedPath(`/tools/tuning-fork/${pitch.slug}`, locale),
          })),
        }
      : {
          heading: t('reference.heading'),
          intro: t('reference.intro'),
          rows: REFERENCE_PITCHES.map((a4, index) => ({
            pitch: t('reference.pitch', { frequency: formatHz(locale, a4) }),
            value: t('reference.value', { frequency: formatHz(locale, noteFrequency(note, a4)) }),
            standard: index === 0,
          })),
        },
    fretboard: {
      heading: t('fretboard.heading'),
      intro: t('fretboard.intro'),
      tunings: PAGE_TUNINGS.map(([instrumentId, tuningId]) => {
        const { instrument, tuning } = findTuning(instrumentId, tuningId);
        const positions = fretPositions(note, tuning).map((position) =>
          t('fretboard.position', {
            string: position.string,
            open: spellingLabel(locale, position.open.spelling),
            fret: position.fret === 0 ? t('fretboard.open') : t('fretboard.fret', { fret: position.fret }),
          }),
        );
        return {
          heading: t('fretboard.tuning', { instrument: instrumentName(locale, instrument) }),
          positions,
          none: positions.length === 0 ? t('fretboard.none') : undefined,
        };
      }),
    },
    openStrings: {
      heading: t('openStrings.heading'),
      intro: t('openStrings.intro'),
      groups,
      none: groups.length === 0 ? t('openStrings.none') : undefined,
    },
    octaves: {
      heading: t('octaves.heading'),
      rows: (
        [
          ['octaves.below', below],
          ['octaves.above', above],
        ] as const
      ).flatMap(([key, neighbour]) => {
        if (!neighbour) return [];
        const link = noteLink(locale, neighbour);
        return [{ label: t(key), text: t('octaves.value', { label: link.label, frequency: link.frequency }), href: link.href }];
      }),
    },
    naming: namingText === undefined ? undefined : { heading: t('naming.heading'), text: namingText },
    sources: { heading: t('sources.heading'), list: sourcesFor(note.name, locale) },
  };
}

export interface NotesIndexModel {
  heading: string;
  intro: string;
  notes: (NoteLink & { href: string; guitarString?: string })[];
  /** Under the list: the tone generator, for any other frequency. */
  generator: LinkedSentence;
}

/** The content of `/notes/` in `locale`: every published note, low to high. */
export function notesIndexModel(locale: Locale): NotesIndexModel {
  return {
    heading: required(locale, NOTES, 'index.heading'),
    intro: required(locale, NOTES, 'index.intro'),
    notes: publishedNotes().map((note) => {
      const open = openStrings(note).find((o) => o.instrument.id === 'guitar' && o.tuning.id === 'standard');
      return {
        ...noteLink(locale, note),
        frequency: notesText(locale, 'index.frequency', { frequency: formatHz(locale, noteFrequency(note)) }),
        href: getLocalizedPath(notePath(note), locale),
        guitarString: open ? notesText(locale, 'index.guitarString', { string: open.string }) : undefined,
      };
    }),
    generator: generatorSentence(locale),
  };
}
