'use client';
import { useEffect, useId, useRef, useState, type KeyboardEvent as Key } from 'react';
import { ArrowLeft, List, Moon, RotateCcw, SlidersHorizontal, Sun } from 'lucide-react';
import BalanceSpring from './balance-spring';
import ErrorView from './error-view';
import MovementCaption from './movement-caption';
import type { Arrival, Controls, Stage } from './movement-run';
import MovementSettings, { Choice } from './movement-settings';
import { paper } from './museum-label';
import { CloseButton } from './overlay';
import { cn, ui } from './ui';
import { useMovement } from './use-movement';

/** Pixels the buttons take at the top of the picture, and the text at the bottom. */
const TOP = 60;
const CAPTION = 92;
/** Under this height the corners of a whole movement reach into the text. */
const LOW = 450;
/** The winding crown stands out this far towards the settings. */
const CROWN = 30;
/** Radians one press of an arrow key turns. */
const KEY_TURN = 0.2;
const arrows: Record<string, [x: number, y: number]> = {
  ArrowLeft: [-KEY_TURN, 0],
  ArrowRight: [KEY_TURN, 0],
  ArrowUp: [0, -KEY_TURN],
  ArrowDown: [0, KEY_TURN],
};
const HINTS = {
  // One finger on a touchscreen turns it, so there is nothing to scroll with.
  whole: (
    <>
      <span className="pointer-coarse:hidden">Scroll to take it apart. </span>Drag to flip it, or press a part.
    </>
  ),
  apart: '',
  laid: 'Press one to see it close.',
};
const STAGES: { stage: Stage; name: string }[] = [
  { stage: 'whole', name: 'Whole' },
  { stage: 'apart', name: 'Apart' },
  { stage: 'laid', name: 'Laid out' },
];
/** Every kind of part once, by the system it belongs to: the screws of one kind look the same. */
const kinds = ({ parts, groups }: Controls) => {
  const all = [...new Map(parts.toReversed().map((p) => [p.label, p])).values()];
  return groups.map((group) => ({ group, parts: all.filter((p) => p.group === group) }));
};
const tool = cn(
  ui.button,
  'rounded-full border border-line bg-page max-[760px]:size-11 max-[760px]:border-0 max-[760px]:bg-transparent max-[760px]:px-0',
);
const inset = 'absolute inset-x-[max(32px,calc(50vw-608px))] max-[760px]:inset-x-4';

type Props = {
  /** The part pressed on the main page to come here, if any. */
  from?: Arrival;
  onBack: () => void;
  onHome: () => void;
};

/** Bridges the moment until the movement is drawn here: how it looked on the page before, in the same place. */
function LastPicture({ from: { picture, box } }: { from: Arrival }) {
  return (
    <canvas
      aria-hidden
      width={picture.width}
      height={picture.height}
      ref={(copy) => copy?.getContext('2d')?.drawImage(picture, 0, 0)}
      className="fixed"
      style={{ left: box.left, top: box.top, width: box.width, height: box.height }}
    />
  );
}

