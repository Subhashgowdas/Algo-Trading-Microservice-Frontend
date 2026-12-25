import { type Locator, type Page, expect, test } from '@playwright/test';

/** An instrument no one else uses, so each test has its own paper price and plans. */
export function freshInstrument(): string {
  const stamp = Date.now().toString(36).toUpperCase();
  const random = Math.floor(Math.random() * 36 ** 3)
    .toString(36)
    .toUpperCase();
  return `NSE:E2E${stamp}${random}`;
}

/** Sets paper prices, as the "Simulated prices" panel does (orders that reach them fill). */
export async function setPaperPrice(page: Page, instrument: string, price: number): Promise<void> {
  // Requests made outside the page carry no Origin, which the app requires of every write.
  const origin = new URL(test.info().project.use.baseURL as string).origin;
  const response = await page.request.put('/api/bff/paper/prices', {
    headers: { origin, 'x-algotrade-request': '1' },
    data: { prices: [{ instrument, price }] },
  });
  expect(response.ok(), await response.text()).toBe(true);
}

/** The trading workspace, on Paper (it always opens there), with nothing blocking a plan. */
export async function openTrading(page: Page): Promise<void> {
  await page.goto('/app/trading');
  await expect(page.getByText('Paper', { exact: true }).first()).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Rules not set' }),
    'The test account’s role needs its trading rules set (see e2e/README.md).',
  ).toHaveCount(0);
}

export async function goTo(page: Page, section: string): Promise<void> {
  await page
    .getByRole('navigation', { name: 'Workspace' })
    .getByRole('button', { name: section })
    .click();
}

export interface TicketInput {
  instrument: string;
  side: 'Buy' | 'Sell';
  entry: 'Market' | 'Limit';
  entryPrice?: string;
  stop: string;
  target: string;
  quantity?: string;
}

/** Fills the plan ticket on screen (the one in the side panel, or a basket's). */
export async function fillTicket(page: Page | Locator, t: TicketInput): Promise<void> {
  // Escape would close the ticket panel: the search list is closed by clicking into another field.
  await page.getByRole('radiogroup', { name: 'Side' }).getByRole('radio', { name: t.side }).click();
  await page
    .getByRole('radiogroup', { name: 'Entry' })
    .getByRole('radio', { name: t.entry })
    .click();
  if (t.entryPrice) await page.getByLabel('Entry price').fill(t.entryPrice);
  await page.getByLabel('Stop loss').fill(t.stop);
  await page.getByLabel('Target').fill(t.target);
  if (t.quantity) await page.getByLabel('Quantity').fill(t.quantity);
  await page.getByPlaceholder(/^Search:/).fill(t.instrument);
  await page.getByLabel('Stop loss').click();
}

/** The Plans list opens on what is open; a closed or cancelled plan is under Today. */
export async function showToday(page: Page): Promise<void> {
  await page.getByRole('tab', { name: 'Today', exact: true }).click();
}

/** The plan's row in the Plans list. */
export function planRow(page: Page, instrument: string) {
  return page.getByRole('listitem').filter({ hasText: instrument }).first();
}
