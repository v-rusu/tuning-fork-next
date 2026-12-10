import { useTuner } from '@/hooks/useTuner';
import { useStringTone } from '@/hooks/useStringTone';
import { TunerDisplay } from '@/components/tuner/TunerDisplay';
import { StringIndicator } from '@/components/tuner/StringIndicator';
import { MicrophoneButton } from '@/components/tuner/MicrophoneButton';
import {
  getInstrumentBySlug,
  getTuningBySlug,
} from '@/lib/data/instruments';
import { getLocalizedPath, type Locale } from '@/i18n/utils';

/** The page's own wording, built at build time from `tools.tunerPages`, `instruments` and `tuningDescriptions`. */
export interface TuningTunerText {
  /** Breadcrumb link to `/tools/tuner/` ("Chromatic tuner"). */
  hubLink: string;
  /** The instrument's name, the breadcrumb link to its tuner. */
  instrument: string;
  heading: string;
  /** What the tuning is: `tuningDescriptions.{instrument}.{tuning}`. */
  description: string;
  /** Heading of the card with each string's note and frequency. */
  tuningNotes: string;
  /** Label of each string in that card, with `{number}`: "String {number}". */
  stringN: string;
  otherTunings: string;
}

interface TuningTunerPageIslandProps {
  instrumentSlug: string;
  tuningSlug: string;
  locale: Locale;
  decimalSeparator: string;
  text: TuningTunerText;
  /** The labels the tuner components read: `tuner`, `tunings`. */
  messages: { tuner: Record<string, any>; tunings: Record<string, any> };
}

/**
 * `/tools/tuner/{instrument}/{tuning}/`. The note letters (string buttons, the
 * note card) stay letters with sharps in every language, as tuners show them;
 * the strings are numbered from string 1 (`index + 1`), as `instruments.ts` lists them.
 */
export function TuningTunerPageIsland({
  instrumentSlug,
  tuningSlug,
  locale,
  decimalSeparator,
  text,
  messages,
}: TuningTunerPageIslandProps) {
  const instrument = getInstrumentBySlug(instrumentSlug);
  const tuning = instrument ? getTuningBySlug(instrument, tuningSlug) : null;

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

  if (!instrument || !tuning) {
    return <div className="container mx-auto px-4 py-8 text-center text-text-secondary">Not found</div>;
  }

  const tuningName = messages.tunings?.[tuning.id] || tuning.name;

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-lg mx-auto">
        <nav className="mb-4 text-sm">
          <a href={getLocalizedPath('/tools/tuner', locale)} className="text-text-secondary hover:text-white">
            {text.hubLink}
          </a>
          <span className="text-text-muted mx-2">/</span>
          <a href={getLocalizedPath(`/tools/tuner/${instrument.slug}`, locale)} className="text-text-secondary hover:text-white">
            {text.instrument}
          </a>
          <span className="text-text-muted mx-2">/</span>
          <span className="text-white">{tuningName}</span>
        </nav>

        <h1 className="text-2xl sm:text-3xl font-bold text-white text-center mb-2">{text.heading}</h1>

        <p className="text-text-secondary text-center mb-8">{text.description}</p>

        <div className="mb-8">
          <TunerDisplay pitch={pitch} isListening={isListening} messages={messages} />
        </div>

        <div className="mb-8">
          <StringIndicator
            strings={tuning.strings}
            activeNote={pitch?.note}
            activeOctave={pitch?.octave}
            soundingFrequency={stringTone.soundingFrequency}
            onStringSelect={stringTone.play}
            decimalSeparator={decimalSeparator}
            messages={messages}
          />
        </div>

        <div className="card mb-8">
          <h2 className="text-lg font-semibold text-white mb-4">{text.tuningNotes}</h2>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-4">
            {tuning.strings.map((string, index) => (
              <div key={index} className="text-center">
                <div className="text-xs text-text-secondary mb-1">
                  {text.stringN.replace('{number}', String(index + 1))}
                </div>
                <div className="text-xl font-bold text-white">
                  {string.note}
                  <span className="text-sm text-text-secondary">{string.octave}</span>
                </div>
                <div className="text-xs text-text-muted">
                  {`${string.frequency.toFixed(1).replace('.', decimalSeparator)} Hz`}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-center mb-8">
          <MicrophoneButton
            isListening={isListening}
            hasPermission={hasPermission}
            error={error}
            onStart={startListening}
            onStop={stopListening}
            messages={messages}
          />
        </div>

        <div className="card">
          <h2 className="text-lg font-semibold text-white mb-4">{text.otherTunings}</h2>
          <div className="flex flex-wrap gap-2">
            {instrument.tunings
              .filter((tt) => tt.id !== tuning.id)
              .map((otherTuning) => (
                <a
                  key={otherTuning.id}
                  href={getLocalizedPath(`/tools/tuner/${instrument.slug}/${otherTuning.slug}`, locale)}
                  className="text-sm px-3 py-1 rounded-full bg-tuner-card text-text-secondary hover:bg-tuner-faded"
                >
                  {messages.tunings?.[otherTuning.id] || otherTuning.name}
                </a>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}
