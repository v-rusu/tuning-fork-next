import { useToneGenerator } from '@/hooks/useToneGenerator';
import { TonePlayer } from '@/components/tone-generator/TonePlayer';
import { VolumeSlider } from '@/components/tone-generator/VolumeSlider';
import { featuredFrequencies, getDefaultFrequency } from '@/lib/data/frequencies';

/** The featured reference pitches of `frequencies.ts`, lowest first. */
const pitches = [...featuredFrequencies].sort((a, b) => a.frequency - b.frequency);

interface HomeTuningForkProps {
  messages: {
    tuningFork: Record<string, any>;
    home: { fork: { pitchLabel: string } };
  };
}

/**
 * The tuning fork of the home page: play and stop, the featured reference
 * pitches and the volume. The state starts from constants (A440, not playing), so the
 * server render and the first client render are the same. Nothing touches the
 * audio hardware before the play button is clicked: `ToneGenerator` creates
 * its AudioContext in `start()`.
 */
export function HomeTuningFork({ messages }: HomeTuningForkProps) {
  const { isPlaying, frequency, volume, toggle, setFrequency, setVolume } = useToneGenerator({
    frequency: getDefaultFrequency().frequency,
  });

  return (
    <div className="space-y-6">
      <TonePlayer isPlaying={isPlaying} frequency={frequency} onToggle={toggle} messages={messages} />

      <div role="group" aria-labelledby="home-fork-pitch">
        <p id="home-fork-pitch" className="text-sm font-medium text-text-secondary mb-2">
          {messages.home.fork.pitchLabel}
        </p>
        <div className="grid grid-cols-5 gap-2">
          {pitches.map((pitch) => {
            const selected = pitch.frequency === frequency;
            return (
              <button
                key={pitch.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setFrequency(pitch.frequency)}
                className={`flex flex-col items-center justify-center min-h-touch py-2 rounded-lg border-2 transition-colors ${
                  selected
                    ? 'bg-primary-500/20 border-primary-500 text-primary-400'
                    : 'bg-tuner-card border-tuner-faded/50 text-text-secondary hover:border-tuner-faded hover:text-white'
                }`}
              >
                <span className="text-lg font-bold leading-tight">{pitch.frequency}</span>{' '}
                <span className="text-xs">Hz</span>
              </button>
            );
          })}
        </div>
      </div>

      <VolumeSlider value={volume} onChange={setVolume} messages={messages} />
    </div>
  );
}
