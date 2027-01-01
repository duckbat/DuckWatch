'use client';
import { useEffect, useId, useRef, useState, type KeyboardEvent as Key } from 'react';
import { ArrowLeft, ChevronDown, FlipVertical2, List, Moon, RotateCcw, SlidersHorizontal, Sun } from 'lucide-react';
import BalanceSpring from '../loader/balance-spring';
import type { Exhibit } from '../museum/exhibits';
import ErrorView from '../ui/error-view';
import { CloseButton } from '../ui/overlay';
import { cn, paper, ui } from '../ui/styles';
import MovementCaption from './movement-caption';
import type { Arrival, Controls, Stage } from './movement-run';
import MovementSettings, { Choice } from './movement-settings';
import { movementView as s } from './styles';
import { useMovement } from './use-movement';
import type { Route } from '../state/route';
import MovementWatches from './movement-watches';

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
  whole: (
    <>
      <span className="pointer-coarse:hidden">Scroll to take it apart. </span>Drag to flip, or press a part.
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

type Props = {
  exhibit: Exhibit;
  /** The part pressed on the main page to come here, if any. */
  from?: Arrival;
  onBack: () => void;
  onHome: () => void;
  onNavigate: (r: Route) => void;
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

/** A movement or another exhibit on a page of its own: turned, taken apart, and every part brought close. */
export default function MovementView({ exhibit, from, onBack, onHome, onNavigate }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const slider = useRef<HTMLInputElement>(null);
  const chooser = useRef<HTMLSelectElement>(null);
  const closer = useRef<HTMLSpanElement>(null);
  const gear = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const panel = useId();
  const movement = useMovement({ exhibit, canvas, slider, from });
  const { failed, controls, settings, change, viewed, chapter, pointed, stage, dial, zoomed } = movement;

  const { kind, name } = exhibit;
  /** Only the movement has a dial, which glows at night. */
  const hasDial = kind === 'movement';
  const otherSide = viewed || !hasDial ? 'Turn over' : dial ? 'Show movement' : 'Show dial';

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
      <ErrorView title={`The ${kind} does not show`} onHome={onHome}>
        It did not load, or this browser cannot draw it. Loading the page again may help.
      </ErrorView>
    );
  return (
    <section aria-label={name} data-night={night || undefined} data-movement-view="" className={s.view}>
      <h1 tabIndex={-1} className="sr-only">
        {name}
      </h1>
      <canvas
        ref={canvas}
        role="img"
        tabIndex={0}
        onKeyDown={press}
        aria-label={`${viewed?.label ?? `The ${kind}`}. Turn it with the arrow keys, zoom with plus and minus, stop it with the space bar.`}
        className={cn(s.canvas, !from && s.canvasFade, !controls && 'opacity-0')}
      />
      {!controls && from && <LastPicture from={from} />}
      {!controls && !from && (
        <div className={s.loader}>
          <BalanceSpring label={`Loading the ${kind}…`} />
        </div>
      )}
      <div aria-hidden className={cn(s.fade, !zoomed && 'opacity-0')} />
      <div className={cn(s.inset, s.toolbar)}>
        {viewed ? (
          <span ref={closer} className={s.close}>
            <CloseButton
              label="Close, put the part back"
              onClick={putBack}
              className={s.closeButton}
              data-glass-control=""
            />
          </span>
        ) : (
          <button
            type="button"
            aria-label="Back"
            // Close was here a moment ago: the second click of a double click on it must not leave the page.
            onClick={(e) => e.detail < 2 && onBack()}
            data-glass-control=""
            className={cn(ui.button, s.back)}
          >
            <ArrowLeft size={18} strokeWidth={2.2} aria-hidden /> <span className="max-[760px]:hidden">Back</span>
          </button>
        )}
        {controls && (
          <div role="group" aria-label="How far it is taken apart" className={s.stages}>
            {STAGES.map((option) => (
              <Choice key={option.stage} on={option.stage === stage} onClick={() => controls.go(option.stage)}>
                {option.name}
              </Choice>
            ))}
          </div>
        )}
        {controls && hasDial && (
          <button
            type="button"
            aria-label={night ? 'Day light' : 'Night, to see the dial glow'}
            onClick={toggleNight}
            data-glass-control=""
            className={cn(ui.button, s.night)}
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
          more={!viewed && !open && stage === 'whole' && <MovementWatches exhibit={exhibit} onNavigate={onNavigate} />}
          text={
            viewed?.about ?? (
              <>
                {chapter.text} {HINTS[stage]}
              </>
            )
          }
        >
          {(viewed || stage !== 'laid') && (
            <button
              type="button"
              aria-label={otherSide}
              onClick={() => controls.face(!dial)}
              data-glass-control=""
              className={s.tool}
            >
              <FlipVertical2 className={s.toolIcon} aria-hidden />
              <span className="max-[1040px]:hidden">{otherSide}</span>
            </button>
          )}
          <span data-glass-control="" className={s.jump}>
            <List size={20} aria-hidden className="min-[761px]:hidden" />
            <select
              ref={chooser}
              aria-label="Choose a part to see it close"
              value={viewed?.label ?? ''}
              onChange={(e) => controls.view(controls.parts.find((p) => p.label === e.target.value) ?? null)}
              className={cn(ui.button, s.jumpSelect)}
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
            <ChevronDown aria-hidden className={s.jumpArrow} />
          </span>
          <button
            type="button"
            aria-label="Reset position"
            onClick={controls.reset}
            data-glass-control=""
            className={s.tool}
          >
            <RotateCcw className={s.toolIcon} aria-hidden />
            <span className="max-[1040px]:hidden">Reset position</span>
          </button>
          <button
            ref={gear}
            type="button"
            aria-label="Settings"
            aria-expanded={open}
            aria-controls={open ? panel : undefined}
            onClick={() => setOpen(!open)}
            data-glass-control=""
            className={cn(s.tool, open && 'text-accent-text')}
          >
            <SlidersHorizontal className={s.toolIcon} aria-hidden />
            <span className="max-[760px]:hidden">Settings</span>
          </button>
        </MovementCaption>
      )}
      {controls && open && (
        <div className={cn(s.inset, s.settings)}>
          <MovementSettings
            id={panel}
            kind={kind}
            slider={slider}
            controls={controls}
            settings={settings}
            onSettings={change}
            stage={stage}
          />
        </div>
      )}
      {pointed && (
        <span
          className={cn(paper, s.name)}
          style={{ left: `clamp(90px, ${pointed.x}px, calc(100% - 90px))`, top: Math.max(8, pointed.y - 44) }}
        >
          {pointed.part.label}
        </span>
      )}
    </section>
  );
}
