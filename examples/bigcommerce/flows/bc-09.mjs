// Chapter 9: Shipping
// Walked live in the sandbox 2026-12-22. Settings > Shipping: the shipping origin, then the United
// States zone: free shipping over a threshold, ship by weight in brackets, flat rate (shown, not
// used), and the real-time carriers (shown, not connected: each needs its own carrier account).
import { ADMIN, STOREFRONT, api, hasApi } from '../lib/bc.mjs';
export { signedOut } from '../lib/bc.mjs';
import { finder } from '../lib/ui.mjs';

export const title = 'Chapter 9: Shipping';
export const video = 'bc-ch09-shipping';
export const start = `${ADMIN}/dashboard`;

const ORIGIN = { street: '1200 NE Garage Way', city: 'Portland', postcode: '97232', state: 'Oregon' };
const FREE_OVER = '199';
// Pegline ships steel: hooks are a few pounds, a tall cabinet is 120 lb.
const BRACKETS = [
  { lower: '0', upper: '10', cost: '8.95' },
  { lower: '10', upper: '50', cost: '19.95' },
  { lower: '50', upper: '500', cost: '59.95' },
];

// --fresh puts the US zone back the way a new store has it: free shipping with no minimum, and no
// weight or flat-rate method. (The shipping origin can't be reset this way; the flow edits it if
// it is already there.)
export async function prepare({ fresh } = {}) {
  if (!hasApi) { console.log('No API key: reset the United States zone by hand before a retake.'); return; }
  const v2 = (p) => `/../v2${p}`;
  const zones = await api('GET', v2('/shipping/zones'));
  const us = (zones || []).find((z) => (z.locations || []).some((l) => l.country_iso2 === 'US'));
  if (!us) { console.log('No United States shipping zone found; the flow expects the default one.'); return; }
  const methods = (await api('GET', v2(`/shipping/zones/${us.id}/methods`))) || [];
  const extra = methods.filter((m) => ['weight', 'total', 'perorder', 'peritem'].includes(m.type));
  const dirty = extra.length || Number(us.free_shipping?.minimum_sub_total || 0) > 0;
  if (!dirty) return;
  if (!fresh) throw new Error('The United States zone already has this chapter\'s settings. Run "npm run retake 9" to reset it first.');
  for (const m of extra) { await api('DELETE', v2(`/shipping/zones/${us.id}/methods/${m.id}`)); console.log(`Removed the "${m.name}" method for a fresh take.`); }
  await api('PUT', v2(`/shipping/zones/${us.id}`), { free_shipping: { enabled: true, minimum_sub_total: '0', exclude_fixed_shipping_products: false } });
  console.log('Reset free shipping to no minimum.');
}

