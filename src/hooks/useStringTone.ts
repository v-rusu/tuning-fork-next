import { useCallback, useEffect, useRef, useState } from 'react';
import type { StringDefinition } from '@/lib/data/instruments';
import { ToneGenerator } from '@/lib/tuner/tone-generator';
import { SILENT, STRING_TONE_WAVEFORM, StringTone, type StringToneView } from '@/lib/tuner/string-tone';

/**
 * The string buttons of the four tuner islands (the home page, the tuner hub,
 * the instrument and the tuning pages): `play` is the buttons' `onStringSelect`
 * and plays that string's note for two seconds; `StringTone`
 * (src/lib/tuner/string-tone.ts) decides what sounds and what is shown.
 *
 * - `soundingFrequency`: the string whose note sounds, for its button's state.
 * - `held`: the island shows no pitch while it is true, from a press until the
 *   note has stopped and a little longer, because the microphone hears the
 *   page's own note.
 *
 * The state starts as SILENT, so the server render and the first client
 * render are the same. The generator is made on the first press and creates
 * its AudioContext in `start()`; nothing here asks for the microphone. On
 * unmount the timers are cancelled, no update follows, and the tone stops.
 */
export function useStringTone() {
  const [view, setView] = useState<StringToneView>(SILENT);
  const playerRef = useRef<{ generator: ToneGenerator; tone: StringTone } | null>(null);

  useEffect(
    () => () => {
      const current = playerRef.current;
      playerRef.current = null;
      if (current) {
        current.tone.dispose();
        current.generator.dispose();
      }
    },
    []
  );

  const play = useCallback((string: StringDefinition) => {
    if (!playerRef.current) {
      const generator = new ToneGenerator({ waveform: STRING_TONE_WAVEFORM });
      const tone = new StringTone(generator, setView, (error) => console.error('Failed to play the string:', error));
      playerRef.current = { generator, tone };
    }
    void playerRef.current.tone.play(string.frequency);
  }, []);

  return { soundingFrequency: view.sounding, held: view.held, play };
}
