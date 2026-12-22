# AlgoTrade frontend

The web app for AlgoTrade: a Next.js 16 app with a server-side session (BFF) in front of the Spring
services in `../Algo-Trading-Microservice-Backend`.

| Folder                | What it is                                                                            |
| --------------------- | ------------------------------------------------------------------------------------- |
| `apps/web`            | The Next.js app: pages, Server Actions, the BFF route `/api/bff/*`, sessions in Redis |
| `packages/ui`         | Design tokens (Tailwind 4) and components                                             |
| `packages/domain`     | Validation schemas, API problem type, money helpers; no React, no Next                |
| `packages/api-client` | Types generated from the services' OpenAPI specs, typed clients (server only)         |
| `packages/config`     | Shared TypeScript and ESLint settings                                                 |
| `auth-frontend`       | The old Vite app; kept until the new app does everything it did                       |

## How sign-in works

The browser never holds a token. On sign-in the server keeps the access and refresh tokens in Redis,
encrypted (AES-256-GCM), and gives the browser only an `HttpOnly` session cookie
(`__Host-at_session` over HTTPS). Every API call goes to `/api/bff/...` on the same origin; the BFF
checks an allowlist and the request's origin, adds the access token, refreshes it when needed (one
refresh at a time per session, across instances), and forwards the call.

## Prerequisites

Node.js 22.12+, and pnpm through corepack: `corepack enable` (the version is pinned in
`package.json`). Redis on `localhost:6379`, and auth-service and broker-service running (see the
backend README).

## Run locally

```bash
pnpm install
cp apps/web/.env.example apps/web/.env.local   # then set SESSION_ENCRYPTION_KEY: openssl rand -base64 32
pnpm dev                                        # http://localhost:3000
```

The Zerodha redirect URL in the Kite developer console must be `http://localhost:3000/ZERODHA/callback`.

## Checks

```bash
pnpm check          # lint, typecheck and tests in every package
pnpm build          # production build
pnpm format         # Prettier
```

CI (`.github/workflows/ci.yml`) runs the same on every push and pull request.

End-to-end tests (Playwright) drive the running app on Paper, signed in as a dedicated test account:
`pnpm --filter @algotrade/web e2e`. They are not part of `pnpm check` or CI, since they need the whole stack
running. Setup: [apps/web/e2e/README.md](apps/web/e2e/README.md).

## Backend API types

After a backend API change, with both services running in the dev profile:

```bash
pnpm api:pull       # saves the OpenAPI specs to packages/api-client/openapi/
pnpm api:generate   # regenerates packages/api-client/src/generated/
```

## Dependency rules

`pnpm-workspace.yaml` sets `minimumReleaseAge: 1440`: a package version must be a day old before it
can be installed, which keeps out most hijacked releases. Versions are pinned exactly.
