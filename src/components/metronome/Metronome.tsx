import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useMetronome, type MetronomeFrame, type SoundChoice } from '@/hooks/useMetronome';
import { MAX_BPM, MIN_BPM, tempoName } from '@/lib/metronome/scale';
import { MAX_BEATS_PER_BAR, MIN_BEATS_PER_BAR } from '@/lib/metronome/bar';
import { Pendulum, type PendulumHandle } from './Pendulum';

/** Every string the island shows, filled in at build time from the `metronome` namespace (`island.*`). */
export interface MetronomeText {
  start: string;
  stop: string;
  /** Unit of the tempo, under the number: the number field's label. */
  bpm: string;
  /** Accessible names of the minus and plus buttons. */
  slower: string;
  faster: string;
  /** Accessible name of the weight on the arm (a slider). */
  weight: string;
  /** Spoken value of the weight; `{bpm}` is replaced by the tempo. */
  weightValue: string;
  tapTempo: string;
  beatsPerBar: string;
  bell: string;
  sound: string;
  wood: string;
  beep: string;
  off: string;
  volume: string;
  swing: string;
  /** Shown if the browser has no Web Audio. */
  noAudio: string;
}

const BEAT_COUNTS = Array.from({ length: MAX_BEATS_PER_BAR - MIN_BEATS_PER_BAR + 1 }, (_, i) => MIN_BEATS_PER_BAR + i);
const SOUNDS: SoundChoice[] = ['wood', 'beep', 'off'];

