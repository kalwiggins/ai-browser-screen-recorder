// Chapter 10: Sales tax
// Walked live in the sandbox 2026-12-22. A tour, no rates saved: Settings > Tax (automatic tax
// services like Avalara, Basic Tax, store tax settings), Basic Tax's rates and zones (the default
// zone), and the Add a tax zone form (countries, subdivisions or postal codes; prices shown with
// or without tax), left without saving. Real rates depend on where you owe tax: talk to your accountant.
import { ADMIN } from '../lib/bc.mjs';
export { signedOut } from '../lib/bc.mjs';
import { finder } from '../lib/ui.mjs';

export const title = 'Chapter 10: Sales tax';
export const video = 'bc-ch10-sales-tax';
export const start = `${ADMIN}/dashboard`;

export async function prepare() {} // nothing is saved, so nothing to reset

export async function run(a) {
  const { page, click, hover, scroll, soft, step, wait } = a;
  const { app, find } = finder(page, wait);
  const open = async (path) => {
    await page.goto(`${ADMIN}${path}`, { waitUntil: 'domcontentloaded' });
    await wait(4000);
    await a.ensureCursor();
  };

  step('Settings > Tax');
  await open('/settings/tax');
  await soft('automatic tax', async () => {
    await hover(await find((r) => r.getByText('Recommended services', { exact: true })), { pause: 1200 });
    await hover(await find((r) => r.getByText(/automated solution for sales tax/i)), { pause: 2500 }); // Avalara AvaTax
    await hover(await find((r) => r.getByRole('button', { name: /add tax service/i }).or(r.getByText('Add tax service', { exact: true }))), { pause: 2000 });
  });
  await soft('basic tax', async () => {
    await hover(await find((r) => r.getByText('Basic Tax', { exact: true })), { pause: 1500 });
    await hover(await find((r) => r.getByText(/configure your own tax classes, rates and zones/i)), { pause: 2500 });
  });
  await soft('store tax settings', async () => {
    await hover(await find((r) => r.getByText('Store tax settings', { exact: true })), { pause: 1200 });
    await hover(await find((r) => r.getByText(/tax inclusive pricing/i)), { pause: 1500 });
    await hover(await find((r) => r.getByText(/entered prices do not include tax/i)), { pause: 2000 });
  });

  step('Basic Tax: rates and zones');
  await soft('zones', async () => {
    await open('/settings/tax/tax-zones');
    await hover(await find((r) => r.getByText(/default zone/i)), { pause: 2500 }); // everywhere else
    await hover(await find((r) => r.getByText('Tax exclusive', { exact: true })), { pause: 1500 });
  });

  step('Add a tax zone (a look, not saved)');
  await soft('add zone', async () => {
    await click(await find((r) => r.getByText(/add a tax zone/i)), { pause: 3500 });
    await hover(await find((r) => r.locator('#name')), { pause: 1500 });
    await hover(await find((r) => r.locator('label[for="country"]').or(r.getByText('Countries', { exact: true }))), { pause: 1200 });
    await click(await find((r) => r.locator('label[for="state"]').or(r.getByText('Subdivisions', { exact: true }))), { pause: 1500 }); // a state
    await hover(await find((r) => r.locator('label[for="zip"]').or(r.getByText('Postal codes', { exact: true }))), { pause: 1500 });
    // tick the United States so its states load in the Subdivisions box (nothing is saved)
    await click(await find((r) => r.getByText('United States', { exact: true })), { pause: 2000 });
    await soft('a state', async () => hover(await find((r) => r.getByText('Oregon', { exact: true }), 5000), { pause: 2000 }));
    await scroll(500, { ms: 1500 });
    await wait(800);
    await hover(await find((r) => r.getByText(/display prices inclusive of tax/i)), { pause: 1500 });
    await hover(await find((r) => r.getByText(/display prices exclusive of tax/i)), { pause: 2000 });
  });

  step('back to Tax');
  page.once('dialog', (d) => d.accept().catch(() => {})); // in case leaving the unsaved form asks first
  await open('/settings/tax');
  await wait(2500);
}
