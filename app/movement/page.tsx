import type { Metadata } from 'next';
import { pageTitle } from '../../components/state/page-title';

export const metadata: Metadata = {
  title: pageTitle({ view: 'movement' }),
  description: 'A 3D Rolex calibre 3235 to take apart, run at any speed and look at part by part.',
  alternates: { canonical: '/movement' },
};

// The same app as the main page, which reads from the address that this is the movement.
export { default } from '../page';
