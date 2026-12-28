import type { ReactNode, RefObject } from 'react';
import { Minus, Pause, Play, Plus } from 'lucide-react';
import { cn, paper, ui } from '../ui/styles';
import type { Controls, Stage } from './movement-run';
import type { Settings } from './movement-works';
import { movementSettings as s } from './styles';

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
      className={cn(ui.button, s.option, on && s.optionOn)}
    >
      {children}
    </button>
  );
}

type RowProps = { title: string; note?: string; className?: string; children: ReactNode };

function Row({ title, note, className, children }: RowProps) {
  return (
    <div role="group" aria-label={title} className={className}>
      <h3 className={s.rowTitle}>{title}</h3>
      <div className={s.options}>{children}</div>
      {note && <p className={s.note}>{note}</p>}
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
};

/** How the movement runs and how it is seen. */
export default function MovementSettings({ id, controls, settings, onSettings, stage, slider }: Props) {
  const { playing, speed, flow, wrist } = settings;
  const laid = stage === 'laid';
  return (
    <div id={id} role="group" aria-label="Settings of the movement" className={cn(paper, s.panel)}>
      <Row title="Time" note={SPEEDS.find((option) => option.speed === speed)?.about}>
        <button
          type="button"
          aria-label={playing ? 'Pause the movement' : 'Run the movement'}
          onClick={() => onSettings({ playing: !playing })}
          className={s.playButton}
        >
          {playing ? <Pause size={15} aria-hidden /> : <Play size={15} aria-hidden />}
        </button>
        {SPEEDS.map((option) => (
          <Choice
            key={option.name}
            on={option.speed === speed}
            onClick={() => onSettings({ speed: option.speed, playing: true })}
          >
            {option.name}
          </Choice>
        ))}
      </Row>
      <Row title="Zoom">
        <Choice label="Zoom out" onClick={() => controls.zoom(1 / 1.5)}>
          <Minus size={15} aria-hidden />
        </Choice>
        <Choice label="Zoom in" onClick={() => controls.zoom(1.5)}>
          <Plus size={15} aria-hidden />
        </Choice>
      </Row>
      {/* Where there is little room the movement needs it, and the buttons above it do the same. */}
      <Row title="Assembly" className={s.roomOnly}>
        <input
          ref={slider}
          type="range"
          min={0}
          max={1}
          step={0.002}
          defaultValue={controls.share()}
          aria-label="How far it is taken apart"
          onChange={(e) => controls.go(Number(e.target.value))}
          className={s.slider}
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
