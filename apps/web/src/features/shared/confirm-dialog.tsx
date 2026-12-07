'use client';

import { Button } from '@algotrade/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTrigger } from '@algotrade/ui/dialog';
import { type ReactElement, type ReactNode, useState } from 'react';

interface ConfirmDialogProps {
  trigger: ReactElement;
  title: ReactNode;
  description: ReactNode;
  confirmLabel: string;
  /** Resolves when done; the dialog stays open (with a spinner) until then. Throw to keep it open. */
  onConfirm: () => Promise<unknown> | undefined;
}

/** A destructive action asked once more. */
export function ConfirmDialog({
  trigger,
  title,
  description,
  confirmLabel,
  onConfirm,
}: ConfirmDialogProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    try {
      await onConfirm();
      setOpen(false);
    } catch {
      // the caller has shown the error; keep the dialog so the user can retry or cancel
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && setOpen(next)}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent title={title} description={description}>
        <div className="flex justify-end gap-2">
          <DialogClose asChild>
            <Button variant="ghost" disabled={busy}>
              Cancel
            </Button>
          </DialogClose>
          <Button variant="danger" loading={busy} onClick={() => void confirm()}>
            {confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
