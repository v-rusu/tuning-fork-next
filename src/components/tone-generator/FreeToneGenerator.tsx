import { useEffect, useRef, useState } from 'react';
import type { Locale } from '@/i18n/utils';
import type { WaveformType } from '@/lib/tuner/tone-generator';
import { WaveformSelector } from '@/components/tone-generator/WaveformSelector';
import { VolumeSlider } from '@/components/tone-generator/VolumeSlider';
import { FreeToneEngine, webAudioSupported } from '@/components/tone-generator/FreeToneEngine';
import { writtenNote } from '@/lib/notes/naming';
import { formatFrequency, formatSignedCents, MINUS } from '@/lib/tones/format';
import { nearestNotePage } from '@/lib/tones/notePages';
import { nearestNote, wholeCents } from '@/lib/tones/pitch';
import {
  FREQUENCY_STEPS,
  frequencyFieldText,
  parseFrequency,
  SLIDER_STEPS,
  sliderFrequency,
  sliderPosition,
  stepFrequency,
} from '@/lib/tones/range';

/** Where the volume starts: a quarter of the highest gain. */
export const START_VOLUME = 0.25;

/** Labels of the frequency controls (the generator page only), filled in at build time. */
export interface FreeToneControlsText {
  /** Label of the text field. */
  field: string;
  /** Its submit button. */
  apply: string;
  /** Label of the slider. */
  slider: string;
  /** Accessible names of the step buttons, with `{step}` ("1 Hz"). */
  lower: string;
  higher: string;
  /** Label of the nearest-note readout, with the reference A named as the language names it: "Nearest note (La3 = 440 Hz)". */
  nearestNote: string;
  /** Cents with `{n}`, singular and plural, picked with `Intl.PluralRules`. */
  centsOne: string;
  centsOther: string;
  /** Shown when the typed text is not a frequency in range. */
  invalid: string;
  /**
   * The twelve pitch-class names of the language from C, with sharps
   * (`seo.noteNames`): `writtenNote` writes the readout's note with them, as
   * the note pages and the test-tone pages write it.
   */
  pitchClassNames: string[];
}

/** Exactly the strings the island shows: the page builds it from `toneGenerator.json`. */
export interface FreeToneText {
  /** Shown instead of playing where the browser has no Web Audio API. */
  noAudio: string;
  /** The frequency controls; without them the player stays on `initialFrequency` (a test-tone page). */
  controls?: FreeToneControlsText;
}

interface FreeToneGeneratorProps {
  locale: Locale;
  /** In Hz. The server render and the first client render both start here. */
  initialFrequency: number;
  text: FreeToneText;
  /** The labels the reused waveform and volume components and the play button read: `tuningFork`. */
  messages: { tuningFork: Record<string, any> };
  /**
   * The note pages that exist, by scientific name, with their path in the
   * page's language (`{ A4: '/es/notes/a4/' }`): the readout links a note
   * that has one. Only with `text.controls`.
   */
  notePages?: Record<string, string>;
}

const fillStep = (template: string, step: string) => template.replace('{step}', step);

/**
 * The tone generator (with `text.controls`) or the player of a test-tone page
 * (without). The state starts from props and constants only, so the server
 * render and the first client render are the same; nothing touches the audio
 * hardware before the play button is pressed.
 */
export function FreeToneGenerator({ locale, initialFrequency, text, messages, notePages = {} }: FreeToneGeneratorProps) {
  const controls = text.controls;
  const [frequency, setFrequency] = useState(initialFrequency);
  const [position, setPosition] = useState(() => sliderPosition(initialFrequency));
  const [fieldText, setFieldText] = useState(() => frequencyFieldText(initialFrequency, locale));
  const [invalid, setInvalid] = useState(false);
  const [waveform, setWaveform] = useState<WaveformType>('sine');
  const [volume, setVolume] = useState(START_VOLUME);
  const [playing, setPlaying] = useState(false);
  const [unsupported, setUnsupported] = useState(false);
  const engineRef = useRef<FreeToneEngine | null>(null);

  useEffect(() => () => engineRef.current?.dispose(), []);

  const apply = (next: number, fromSlider = false) => {
    setFrequency(next);
    engineRef.current?.setFrequency(next);
    if (!fromSlider) setPosition(sliderPosition(next));
    setFieldText(frequencyFieldText(next, locale));
    setInvalid(false);
  };

  const commitField = () => {
    const typed = parseFrequency(fieldText, locale);
    if (typed === null) setInvalid(true);
    else apply(typed);
  };

  const toggle = async () => {
    if (playing) {
      engineRef.current?.stop();
      setPlaying(false);
      return;
    }
    if (!webAudioSupported()) {
      setUnsupported(true);
      return;
    }
    engineRef.current ??= new FreeToneEngine({ frequency, waveform, volume });
    setPlaying(true);
    try {
      await engineRef.current.start();
    } catch {
      setPlaying(false);
      setUnsupported(true);
    }
  };

  const changeWaveform = (next: WaveformType) => {
    setWaveform(next);
    engineRef.current?.setWaveform(next);
  };

  const changeVolume = (next: number) => {
    setVolume(next);
    engineRef.current?.setVolume(next);
  };

  const playLabel: string = playing ? messages.tuningFork.stopTone : messages.tuningFork.playTone;
  const shownFrequency = formatFrequency(frequency, locale);

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-center gap-3">
        <p className="text-3xl sm:text-4xl font-bold text-white text-center">{shownFrequency}</p>
        <button
          type="button"
          onClick={toggle}
          aria-label={playLabel}
          className={`w-20 h-20 rounded-full flex items-center justify-center transition-all duration-300 ${
            playing ? 'bg-tuner-inTune text-black' : 'border-2 border-accent text-accent hover:bg-accent hover:text-black'
          }`}
        >
          {playing ? (
            <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <rect x="6" y="6" width="12" height="12" rx="2" />
            </svg>
          ) : (
            <svg className="w-8 h-8 ml-1" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M8 5v14l11-7z" />
            </svg>
          )}
        </button>
        <span className="text-sm text-text-secondary">{playLabel}</span>
        {unsupported && (
          <p role="alert" className="text-sm text-red-400 text-center">
            {text.noAudio}
          </p>
        )}
      </div>

      {controls && (
        <div className="card space-y-6">
          <FrequencyControls
            locale={locale}
            controls={controls}
            notePages={notePages}
            frequency={frequency}
            position={position}
            fieldText={fieldText}
            invalid={invalid}
            onFieldText={setFieldText}
            onCommitField={commitField}
            onSlide={(next) => {
              setPosition(next);
              apply(sliderFrequency(next), true);
            }}
            onStep={(step) => apply(stepFrequency(frequency, step))}
          />
        </div>
      )}

      <div className="card space-y-6">
        <WaveformSelector value={waveform} onChange={changeWaveform} messages={messages} />
        <VolumeSlider value={volume} onChange={changeVolume} messages={messages} />
      </div>
    </div>
  );
}

