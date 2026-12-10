'use client';

/** Last resort when the root layout itself fails: no app styles or providers are available. */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          fontFamily: 'system-ui, sans-serif',
          background: '#0b0e14',
          color: '#e6e8ee',
          display: 'grid',
          placeItems: 'center',
          minHeight: '100dvh',
          margin: 0,
        }}
      >
        <div style={{ maxWidth: 360, textAlign: 'center', display: 'grid', gap: 12 }}>
          <h1 style={{ fontSize: 18, margin: 0 }}>AlgoTrade could not load</h1>
          <p style={{ fontSize: 14, opacity: 0.7, margin: 0 }}>
            Please try again.{error.digest ? ` Reference: ${error.digest}` : ''}
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              padding: '8px 14px',
              borderRadius: 6,
              border: '1px solid #333',
              background: '#1a1f2b',
              color: 'inherit',
              cursor: 'pointer',
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
