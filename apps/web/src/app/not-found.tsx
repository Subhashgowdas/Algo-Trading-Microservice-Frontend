import { Button } from '@algotrade/ui/button';
import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="grid max-w-sm justify-items-center gap-3 text-center">
        <p className="num text-4xl font-semibold text-fg-subtle">404</p>
        <h1 className="text-lg font-semibold">Page not found</h1>
        <p className="text-sm text-fg-muted">The address may be mistyped, or the page has moved.</p>
        <Button asChild variant="secondary">
          <Link href="/app">Go to the app</Link>
        </Button>
      </div>
    </main>
  );
}
