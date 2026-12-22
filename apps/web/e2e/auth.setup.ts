import { expect, test as setup } from '@playwright/test';

const STATE = 'e2e/.auth/user.json';

/** Signs the test user in once through the real login page; the tests reuse the session. */
setup('sign in', async ({ page }) => {
  const email = process.env.E2E_EMAIL;
  const password = process.env.E2E_PASSWORD;
  if (!email || !password) {
    throw new Error(
      'Set E2E_EMAIL and E2E_PASSWORD (a dedicated test account) in apps/web/.env.e2e. See e2e/README.md.',
    );
  }
  await page.goto('/login?next=/app/trading');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/app\/trading/);
  await page.context().storageState({ path: STATE });
});
