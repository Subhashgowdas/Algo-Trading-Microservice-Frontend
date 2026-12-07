'use client';

import { Toaster as Sonner } from 'sonner';

export { toast } from 'sonner';

/** The app's single toaster (bottom right, themed with the design tokens). */
export function Toaster() {
  return (
    <Sonner
      position="bottom-right"
      closeButton
      toastOptions={{
        classNames: {
          toast: '!bg-surface !text-fg !border-border',
          description: '!text-fg-muted',
        },
      }}
    />
  );
}
