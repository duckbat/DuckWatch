import type { ReactNode, RefObject } from 'react';
import { Minus, Pause, Play, Plus } from 'lucide-react';
import { paper } from './museum-label';
import type { Controls, Stage } from './movement-run';
import type { Settings } from './movement-works';
import { cn, ui } from './ui';

const SPEEDS = [
  { speed: 1 / 8, name: 'Slow', about: 'Eight times slower than the real one, so every beat can be seen.' },
  { speed: 1, name: 'Real time', about: 'As the real one runs: the hands glide, and show the time where you are.' },
  { speed: 60, name: '60×', about: 'A minute in a second. The balance keeps its real speed.' },
  { speed: 600, name: '600×', about: 'Ten minutes in a second. The quickest wheels are shown slower than they turn.' },
];

type ChoiceProps = {
  /** Whether it is on, for a button that stays pressed. */
  on?: boolean;
  label?: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
};

export function Choice({ on, label, disabled, onClick, children }: ChoiceProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        ui.button,
        'min-h-9 flex-1 rounded-full border border-line bg-page px-2.5 text-[13px] max-[760px]:min-h-11 max-[360px]:flex-none max-[360px]:px-3',
        on && 'border-accent-strong bg-accent text-on-accent hover:text-on-accent',
      )}
    >
      {children}
    </button>
  );
}

type RowProps = { title: string; note?: string; className?: string; children: ReactNode };

function Row({ title, note, className, children }: RowProps) {
  return (
    <div role="group" aria-label={title} className={className}>
      <h3 className="m-0 mb-1.5 max-[760px]:mb-1 text-[13px] font-semibold">{title}</h3>
      <div className="flex gap-1.5 max-[360px]:flex-wrap">{children}</div>
      {note && (
        <p className="mt-1.5 mb-0 text-[12px] leading-normal text-ink-2 max-[760px]:hidden [@media(max-height:560px)]:hidden">
          {note}
        </p>
      )}
    </div>
  );
}

type Props = {
  id: string;
  controls: Controls;
  settings: Settings;
  onSettings: (change: Partial<Settings>) => void;
  stage: Stage;
  slider: RefObject<HTMLInputElement | null>;
  /** Whether a part is close. */
  viewing: boolean;
};

/** How the movement runs and how it is seen. */
export default function MovementSettings({ id, controls, settings, onSettings, stage, slider, viewing }: Props) {
  const { playing, speed, flow, wrist } = settings;
  const laid = stage === 'laid';
  return (
    <div
      id={id}
      role="group"
      aria-label="Settings of the movement"
      className={cn(
        paper,
        'pointer-events-auto flex max-h-[min(100%,460px)] w-[340px] max-w-full animate-fade-in flex-col gap-3.5 overflow-y-auto overscroll-contain p-4 max-[760px]:gap-2 max-[760px]:p-3 max-[760px]:portrait:w-full [@media(max-height:560px)]:gap-2 [@media(max-height:560px)]:p-3',
      )}
    >
      <Row title="Time" note={SPEEDS.find((s) => s.speed === speed)?.about}>
        <button
          type="button"
          aria-label={playing ? 'Pause the movement' : 'Run the movement'}
          onClick={() => onSettings({ playing: !playing })}
          className="grid size-9 flex-none place-items-center rounded-full border border-line hover:text-accent-text max-[760px]:size-11"
        >
          {playing ? <Pause size={15} aria-hidden /> : <Play size={15} aria-hidden />}
        </button>
        {SPEEDS.map((s) => (
          <Choice key={s.name} on={s.speed === speed} onClick={() => onSettings({ speed: s.speed, playing: true })}>
            {s.name}
          </Choice>
        ))}
      </Row>
      <Row title="View">
        <Choice disabled={laid && !viewing} onClick={() => controls.face(true)}>
          Dial side
        </Choice>
        <Choice disabled={laid && !viewing} onClick={() => controls.face(false)}>
          Back side
        </Choice>
        <Choice label="Zoom out" onClick={() => controls.zoom(1 / 1.5)}>
          <Minus size={15} aria-hidden />
        </Choice>
        <Choice label="Zoom in" onClick={() => controls.zoom(1.5)}>
          <Plus size={15} aria-hidden />
        </Choice>
      </Row>
      {/* Where there is little room the movement needs it, and the buttons above it do the same. */}
      <Row title="Assembly" className="max-[760px]:hidden [@media(max-height:560px)]:hidden">
        <input
          ref={slider}
          type="range"
          min={0}
          max={1}
          step={0.002}
          defaultValue={controls.share()}
          aria-label="How far it is taken apart"
          onChange={(e) => controls.go(Number(e.target.value))}
          className={cn(
            'h-9 w-full cursor-pointer appearance-none border-0 bg-transparent p-0',
            '[&::-webkit-slider-runnable-track]:h-1 [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-line',
            '[&::-webkit-slider-thumb]:-mt-2 [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-accent-strong',
            '[&::-moz-range-track]:h-1 [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-line',
            '[&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-accent-strong',
          )}
        />
      </Row>
      <Row title="Show" note={laid ? 'These show while the movement is whole or apart.' : undefined}>
        <Choice on={flow} disabled={laid} onClick={() => onSettings({ flow: !flow })}>
          Energy flow
        </Choice>
        <Choice on={wrist} disabled={laid} onClick={() => onSettings({ wrist: !wrist, playing: playing || !wrist })}>
          Wrist motion
        </Choice>
      </Row>
    </div>
  );
}
