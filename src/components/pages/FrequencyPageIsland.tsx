import { useToneGenerator } from '@/hooks/useToneGenerator';
import { TonePlayer } from '@/components/tone-generator/TonePlayer';
import { WaveformSelector } from '@/components/tone-generator/WaveformSelector';
import { VolumeSlider } from '@/components/tone-generator/VolumeSlider';
import { StringToneButtons } from '@/components/tone-generator/StringToneButtons';
import { instruments, getDefaultTuning } from '@/lib/data/instruments';
import { getLocalizedPath, type Locale } from '@/i18n/utils';

/** The island's own wording, built at build time from `tools.forkPages` and the `nav` labels. */
export interface FrequencyText {
  /** Breadcrumb link to `/tools/tuning-fork/`: `nav.tuningFork`. */
  hubLink: string;
  heading: string;
  intro: string;
}

interface FrequencyPageIslandProps {
  /** The pitch in hertz. */
  frequency: number;
  locale: Locale;
  decimalSeparator: string;
  text: FrequencyText;
  /** The labels the tone components read: `tuningFork`. */
  messages: { tuningFork: Record<string, any> };
}

/**
 * `/tools/tuning-fork/{frequency}/`: the player for one reference pitch. The
 * page template renders the text below it (what the pitch is, its sources,
 * the neighbouring pitches and how to tune), which needs no JavaScript.
 */
export function FrequencyPageIsland({ frequency: pitch, locale, decimalSeparator, text, messages }: FrequencyPageIslandProps) {
  const selectedInstrument = instruments[0];
  const selectedTuning = getDefaultTuning(selectedInstrument);

  const { isPlaying, frequency, waveform, volume, toggle, setWaveform, setVolume, playFrequency } =
    useToneGenerator({ frequency: pitch });

  return (
    <div className="container mx-auto px-4 pt-8">
      <div className="max-w-lg mx-auto">
        <nav className="mb-4 text-sm">
          <a href={getLocalizedPath('/tools/tuning-fork', locale)} className="text-text-secondary hover:text-white">
            {text.hubLink}
          </a>
          <span className="text-text-muted mx-2">/</span>
          <span className="text-white">{`${pitch} Hz`}</span>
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
      </div>
    </div>
  );
}
