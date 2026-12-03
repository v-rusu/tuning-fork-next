import { useToneGenerator } from '@/hooks/useToneGenerator';

/** The button's two labels, filled in at build time from the `notes` namespace (`player.*`). */
export interface NotePlayerText {
  /** "Play A4" */
  play: string;
  /** "Stop" */
  stop: string;
}

interface NotePlayerProps {
  /** The note's frequency in hertz at A4 = 440 Hz. */
  frequency: number;
  text: NotePlayerText;
}

/**
 * Plays one note until it is pressed again. The tone hook creates its audio
 * context only in `start()`, on the press, so nothing sounds before a tap. A
 * triangle wave: the fundamental is the note, and its few overtones make low
 * notes audible on small speakers, where a sine at 82 Hz is hardly heard.
 */
export function NotePlayer({ frequency, text }: NotePlayerProps) {
  const { isPlaying, toggle } = useToneGenerator({ frequency, waveform: 'triangle' });

  return (
    <button
      type="button"
      onClick={toggle}
      className={`inline-flex items-center justify-center gap-2 px-6 py-3 min-h-touch rounded-full border-2 font-semibold transition-colors ${
        isPlaying ? 'bg-primary-500 border-primary-500 text-black' : 'border-accent text-accent hover:bg-accent hover:text-black'
      }`}
    >
      <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        {isPlaying ? <rect x="6" y="6" width="12" height="12" rx="2" /> : <path d="M8 5v14l11-7z" />}
      </svg>
      <span>{isPlaying ? text.stop : text.play}</span>
    </button>
  );
}