/** A button that acts once on press and repeats while held; Enter and Space act once. */
function RepeatButton({ label, onStep, children }: { label: string; onStep: () => void; children: ReactNode }) {
  const timers = useRef<{ delay?: ReturnType<typeof setTimeout>; repeat?: ReturnType<typeof setInterval> }>({});
  const stepRef = useRef(onStep);
  stepRef.current = onStep;
  const stop = useCallback(() => {
    clearTimeout(timers.current.delay);
    clearInterval(timers.current.repeat);
    timers.current = {};
  }, []);
  useEffect(() => stop, [stop]);
  return (
    <button
      type="button"
      aria-label={label}
      className="flex h-14 w-14 shrink-0 touch-manipulation select-none items-center justify-center rounded-full border border-tuner-faded bg-tuner-card text-3xl font-medium text-text-primary transition-colors hover:border-primary-500 active:bg-tuner-faded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
      onPointerDown={(event) => {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        stop();
        stepRef.current();
        timers.current.delay = setTimeout(() => {
          timers.current.repeat = setInterval(() => stepRef.current(), 80);
        }, 450);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onBlur={stop}
      onContextMenu={(event) => event.preventDefault()}
      onClick={(event) => {
        // Pointer presses already acted on pointerdown; a click without a pointer (Enter, Space) acts here.
        if (event.detail === 0) stepRef.current();
      }}
    >
      <span aria-hidden="true">{children}</span>
    </button>
  );
}

/** A setting's on/off switch. */
function Switch({ label, checked, disabled, onChange }: { label: string; checked: boolean; disabled?: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className={`flex min-h-touch items-center justify-between gap-4 ${disabled ? 'opacity-50' : 'cursor-pointer'}`}>
      <span className="text-sm text-text-primary">{label}</span>
      <input
        type="checkbox"
        role="switch"
        className="peer sr-only"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span
        aria-hidden="true"
        className="relative h-6 w-11 shrink-0 rounded-full bg-tuner-faded transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-text-primary after:transition-transform peer-checked:bg-primary-600 peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-primary-500"
      />
    </label>
  );
}

/** Is `target` a control that handles the key itself? */
function ownsKey(target: EventTarget | null, key: 'space' | 'arrow'): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return true;
  // The weight (a slider) uses the arrow keys; Space still starts and stops.
  if (target.getAttribute('role') === 'slider') return key === 'arrow';
  return key === 'space' && (tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY');
}

/** `/tools/metronome/`: the metronome with its pendulum. */
export function Metronome({ text }: { text: MetronomeText }) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const pendulum = useRef<PendulumHandle>(null);
  const [swing, setSwing] = useState(true);
  const swingRef = useRef(swing);
  swingRef.current = swing;
  const [beat, setBeat] = useState<{ inBar: number | null; count: number }>({ inBar: null, count: 0 });
  const [draft, setDraft] = useState<string | null>(null);

  const onFrame = useCallback((frame: MetronomeFrame) => {
    pendulum.current?.draw(swingRef.current ? frame.arm : 0, frame.heading);
    setBeat((previous) =>
      previous.inBar === frame.beatInBar && previous.count === frame.beatsPerBar
        ? previous
        : { inBar: frame.beatInBar, count: frame.beatsPerBar },
    );
  }, []);

  const metronome = useMetronome(onFrame);
  const { running, bpm, toggle, nudgeBpm, setBpm } = metronome;

  // Reduced motion: a still arm by default (the beat marks still run); the switch turns the swing on.
  useEffect(() => {
    const query = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    if (!query) return;
    const apply = () => setSwing(!query.matches);
    apply();
    query.addEventListener?.('change', apply);
    return () => query.removeEventListener?.('change', apply);
  }, []);

  // Keyboard: Space starts and stops, the arrow keys change the tempo, unless a control uses the key itself.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === ' ') {
        if (ownsKey(event.target, 'space') || event.repeat) return;
        event.preventDefault();
        toggle();
        return;
      }
      const delta = event.key === 'ArrowUp' || event.key === 'ArrowRight' ? 1 : event.key === 'ArrowDown' || event.key === 'ArrowLeft' ? -1 : 0;
      if (delta === 0 || ownsKey(event.target, 'arrow')) return;
      const target = event.target;
      const onPage = target === document.body || target === document.documentElement || (target instanceof Node && root.current?.contains(target));
      if (!onPage) return;
      event.preventDefault();
      nudgeBpm(delta);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggle, nudgeBpm]);

  const commitDraft = () => {
    if (draft === null) return;
    const value = Number(draft);
    if (draft.trim() !== '' && Number.isFinite(value)) setBpm(value);
    setDraft(null);
  };

  const name = tempoName(bpm);
  const valueText = text.weightValue.replace('{bpm}', String(bpm)) + (name ? `, ${name.name}` : '');
  const marks = running && beat.count > 0 ? beat.count : metronome.beatsPerBar;
  const accentMark = metronome.accents && marks > 1;

  return (
    <div ref={root} className="mx-auto max-w-5xl lg:grid lg:grid-cols-2 lg:items-center lg:gap-12">
      <div>
        <div className="mx-auto w-full max-w-[300px] sm:max-w-[360px] lg:max-w-[440px]">
          <Pendulum ref={pendulum} bpm={bpm} onBpm={setBpm} label={text.weight} valueText={valueText} />
        </div>
        <div className="mt-3 flex h-6 flex-wrap items-center justify-center gap-1.5" aria-hidden="true">
          {Array.from({ length: marks }, (_, i) => {
            const active = running && beat.inBar === i;
            const accent = accentMark && i === 0;
            return (
              <span
                key={i}
                data-beat={i}
                data-active={active ? 'true' : undefined}
                className={`h-5 w-5 rounded-full border-2 ${
                  active ? (accent ? 'border-tuner-inTune bg-tuner-inTune' : 'border-primary-500 bg-primary-500') : accent ? 'border-tuner-inTune/70' : 'border-tuner-faded'
                }`}
              />
            );
          })}
        </div>
      </div>

      <div className="mt-4 lg:mt-0">
        <div className="flex items-center justify-center gap-4">
          <RepeatButton label={text.slower} onStep={() => nudgeBpm(-1)}>
            −
          </RepeatButton>
          <div className="flex w-32 flex-col items-center">
            <input
              id={`${id}-bpm`}
              type="number"
              inputMode="numeric"
              min={MIN_BPM}
              max={MAX_BPM}
              step={1}
              value={draft ?? String(bpm)}
              onChange={(event) => {
                const value = event.target.value;
                setDraft(value);
                const number = Number(value);
                if (value !== '' && Number.isInteger(number) && number >= MIN_BPM && number <= MAX_BPM) setBpm(number);
              }}
              onBlur={commitDraft}
              onKeyDown={(event) => {
                if (event.key === 'Enter') commitDraft();
              }}
              className="w-full bg-transparent text-center text-5xl font-bold tabular-nums text-white [appearance:textfield] focus:outline-none focus-visible:rounded-lg focus-visible:ring-2 focus-visible:ring-primary-500 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />
            <label htmlFor={`${id}-bpm`} className="text-sm text-text-secondary">
              {text.bpm}
            </label>
          </div>
          <RepeatButton label={text.faster} onStep={() => nudgeBpm(1)}>
            +
          </RepeatButton>
        </div>
        <p className="mt-1 h-5 text-center text-sm italic text-text-secondary">{name ? `${name.name} ${name.from}–${name.to}` : ''}</p>

        <div className="mt-4 flex gap-3">
          <button
            type="button"
            onClick={toggle}
            aria-pressed={running}
            className={`min-h-[52px] flex-1 touch-manipulation rounded-xl text-lg font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 focus-visible:ring-offset-tuner-background ${
              running ? 'bg-tuner-inTune text-black hover:bg-tuner-inTune/90' : 'border-2 border-accent text-accent hover:bg-accent hover:text-black'
            }`}
          >
            {running ? text.stop : text.start}
          </button>
          <button
            type="button"
            onPointerDown={(event) => {
              if (event.pointerType === 'mouse' && event.button !== 0) return;
              metronome.tap(event.timeStamp);
            }}
            onClick={(event) => {
              if (event.detail === 0) metronome.tap(performance.now());
            }}
            className="min-h-[52px] touch-manipulation rounded-xl border border-tuner-faded bg-tuner-card px-5 font-medium text-text-primary transition-colors hover:border-primary-500 active:bg-tuner-faded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
          >
            {text.tapTempo}
          </button>
        </div>
        {metronome.audioUnavailable && <p className="mt-3 text-center text-sm text-tuner-sharp">{text.noAudio}</p>}

        <div className="card mt-6 space-y-4">
          <div className="flex min-h-touch items-center justify-between gap-4">
            <label htmlFor={`${id}-beats`} className="text-sm text-text-primary">
              {text.beatsPerBar}
            </label>
            <select
              id={`${id}-beats`}
              value={metronome.beatsPerBar}
              onChange={(event) => metronome.setBeatsPerBar(Number(event.target.value))}
              className="min-h-touch rounded-lg border border-tuner-faded/50 bg-tuner-background px-3 text-text-primary focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              {BEAT_COUNTS.map((count) => (
                <option key={count} value={count}>
                  {count}
                </option>
              ))}
            </select>
          </div>
          <Switch label={text.bell} checked={metronome.accents} disabled={metronome.beatsPerBar === 1} onChange={metronome.setAccents} />

          <fieldset>
            <legend className="mb-2 text-sm text-text-primary">{text.sound}</legend>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-tuner-background p-1">
              {SOUNDS.map((sound) => (
                <label key={sound} className="cursor-pointer">
                  <input
                    type="radio"
                    name={`${id}-sound`}
                    value={sound}
                    checked={metronome.sound === sound}
                    onChange={() => metronome.setSound(sound)}
                    className="peer sr-only"
                  />
                  <span className="flex min-h-[40px] items-center justify-center rounded-md px-2 text-sm text-text-secondary transition-colors peer-checked:bg-tuner-faded peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-primary-500">
                    {text[sound]}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="flex min-h-touch items-center gap-4">
            <label htmlFor={`${id}-volume`} className="text-sm text-text-primary">
              {text.volume}
            </label>
            <input
              id={`${id}-volume`}
              type="range"
              min={0}
              max={100}
              value={Math.round(metronome.volume * 100)}
              disabled={metronome.sound === 'off'}
              onChange={(event) => metronome.setVolume(Number(event.target.value) / 100)}
              className="h-2 flex-1 cursor-pointer accent-primary-500 disabled:cursor-default disabled:opacity-50"
            />
          </div>

          <Switch label={text.swing} checked={swing} onChange={setSwing} />
        </div>
      </div>
    </div>
  );
}
