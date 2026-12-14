import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { BrokerCatalogueAdmin } from '@/features/admin/broker-catalogue';
import { requireSession } from '@/server/session/current';
import { isBrokerAdmin } from '@/server/session/scopes';

export const metadata: Metadata = { title: 'Broker catalogue' };

/** Admins only: the page is hidden from others, and broker-service checks scope broker:admin on every call. */
export default async function BrokerCataloguePage() {
  const { session } = await requireSession('/app/admin/brokers');
  if (!isBrokerAdmin(session)) notFound();
  return (
    <div className="mx-auto grid max-w-6xl gap-6">
      <div className="grid gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Broker catalogue</h1>
        <p className="text-sm text-fg-muted">
          Endpoints, dictionaries, rules and the credential form of each broker. Draft, validate,
          review, publish; roll back from the history.
        </p>
      </div>
      <BrokerCatalogueAdmin />
    </div>
  );
}
