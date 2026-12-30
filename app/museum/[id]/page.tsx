import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { EXHIBITS, exhibitRoute, findExhibit } from '../../../components/museum/exhibits';
import { pageTitle } from '../../../components/state/page-title';
import { routeUrl } from '../../../components/state/route';

// Any other address is answered as not found before the page is made.
export const dynamicParams = false;
export const generateStaticParams = () => EXHIBITS.map(({ id }) => ({ id }));

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const exhibit = findExhibit(decodeURIComponent((await params).id));
  if (!exhibit) notFound();
  return {
    title: pageTitle({ view: 'museum', id: exhibit.id }),
    description: `${exhibit.name} in 3D, to take apart part by part. ${exhibit.about}`,
    alternates: { canonical: routeUrl(exhibitRoute(exhibit)) },
  };
}

// The same app as the main page, which reads the exhibit from the address.
export { default } from '../../page';
