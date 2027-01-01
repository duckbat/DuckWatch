import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { forBrowser, routeUrl } from '../state/route';
import { cn } from '../ui/styles';
import { exhibitRoute, type Exhibit } from './exhibits';
import { exhibitCard as s } from './styles';

type Props = { exhibit: Exhibit; onOpen: () => void; small?: boolean };

/** An exhibit running on its shelf. It can be dragged to look at it from other sides; a press opens its page. */
export default function ExhibitCard({ exhibit, onOpen, small }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [shown, setShown] = useState<'loading' | 'running' | 'failed'>('loading');
  const open = useEffectEvent(onOpen);

  useEffect(() => {
    const stop = new AbortController();
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        near.disconnect();
        import('./exhibit-run')
          .then(({ runExhibit }) => runExhibit(exhibit, canvas.current!, () => open(), stop.signal))
          .then(() => {
            if (!stop.signal.aborted) setShown('running');
          })
          .catch(() => {
            if (stop.signal.aborted) return;
            stop.abort();
            setShown('failed');
          });
      },
      { rootMargin: '50% 0px' },
    );
    near.observe(canvas.current!);
    return () => {
      near.disconnect();
      stop.abort();
    };
  }, [exhibit]);

  return (
    <li className={s.card}>
      {/* The link below says and does the same for those who do not see it. */}
      <canvas
        ref={canvas}
        aria-hidden
        // Once it runs, it tells a press from a drag itself.
        onClick={shown === 'running' ? undefined : onOpen}
        className={cn(s.canvas, shown === 'running' ? s.running : 'opacity-0')}
      />
      {shown === 'failed' && (
        <img
          src="/duck-sad.webp"
          width={624}
          height={577}
          alt="This one does not show here."
          className={cn(s.failed, small && s.failedSmall)}
        />
      )}
      <div className={cn(s.text, small && s.textSmall)}>
        <h3 className={cn(s.name, small && s.nameSmall)}>
          <a
            id={`open-${exhibit.id}`}
            href={routeUrl(exhibitRoute(exhibit))}
            onClick={(e) => {
              if (forBrowser(e)) return;
              e.preventDefault();
              onOpen();
            }}
            className={s.link}
          >
            {exhibit.name}
          </a>
        </h3>
        <p className={cn(s.about, small && s.aboutSmall)}>{exhibit.about}</p>
      </div>
    </li>
  );
}
