import { useToneGenerator } from '@/hooks/useToneGenerator';
import { TonePlayer } from '@/components/tone-generator/TonePlayer';
import { WaveformSelector } from '@/components/tone-generator/WaveformSelector';
import { VolumeSlider } from '@/components/tone-generator/VolumeSlider';
import { StringToneButtons } from '@/components/tone-generator/StringToneButtons';
import { getFrequencyBySlug, referenceFrequencies } from '@/lib/data/frequencies';
import { instruments, getDefaultTuning } from '@/lib/data/instruments';
import { getLocalizedPath, type Locale } from '@/i18n/utils';

/** The page's own wording, built at build time from `tools.forkPages` and the `nav` labels. */
export interface FrequencyText {
  /** Breadcrumb link to `/tools/tuning-fork/`: `nav.tuningFork`. */
  hubLink: string;
  heading: string;
  intro: string;
  aboutHeading: string;
  /** What this pitch is: `tools.forkPages.pitchInfo.{id}`. */
  info: string;
  otherHeading: string;
  howToHeading: string;
  howToSteps: string[];
}

interface FrequencyPageIslandProps {
  frequencySlug: string;
  locale: Locale;
  decimalSeparator: string;
  text: FrequencyText;
  /** The other pitches' names by id, for the links to their pages: `tools.forkPages.pitchNames`. */
  pitchNames: Record<string, string>;
  /** The labels the tone components read: `tuningFork`. */
  messages: { tuningFork: Record<string, any> };
}

/** `/tools/tuning-fork/{frequency}/`: one reference pitch. */
export function FrequencyPageIsland({
  frequencySlug,
  locale,
  decimalSeparator,
  text,
  pitchNames,
  messages,
}: FrequencyPageIslandProps) {
  const referenceFreq = getFrequencyBySlug(frequencySlug);

  const selectedInstrument = instruments[0];
  const selectedTuning = getDefaultTuning(selectedInstrument);

  const { isPlaying, frequency, waveform, volume, toggle, setWaveform, setVolume, playFrequency } =
    useToneGenerator({
      frequency: referenceFreq?.frequency || 440,
    });

  if (!referenceFreq) {
    return <div className="container mx-auto px-4 py-8 text-center text-text-secondary">Not found</div>;
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-lg mx-auto">
        <nav className="mb-4 text-sm">
          <a href={getLocalizedPath('/tools/tuning-fork', locale)} className="text-text-secondary hover:text-white">
            {text.hubLink}
          </a>
          <span className="text-text-muted mx-2">/</span>
          <span className="text-white">{`${referenceFreq.frequency} Hz`}</span>
        </nav>

        <h1 className="text-2xl sm:text-3xl font-bold text-white text-center mb-2">{text.heading}</h1>
        <p className="text-text-secondary text-center mb-8">{text.intro}</p>

        <div className="flex justify-center mb-8">
          <TonePlayer isPlaying={isPlaying} frequency={frequency} onToggle={toggle} messages={messages} />
        </div>

        <div className="card mb-8 space-y-6">
          <WaveformSelector value={waveform} onChange={setWaveform} messages={messages} />
          <VolumeSlider value={volume} onChange={setVolume} messages={messages} />
        </div>

        <div className="card mb-8">
          <StringToneButtons
            strings={selectedTuning.strings}
            currentFrequency={frequency}
            isPlaying={isPlaying}
            onPlay={playFrequency}
            messages={messages}
            decimalSeparator={decimalSeparator}
          />
        </div>

        <div className="card mb-8">
          <h2 className="text-lg font-semibold text-white mb-4">{text.aboutHeading}</h2>
          <p className="text-text-secondary text-sm">{text.info}</p>
        </div>

        <div className="card">
          <h2 className="text-lg font-semibold text-white mb-4">{text.otherHeading}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {referenceFrequencies
              .filter((f) => f.frequency !== referenceFreq.frequency)
              .map((freq) => (
                <a
                  key={freq.id}
                  href={getLocalizedPath(`/tools/tuning-fork/${freq.slug}`, locale)}
                  className="p-3 text-center rounded-lg bg-tuner-card text-text-secondary hover:bg-tuner-faded transition-colors"
                >
                  <span className="block text-lg font-bold">{freq.frequency}</span>
                  <span className="block text-xs">{pitchNames[freq.id] ?? freq.name}</span>
                </a>
              ))}
          </div>
        </div>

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
