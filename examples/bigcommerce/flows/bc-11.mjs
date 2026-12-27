// Chapter 11: Payments
// Walked live in the sandbox 2026-12-22. A tour; nothing is activated (a real provider needs your
// business details and bank account). Settings > Payments: the currency, BigCommerce Payments (by
// PayPal) and Stripe up top, Buy Now Pay Later and Fastlane, then Additional providers: offline
// methods and the full list of online gateways (Authorize.Net and NMI among them), and the test
// credit card switch used for test orders.
import { ADMIN } from '../lib/bc.mjs';
export { signedOut } from '../lib/bc.mjs';
import { finder } from '../lib/ui.mjs';

export const title = 'Chapter 11: Payments';
export const video = 'bc-ch11-payments';
export const start = `${ADMIN}/dashboard`;

export async function prepare() {} // nothing is saved

export async function run(a) {
  const { page, click, hover, soft, step, wait } = a;
  const { app, find } = finder(page, wait);
  const text = (t, timeout) => find((r) => r.getByText(t, { exact: true }), timeout);
  // an accordion section under Additional providers: open it if what's inside isn't showing
  const expand = async (header, inside) => {
    const shown = await app.getByText(inside, { exact: true }).first().isVisible().catch(() => false);
    if (!shown) await click(await text(header), { pause: 1500 });
  };

  step('Settings > Payments');
  await page.goto(`${ADMIN}/settings/payment`, { waitUntil: 'domcontentloaded' });
  await wait(4500);
  await a.ensureCursor();
  await soft('currency', async () => hover(await find((r) => r.getByText(/show payment methods for/i)), { pause: 1500 }));

  step('the providers up top');
  await soft('bigcommerce payments', async () => {
    await hover(await find((r) => r.getByText(/one checkout for cards, paypal/i)), { pause: 2000 });
    await hover(await find((r) => r.getByRole('button', { name: /activate bigcommerce payments/i }).or(r.getByText('Activate BigCommerce Payments', { exact: true }))), { pause: 2000 });
  });
  await soft('stripe', async () => hover(await find((r) => r.getByText(/increase conversion and fight fraud/i)), { pause: 2500 }));
  await soft('buy now pay later', async () => hover(await text('Buy Now, Pay Later'), { pause: 2000 }));
  await soft('fastlane', async () => hover(await find((r) => r.getByText(/fastlane by paypal lets you/i)), { pause: 2000 }));

  step('additional providers: offline');
  await soft('offline', async () => {
    await hover(await text('Additional providers'), { pause: 1200 });
    await expand('Offline payment methods', 'Bank deposit');
    for (const m of ['Bank deposit', 'Cash on delivery', 'Pay in-store']) {
      await soft(m, async () => hover(await text(m, 4000), { pause: 900 }));
    }
  });

  step('additional providers: online gateways');
  await soft('online', async () => {
    await expand('Online payment methods', 'Authorize.Net');
    for (const m of ['Authorize.Net', 'Braintree', 'NMI', 'PayPal', 'Square', 'Stripe']) {
      await soft(m, async () => hover(await text(m, 4000), { pause: 1200 }));
    }
  });

  step('test mode: test credit card payments');
  await soft('test payments', async () => {
    await hover(await text('Enable test credit card payments'), { pause: 2000 });
    await hover(await find((r) => r.getByText(/to process test orders/i)), { pause: 3000 });
  });
  await wait(1500);
}
