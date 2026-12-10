import { Skeleton } from '@algotrade/ui/skeleton';
import type { Metadata } from 'next';
import { Suspense } from 'react';

import { BrokerAccounts } from '@/features/brokers/broker-accounts';
import { getBrokerAccounts, getBrokerCatalogue } from '@/server/data/brokers';
import { loadSignedIn } from '@/server/data/signed-in';
import { serverEnv } from '@/server/env';
import { requireSession } from '@/server/session/current';

export const metadata: Metadata = { title: 'Brokers' };

const PATH = '/app/settings/brokers';

export default function BrokersPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64" />}>
      <Brokers />
    </Suspense>
  );
}

async function Brokers() {
  await requireSession(PATH);
  const [catalogue, accounts] = await loadSignedIn(
    () => Promise.all([getBrokerCatalogue(), getBrokerAccounts()]),
    PATH,
  );
  return (
    <BrokerAccounts
      initialCatalogue={catalogue}
      initialAccounts={accounts}
      appOrigin={serverEnv().appOrigin}
    />
  );
}
