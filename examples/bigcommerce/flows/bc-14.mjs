// Chapter 14: Pre-launch checklist and go live
// Walked live in the sandbox 2026-12-22 (up to the payment step). A test order as a shopper:
// product > add to cart > checkout as a guest > shipping address (the weight rate from chapter 9
// shows) > pay with BigCommerce's test card > order confirmation. Then the order in the admin, and
// the test-payments switch that comes off before launch.
import { ADMIN, STOREFRONT } from '../lib/bc.mjs';
export { signedOut } from '../lib/bc.mjs';
import { finder } from '../lib/ui.mjs';

export const title = 'Chapter 14: Pre-launch checklist and go live';
export const video = 'bc-ch14-test-order';
export const start = `${ADMIN}/dashboard`;

const PRODUCT = '/bike-hooks-4-pack/';
const SHOPPER = {
  email: 'test.order@example.com', first: 'Test', last: 'Customer',
  street: '500 Main Street', city: 'Boise', state: 'ID', zip: '83702',
};
// BigCommerce's own test card, from the note under "Enable test credit card payments"
// (Settings > Payments). It only works while test payments are on.
const TEST_CARD = { number: '4111111111111111', expiry: '12 / 30', name: 'success', cvv: '123' };

export async function prepare() {} // each take places one more test order; nothing to reset

export async function run(a) {
  const { page, click, hover, type, scroll, soft, step, wait } = a;
  const { app, find } = finder(page, wait);
  const field = async (sel, value) => { await click(page.locator(sel), { pause: 150 }); await type(value); };

  // start with an empty cart: drop the storefront's cookies (not the admin's, which live on store-<hash>)
  // Only with CLEAR_CART=1: a store still in maintenance mode keeps its preview pass in these same
  // cookies, and dropping them lands on the "Coming Soon / Preview Code" page.
  const ctx = page.context();
  if (process.env.CLEAR_CART === '1') for (const c of await ctx.cookies()) {
    if (/mybigcommerce\.com$/.test(c.domain) && !/store-/.test(c.domain)) {
      await ctx.clearCookies({ name: c.name, domain: c.domain }).catch(() => {});
    }
  }

  // While the store is in maintenance mode, only the admin's "View storefront" button gives this browser a
  // pass to the store's own domain (pegline.mybigcommerce.com). Open it once, off camera, then close it.
  await (async () => {
    try {
      const pop = ctx.waitForEvent('page', { timeout: 10000 });
      await page.getByRole('button', { name: /view storefront/i }).first().click({ timeout: 8000 });
      const tab = await pop;
      await tab.waitForLoadState('load', { timeout: 20000 }).catch(() => {});
      await tab.waitForTimeout(2500);
      await tab.close();
    } catch (e) { console.log('   storefront pass skipped:', e.message.split('\n')[0]); }
  })();

  step('shop: add a product to the cart');
  // The store answers on store-<hash> but its links (and checkout) use the store's own domain, and the
  // cart lives on that domain. So open the home page and follow the product's own link.
  await page.goto(`${STOREFRONT}/`, { waitUntil: 'domcontentloaded' });
  const href = await page.locator(`a[href*="${PRODUCT}"]`).first().getAttribute('href').catch(() => null);
  await page.goto(href || `${STOREFRONT}${PRODUCT}`, { waitUntil: 'load' });
  await wait(3500);
  await a.ensureCursor();
  const addBtn = page.locator('#form-action-addToCart').or(page.getByRole('button', { name: 'Add to Cart', exact: true })).first();
  const proceed = page.getByRole('link', { name: /proceed to checkout/i }).or(page.getByText(/proceed to checkout/i)).first();
  await click(addBtn, { pause: 1000 });
  if (!(await proceed.waitFor({ timeout: 10000 }).then(() => true, () => false))) {
    await wait(1500);
    await click(addBtn, { pause: 1000 }); // the first click can land before the page's script is ready
    await proceed.waitFor({ timeout: 10000 });
  }
  await wait(2000);
  await click(proceed, { pause: 4500 });

  step('checkout: customer');
  await page.locator('#email').waitFor({ timeout: 15000 });
  await field('#email', SHOPPER.email);
  await click(page.locator('#checkout-customer-continue'), { pause: 3500 });

  step('checkout: shipping');
  await page.locator('#firstNameInput').waitFor({ timeout: 15000 });
  await field('#firstNameInput', SHOPPER.first);
  await field('#lastNameInput', SHOPPER.last);
  await field('#addressLine1Input', SHOPPER.street);
  await field('#cityInput', SHOPPER.city);
  await hover(page.locator('#provinceCodeInput'), { pause: 300 });
  await page.locator('#provinceCodeInput').selectOption(SHOPPER.state);
  await field('#postCodeInput', SHOPPER.zip);
  await page.locator('#postCodeInput').blur();
  await wait(3500); // shipping rates load
  await soft('shipping rate', async () => hover(page.getByText('Ship by weight').first(), { pause: 2500 }));
  await soft('order summary', async () => hover(page.getByText(/^Total/).first(), { pause: 1500 }));
  await click(page.locator('#checkout-shipping-continue'), { pause: 4500 });

  step('checkout: pay with the test card');
  await page.locator('#bigpaypay-ccNumber iframe').waitFor({ timeout: 15000 });
  await soft('test provider', async () => hover(page.getByText('Test payment provider').first(), { pause: 1500 }));
  const hosted = async (id, value) => {
    const input = page.frameLocator(`#${id} iframe`).locator('input:not([tabindex="-1"])').first(); // each frame also holds hidden autofill inputs
    await click(input, { pause: 150 });
    await type(value);
    await wait(300);
    // the card number box formats as you type and can drop text typed in one go: check, and retype key by key
    if (!(await input.inputValue().catch(() => ''))) {
      await click(input, { pause: 150 });
      await input.pressSequentially(value, { delay: 70 });
    }
  };
  await hosted('bigpaypay-ccNumber', TEST_CARD.number);
  await hosted('bigpaypay-ccExpiry', TEST_CARD.expiry);
  await hosted('bigpaypay-ccName', TEST_CARD.name);
  await hosted('bigpaypay-ccCvv', TEST_CARD.cvv);
  await wait(800);
  await click(page.locator('#checkout-payment-continue'), { pause: 1000 }); // Place Order

  step('order confirmation');
  await page.waitForURL(/order-confirmation/, { timeout: 30000 });
  await wait(3000);
  await a.ensureCursor();
  await soft('thank you', async () => hover(page.getByText(/thank you/i).first(), { pause: 3000 }));
  await scroll(400, { ms: 1500 });
  await wait(1500);

  step('the order in the admin');
  await page.goto(`${ADMIN}/orders`, { waitUntil: 'domcontentloaded' });
  await wait(4500);
  await a.ensureCursor();
  await soft('order row', async () => {
    const row = await find((r) => r.getByText(`${SHOPPER.first} ${SHOPPER.last}`).first());
    await hover(row, { pause: 2500 });
  });

  step('before launch: turn off test payments');
  await page.goto(`${ADMIN}/settings/payment`, { waitUntil: 'domcontentloaded' });
  await wait(4500);
  await a.ensureCursor();
  // shown, not changed: a trial store keeps test payments on until it launches
  await soft('test payments', async () => hover(await find((r) => r.getByText('Enable test credit card payments', { exact: true })), { pause: 3000 }));
}
