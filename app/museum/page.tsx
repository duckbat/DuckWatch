import type { Metadata } from 'next';
import { pageTitle } from '../../components/state/page-title';

export const metadata: Metadata = {
  title: pageTitle({ view: 'museum' }),
  description: 'Movements and tourbillons running in 3D, to take apart down to the last screw.',
  alternates: { canonical: '/museum' },
};

// The same app as the main page, which reads from the address that this is the museum.
export { default } from '../page';
