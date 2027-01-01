import type { Metadata, Viewport } from 'next';
import { HOME_TITLE } from '../components/state/page-title';
import { siteUrl } from '../lib/server/site-url';
import './globals.css';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#fdfcf9',
};

export async function generateMetadata(): Promise<Metadata> {
  return {
    metadataBase: await siteUrl(),
    title: HOME_TITLE,
    description:
      'Market prices for over 40,000 watch references, gathered from classifieds, forums, shops and auction houses.',
    icons: { icon: '/icon.png' },
    openGraph: { siteName: 'DuckWatch', type: 'website', images: [{ url: '/share.jpg', width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image' },
  };
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
