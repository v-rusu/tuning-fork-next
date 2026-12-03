import { useState, useMemo } from 'react';
import { ChordGrid } from '@/components/chords/ChordGrid';
import { ChordSearch } from '@/components/chords/ChordSearch';
import { chordSymbol } from '@/components/chords/ChordDiagram';
import {
  getChordsByInstrument,
  filterChords,
  guitarChords,
  rootNotes,
  chordQualities,
  type Chord,
  type InstrumentChords,
  type RootNote,
  type ChordQuality,
} from '@/lib/data/chords';
import { getLocalizedPath, type Locale } from '@/i18n/utils';

const instrumentConfig: Record<string, { id: InstrumentChords; stringCount: number }> = {
  guitar: { id: 'guitar', stringCount: 6 },
  ukulele: { id: 'ukulele', stringCount: 4 },
};

/** The page's own wording, built at build time from `chords.page`, `instruments` and `nav`. */
export interface InstrumentChordsText {
  /** Breadcrumb link to `/tools/chords/`: `nav.chords`. */
  chordsLink: string;
  instrument: string;
  heading: string;
  intro: string;
  tipsHeading: string;
  chartHelp: string;
  tip: string;
}

interface InstrumentChordsPageIslandProps {
  instrumentSlug: string;
  locale: Locale;
  text: InstrumentChordsText;
  /** Every chord's name in the page's language, by slug (`chordName` in `meta.ts`). */
  names: Record<string, string>;
  /** The roots' names in the page's language (`seo.noteNames`): filter options and chord symbols. */
  rootNames: Partial<Record<RootNote, string>>;
  /** `chords.search`, `chords.qualities`, `chords.diagramLabel`. */
  messages: {
    chords: { search: Record<string, string>; qualities: Record<string, string>; diagramLabel: string };
  };
}

/** `/tools/chords/{instrument}/`: every chart of the instrument, with search and filters. */
export function InstrumentChordsPageIsland({
  instrumentSlug,
  locale,
  text,
  names,
  rootNames,
  messages,
}: InstrumentChordsPageIslandProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRoot, setSelectedRoot] = useState<RootNote | ''>('');
  const [selectedQuality, setSelectedQuality] = useState<ChordQuality | ''>('');

  const config = instrumentConfig[instrumentSlug];

  const allChords = useMemo(() => {
    if (!config) return guitarChords;
    return getChordsByInstrument(config.id);
  }, [config]);

  const nameOf = (chord: Chord) => names[chord.slug] ?? chord.name;
  const symbolOf = (chord: Chord) => chordSymbol(chord, rootNames[chord.root] ?? chord.root);
  const ariaLabelOf = (chord: Chord) => messages.chords.diagramLabel.replace('{chord}', nameOf(chord));

  // Offer only the roots and chord types that have charts.
  const rootOptions = rootNotes
    .filter((root) => allChords.some((chord) => chord.root === root))
    .map((root) => ({ value: root, label: rootNames[root] ?? root }));
  const qualityOptions = chordQualities
    .filter((quality) => allChords.some((chord) => chord.quality === quality.value))
    .map((quality) => ({ value: quality.value, label: messages.chords.qualities[quality.value] ?? quality.label }));

  const filteredChords = useMemo(() => {
    let chords = allChords;
    if (selectedRoot || selectedQuality) {
      chords = filterChords(chords, selectedRoot || undefined, selectedQuality || undefined);
    }
    const query = searchQuery.toLowerCase().trim();
    if (query) {
      // The name and symbol in the page's language, the English name and symbol, and the note letters.
      chords = chords.filter((chord) =>
        [nameOf(chord), symbolOf(chord), chord.name, chordSymbol(chord, chord.root), ...chord.notes].some((term) =>
          term.toLowerCase().includes(query)
        )
      );
    }
    return chords;
  }, [allChords, searchQuery, selectedRoot, selectedQuality, names, rootNames]);

  if (!config) {
    return <div className="container mx-auto px-4 py-8 text-center text-text-secondary">Not found</div>;
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-6xl mx-auto">
        <nav className="mb-4 text-sm">
          <a href={getLocalizedPath('/tools/chords', locale)} className="text-text-secondary hover:text-white">
            {text.chordsLink}
          </a>
          <span className="text-text-muted mx-2">/</span>
          <span className="text-white">{text.instrument}</span>
        </nav>

        <h1 className="text-2xl sm:text-3xl font-bold text-white text-center mb-2">{text.heading}</h1>
        <p className="text-text-secondary text-center mb-8">{text.intro}</p>

        <ChordSearch
          searchQuery={searchQuery}
          selectedRoot={selectedRoot}
          selectedQuality={selectedQuality}
          onSearchChange={setSearchQuery}
          onRootChange={setSelectedRoot}
          onQualityChange={setSelectedQuality}
          rootOptions={rootOptions}
          qualityOptions={qualityOptions}
          messages={messages}
        />

        <ChordGrid
          chords={filteredChords}
          instrumentSlug={instrumentSlug}
          stringCount={config.stringCount}
          basePath="/tools/chords"
          locale={locale}
          symbolOf={symbolOf}
          ariaLabelOf={ariaLabelOf}
          noResults={messages.chords.search.noResults}
        />

        <div className="mt-12 text-text-secondary text-sm">
          <h2 className="text-lg font-semibold text-white mb-4">{text.tipsHeading}</h2>
          <p className="mb-4">{text.chartHelp}</p>
          <p>{text.tip}</p>
        </div>
      </div>
    </div>
  );
}
