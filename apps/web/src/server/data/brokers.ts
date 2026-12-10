import 'server-only';

import type { BrokerAccountView, BrokerSummary } from '@algotrade/api-client';

import { bearer, brokerClient, unwrap, withAccessToken } from '../backend';

/** Supported brokers and the credential form each one needs (GET /api/v1/brokers). */
export function getBrokerCatalogue(): Promise<BrokerSummary[]> {
  return withAccessToken(async (token) =>
    unwrap(await brokerClient().GET('/api/v1/brokers', { headers: bearer(token) })),
  );
}

/** The user's broker accounts with masked credentials and connection state. */
export function getBrokerAccounts(): Promise<BrokerAccountView[]> {
  return withAccessToken(async (token) =>
    unwrap(await brokerClient().GET('/api/v1/broker/accounts', { headers: bearer(token) })),
  );
}