interface FrequencyControlsProps {
  locale: Locale;
  controls: FreeToneControlsText;
  notePages: Record<string, string>;
  frequency: number;
  position: number;
  fieldText: string;
  invalid: boolean;
  onFieldText: (text: string) => void;
  onCommitField: () => void;
  onSlide: (position: number) => void;
  onStep: (step: number) => void;
}

/** The typed frequency, the logarithmic slider, the step buttons and the nearest note. */
function FrequencyControls({
  locale,
  controls,
  notePages,
  frequency,
  position,
  fieldText,
  invalid,
  onFieldText,
  onCommitField,
  onSlide,
  onStep,
}: FrequencyControlsProps) {
  const note = nearestNote(frequency);
  const written = writtenNote(locale, controls.pitchClassNames, note.midi);
  const notePage = nearestNotePage(frequency, notePages);
  const cents = wholeCents(note.cents);
  const plural = new Intl.PluralRules(locale).select(Math.abs(cents)) === 'one' ? controls.centsOne : controls.centsOther;
  const centsLabel = plural.replace('{n}', formatSignedCents(cents));

  return (
    <>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onCommitField();
        }}
      >
        <label htmlFor="free-tone-frequency" className="block text-sm font-medium text-text-secondary mb-2">
          {controls.field}
        </label>
        <div className="flex gap-2">
          <input
            id="free-tone-frequency"
            type="text"
            inputMode="decimal"
            enterKeyHint="done"
            autoComplete="off"
            spellCheck={false}
            value={fieldText}
            aria-invalid={invalid}
            aria-describedby={invalid ? 'free-tone-frequency-error' : undefined}
            onChange={(event) => onFieldText(event.target.value)}
            onBlur={onCommitField}
            className="flex-1 w-full bg-tuner-background text-white rounded-lg px-4 py-3 border border-tuner-faded/50 focus:outline-none focus:ring-2 focus:ring-primary-500 min-h-touch"
          />
          <button
            type="submit"
            className="px-4 rounded-lg border-2 border-tuner-faded/50 bg-tuner-background text-text-primary hover:border-tuner-faded hover:text-white transition-colors font-medium min-h-touch"
          >
            {controls.apply}
          </button>
        </div>
        {invalid && (
          <p id="free-tone-frequency-error" role="alert" className="mt-2 text-sm text-red-400">
            {controls.invalid}
          </p>
        )}
      </form>

      <div>
        <label htmlFor="free-tone-slider" className="block text-sm font-medium text-text-secondary mb-2">
          {controls.slider}
        </label>
        <input
          id="free-tone-slider"
          type="range"
          min={0}
          max={SLIDER_STEPS}
          step={1}
          value={position}
          aria-valuetext={formatFrequency(frequency, locale)}
          onChange={(event) => onSlide(Number(event.target.value))}
          className="w-full h-2 bg-tuner-faded rounded-lg appearance-none cursor-pointer accent-primary-500"
        />
        <div className="grid grid-cols-4 gap-2 mt-4">
          {FREQUENCY_STEPS.map((step) => {
            const size = formatFrequency(Math.abs(step), locale);
            return (
              <button
                key={step}
                type="button"
                onClick={() => onStep(step)}
                aria-label={fillStep(step < 0 ? controls.lower : controls.higher, size)}
                className="min-h-touch rounded-lg border-2 border-tuner-faded/50 bg-tuner-background text-text-primary hover:border-tuner-faded hover:text-white transition-colors font-medium"
              >
                {`${step < 0 ? MINUS : '+'}${Math.abs(step)}`}
              </button>
            );
          })}
        </div>
      </div>

      <div className="text-center">
        <p className="text-sm text-text-secondary">{controls.nearestNote}</p>
        <p className="text-white">
          {notePage ? (
            <a href={notePage} className="text-2xl font-bold text-primary-500 hover:text-primary-400 underline underline-offset-2">
              {written.label}
            </a>
          ) : (
            <span className="text-2xl font-bold">{written.label}</span>
          )}{' '}
          <span className="text-text-secondary">{centsLabel}</span>
        </p>
      </div>
    </>
  );
}
