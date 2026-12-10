import { useState, useCallback, Fragment } from 'react';
import { useTuner } from '@/hooks/useTuner';
import { useStringTone } from '@/hooks/useStringTone';
import { TunerDisplay } from '@/components/tuner/TunerDisplay';
import { StringIndicator } from '@/components/tuner/StringIndicator';
import { TuningSelector } from '@/components/tuner/TuningSelector';
import { MicrophoneButton } from '@/components/tuner/MicrophoneButton';
import {
  getInstrumentBySlug,
  getDefaultTuning,
  type Tuning,
} from '@/lib/data/instruments';
import { getLocalizedPath, type Locale } from '@/i18n/utils';

/** The page's own wording, built at build time from `tools.tunerPages` and the `instruments` namespace. */
export interface InstrumentTunerText {
  /** Breadcrumb link to `/tools/tuner/` ("Chromatic tuner"). */
  hubLink: string;
  /** The instrument's name, last in the breadcrumb. */
  instrument: string;
  heading: string;
  howToHeading: string;
  howToText: string;
  /** Introduces the list of tuning links ("All guitar tunings:"). */
  allTunings: string;
}

interface InstrumentTunerPageIslandProps {
  instrumentSlug: string;
  locale: Locale;
  decimalSeparator: string;
  text: InstrumentTunerText;
  /** The labels the tuner components read: `tuner`, `tunings`. */
  messages: { tuner: Record<string, any>; tunings: Record<string, any> };
}

/** `/tools/tuner/{instrument}/`: the tuner set to one instrument, opening in its first tuning. */
export function InstrumentTunerPageIsland({
  instrumentSlug,
  locale,
  decimalSeparator,
  text,
  messages,
}: InstrumentTunerPageIslandProps) {
  const instrument = getInstrumentBySlug(instrumentSlug);

  // Initialised synchronously (not in an effect) so the server render already
  // shows the default tuning, and the first client render matches it.
  const [selectedTuning, setSelectedTuning] = useState<Tuning | null>(
    instrument ? getDefaultTuning(instrument) : null
  );

  const {
    isListening,
    hasPermission,
    error,
    currentPitch,
    startListening,
    stopListening,
  } = useTuner();

  // While the page's own note sounds, and a little after, the microphone hears it: no pitch is shown.
  const stringTone = useStringTone();
  const pitch = stringTone.held ? null : currentPitch;

  const handleTuningChange = useCallback((tuning: Tuning) => {
    setSelectedTuning(tuning);
  }, []);

  if (!instrument || !selectedTuning) {
    return <div className="container mx-auto px-4 py-8 text-center text-text-secondary">Not found</div>;
  }

  const tuningName = (tuning: Tuning) => messages.tunings?.[tuning.id] || tuning.name;

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-lg mx-auto">
        <nav className="mb-4 text-sm">
          <a href={getLocalizedPath('/tools/tuner', locale)} className="text-text-secondary hover:text-white">
            {text.hubLink}
          </a>
          <span className="text-text-muted mx-2">/</span>
          <span className="text-white">{text.instrument}</span>
        </nav>

        <h1 className="text-2xl sm:text-3xl font-bold text-white text-center mb-8">{text.heading}</h1>

        <div className="mb-8">
          <TunerDisplay pitch={pitch} isListening={isListening} messages={messages} />
        </div>

        <div className="mb-8">
          <StringIndicator
            strings={selectedTuning.strings}
            activeNote={pitch?.note}
            activeOctave={pitch?.octave}
            soundingFrequency={stringTone.soundingFrequency}
            onStringSelect={stringTone.play}
            decimalSeparator={decimalSeparator}
            messages={messages}
          />
        </div>

        <div className="card mb-8">
          <TuningSelector
            tunings={instrument.tunings}
            value={selectedTuning.id}
            onChange={handleTuningChange}
            messages={messages}
          />

          {instrument.tunings.length > 1 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {instrument.tunings.slice(0, 5).map((tuning) => (
                <a
                  key={tuning.id}
                  href={getLocalizedPath(`/tools/tuner/${instrument.slug}/${tuning.slug}`, locale)}
                  className={`text-xs px-3 py-1 rounded-full ${
                    tuning.id === selectedTuning.id
                      ? 'bg-primary-500 text-white'
                      : 'bg-tuner-card text-text-secondary hover:bg-tuner-faded'
                  }`}
                >
                  {tuningName(tuning)}
                </a>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-center">
          <MicrophoneButton
            isListening={isListening}
            hasPermission={hasPermission}
            error={error}
            onStart={startListening}
            onStop={stopListening}
            messages={messages}
          />
        </div>

        <div className="mt-12 text-text-secondary text-sm">
          <h2 className="text-lg font-semibold text-white mb-4">{text.howToHeading}</h2>
          <p className="mb-4">{text.howToText}</p>
          <p>
            {text.allTunings}{' '}
            {instrument.tunings.map((tuning, index) => (
              <Fragment key={tuning.id}>
                {index > 0 && ', '}
                <a
                  href={getLocalizedPath(`/tools/tuner/${instrument.slug}/${tuning.slug}`, locale)}
                  className="underline hover:text-white"
                >
                  {tuningName(tuning)}
                </a>
              </Fragment>
            ))}
          </p>
        </div>
      </div>
    </div>
  );
}
