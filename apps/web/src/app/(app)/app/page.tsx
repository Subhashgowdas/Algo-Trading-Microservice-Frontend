import type { BrokerAccountView } from '@algotrade/api-client';
import { Badge } from '@algotrade/ui/badge';
import { Button } from '@algotrade/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@algotrade/ui/card';
import { Skeleton } from '@algotrade/ui/skeleton';
import { CheckCircle2, Circle } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { formatTime } from '@/lib/format';
import { getBrokerAccounts } from '@/server/data/brokers';
import { loadSignedIn } from '@/server/data/signed-in';
import { requireSession } from '@/server/session/current';

export const metadata: Metadata = { title: 'Overview' };

export default function OverviewPage() {
  return (
    <div className="mx-auto grid max-w-5xl gap-6">
      <div className="grid gap-1">
        <h1 className="text-lg font-semibold tracking-tight">Overview</h1>
        <p className="text-sm text-fg-muted">Your broker connection and what to set up next.</p>
      </div>
      <Suspense fallback={<OverviewSkeleton />}>
        <OverviewContent />
      </Suspense>
    </div>
  );
}

async function OverviewContent() {
  await requireSession('/app');
  const accounts = await loadSignedIn(getBrokerAccounts, '/app');
  const connected = accounts.filter((a) => a.connected);

  const steps = [
    { done: true, label: 'Create your account' },
    { done: accounts.length > 0, label: 'Save your broker API credentials' },
    { done: connected.length > 0, label: "Connect today's broker session" },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Broker connection</CardTitle>
          <CardDescription>
            Broker sessions end every morning; connect again each trading day.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          {accounts.length === 0 ? (
            <p className="text-sm text-fg-muted">No broker account yet.</p>
          ) : (
            accounts.map((account) => <BrokerRow key={account.brokerCode} account={account} />)
          )}
          <Button asChild variant="secondary" className="justify-self-start">
            <Link href="/app/settings/brokers">Manage brokers</Link>
          </Button>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Getting started</CardTitle>
          <CardDescription>Trading screens open once a broker is connected.</CardDescription>
        </CardHeader>
        <CardContent>
          <ol className="grid gap-2.5">
            {steps.map((step) => (
              <li key={step.label} className="flex items-center gap-2.5 text-sm">
                {step.done ? (
                  <CheckCircle2 className="size-4 text-up" aria-label="Done" />
                ) : (
                  <Circle className="size-4 text-fg-subtle" aria-label="To do" />
                )}
                <span className={step.done ? 'text-fg-muted line-through' : undefined}>
                  {step.label}
                </span>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}

function BrokerRow({ account }: { account: BrokerAccountView }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2.5">
      <div className="grid">
        <span className="text-sm font-medium">{account.displayName ?? account.brokerCode}</span>
        <span className="text-xs text-fg-subtle">
          {account.connected
            ? `Session until ${formatTime(account.sessionExpiresAt)}`
            : 'Not connected today'}
        </span>
      </div>
      <Badge tone={account.connected ? 'up' : 'warn'}>
        {account.connected ? 'Connected' : 'Offline'}
      </Badge>
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Skeleton className="h-52" />
      <Skeleton className="h-52" />
    </div>
  );
}
