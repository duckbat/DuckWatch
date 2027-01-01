import type { ReactNode } from 'react';
import { errorView as s, ui } from './styles';

type Props = { title: string; children: ReactNode; onHome?: () => void };

/**
 * Takes the place of a page that cannot be shown: the duck of the logo, gray and with a cross for an eye.
 * Without onHome the front page loads anew, which also clears a broken state.
 */
// eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full load is the point here
export default function ErrorView({ title, children, onHome = () => location.assign('/') }: Props) {
  return (
    <div className={s.view} role="alert">
      <img src="/duck-sad.webp" width={208} height={192} alt="" className={s.duck} />
      <h1 className="mt-9 mb-2.5">{title}</h1>
      <p className={s.text}>{children}</p>
      <button type="button" className={`${ui.button} mt-4`} onClick={onHome}>
        Go to the front page
      </button>
    </div>
  );
}
