import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { pageTitle, watchTitle } from '../../../components/state/page-title';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const id = decodeURIComponent((await params).id);
  // Loaded on demand, so the 15 MB catalog does not slow the first visit to other pages.
  const { findCatalogModel } = await import('../../../lib/catalog');
  const model = findCatalogModel(id);
  if (!model) notFound();
  return {
    title: pageTitle({ view: 'watch', id }, model),
    description: `Market price, price history and listings for the ${watchTitle(model)}.`,
    alternates: { canonical: `/watch/${encodeURIComponent(id)}` },
  };
}

// The same app as the main page, which reads the watch from the address. A click between the two loads nothing anew.
export { default } from '../../page';
