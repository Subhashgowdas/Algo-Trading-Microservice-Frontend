/** TanStack Query keys, shared by server prefetch and client queries so hydration lines up. */
export const brokerKeys = {
  all: ['brokers'] as const,
  catalogue: () => [...brokerKeys.all, 'catalogue'] as const,
  accounts: () => [...brokerKeys.all, 'accounts'] as const,
};

export const sessionKeys = {
  all: ['auth', 'sessions'] as const,
};
