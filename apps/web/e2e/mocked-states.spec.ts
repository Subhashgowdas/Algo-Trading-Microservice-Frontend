import { expect, test } from '@playwright/test';

import { bookOrder, entryOrder, gtt, plan } from './fixtures';
import { goTo, openTrading } from './support';

/**
 * Screens paper cannot produce: GTTs (paper has none) and an order whose send had no answer
 * (paper always answers). order-service's answers are replaced; what is checked is what the
 * screens show and allow. The order core behind them is tested in order-service.
 */

const json = (body: unknown) => ({
  status: 200,
  contentType: 'application/json',
  body: JSON.stringify(body),
});

test('GTTs show their state, and only a settled entry can be changed or deleted', async ({
  page,
}) => {
  await page.route(/\/api\/bff\/trading\/gtts$/, (route) =>
    route.fulfill(
      json([
        gtt({ id: 71 }),
        gtt({
          id: 72,
          planId: 902,
          instrument: 'NSE:MOCKTWO',
          state: 'UNKNOWN',
          brokerGttId: null,
        }),
        gtt({
          id: 73,
          planId: 903,
          instrument: 'NSE:MOCKOCO',
          role: 'PROTECT',
          side: 'SELL',
          triggerPrice: 1450,
          limitPrice: 1435.5,
          targetTrigger: 1600,
          targetLimit: 1600,
        }),
        gtt({
          id: 70,
          planId: 900,
          instrument: 'NSE:MOCKOLD',
          state: 'TRIGGERED',
          firedLeg: 'ENTRY',
        }),
      ]),
    ),
  );
  await page.route(/\/api\/bff\/trading\/plans\/901\/cancel$/, (route) =>
    route.fulfill(json(plan({ status: 'CANCELLED' }))),
  );
  await openTrading(page);
  await goTo(page, 'GTT');

  const entry = page.getByRole('listitem').filter({ hasText: 'MOCKCO' });
  await expect(entry).toContainText('Buy 5 when the price reaches 1,500');
  await expect(entry.getByText('Active', { exact: true })).toBeVisible();
  await expect(entry.getByRole('button', { name: 'Change trigger' })).toBeEnabled();

  // No answer yet for this one: it is looked for at the broker, never sent again.
  const checking = page.getByRole('listitem').filter({ hasText: 'MOCKTWO' });
  await expect(checking.getByText('Checking', { exact: true })).toBeVisible();
  await expect(checking.getByRole('button', { name: 'Change trigger' })).toBeDisabled();

  // A position's stop and target: removed only by exiting the position.
  const oco = page.getByRole('listitem').filter({ hasText: 'MOCKOCO' });
  await expect(oco).toContainText('Sell 5 at the stop 1,450 (limit 1,435.5) or the target 1,600');
  await expect(oco).toContainText('to remove it, exit the position');
  await expect(oco.getByRole('button', { name: 'Delete' })).toHaveCount(0);

  const fired = page.getByRole('listitem').filter({ hasText: 'MOCKOLD' });
  await expect(fired.getByText('Triggered', { exact: true })).toBeVisible();
  await expect(fired.getByRole('button')).toHaveCount(0);

  await entry.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('MOCKCO: GTT deleted, plan cancelled.')).toBeVisible();
});

test('an order the broker did not answer is shown as checking, and cannot be changed', async ({
  page,
}) => {
  await page.route(/\/api\/bff\/trading\/orders$/, (route) =>
    route.fulfill(
      json([
        bookOrder(),
        bookOrder({
          id: 5000,
          planId: 900,
          instrument: 'NSE:MOCKOLD',
          status: 'FILLED',
          filledQuantity: 5,
          averagePrice: 1490,
          planStatus: 'OPEN',
        }),
      ]),
    ),
  );
  await page.route(/\/api\/bff\/trading\/plans\?/, (route) =>
    route.fulfill(json([plan({ orders: [entryOrder()] })])),
  );
  await openTrading(page);

  await goTo(page, 'Orders');
  const unknown = page.getByRole('row').filter({ hasText: 'MOCKCO' });
  await expect(unknown).toContainText('Checking with broker');
  await expect(unknown.getByRole('button', { name: 'Change' })).toBeDisabled();
  await expect(unknown.getByRole('button', { name: 'Change' })).toHaveAttribute(
    'title',
    'Checking the order with the broker first.',
  );
  await expect(page.getByRole('tab', { name: /^Open/ })).toContainText('1');

  await goTo(page, 'Plans');
  const row = page.getByRole('listitem').filter({ hasText: 'NSE:MOCKCO' }).first();
  await expect(row).toContainText('Checking an order with the broker: it is never sent twice.');
  await expect(row.getByRole('button', { name: 'Change' })).toBeDisabled();
});
