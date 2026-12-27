// Chapter 2: Dashboard tour and store settings.
// Shows settings without changing them, except the Localization step, which sets
// US standard formats (pounds and inches) and saves.
import { ADMIN, STOREFRONT } from '../lib/bc.mjs';
export { signedOut } from '../lib/bc.mjs';

export const title = 'Chapter 2: Dashboard tour and store settings';
export const video = 'bc-ch02-dashboard-settings';
export const start = `${ADMIN}/dashboard`;

export async function run(a) {
  const { page, click, hover, soft, step, wait } = a;
  const app = page.frameLocator('#content-iframe');
  // Some admin pages render in the page, some inside the content iframe.
  // Pick the first *visible* match: some labels exist twice (e.g. hidden in the
  // dashboard's Preferences panel), and the first copy can be zero-size.
  const firstVisible = async (loc) => {
    const n = Math.min(await loc.count().catch(() => 0), 12);
    for (let i = 0; i < n; i++) if (await loc.nth(i).isVisible().catch(() => false)) return loc.nth(i);
    return null;
  };
  const find = async (make, timeout = 10000) => {
    const end = Date.now() + timeout;
    do {
      for (const root of [page, app]) {
        const hit = await firstVisible(make(root));
        if (hit) return hit;
      }
      await wait(250);
    } while (Date.now() < end);
    throw new Error(`not found within ${timeout} ms`);
  };

  // A new trial store opens the "BigCommerce Companion" panel on the right; close it so it doesn't
  // cover a third of every screen (it stays closed afterwards).
  await soft('close companion panel', async () => {
    await page.getByText('BigCommerce Companion', { exact: true }).first().waitFor({ timeout: 6000 });
    const vw = page.viewportSize()?.width || 1920;
    const buttons = page.getByRole('button');
    const n = await buttons.count();
    for (let i = n - 1; i >= 0; i--) {
      const b = buttons.nth(i);
      const box = await b.boundingBox().catch(() => null);
      const label = `${await b.getAttribute('aria-label').catch(() => '')} ${await b.innerText().catch(() => '')}`;
      if (box && box.x > vw - 120 && box.y < 60 && /close|×|^\s*$/i.test(label)) { await click(b, { pause: 1500 }); return; }
    }
    throw new Error('no close button found');
  });

  step('setup checklist');
  // A new trial's dashboard has a launch checklist; an older store doesn't, so
  // check quickly and fall back to the store stats instead of waiting.
  await app.locator('body').waitFor({ timeout: 15000 });
  await wait(2000);
  const hasChecklist = await find((r) => r.getByText(/add products/i), 2500).then(() => true, () => false);
  const welcome = !hasChecklist && await find((r) => r.getByText(/let's get started/i), 2500).then(() => true, () => false);
  const items = hasChecklist ? [/add products/i, /shipping/i, /payments?/i, /tax/i]
    : welcome ? [/welcome to your bigcommerce store/i, /let's get started/i] // a brand-new trial: the setup questions
    : [/get started guides/i, /store performance/i, /store statistics/i];
  for (const item of items) {
    await soft(`dashboard ${item}`, async () => hover(await find((r) => r.getByText(item), 2500), { pause: 1300 }));
  }

  step('left menu tour');
  for (const n of ['Orders', 'Products', 'Customers', 'Storefront', 'Marketing', 'Analytics', 'Settings']) {
    await soft(`menu ${n}`, () => hover(page.getByRole('navigation').getByText(new RegExp(`^\\s*${n}`)).first(), { pause: 900 }));
  }

  step('view storefront');
  await soft('view storefront', async () => {
    await hover(page.getByRole('button', { name: /view storefront/i }).first(), { pause: 900 });
    await page.goto(STOREFRONT, { waitUntil: 'domcontentloaded' });
    await wait(3500); // a trial store shows the maintenance page here
    await a.ensureCursor();
    await page.goto(`${ADMIN}/dashboard`, { waitUntil: 'domcontentloaded' });
    await wait(2500);
    await a.ensureCursor();
  });

  step('Settings > Store profile');
  await click(page.getByRole('navigation').getByText('Settings', { exact: true }).first(), { pause: 2500 });
  await click(await find((r) => r.getByRole('link', { name: /store profile/i })), { pause: 3000 });
  await soft('store name', async () => hover(await find((r) => r.locator('#root_storeProfile_store_name_input')), { pause: 1500 }));
  await soft('address', async () => hover(await find((r) => r.getByLabel(/^address/i)), { pause: 1500 }));
  await soft('email', async () => hover(await find((r) => r.getByLabel(/^email/i)), { pause: 2500 })); // the admin email is on every customer email

  step('Settings > Localization');
  await click(page.getByRole('navigation').getByText('Settings', { exact: true }).first(), { pause: 2500 });
  await click(await find((r) => r.getByRole('link', { name: /localization/i })), { pause: 3000 });
  await soft('physical dimensions', async () => {
    await click(await find((r) => r.getByRole('button', { name: /show format settings/i })), { pause: 1500 });
    await hover(await find((r) => r.getByText(/weight measurement/i)), { pause: 1500 });
    await click(await find((r) => r.getByRole('button', { name: /set standard formats for united states/i })), { pause: 1500 });
  });
  // US standard formats are ounces on a new store; Pegline weighs its steel in pounds
  // (the seed's product weights and chapter 9's shipping brackets are in pounds)
  await soft('pounds', async () => {
    // the Weight measurement box is a custom dropdown just under its label: open it and pick Pounds
    const label = await find((r) => r.getByText(/^weight measurement$/i), 5000);
    const bb = await label.boundingBox();
    const x = bb.x + 120, y = bb.y + bb.height + 18;
    await a.glideTo(x, y);
    await page.mouse.click(x, y);
    await wait(900);
    await click(await find((r) => r.getByRole('option', { name: /^pounds/i }).or(r.getByText(/^pounds \(lbs\)$/i)), 4000), { pause: 1200 });
  });
  await soft('save', async () => {
    const save = await find((r) => r.getByRole('button', { name: 'Save', exact: true }));
    if (await save.isEnabled()) await click(save, { pause: 2500 });
    else await hover(save, { pause: 1200 }); // already set: nothing to save
  });
  step('done');
}
