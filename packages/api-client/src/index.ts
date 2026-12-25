import createClient, { type Client, type ClientOptions } from 'openapi-fetch';

import type { components as AuthComponents, paths as AuthPaths } from './generated/auth';
import type { components as BrokerComponents, paths as BrokerPaths } from './generated/broker';

/**
 * Typed clients for the Spring services, generated from their OpenAPI specs. Used only on the
 * server (the BFF): the browser never calls the services directly.
 */
export type AuthClient = Client<AuthPaths>;
export type BrokerClient = Client<BrokerPaths>;

export function createAuthClient(options: ClientOptions): AuthClient {
  return createClient<AuthPaths>(options);
}

export function createBrokerClient(options: ClientOptions): BrokerClient {
  return createClient<BrokerPaths>(options);
}

type AuthSchemas = AuthComponents['schemas'];
type BrokerSchemas = BrokerComponents['schemas'];

export type AuthResponse = AuthSchemas['AuthResponse'];
export type SessionView = AuthSchemas['SessionView'];
export type UserProfile = AuthSchemas['UserProfileResponse'];
export type BrokerSummary = BrokerSchemas['BrokerSummary'];
export type CredentialField = BrokerSchemas['CredentialField'];
export type BrokerAccountView = BrokerSchemas['BrokerAccountView'];
/** NOT_CONNECTED (never logged in), EXPIRED, EXPIRING_SOON or LIVE. */
export type SessionState = NonNullable<BrokerAccountView['sessionState']>;
export type BrokerLoginUrl = BrokerSchemas['BrokerLoginUrlResponse'];

export type { AuthPaths, BrokerPaths };
