import type { StringDefinition } from '@/lib/data/instruments';
import { playStringLabel } from '@/lib/tuner/string-tone';

interface StringIndicatorProps {
  strings: StringDefinition[];
  /** The note the tuner shows: its string lights up. */
  activeNote?: string;
  activeOctave?: number;
  /** The frequency of the string whose note the page plays (`useStringTone`), or null. */
  soundingFrequency?: number | null;
  /** A press on a string's button: `useStringTone().play`. */
  onStringSelect?: (string: StringDefinition) => void;
  /** Decimal sign of the frequencies in the labels ("329.6 Hz", "329,6 Hz"): `tools.decimalSeparator`. */
  decimalSeparator?: string;
  /** The `tuner` labels: `playString` names each button ("Play E2 (82.4 Hz)"). */
  messages: { tuner: Record<string, any> };
}

/**
 * One button per string of the tuning. The string the tuner hears lights up
 * (`string-button-active`, or a lighter state for the same note in another
 * octave); a press plays the string's note, and the button whose note sounds
 * has a state of its own (`string-button-sounding`, `aria-pressed`).
 */
export function StringIndicator({
  strings,
  activeNote,
  activeOctave,
  soundingFrequency = null,
  onStringSelect,
  decimalSeparator = '.',
  messages,
}: StringIndicatorProps) {
  const isStringActive = (string: StringDefinition) => {
    if (!activeNote || activeOctave === undefined) return false;
    return string.note === activeNote && string.octave === activeOctave;
  };

  const isStringClose = (string: StringDefinition) => {
    if (!activeNote) return false;
    // Check if the note matches (ignoring octave)
    return string.note === activeNote;
  };

  return (
    <div className="flex items-center justify-center gap-2 sm:gap-3">
      {strings.map((string, index) => {
        const sounding = soundingFrequency !== null && string.frequency === soundingFrequency;
        const active = isStringActive(string);
        const close = isStringClose(string);
        const label = playStringLabel(messages.tuner.playString, string, decimalSeparator);

        return (
          <button
            key={`${string.note}-${string.octave}-${index}`}
            onClick={() => onStringSelect?.(string)}
            className={`string-button ${
              sounding
                ? 'string-button-sounding'
                : active
                ? 'string-button-active'
                : close
                ? 'border-primary-500/50 text-primary-400'
                : 'string-button-inactive'
            }`}
            aria-pressed={sounding}
            aria-label={label}
            title={label}
          >
            <span className="text-sm font-bold">{string.note}</span>
            <span className="text-xs">{string.octave}</span>
          </button>
        );
      })}
    </div>
  );
}
