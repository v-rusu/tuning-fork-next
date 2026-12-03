import { useState } from 'react';
import { useToneGenerator } from '@/hooks/useToneGenerator';
import { TonePlayer } from '@/components/tone-generator/TonePlayer';
import { FrequencySelector } from '@/components/tone-generator/FrequencySelector';
import { WaveformSelector } from '@/components/tone-generator/WaveformSelector';
import { VolumeSlider } from '@/components/tone-generator/VolumeSlider';
import { StringToneButtons } from '@/components/tone-generator/StringToneButtons';
import {
  featuredFrequencies,
  getDefaultFrequency,
  type ReferenceFrequency,
} from '@/lib/data/frequencies';
import { instruments, getDefaultTuning } from '@/lib/data/instruments';
import { getLocalizedPath, type Locale } from '@/i18n/utils';

/** A reference pitch in the page's language: `tools.forkPages.pitchNames` and `.pitchInfo`. */
export interface PitchText {
  name: string;
  info: string;
}

/** A link to a pitch page, worded at build time: `name` from `tools.forkPages.pitchNames`. */
export interface PitchLinkText {
  slug: string;
  frequency: number;
  name: string;
  /** How far it is from 440 Hz (`tools.forkPages.centsBelow` or `.centsAbove`); none for 440 itself. */
  offset?: string;
}

interface TuningForkPageIslandProps {
  locale: Locale;
  decimalSeparator: string;
  /** The `<h1>`, the line under it and the heading of the full list, built at build time from `tools.forkPages`. */
  text: { heading: string; intro: string; listHeading: string };
  /** The featured pitches by id: the select switches between them on the page. */
  pitches: Record<string, PitchText>;
  /** Every reference pitch, lowest first, each linking to its page. */
  list: PitchLinkText[];
  /** The labels the tone components read: `tuningFork`. */
  messages: { tuningFork: Record<string, any> };
}

/** The quick links under the fork: the featured pitches, lowest first. */
const quickLinks = [...featuredFrequencies].sort((a, b) => a.frequency - b.frequency);

/**
 * `/tools/tuning-fork/`: the tuning fork with the featured pitches to choose
 * from, then the list of every pitch page.
 */
export function TuningForkPageIsland({ locale, decimalSeparator, text, pitches, list, messages }: TuningForkPageIslandProps) {
  const [selectedFrequency, setSelectedFrequency] = useState<ReferenceFrequency>(getDefaultFrequency);
  const [selectedInstrument] = useState(instruments[0]);
  const selectedTuning = getDefaultTuning(selectedInstrument);

  const {
    isPlaying,
    frequency,
    waveform,
    volume,
    toggle,
    setFrequency,
    setWaveform,
    setVolume,
    playFrequency,
  } = useToneGenerator({ frequency: 440 });

  const handleFrequencyChange = (freq: ReferenceFrequency) => {
    setSelectedFrequency(freq);
    setFrequency(freq.frequency);
  };

  const pitchNames = Object.fromEntries(Object.entries(pitches).map(([id, pitch]) => [id, pitch.name]));
  const selectedPitch = pitches[selectedFrequency.id];

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-lg mx-auto">
        <h1 className="text-2xl sm:text-3xl font-bold text-white text-center mb-2">{text.heading}</h1>
        <p className="text-text-secondary text-center mb-8">{text.intro}</p>

        <div className="flex justify-center mb-8">
          <TonePlayer isPlaying={isPlaying} frequency={frequency} onToggle={toggle} messages={messages} />
        </div>

        <div className="card mb-8 space-y-6">
          <FrequencySelector
            value={selectedFrequency.frequency}
            onChange={handleFrequencyChange}
            messages={messages}
            pitchNames={pitchNames}
          />
          <WaveformSelector value={waveform} onChange={setWaveform} messages={messages} />
          <VolumeSlider value={volume} onChange={setVolume} messages={messages} />
        </div>

        <div className="card mb-8">
          <h2 className="text-lg font-semibold text-white mb-2">{selectedPitch?.name ?? selectedFrequency.name}</h2>
          <p className="text-text-secondary text-sm">{selectedPitch?.info}</p>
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

        <div className="grid grid-cols-5 gap-2">
          {quickLinks.map((freq) => (
            <a
              key={freq.id}
              href={getLocalizedPath(`/tools/tuning-fork/${freq.slug}`, locale)}
              className={`p-3 text-center rounded-lg transition-colors ${
                freq.frequency === selectedFrequency.frequency
                  ? 'bg-primary-500 text-white'
                  : 'bg-tuner-card text-text-secondary hover:bg-tuner-faded'
              }`}
            >
              <span className="block text-lg font-bold">{freq.frequency}</span>
              <span className="block text-xs">Hz</span>
            </a>
          ))}
        </div>

        <section className="card mt-8" aria-labelledby="all-pitches">
          <h2 id="all-pitches" className="text-lg font-semibold text-white mb-2">{text.listHeading}</h2>
          <ul>
            {list.map((pitch) => (
              <li key={pitch.slug} className="border-t border-tuner-faded/30">
                <a
                  href={getLocalizedPath(`/tools/tuning-fork/${pitch.slug}`, locale)}
                  className="group flex items-center justify-between gap-4 py-3 min-h-touch"
                >
                  <span>
                    <span className="block font-bold text-white group-hover:text-primary-500 transition-colors">{`${pitch.frequency} Hz`}</span>
                    <span className="block text-sm text-text-secondary">{pitch.name}</span>
                  </span>
                  {pitch.offset && <span className="text-xs text-text-secondary whitespace-nowrap">{pitch.offset}</span>}
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
