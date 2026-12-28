'use client';
import ErrorView from '../components/ui/error-view';

/** Shown when the app itself breaks. */
export default function ErrorPage() {
  return (
    <main className="grid min-h-dvh place-items-center bg-page text-ink">
      <ErrorView title="Something went wrong">
        This page stopped working. You can start over from the front page.
      </ErrorView>
    </main>
  );
}
