import { type Page, expect, test } from '@playwright/test';

import {
  fillTicket,
  freshInstrument,
  goTo,
  openTrading,
  planRow,
  setPaperPrice,
  showToday,
} from './support';

/** Place, modify, cancel and exit on the paper account, through the real order-service. */

test.beforeEach(async ({ page }) => {
  await openTrading(page);
});

async function newPlan(page: Page) {
  await goTo(page, 'Plans');
  await page.getByRole('button', { name: 'New plan' }).click();
  return page.getByRole('complementary', { name: 'Plan ticket' });
}

test('a market plan fills, its stop is tightened, and it is exited', async ({ page }) => {
  const instrument = freshInstrument();
  await setPaperPrice(page, instrument, 1000);

  const ticket = await newPlan(page);
  await fillTicket(ticket, {
    instrument,
    side: 'Buy',
    entry: 'Market',
    stop: '980',
    target: '1060',
    quantity: '1',
  });
  const place = ticket.getByRole('button', { name: 'Place buy plan' });
  await expect(ticket.getByText('All checks pass')).toBeVisible();
  await expect(place).toBeEnabled();
  await place.click();

  const row = planRow(page, instrument);
  await expect(row.getByText('Open', { exact: true })).toBeVisible();
  await expect(row).toContainText('SL 980');

  // The order book: the entry filled; the stop and target wait at the broker.
  await goTo(page, 'Orders');
  const orders = page.getByRole('row').filter({ hasText: instrument.split(':')[1] as string });
  await expect(orders).toHaveCount(3);
  await expect(orders.filter({ hasText: 'Filled' })).toHaveCount(1);

  // Tighten the stop: it moves closer to the price, never away.
  await goTo(page, 'Plans');
  await row.getByRole('button', { name: 'Change' }).click();
  await row.getByLabel('Stop loss').fill('985');
  await row.getByRole('button', { name: 'Send change' }).click();
  await expect(row).toContainText('SL 985');

  await row.getByRole('button', { name: 'Exit at market' }).click();
  await expect(row).toHaveCount(0);
  await showToday(page);
  await expect(row.getByText(/^Closed/)).toBeVisible();
});

test('a limit plan waits, its entry is lowered, and it is cancelled', async ({ page }) => {
  const instrument = freshInstrument();
  await setPaperPrice(page, instrument, 1000);

  const ticket = await newPlan(page);
  await fillTicket(ticket, {
    instrument,
    side: 'Buy',
    entry: 'Limit',
    entryPrice: '995',
    stop: '975',
    target: '1055',
    quantity: '1',
  });
  const place = ticket.getByRole('button', { name: 'Place buy plan' });
  await expect(place).toBeEnabled();
  await place.click();

  const row = planRow(page, instrument);
  await expect(row.getByText('Waiting for entry')).toBeVisible();
  await expect(row).toContainText('≤ 995');

  // A change may lower the risk or the money set aside, never raise them.
  await row.getByRole('button', { name: 'Change' }).click();
  await row.getByLabel('Entry price').fill('994');
  await row.getByRole('button', { name: 'Send change' }).click();
  await expect(row).toContainText('≤ 994');

  await row.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(row).toHaveCount(0);
  await showToday(page);
  await expect(row.getByText('Cancelled', { exact: true })).toBeVisible();

  await goTo(page, 'Orders');
  await page.getByRole('tab', { name: /^Cancelled/ }).click();
  await expect(
    page.getByRole('row').filter({ hasText: instrument.split(':')[1] as string }),
  ).toHaveCount(1);
});

test('a plan the engine refuses is not placed', async ({ page }) => {
  const instrument = freshInstrument();
  await setPaperPrice(page, instrument, 1000);

  const ticket = await newPlan(page);
  // The stop above the price for a buy: the engine refuses it before anything is sent.
  await fillTicket(ticket, {
    instrument,
    side: 'Buy',
    entry: 'Market',
    stop: '1010',
    target: '1060',
    quantity: '1',
  });
  await expect(ticket.getByText(/check\(s\) fail/)).toBeVisible();
});