export async function run(a) {
  const { page, click, hover, type, scroll, soft, step, wait } = a;
  const { app, find } = finder(page, wait);
  const modal = app.locator('.modal').filter({ visible: true }).first();
  const fill = async (sel, value) => {
    const el = await find(() => modal.locator(sel), 5000);
    await click(el, { pause: 200 });
    await page.keyboard.press('ControlOrMeta+A');
    await type(value);
  };
  const submit = async () => click(await find(() => modal.getByRole('button', { name: 'Submit', exact: true })), { pause: 2500 });
  const methodRow = (name) => app.locator('tr').filter({ hasText: name }).first();

  step('Settings > Shipping');
  await page.goto(`${ADMIN}/settings/shipping`, { waitUntil: 'domcontentloaded' });
  await wait(4000);
  await a.ensureCursor();

  step('shipping origin');
  await soft('origin', async () => {
    await hover(await find((r) => r.getByText('Shipping origin', { exact: true })), { pause: 1500 });
    const add = await find((r) => r.getByRole('button', { name: 'Add shipping address' }), 2500).catch(() => null);
    if (add) {
      await click(add, { pause: 1500 });
      await fill('#street', ORIGIN.street);
      await fill('#city', ORIGIN.city);
      await fill('#postcode', ORIGIN.postcode);
      // State is a search-as-you-type list: the second selectize box in the form
      const state = modal.locator('.selectize-input').nth(1);
      await click(state, { pause: 400 });
      await type(ORIGIN.state);
      await wait(600);
      await page.keyboard.press('Enter');
      await wait(800);
      await submit();
    } else {
      // a retake on a store that already has its origin: just point at it
      await hover(await find((r) => r.getByText(ORIGIN.street, { exact: false })), { pause: 2000 });
    }
  });

  step('the United States zone');
  // Older stores: a table row with "Edit". Newer stores: a "Basic shipping rules" card with a "Configure" button.
  await click(await find((r) => r.locator('tr').filter({ hasText: 'United States' }).getByText('Edit', { exact: true })
    .or(r.getByText('Configure', { exact: true }))), { pause: 3500 });

  step('free shipping over a threshold');
  await soft('free shipping', async () => {
    await hover(methodRow('Free shipping'), { pause: 1500 });
    // Some stores start with free shipping on (an Edit button), newer ones with it off: turning it on opens its settings
    const edit = await find(() => methodRow('Free shipping').getByRole('button', { name: /edit/i }), 2500).catch(() => null);
    if (edit) await click(edit, { pause: 1500 });
    else await click(methodRow('Free shipping').locator('label.switch-toggle'), { pause: 1800 });
    const limit = modal.locator('#hasOrderLimit');
    // the amount box stays disabled until "Limit to orders over" is ticked: click its words
    if (!(await limit.isChecked())) await click(await find(() => modal.getByText('Limit to orders over')), { pause: 600 });
    if (!(await limit.isChecked())) await limit.check({ force: true });
    if (!(await limit.isChecked())) throw new Error('"Limit to orders over" did not tick');
    await fill('#orderLimit', FREE_OVER);
    await hover(await find(() => modal.getByText(/fixed shipping cost ineligible/i)), { pause: 1500 });
    await submit();
    await modal.waitFor({ state: 'hidden', timeout: 8000 });
  });

  step('ship by weight, in brackets');
  await soft('ship by weight', async () => {
    await hover(methodRow('Ship by'), { pause: 1200 });
    await click(methodRow('Ship by').locator('label.switch-toggle'), { pause: 1800 }); // turning it on opens its settings
    await hover(await find(() => modal.locator('#type')), { pause: 1500 }); // by weight, or by order total
    for (let i = 0; i < BRACKETS.length; i++) {
      if (i > 0) { await click(modal.getByRole('button', { name: 'Add' }).last(), { pause: 800 }); }
      await fill(`#lower${i}`, BRACKETS[i].lower);
      await fill(`#upper${i}`, BRACKETS[i].upper);
      await fill(`#cost${i}`, BRACKETS[i].cost);
      await wait(400);
    }
    await wait(1200);
    await submit();
    // the first Submit can show "Before you save, adding this may conflict with shipping already set
    // up for United States" (the free shipping rule); a second Submit saves
    const warn = modal.getByText(/may conflict with shipping/i);
    if (await warn.isVisible().catch(() => false)) {
      await hover(warn, { pause: 2500 });
      await submit();
    }
    await modal.waitFor({ state: 'hidden', timeout: 8000 });
  });

  step('flat rate (the simple option)');
  await soft('flat rate', async () => hover(methodRow('Flat rate'), { pause: 2500 }));

  step('real-time carrier rates');
  await soft('carriers', async () => {
    await hover(await find((r) => r.getByText('Real-time shipping quotes', { exact: true })), { pause: 1500 });
    for (const c of ['USPS', 'UPS', 'FedEx']) {
      await soft(c, async () => hover(methodRow(c).getByRole('button', { name: /connect/i }), { pause: 1500 }));
    }
  });

  step('done');
  await soft('done', async () => click(await find((r) => r.getByRole('button', { name: /^\s*done\s*$/i }).or(r.getByRole('link', { name: /^\s*done\s*$/i })).or(r.getByText('Done', { exact: true }))), { pause: 3000 }));
  await soft('zone summary', async () => hover(app.locator('tr').filter({ hasText: 'United States' }).first(), { pause: 2500 }));
}
