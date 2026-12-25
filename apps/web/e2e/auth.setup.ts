import { createHmac } from 'node:crypto';

import { expect, test as setup } from '@playwright/test';

const STATE = 'e2e/.auth/user.json';

/**
 * Signs the test user in once through the real login page; the tests reuse the session. The test
 * account has two-factor on: E2E_TOTP_SECRET is the setup key shown when it was added (the text
 * under the QR code), so the code is computed here like an authenticator app would.
 */
setup('sign in', async ({ page }) => {
  const email = process.env.E2E_EMAIL;
  const password = process.env.E2E_PASSWORD;
  const secret = process.env.E2E_TOTP_SECRET;
  if (!email || !password || !secret) {
    throw new Error(
      'Set E2E_EMAIL, E2E_PASSWORD and E2E_TOTP_SECRET (a dedicated test account) in apps/web/.env.e2e. See e2e/README.md.',
    );
  }
  await page.goto('/login?next=/app/trading');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page).toHaveURL(/\/login\/2fa/);
  // The code fills the six boxes and submits itself.
  await page.getByLabel('Authentication code').fill(totp(secret));
  await expect(page).toHaveURL(/\/app\/trading/, { timeout: 30_000 }); // a dev server compiles the page first

  // Without a broker logged in today the app asks once a day, on top of whatever is open: answered
  // here, and remembered in the saved state, so it does not cover a test.
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Later' })
    .click({ timeout: 10_000 })
    .catch(() => undefined);
  await page.context().storageState({ path: STATE });
});

/** RFC 6238: HMAC-SHA1, 30-second steps, 6 digits (what auth-service and the apps use). */
function totp(base32Secret: string, now = Date.now()): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 30_000)));
  const hmac = createHmac('sha1', base32Decode(base32Secret)).update(counter).digest();
  const offset = hmac[hmac.length - 1]! & 0x0f;
  const value = (hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return String(value).padStart(6, '0');
}

function base32Decode(input: string): Buffer {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const char of input.toUpperCase().replace(/[\s=-]/g, '')) {
    const index = alphabet.indexOf(char);
    if (index < 0) throw new Error('E2E_TOTP_SECRET is not a base32 setup key');
    bits += index.toString(2).padStart(5, '0');
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}
