import { forwardRef, useImperativeHandle, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import {
  bpmAtWeight,
  MAX_BPM,
  METRONOME_SCALE,
  MIN_BPM,
  nextScaleTempo,
  spreadLabels,
  TEMPO_NAMES,
  weightPosition,
} from '@/lib/metronome/scale';
import { SWING_DEGREES, type Side } from '@/lib/metronome/pendulum';

// Drawing of a wind-up metronome in a 300 x 300 box: a pyramid case with the
// scale, an arm pivoting near the bottom, a weight sliding on the arm, and
// the two end marks the arm swings between. Everything is computed from
// constants, so the server and the first client render are identical.

const SIZE = 300;
const CX = 150;
const PIVOT_Y = 262;
const ROD_TOP = 26;
const ROD_LENGTH = PIVOT_Y - ROD_TOP;
/** Distance from the pivot to the weight's top edge at 250 BPM (bottom of its travel) and at 30 BPM (top). */
const R_MIN = 50;
const R_MAX = 222;
const WEIGHT_HEIGHT = 20;

/** The weight's top edge lines up with the scale mark of the tempo, as on a metronome. */
const weightTop = (bpm: number) => PIVOT_Y - (R_MIN + (R_MAX - R_MIN) * weightPosition(bpm));

const f = (n: number) => n.toFixed(2);

/** Point at distance `r` from the pivot, `degrees` from upright (positive to the right). */
function polar(r: number, degrees: number): [number, number] {
  const a = (degrees * Math.PI) / 180;
  return [CX + r * Math.sin(a), PIVOT_Y - r * Math.cos(a)];
}

// Case: a truncated pyramid with a plinth, and the face the scale is printed on.
const CASE = `M96 40 H204 L258 286 H42 Z`;
const FACE = `M102.5 47 H197.5 L247 280 H53 Z`;

/** Printed tempos that get a number; every printed tempo gets a tick. */
const LABELLED = [40, 48, 56, 63, 72, 84, 96, 108, 120, 138, 160, 184, 208];

const ticks = METRONOME_SCALE.map((bpm) => ({ bpm, y: weightTop(bpm), labelled: LABELLED.includes(bpm) }));

const namePositions = spreadLabels(
  TEMPO_NAMES.map((range) => (weightTop(range.from) + weightTop(range.to)) / 2),
  8.5,
  weightTop(40),
  weightTop(208) + 6,
);
const names = TEMPO_NAMES.map((range, i) => ({
  name: range.name,
  // The range's bracket, inset so neighbouring ranges do not touch.
  top: weightTop(range.from) + 0.9,
  bottom: weightTop(range.to) - 0.9,
  y: namePositions[i],
}));

const [leftMarkInner, rightMarkInner] = [polar(ROD_LENGTH - 10, -SWING_DEGREES), polar(ROD_LENGTH - 10, SWING_DEGREES)];
const [leftMarkOuter, rightMarkOuter] = [polar(ROD_LENGTH + 10, -SWING_DEGREES), polar(ROD_LENGTH + 10, SWING_DEGREES)];
const [trackStart, trackEnd] = [polar(ROD_LENGTH, -SWING_DEGREES - 4), polar(ROD_LENGTH, SWING_DEGREES + 4)];

const MARK_IDLE = '#3a3a36';
const MARK_TARGET = '#ffc600';

/** The strip over the arm that the weight is dragged in, in box units. */
const STRIP = { left: CX - 26, right: CX + 26, top: PIVOT_Y - R_MAX - 8, bottom: PIVOT_Y - R_MIN + WEIGHT_HEIGHT + 6 };
const pct = (n: number) => `${((n / SIZE) * 100).toFixed(3)}%`;
const stripStyle = {
  left: pct(STRIP.left),
  width: pct(STRIP.right - STRIP.left),
  top: pct(STRIP.top),
  height: pct(STRIP.bottom - STRIP.top),
  // Rotates with the arm, about the pivot.
  transformOrigin: `50% ${(((PIVOT_Y - STRIP.top) / (STRIP.bottom - STRIP.top)) * 100).toFixed(3)}%`,
};

export interface PendulumHandle {
  /** Draws the arm at `arm` (-1 left end, 0 upright, +1 right end) and lights the end it is heading for. */
  draw(arm: number, heading: Side | null): void;
}

interface PendulumProps {
  bpm: number;
  onBpm: (bpm: number) => void;
  /** Accessible name of the weight (a slider). */
  label: string;
  /** Spoken value of the weight, e.g. "120 beats per minute, Allegro". */
  valueText: string;
}

/** The metronome drawing; the weight is a vertical slider that mouse, touch and keyboard can move. */
export const Pendulum = forwardRef<PendulumHandle, PendulumProps>(function Pendulum({ bpm, onBpm, label, valueText }, ref) {
  const box = useRef<HTMLDivElement>(null);
  const arm = useRef<SVGGElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const leftMark = useRef<SVGLineElement>(null);
  const rightMark = useRef<SVGLineElement>(null);
  const drag = useRef<{ pointer: number; startY: number; startPosition: number; travelPx: number } | null>(null);

  useImperativeHandle(
    ref,
    () => ({
      draw(position, heading) {
        const degrees = position * SWING_DEGREES;
        arm.current?.setAttribute('transform', `rotate(${degrees.toFixed(3)} ${CX} ${PIVOT_Y})`);
        if (strip.current) strip.current.style.transform = degrees === 0 ? '' : `rotate(${degrees.toFixed(3)}deg)`;
        leftMark.current?.setAttribute('stroke', heading === 'left' ? MARK_TARGET : MARK_IDLE);
        rightMark.current?.setAttribute('stroke', heading === 'right' ? MARK_TARGET : MARK_IDLE);
      },
    }),
    [],
  );

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const rect = box.current?.getBoundingClientRect();
    if (!rect || rect.height === 0) return;
    event.preventDefault();
    event.currentTarget.focus();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      pointer: event.pointerId,
      startY: event.clientY,
      startPosition: weightPosition(bpm),
      travelPx: ((R_MAX - R_MIN) * rect.height) / SIZE,
    };
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current || current.pointer !== event.pointerId) return;
    // Up the arm is slower.
    const next = bpmAtWeight(current.startPosition + (current.startY - event.clientY) / current.travelPx);
    if (next !== bpm) onBpm(next);
  };

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointer === event.pointerId) drag.current = null;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    let next: number | null = null;
    if (event.key === 'ArrowUp' || event.key === 'ArrowRight') next = bpm + 1;
    else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') next = bpm - 1;
    else if (event.key === 'PageUp') next = nextScaleTempo(bpm, 1);
    else if (event.key === 'PageDown') next = nextScaleTempo(bpm, -1);
    else if (event.key === 'Home') next = MIN_BPM;
    else if (event.key === 'End') next = MAX_BPM;
    if (next === null) return;
    event.preventDefault();
    event.stopPropagation();
    onBpm(Math.min(MAX_BPM, Math.max(MIN_BPM, next)));
  };

  const top = weightTop(bpm);

  return (
    <div ref={box} className="relative w-full select-none">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="block h-auto w-full" aria-hidden="true" focusable="false">
        <path d={`M${f(trackStart[0])} ${f(trackStart[1])} A${ROD_LENGTH} ${ROD_LENGTH} 0 0 1 ${f(trackEnd[0])} ${f(trackEnd[1])}`} fill="none" stroke="#262624" strokeWidth="1.5" />
        <line ref={leftMark} x1={f(leftMarkInner[0])} y1={f(leftMarkInner[1])} x2={f(leftMarkOuter[0])} y2={f(leftMarkOuter[1])} stroke={MARK_IDLE} strokeWidth="5" strokeLinecap="round" />
        <line ref={rightMark} x1={f(rightMarkInner[0])} y1={f(rightMarkInner[1])} x2={f(rightMarkOuter[0])} y2={f(rightMarkOuter[1])} stroke={MARK_IDLE} strokeWidth="5" strokeLinecap="round" />

        <path d={CASE} fill="#1a1a1a" stroke="#333333" strokeWidth="1.5" strokeLinejoin="round" />
        <path d={FACE} fill="#151514" stroke="#2a2a28" strokeWidth="1" strokeLinejoin="round" />
        <rect x="34" y="284" width="232" height="12" rx="3" fill="#222220" stroke="#333333" strokeWidth="1" />

        <g fill="#999988" fontSize="8" fontFamily="inherit">
          {ticks.map(({ bpm: value, y, labelled }) => (
            <g key={value}>
              <line x1={CX - (labelled ? 17 : 15)} x2={CX - 9} y1={f(y)} y2={f(y)} stroke={labelled ? '#777766' : '#555549'} strokeWidth={labelled ? 1 : 0.7} />
              {labelled && (
                <text x={CX - 20} y={f(y + 2.8)} textAnchor="end">
                  {value}
                </text>
              )}
            </g>
          ))}
        </g>
        <g fill="#999988" fontSize="7.5" fontStyle="italic" fontFamily="inherit">
          {names.map(({ name, top: from, bottom: to, y }) => (
            <g key={name}>
              <line x1={CX + 12} x2={CX + 12} y1={f(from)} y2={f(to)} stroke="#4a4a42" strokeWidth="1.5" />
              <text x={CX + 17} y={f(y + 2.6)}>
                {name}
              </text>
            </g>
          ))}
        </g>

        <g ref={arm} transform={`rotate(${(0).toFixed(3)} ${CX} ${PIVOT_Y})`}>
          <line x1={CX} y1={PIVOT_Y + 8} x2={CX} y2={ROD_TOP} stroke="#cfcfbf" strokeWidth="3" strokeLinecap="round" />
          <circle cx={CX} cy={ROD_TOP} r="3" fill="#cfcfbf" />
          <path
            d={`M${CX - 14} ${f(top)} H${CX + 14} L${CX + 17} ${f(top + WEIGHT_HEIGHT)} H${CX - 17} Z`}
            fill="#ffc600"
            stroke="#b38a00"
            strokeWidth="1"
            strokeLinejoin="round"
          />
          <line x1={CX - 14} x2={CX + 14} y1={f(top)} y2={f(top)} stroke="#fff5b3" strokeWidth="1.2" />
          <circle cx={CX} cy={f(top + WEIGHT_HEIGHT / 2)} r="2" fill="#806300" />
        </g>
        <circle cx={CX} cy={PIVOT_Y} r="5" fill="#2a2a28" stroke="#666655" strokeWidth="1.5" />
      </svg>
      <div
        ref={strip}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-orientation="vertical"
        aria-valuemin={MIN_BPM}
        aria-valuemax={MAX_BPM}
        aria-valuenow={bpm}
        aria-valuetext={valueText}
        className="absolute cursor-grab touch-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary-500 active:cursor-grabbing"
        style={stripStyle}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
        onKeyDown={onKeyDown}
      />
    </div>
  );
});
