import type { ReactNode } from 'react';
import { ui } from './ui';

type Props = { title: string; children: ReactNode; onHome?: () => void };

/**
 * Takes the place of a page that cannot be shown: the duck of the logo, gray and with a cross for an eye.
 * Without onHome the front page loads anew, which also clears a broken state.
 */
// eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full load is the point here
export default function ErrorView({ title, children, onHome = () => location.assign('/') }: Props) {
  return (
    <div className="flex flex-col items-center px-5 py-16 text-center max-[760px]:py-10" role="alert">
      <img src="/duck-sad.svg" width={208} height={192} alt="" className="h-auto w-52 max-[760px]:w-40" />
      <h1 className="mt-9 mb-2.5">{title}</h1>
      <p className="m-0 max-w-[420px] text-[15px] leading-[1.6] text-balance text-ink-2">{children}</p>
      <button type="button" className={`${ui.button} mt-4`} onClick={onHome}>
        Go to the front page
      </button>
    </div>
  );
}
