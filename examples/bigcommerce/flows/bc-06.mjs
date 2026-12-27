// Chapter 6: Choose a theme and add your logo.
// Walked live in the sandbox first. Stays on Cornerstone; uploads the logo and favicon.
import path from 'node:path';
import { existsSync } from 'node:fs';
import { ADMIN, STOREFRONT } from '../lib/bc.mjs';
export { signedOut } from '../lib/bc.mjs';
import { finder } from '../lib/ui.mjs';

export const title = 'Chapter 6: Choose a theme and add your logo';
export const video = 'bc-ch06-theme-logo';
export const start = `${ADMIN}/dashboard`;

const LOGO = path.resolve('assets/pegline/upload/pegline-logo.png');
const FAVICON = path.resolve('assets/pegline/upload/pegline-favicon.png');

export async function prepare() {
  for (const f of [LOGO, FAVICON]) if (!existsSync(f)) throw new Error(`Missing ${f}`);
}

export async function run(a) {
  const { page, click, hover, scroll, soft, step, wait } = a;
  const { app, find } = finder(page, wait);
  const nav = page.getByRole('navigation');
  const storefrontLink = async (name) => {
    const link = nav.getByRole('link', { name, exact: true }).first();
    if (!(await link.isVisible().catch(() => false))) await click(page.getByRole('button', { name: /storefront icon Storefront/i }).first());
    await click(link, { pause: 3500 });
  };
  // On a store with no image yet there's a "Select an image from your computer" link;
  // once there is one, it's the "..." menu > "Replace image". nth: 0 = logo, 1 = favicon.
  // Logo: a new store shows "Select an image from your computer"; once an image is set it's
  // the "..." icon > "Replace image". Favicon: its own "Replace image" link (BigCommerce sets a
  // default favicon) or the same "Select an image" link.
  const picker = async (which) => {
    if (which === 'logo') {
      const more = app.locator('icon[glyph="ic-more-horiz"]');
      if (await more.count()) {
        // the "..." only shows when you point at the current logo
        await hover(more.first().locator('xpath=ancestor::*[contains(@class,"logo-image")][1]'), { pause: 800 }).catch(() => {});
        if (await more.first().isVisible().catch(() => false)) {
          await click(more.first(), { pause: 800 });
          return find((r) => r.getByText('Replace image', { exact: true }));
        }
      }
      return find((r) => r.getByText(/select an image from your computer/i).or(r.getByText('Replace image', { exact: true })));
    }
    const opts = app.getByText(/^(replace image|select an image from your computer)$/i);
    await opts.last().waitFor({ timeout: 10000 });
    return opts.last();
  };
  const upload = async (trigger, file) => {
    const chooser = page.waitForEvent('filechooser', { timeout: 10000 });
    await click(trigger, { pause: 300 });
    await (await chooser).setFiles(file);
    await wait(2500);
  };

  step('Storefront > Themes');
  await storefrontLink('Themes');
  await soft('current theme', async () => hover(await find((r) => r.getByText('Cornerstone', { exact: true })), { pause: 2000 }));
  await soft('editor button', async () => hover(await find((r) => r.getByRole('button', { name: /edit in (page builder|makeswift)/i })), { pause: 1500 })); // Makeswift on: the button changes

  step('Themes marketplace: free themes');
  await storefrontLink('Themes marketplace');
  await soft('free filter', async () => click(await find((r) => r.getByText('Free', { exact: true })), { pause: 3000 }));
  for (const style of ['Light', 'Bold', 'Warm']) {
    await soft(`style ${style}`, async () => hover(await find((r) => r.getByText(style, { exact: true })), { pause: 1200 }));
  }
  await soft('paid themes', async () => {
    await click(await find((r) => r.getByText('Free', { exact: true })), { pause: 2500 }); // untick
    await scroll(600, { ms: 1800 });
    await wait(1200);
    await scroll(-600, { ms: 1200 });
  });

  step('Themes marketplace: open the Epic Superstore theme');
  // The marketplace has no search box: filter by industry, it's on page 2 of Sports and recreation.
  await soft('epic superstore', async () => {
    await click(await find((r) => r.getByText('Sports and recreation', { exact: true })), { pause: 3000 });
    let card = await find((r) => r.getByText('Epic Superstore', { exact: true }), 3000).catch(() => null);
    if (!card) {
      await scroll(1600, { ms: 2200 });
      // page 2 of the results: only inside the marketplace page (the notification bell up top also shows a "2")
      const two = app.getByRole('button', { name: /^(go to )?(page )?2$/i }).or(app.getByRole('link', { name: /^(go to )?(page )?2$/i })).or(app.locator('nav, [class*=agination]').getByText('2', { exact: true }));
      let hit = null;
      for (let i = 0; i < Math.min(await two.count(), 8); i++) if (await two.nth(i).isVisible().catch(() => false)) { hit = two.nth(i); break; }
      if (!hit) throw new Error('page 2 link not found');
      await click(hit, { pause: 3500 });
      card = await find((r) => r.getByText('Epic Superstore', { exact: true }));
    }
    await hover(card, { pause: 2000 });
    await click(card, { pause: 4000 });
    await hover(await find((r) => r.getByRole('button', { name: /buy for/i }).or(r.getByRole('link', { name: /buy for/i }))), { pause: 1500 });
    // Preview opens a new tab: the theme on your own store, in Page Builder. Load it in the recorded tab.
    const popup = page.context().waitForEvent('page', { timeout: 15000 });
    await click(await find((r) => r.getByRole('button', { name: /preview/i }).or(r.getByRole('link', { name: /preview/i }))), { pause: 500 });
    const tab = await popup;
    await tab.waitForLoadState('domcontentloaded').catch(() => {});
    const back = page.url();
    const url = tab.url();
    await tab.close();
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await wait(9000);
    await a.ensureCursor();
    await soft('close feedback box', async () => click(page.getByRole('button', { name: 'Close', exact: true }).first(), { pause: 800 }));
    await page.mouse.move(900, 500);
    await scroll(900, { ms: 2500 });
    await wait(2500);
    await scroll(-900, { ms: 1500 });
    await page.goto(back, { waitUntil: 'domcontentloaded' });
    await wait(3000);
    await a.ensureCursor();
  });

  step('Storefront > Logo');
  await storefrontLink('Logo');
  await click(await find((r) => r.getByText(/upload a custom image/i)), { pause: 1200 });
  await upload(await picker('logo'), LOGO);
  await soft('logo size', async () => hover(await find((r) => r.getByText(/recommended size/i)), { pause: 1500 }));
  await click(await find((r) => r.getByRole('button', { name: 'Save', exact: true })), { pause: 3000 });

  step('favicon');
  await soft('favicon', async () => {
    const heading = await find((r) => r.getByText('Favicon', { exact: true }));
    await hover(heading, { pause: 800 });
    await upload(await picker('favicon'), FAVICON);
    await click(await find((r) => r.getByRole('button', { name: 'Save', exact: true })), { pause: 3000 });
  });

  step('storefront: logo and favicon');
  await soft('storefront', async () => {
    await page.goto(STOREFRONT, { waitUntil: 'domcontentloaded' });
    await wait(3000);
    await a.ensureCursor();
    await hover(page.locator('.header-logo, header').first(), { pause: 3000 });
  });
  step('done');
}
