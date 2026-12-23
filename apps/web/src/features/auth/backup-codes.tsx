'use client';

import { Button } from '@algotrade/ui/button';
import { toast } from '@algotrade/ui/toaster';
import { Copy, Download } from 'lucide-react';

/**
 * Backup codes, shown once right after they are made (auth-service keeps only their hashes).
 * Each signs in once when the authenticator app is not at hand.
 */
export function BackupCodes({ codes }: { codes: string[] }) {
  const text = `AlgoTrade backup codes\nEach code works once. Keep them somewhere safe.\n\n${codes.join('\n')}\n`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Backup codes copied');
    } catch {
      toast.error('Could not copy. Select the codes and copy them by hand.');
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'algotrade-backup-codes.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="grid gap-3">
      <ol
        aria-label="Backup codes"
        className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-xl border border-border-strong bg-surface p-4 font-mono text-[15px] tracking-wide select-all"
      >
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ol>
      <div className="flex gap-2">
        <Button
          variant="secondary"
          onClick={() => void copy()}
          className="h-10 flex-1 rounded-full"
        >
          <Copy aria-hidden /> Copy
        </Button>
        <Button variant="secondary" onClick={download} className="h-10 flex-1 rounded-full">
          <Download aria-hidden /> Download
        </Button>
      </div>
    </div>
  );
}
