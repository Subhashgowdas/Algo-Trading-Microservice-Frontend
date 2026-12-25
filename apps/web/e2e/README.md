# End-to-end tests (Playwright)

They drive the real web app, signed in as a **dedicated test account**, on **Paper** only. Nothing
is ever sent to a live broker. Place, modify, cancel, exit and baskets run against the real
order-service; the GTT and "Unknown" screens are fed fake order-service answers, because paper has
no GTTs and always answers (the order core's GTT and Unknown handling is tested in order-service).

## Once

1. Register a separate account in the app (for example a `+e2e` alias of your email). When the
   two-factor setup page shows the QR code, copy the setup key under it: the tests compute the
   sign-in code from it, like an authenticator app.
2. As an admin, give it a role with **Place orders**, and set that role's trading rules under
   Trading defaults. Make them roomy enough for repeated runs: each run places about six paper
   plans on new instruments and closes or cancels them all, but they count towards "entries per
   day". Leave the kill switch off.
3. Create `apps/web/.env.e2e` (git-ignored):

   ```
   E2E_EMAIL=you+e2e@example.com
   E2E_PASSWORD=...
   E2E_TOTP_SECRET=...        # the two-factor setup key (base32)
   # E2E_BASE_URL=http://localhost:3000
   ```

4. `pnpm exec playwright install chromium` (once per machine).

## Run

With auth-service, order-service and the web app running:

```
pnpm --filter @algotrade/web e2e
```

A failure keeps a trace and a screenshot: `pnpm --filter @algotrade/web exec playwright show-report`.
