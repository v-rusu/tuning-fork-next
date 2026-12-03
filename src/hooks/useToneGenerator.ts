import { useState, useCallback, useRef, useEffect } from 'react';
import {
  ToneControls,
  ToneGenerator,
  type ToneView,
  type WaveformType,
  type ToneGeneratorOptions,
} from '@/lib/tuner/tone-generator';

interface UseToneGeneratorState {
  isPlaying: boolean;
  frequency: number;
  waveform: WaveformType;
  volume: number;
}

/**
 * The tone player of the tuning fork's islands (the home page, the hub, the
 * pitch pages) and of the note pages' button. `ToneControls` decides which
 * tone sounds and what the player shows (`isPlaying`, and `frequency`: the
 * player's own pitch, or a string's while it sounds); the hook drives it from
 * the buttons and keeps its view in React state. The state starts from the
 * options, not playing, so the server render and the first client render are
 * the same. The generator is made on the first press or change, and nothing
 * touches the audio hardware before a tone is asked for: `ToneGenerator`
 * creates its AudioContext in `start()`.
 */
export function useToneGenerator(initialOptions: ToneGeneratorOptions = {}) {
  const [state, setState] = useState<UseToneGeneratorState>({
    isPlaying: false,
    frequency: initialOptions.frequency ?? 440,
    waveform: initialOptions.waveform ?? 'sine',
    volume: initialOptions.volume ?? 0.5,
  });

  // Store initial options in a ref to avoid dependency issues
  const initialOptionsRef = useRef(initialOptions);

  const playerRef = useRef<{ generator: ToneGenerator; controls: ToneControls } | null>(null);

  /** The generator and its controls, made on first use. Every change goes through them, so they start from the initial options. */
  const player = useCallback(() => {
    if (!playerRef.current) {
      const options = initialOptionsRef.current;
      const generator = new ToneGenerator(options);
      const show = (view: ToneView) =>
        setState((prev) =>
          prev.isPlaying === view.isPlaying && prev.frequency === view.frequency ? prev : { ...prev, ...view }
        );
      const controls = new ToneControls(generator, options.frequency ?? 440, show, (error) =>
        console.error('Failed to start tone generator:', error)
      );
      playerRef.current = { generator, controls };
    }
    return playerRef.current;
  }, []);

  // On unmount: the string timer is cancelled, no update follows, and the tone stops.
  useEffect(
    () => () => {
      const current = playerRef.current;
      playerRef.current = null;
      if (current) {
        current.controls.dispose();
        current.generator.dispose();
      }
    },
    []
  );

  const start = useCallback(() => player().controls.play(), [player]);

  const stop = useCallback(() => {
    playerRef.current?.controls.stop();
  }, []);

  /** The Play/Stop button: it stops whatever sounds, a string included. */
  const toggle = useCallback(() => player().controls.toggle(), [player]);

  /** The fork's pitch (the pitch select). */
  const setFrequency = useCallback((frequency: number) => player().controls.setPitch(frequency), [player]);

  const setWaveform = useCallback(
    (waveform: WaveformType) => {
      setState((prev) => ({ ...prev, waveform }));
      player().generator.setWaveform(waveform);
    },
    [player]
  );

  const setVolume = useCallback(
    (volume: number) => {
      const clampedVolume = Math.max(0, Math.min(1, volume));
      setState((prev) => ({ ...prev, volume: clampedVolume }));
      player().generator.setVolume(clampedVolume);
    },
    [player]
  );

  /**
   * A string button: two seconds of the string when nothing sounded, else the
   * tone moves to it (`ToneControls.playString` says which).
   */
  const playFrequency = useCallback(
    (frequency: number, duration?: number) => player().controls.playString(frequency, duration),
    [player]
  );

  return {
    ...state,
    start,
    stop,
    toggle,
    setFrequency,
    setWaveform,
    setVolume,
    playFrequency,
  };
}
