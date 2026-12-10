'use client';

import { Alert } from '@algotrade/ui/alert';
import { Button } from '@algotrade/ui/button';
import { useEffect } from 'react';

/** A failed page inside the shell: the navigation stays usable, the user can retry. */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="mx-auto grid max-w-lg gap-4 py-10">
      <Alert tone="error">
        <strong className="font-medium">This page could not load.</strong>
        <span className="text-fg-muted">
          A service may be unavailable. Try again in a moment.
          {error.digest ? ` Reference: ${error.digest}` : null}
        </span>
      </Alert>
      <Button variant="secondary" className="justify-self-start" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
