import { useMemo } from 'react';
import { ChordDiagram, chordSymbol } from '@/components/chords/ChordDiagram';
import {
  getChordBySlug,
  getChordsByInstrument,
  guitarChords,
  type Chord,
  type InstrumentChords,
} from '@/lib/data/chords';
import { getLocalizedPath, type Locale } from '@/i18n/utils';

const instrumentConfig: Record<string, { id: InstrumentChords; stringCount: number }> = {
  guitar: { id: 'guitar', stringCount: 6 },
  ukulele: { id: 'ukulele', stringCount: 4 },
};

/**
 * Up to six chords with the same root or the same type, in library order. The
 * page template calls this too, to pass the names of exactly these chords.
 */
export function relatedChords(allChords: Chord[], chord: Chord): Chord[] {
  return allChords
    .filter((c) => c.id !== chord.id && (c.root === chord.root || c.quality === chord.quality))
    .slice(0, 6);
}

/** The page's own wording, built at build time from `chords.page`, `instruments` and `nav`. */
export interface ChordDetailText {
  /** Breadcrumb link to `/tools/chords/`: `nav.chords`. */
  chordsLink: string;
  instrument: string;
  heading: string;
  intro: string;
  aboutHeading: string;
  fingeringHeading: string;
  relatedHeading: string;
  howToHeading: string;
  howToSteps: string[];
}

interface ChordDetailPageIslandProps {
  instrumentSlug: string;
  chordSlug: string;
  locale: Locale;
  text: ChordDetailText;
  /** The names of this chord and the related chords in the page's language, by slug. */
  names: Record<string, string>;
  /** The names of this chord's root and notes in the page's language (`seo.noteNames`). */
  noteNames: Record<string, string>;
  /** `chords.detail`, `chords.qualities`, `chords.diagramLabel`. */
  messages: {
    chords: { detail: Record<string, string>; qualities: Record<string, string>; diagramLabel: string };
  };
}

const fillIn = (template: string, params: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (match, key: string) => (params[key] !== undefined ? String(params[key]) : match));

/** `/tools/chords/{instrument}/{chord}/`: one chord's chart, fingering, notes and related chords. */
export function ChordDetailPageIsland({
  instrumentSlug,
  chordSlug,
  locale,
  text,
  names,
  noteNames,
  messages,
}: ChordDetailPageIslandProps) {
  const t = (key: string, params: Record<string, string | number> = {}) =>
    fillIn(messages.chords.detail[key] ?? key, params);

  const config = instrumentConfig[instrumentSlug];

  const chord = useMemo(() => {
    if (!config) return null;
    return getChordBySlug(config.id, chordSlug);
  }, [config, chordSlug]);

  const allChords = useMemo(() => {
    if (!config) return guitarChords;
    return getChordsByInstrument(config.id);
  }, [config]);

  const related = useMemo(() => (chord ? relatedChords(allChords, chord) : []), [allChords, chord]);

  if (!config || !chord) {
    return <div className="container mx-auto px-4 py-8 text-center text-text-secondary">Not found</div>;
  }

  const nameOf = (c: Chord) => names[c.slug] ?? c.name;
  const noteName = (note: string) => noteNames[note] ?? note;

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-2xl mx-auto">
        <nav className="mb-4 text-sm">
          <a href={getLocalizedPath('/tools/chords', locale)} className="text-text-secondary hover:text-white">
            {text.chordsLink}
          </a>
          <span className="text-text-muted mx-2">/</span>
          <a href={getLocalizedPath(`/tools/chords/${instrumentSlug}`, locale)} className="text-text-secondary hover:text-white">
            {text.instrument}
          </a>
          <span className="text-text-muted mx-2">/</span>
          <span className="text-white">{nameOf(chord)}</span>
        </nav>

        <h1 className="text-2xl sm:text-3xl font-bold text-white text-center mb-2">{text.heading}</h1>
        <p className="text-text-secondary text-center mb-8">{text.intro}</p>

        <div className="card mb-8 flex justify-center">
          <div className="w-48 sm:w-64">
            <ChordDiagram
              label={chordSymbol(chord, noteName(chord.root))}
              ariaLabel={fillIn(messages.chords.diagramLabel, { chord: nameOf(chord) })}
              position={chord.positions[0]}
              stringCount={config.stringCount}
              size="lg"
            />
          </div>
        </div>

        <div className="card mb-8">
          <h2 className="text-lg font-semibold text-white mb-4">{text.aboutHeading}</h2>
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <span className="text-sm text-text-secondary">{t('root')}</span>
              <p className="text-white font-medium">{noteName(chord.root)}</p>
            </div>
            <div>
              <span className="text-sm text-text-secondary">{t('type')}</span>
              <p className="text-white font-medium">{messages.chords.qualities[chord.quality] ?? chord.quality}</p>
            </div>
          </div>
          <div>
            <span className="text-sm text-text-secondary">{t('notes')}</span>
            <div className="flex gap-2 mt-2">
              {chord.notes.map((note) => (
                <span key={note} className="px-3 py-1 bg-primary-500/20 text-primary-400 rounded-full text-sm font-medium">
                  {noteName(note)}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="card mb-8">
          <h2 className="text-lg font-semibold text-white mb-4">{text.fingeringHeading}</h2>
          <div className="grid grid-cols-6 gap-2 text-center">
            {chord.positions[0].frets.map((fret, index) => (
              <div key={index}>
                <div className="text-xs text-text-secondary mb-1">
                  {t('stringN', { number: config.stringCount - index })}
                </div>
                <div className="text-white font-medium">
                  {fret === -1 ? (
                    <span className="text-red-400">{t('muted')}</span>
                  ) : fret === 0 ? (
                    <span className="text-text-secondary">{t('open')}</span>
                  ) : (
                    t('fretN', { fret })
                  )}
                </div>
                {chord.positions[0].fingers[index] > 0 && (
                  <div className="text-xs text-text-muted">{t('fingerN', { finger: chord.positions[0].fingers[index] })}</div>
                )}
              </div>
            ))}
          </div>
        </div>

        {related.length > 0 && (
          <div className="card">
            <h2 className="text-lg font-semibold text-white mb-4">{text.relatedHeading}</h2>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {related.map((relatedChord) => (
                <a
                  key={relatedChord.id}
                  href={getLocalizedPath(`/tools/chords/${instrumentSlug}/${relatedChord.slug}`, locale)}
                  className="p-2 text-center rounded-lg bg-tuner-card text-text-secondary hover:bg-tuner-faded transition-colors"
                >
                  <span className="block font-medium text-sm">{nameOf(relatedChord)}</span>
                </a>
              ))}
            </div>
          </div>
        )}

        <div className="mt-8 text-text-secondary text-sm">
          <h2 className="text-lg font-semibold text-white mb-4">{text.howToHeading}</h2>
          <ol className="list-decimal list-inside space-y-2">
            {text.howToSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