/** The movement on a page of its own: turned, taken apart, run at any speed, and every part brought close. */
export default function MovementView({ from, onBack, onHome }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const slider = useRef<HTMLInputElement>(null);
  const chooser = useRef<HTMLSelectElement>(null);
  const closer = useRef<HTMLSpanElement>(null);
  const gear = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const panel = useId();
  const movement = useMovement({ canvas, slider, from });
  const { failed, controls, settings, change, viewed, chapter, pointed, stage, zoomed } = movement;

  const { night } = settings;
  const toggleNight = () => {
    change({ night: !night });
    // The dial is what glows, so it comes to the front.
    if (!night && !viewed) controls?.face(true);
  };
  const putBack = () => {
    controls?.view(null);
    chooser.current?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (!viewed && !open) return;
    const close = (e: KeyboardEvent) => {
      // The menu and the search lie over all of it.
      if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
      // The settings lie on top, so they close first.
      if (!open) {
        if (document.activeElement === closer.current?.firstChild) chooser.current?.focus({ preventScroll: true });
        return controls?.view(null);
      }
      if (document.getElementById(panel)?.contains(document.activeElement)) gear.current?.focus();
      setOpen(false);
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [viewed, open, controls, panel]);

  useEffect(() => {
    if (!controls) return;
    const card = open && document.getElementById(panel);
    const clear = () => {
      const all = canvas.current!.getBoundingClientRect();
      const low = all.height < LOW ? TOP - 12 : 0;
      if (!card) return controls.cover({ top: TOP, corner: low, right: 0, bottom: low });
      const box = card.getBoundingClientRect();
      // Beside the panel where there is room for the movement, else above it.
      const beside = box.left - all.left > box.width;
      controls.cover({
        top: TOP,
        corner: beside ? low : TOP,
        right: beside ? all.right - box.left + CROWN : 0,
        bottom: beside ? CAPTION : all.bottom - box.top,
      });
    };
    const sizes = new ResizeObserver(clear);
    if (card) sizes.observe(card);
    sizes.observe(canvas.current!);
    return () => sizes.disconnect();
  }, [controls, open, panel]);

  const press = (e: Key) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === ' ') change({ playing: !settings.playing });
    else if (e.key === '+' || e.key === '=') controls?.zoom(1.5);
    else if (e.key === '-') controls?.zoom(1 / 1.5);
    else if (arrows[e.key]) controls?.turn(...arrows[e.key]);
    else return;
    e.preventDefault();
  };

  if (failed)
    return (
      <ErrorView title="The movement does not show" onHome={onHome}>
        It did not load, or this browser cannot draw it. Loading the page again may help.
      </ErrorView>
    );
  return (
    <section
      aria-label="Rolex calibre 3235"
      data-night={night || undefined}
      className="relative h-[calc(100svh-70px)] overflow-hidden max-[760px]:h-[calc(100svh-64px)]"
    >
      <h1 className="sr-only">Rolex calibre 3235</h1>
      <canvas
        ref={canvas}
        role="img"
        tabIndex={0}
        onKeyDown={press}
        aria-label={`${viewed?.label ?? 'The movement'}. ${viewed ? 'Turn' : 'Flip'} it with the arrow keys, zoom with plus and minus, stop the movement with the space bar.`}
        className={cn(
          'size-full focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-accent-strong select-none',
          !from && 'transition-opacity duration-700',
          !controls && 'opacity-0',
        )}
      />
      {!controls && from && <LastPicture from={from} />}
      {!controls && !from && (
        <div className="absolute inset-0 grid place-items-center">
          <BalanceSpring label="Loading the movement…" />
        </div>
      )}
      <div
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-linear-to-t from-page from-55% to-transparent transition-opacity duration-300',
          !zoomed && 'opacity-0',
        )}
      />
      <div className={cn(inset, 'pointer-events-none top-2 grid grid-cols-[1fr_auto_1fr] items-center')}>
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className={cn(
            ui.button,
            'pointer-events-auto justify-self-start rounded-full border border-line bg-page max-[760px]:w-11 max-[760px]:px-0',
          )}
        >
          <ArrowLeft size={18} strokeWidth={2.2} aria-hidden /> <span className="max-[760px]:hidden">Back</span>
        </button>
        {controls && (
          <div role="group" aria-label="How far it is taken apart" className="pointer-events-auto flex gap-1.5">
            {STAGES.map((s) => (
              <Choice key={s.stage} on={s.stage === stage} onClick={() => controls.go(s.stage)}>
                {s.name}
              </Choice>
            ))}
          </div>
        )}
        {controls && (
          <button
            type="button"
            aria-label={night ? 'Day light' : 'Night, to see the dial glow'}
            onClick={toggleNight}
            className={cn(
              ui.button,
              'pointer-events-auto justify-self-end rounded-full border border-line bg-page max-[760px]:w-11 max-[760px]:px-0',
            )}
          >
            {night ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
            <span className="max-[760px]:hidden">{night ? 'Day' : 'Night'}</span>
          </button>
        )}
      </div>
      {controls && chapter && (
        <MovementCaption
          short={open}
          title={viewed?.label ?? chapter.title}
          text={
            viewed?.about ?? (
              <>
                {chapter.text} {HINTS[stage]}
              </>
            )
          }
        >
          {viewed && (
            <span ref={closer}>
              <CloseButton label="Put the part back" onClick={putBack} />
            </span>
          )}
          <span className="relative grid rounded-full hover:text-accent-text has-focus-visible:outline-2 has-focus-visible:outline-accent-strong max-[760px]:size-11 max-[760px]:place-items-center">
            <List size={20} aria-hidden className="min-[761px]:hidden" />
            <select
              ref={chooser}
              aria-label="Choose a part to see it close"
              value={viewed?.label ?? ''}
              onChange={(e) => controls.view(controls.parts.find((p) => p.label === e.target.value) ?? null)}
              className={cn(
                ui.button,
                'max-w-[220px] rounded-full border border-line bg-page max-[760px]:absolute max-[760px]:inset-0 max-[760px]:w-full max-[760px]:opacity-0',
              )}
            >
              <option value="">Choose a part</option>
              {kinds(controls).map(({ group, parts }) => (
                <optgroup key={group} label={group}>
                  {parts.map((p) => (
                    <option key={p.label}>{p.label}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </span>
          <button type="button" aria-label="Reset position" onClick={controls.reset} className={tool}>
            <RotateCcw className="size-4 max-[760px]:size-5" aria-hidden />
            <span className="max-[760px]:hidden">Reset position</span>
          </button>
          <button
            ref={gear}
            type="button"
            aria-label="Settings"
            aria-expanded={open}
            aria-controls={open ? panel : undefined}
            onClick={() => setOpen(!open)}
            className={cn(tool, open && 'text-accent-text')}
          >
            <SlidersHorizontal className="size-4 max-[760px]:size-5" aria-hidden />
            <span className="max-[760px]:hidden">Settings</span>
          </button>
        </MovementCaption>
      )}
      {controls && open && (
        <div
          className={cn(
            inset,
            'pointer-events-none top-[60px] bottom-[88px] flex items-end justify-end max-[760px]:bottom-[74px] [@media(max-height:560px)]:bottom-[74px]',
          )}
        >
          <MovementSettings
            id={panel}
            slider={slider}
            controls={controls}
            settings={settings}
            onSettings={change}
            stage={stage}
            viewing={!!viewed}
          />
        </div>
      )}
      {pointed && (
        <span
          className={cn(paper, 'pointer-events-none absolute -translate-x-1/2 px-2 py-1 text-[12px] whitespace-nowrap')}
          style={{ left: `clamp(90px, ${pointed.x}px, calc(100% - 90px))`, top: Math.max(8, pointed.y - 44) }}
        >
          {pointed.part.label}
        </span>
      )}
    </section>
  );
}
