'use client';

import { Alert } from '@algotrade/ui/alert';
import { Badge } from '@algotrade/ui/badge';
import { Button } from '@algotrade/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@algotrade/ui/card';
import { cn } from '@algotrade/ui/cn';
import { FormField } from '@algotrade/ui/form-field';
import { Input } from '@algotrade/ui/input';
import { Skeleton } from '@algotrade/ui/skeleton';
import { toast } from '@algotrade/ui/toaster';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { bff, errorMessage } from '@/lib/bff';
import { formatDateTime } from '@/lib/format';

import type { KillSwitchView } from './model';

const KEY = ['admin', 'kill-switch'] as const;

/**
 * Admin › Trading defaults: the platform kill switch. On, it stops new entries for every trader
 * and cancels their waiting entries; exits and stops keep working. An admin's release is immediate.
 */
export function PlatformKillSwitch() {
  const queryClient = useQueryClient();
  const view = useQuery({
    queryKey: KEY,
    queryFn: ({ signal }) => bff<KillSwitchView>('admin/trading/kill-switch', { signal }),
  });
  const [reason, setReason] = useState('');
  const [confirming, setConfirming] = useState(false);
  const change = useMutation({
    mutationFn: (on: boolean) =>
      on
        ? bff<KillSwitchView>('admin/trading/kill-switch', {
            method: 'POST',
            body: { reason: reason.trim() || null },
          })
        : bff<KillSwitchView>('admin/trading/kill-switch', { method: 'DELETE' }),
    onSuccess: async (next) => {
      setConfirming(false);
      setReason('');
      toast.success(
        next.on
          ? 'Trading stopped for everyone. Waiting entries were cancelled.'
          : 'Trading is open again.',
      );
      queryClient.setQueryData(KEY, next);
      await queryClient.invalidateQueries({ queryKey: ['trading'] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const on = view.data?.on ?? false;
  return (
    <Card className={cn(on && 'border-down/60')}>
      <CardHeader>
        <CardTitle className="flex items-center justify-between gap-2">
          Platform kill switch
          {view.data ? <Badge tone={on ? 'down' : 'neutral'}>{on ? 'On' : 'Off'}</Badge> : null}
        </CardTitle>
        <CardDescription>
          Stops new entries for every trader at once and cancels their waiting entries. Exits always
          work, and open positions keep their stops.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 text-sm">
        {view.isError ? <Alert tone="error">{errorMessage(view.error)}</Alert> : null}
        {view.isPending ? <Skeleton className="h-10" /> : null}
        {view.data && on ? (
          <>
            <p className="text-fg-muted">
              On since {view.data.engagedAt ? formatDateTime(view.data.engagedAt) : '—'}
              {view.data.reason ? <> · “{view.data.reason}”</> : null}
            </p>
            <div>
              <Button
                size="sm"
                variant="secondary"
                loading={change.isPending}
                onClick={() => change.mutate(false)}
              >
                Open trading again
              </Button>
            </div>
          </>
        ) : null}
        {view.data && !on ? (
          confirming ? (
            <div className="grid gap-2">
              <FormField label="Reason" hint="Every trader sees it while trading is stopped.">
                <Input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={300}
                  placeholder="Exchange glitch"
                  autoFocus
                />
              </FormField>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="danger"
                  loading={change.isPending}
                  onClick={() => change.mutate(true)}
                >
                  Stop trading for everyone
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <div>
              <Button size="sm" variant="danger" onClick={() => setConfirming(true)}>
                Turn on platform kill switch
              </Button>
            </div>
          )
        ) : null}
      </CardContent>
    </Card>
  );
}
