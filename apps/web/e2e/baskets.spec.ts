import { expect, test } from '@playwright/test';

import { fillTicket, freshInstrument, goTo, openTrading, setPaperPrice } from './support';

/** A basket on paper: built with the plan ticket, saved, checked for margin, placed, then closed. */
test('a basket is built, checked, placed in order and its positions exited', async ({ page }) => {
  const first = freshInstrument();
  const second = freshInstrument();
  await setPaperPrice(page, first, 1000);
  await setPaperPrice(page, second, 500);
  await openTrading(page);
  await goTo(page, 'Baskets');

  const name = `E2E ${Date.now()}`;
  await page.getByLabel('New basket name').fill(name);
  await page.getByRole('button', { name: 'Create the basket' }).click();
  await expect(page.getByLabel('Basket name', { exact: true })).toHaveValue(name);

  await page.getByRole('button', { name: 'Add a plan' }).click();
  const ticket = page.locator('form').filter({ hasText: 'Stop loss' }).last();
  await fillTicket(ticket, {
    instrument: first,
    side: 'Buy',
    entry: 'Market',
    stop: '980',
    target: '1060',
    quantity: '1',
  });
  await ticket.getByRole('button', { name: 'Add buy to the basket' }).click();
  await fillTicket(ticket, {
    instrument: second,
    side: 'Buy',
    entry: 'Market',
    stop: '490',
    target: '530',
    quantity: '2',
  });
  await ticket.getByRole('button', { name: 'Add buy to the basket' }).click();

  const items = page.getByRole('listitem').filter({ hasText: /qty \d/ });
  await expect(items).toHaveCount(2);
  await expect(items.nth(0)).toContainText(first.split(':')[1] as string);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Not saved')).toHaveCount(0);

  // Checked for margin: both would be taken; paper sets aside each entry's full value.
  await page.getByRole('button', { name: 'Check margin' }).click();
  await expect(page.getByText('2 of 2 would be taken now')).toBeVisible();
  await expect(page.getByText('Would be taken: 1 at')).toBeVisible();

  await page.getByRole('button', { name: 'Place all' }).click();
  await page.getByRole('button', { name: 'Place 2' }).click();
  await expect(page.getByText('All 2 placed.').first()).toBeVisible();
  // Each item keeps its own answer beside the plan it became.
  await expect(items.filter({ hasText: /Plan \d+: Open/ })).toHaveCount(2);
  await expect(items.filter({ hasText: 'Placed' })).toHaveCount(2);

  // Both plans are open, so there is nothing left to place: nothing is doubled.
  await expect(page.getByRole('button', { name: 'Place all' })).toBeDisabled();

  // Close both positions from Positions.
  await goTo(page, 'Positions');
  for (const instrument of [first, second]) {
    const row = page.getByRole('row').filter({ hasText: instrument.split(':')[1] as string });
    await row.getByRole('button', { name: 'Exit' }).click();
    await expect(row).toHaveCount(0);
  }

  // The list opens on its first basket: pick this one before deleting it.
  await goTo(page, 'Baskets');
  await page.getByRole('button', { name }).click();
  await expect(page.getByLabel('Basket name', { exact: true })).toHaveValue(name);
  await page.getByRole('button', { name: 'Delete the basket' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByRole('button', { name })).toHaveCount(0);
});
