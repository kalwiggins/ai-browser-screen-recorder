// Chapter 7: Build your homepage.
// Walked live in the sandbox 2026-12-20. Two halves:
//   1. Page Builder: hero banner + product set, publish.
//   2. Theme carousel off, enable Makeswift, then the same page in Makeswift:
//      slideshow hero + hand-picked product carousel, publish.
// Run the first takes with WATCH=1: Makeswift needs a one-time sign-in in the
// recorder's Chrome profile, and the take pauses for you if it asks.
//
// Selectors come from a live walk-through (December 2026).
// Every step is soft: a step that doesn't match logs "skipped" and the take
// goes on, so the log (logs/latest.log) shows what to fix.
import path from 'node:path';
import { existsSync, mkdirSync, copyFileSync } from 'node:fs';
import { ADMIN, STOREFRONT } from '../lib/bc.mjs';
export { signedOut } from '../lib/bc.mjs';
import { finder } from '../lib/ui.mjs';

export const title = 'Chapter 7: Build your homepage';
export const video = 'bc-ch07-homepage';
export const watch = true; // Makeswift may ask you to sign in
export const start = `${ADMIN}/dashboard`;

const HERO = path.resolve('assets/pegline/home-hero.jpg');
const PB_HERO = path.resolve('assets/pegline/upload/pegline-garage-hero.jpg'); // copy with a store-friendly name
const PRODUCTS = [
  ['Pegline Wall', 'Pegline Wall Kit'],
  ['Overhead Ceiling', 'Overhead Ceiling Rack'],
  ['Tall Steel', 'Tall Steel Cabinet'],
  ['Bike Hooks', 'Bike Hooks, 4 Pack'],
];
const HERO_TITLE = 'Get your garage back';
const HERO_TEXT = 'Steel wall track, hooks and shelves that hold up for decades.';
const HERO_BUTTON = 'Shop wall storage';

export async function prepare() {
  if (!existsSync(HERO)) throw new Error(`Missing ${HERO}`);
  mkdirSync(path.dirname(PB_HERO), { recursive: true });
  if (!existsSync(PB_HERO)) copyFileSync(HERO, PB_HERO);
  console.log('Note: chapter 7 builds on the live homepage. On a retake, clear last take\'s');
  console.log('Page Builder widgets and Makeswift sections first (no API reset for these yet).');
}

export async function run(a) {
  const { page, click, hover, type, drag, scroll, soft, step, wait, pauseForYou } = a;
  const { find } = finder(page, wait);
  const nav = page.getByRole('navigation');
  const storefrontLink = async (name) => {
    const shown = await find(() => nav.getByRole('link', { name, exact: true }), 1200).then(() => true, () => false);
    if (!shown) {
      // The entry is a <button> inside <li role="menuitem">, so to Playwright it's a menuitem, not a button.
      await click(await find((r) => r.locator('li[role="menuitem"] button').filter({ hasText: 'Storefront' })), { pause: 1500 });
      await wait(800);
    }
    await click(await find(() => nav.getByRole('link', { name, exact: true })), { pause: 3500 });
  };
  // Page Builder and Makeswift draw the store inside an iframe.
  const canvas = page.frameLocator('iframe').first();

  // FROM=makeswift skips Part 1 (for a retake of just Part 2, when Part 1 is already on the homepage)
  if (process.env.FROM !== 'makeswift' && !process.argv.includes('--from-makeswift')) {
  // ---------- Part 1: Page Builder ----------
  step('Storefront > Themes > Edit in Page Builder');
  await storefrontLink('Themes');
  await soft('open page builder', async () => {
    let target = await find((r) => r.getByRole('button', { name: /edit in page builder/i }), 3000).catch(() => null);
    if (!target) { // with Makeswift on, Page Builder moves to the theme's "Advanced" (...) menu
      await click(await find((r) => r.locator('[data-theme-actions-toggle]')), { pause: 900 });
      target = await find((r) => r.getByRole('option', { name: 'Edit in Page Builder' }).or(r.getByText('Edit in Page Builder', { exact: true })));
    }
    const popup = page.context().waitForEvent('page', { timeout: 6000 }).catch(() => null);
    await click(target, { pause: 500 });
    const tab = await popup; // it may open in a new tab: load it in the recorded one
    if (tab) { await tab.waitForLoadState('domcontentloaded').catch(() => {}); const u = tab.url(); await tab.close(); await page.goto(u, { waitUntil: 'domcontentloaded' }); }
    await wait(9000);
    await a.ensureCursor();
    await soft('close feedback box', async () => click(page.getByRole('button', { name: 'Close', exact: true }).first(), { pause: 800 }));
  });

  step('Page Builder: global vs page regions');
  await soft('regions', async () => {
    await hover(canvas.getByText(/drag and drop widgets here/i).first(), { pause: 1500 });
    await hover(canvas.getByText(/drag and drop widgets here/i).nth(1), { pause: 1500 });
  });

  step('Page Builder: hero banner');
  // Back to the widget list from a widget's settings: the top icon in the far-left rail.
  const widgetList = async () => {
    if (await page.getByText('Product set', { exact: true }).first().isVisible().catch(() => false)) return;
    // the "<" just left of the widget's name at the top of its settings panel
    // The match can be the header row (arrow included) or just its text, so try the arrow at
    // both spots, then Escape.
    const listShown = () => page.getByText('Product set', { exact: true }).first().isVisible().catch(() => false);
    const head = await find((r) => r.getByText('Hero Banner', { exact: true }));
    const hb = await head.boundingBox();
    for (const x of [hb.x + 7, hb.x - 12]) {
      await a.glideTo(x, hb.y + hb.height / 2);
      await page.mouse.click(x, hb.y + hb.height / 2);
      await wait(1500);
      if (await listShown()) return;
    }
    await page.keyboard.press('Escape');
    await wait(1200);
  };
  await soft('hero banner', async () => {
    const slot = canvas.getByText(/drag and drop widgets here/i).nth(1); // first page-only region
    await drag(page.getByText('Hero Banner', { exact: true }).first(), slot, { dx: 200, dy: 10 });
    await wait(3000);
  });
  await soft('hero background image', async () => {
    // the thumbnail under "Background" is a plain box that says "Upload image" on hover
    // (it has no label of its own, so aim at the panel's middle, ~95 px under the "Background" row)
    const lb = await (await find((r) => r.getByText('Background', { exact: true }))).boundingBox();
    const px = 185, py = lb.y + lb.height / 2 + 95;
    await a.glideTo(px, py);
    await wait(800);
    await page.mouse.click(px, py);                                        // opens the Image panel
    await wait(1200);
    await click(await find((r) => r.getByText('Upload', { exact: true })), { pause: 1000 });
    const chooser = page.waitForEvent('filechooser', { timeout: 10000 });
    chooser.catch(() => {});
    await click(await find((r) => r.getByRole('button', { name: /choose files/i })), { pause: 300 });
    await (await chooser).setFiles(PB_HERO);
    await wait(5000);
    if (await page.getByText(/duplicate image file name/i).isVisible().catch(() => false)) {
      // already in the image manager (a retake): pick it from My Images instead
      await click(await find((r) => r.getByText('My Images', { exact: true })), { pause: 1500 });
      await click(await find((r) => r.getByText(/^\d+x\d+px$/)), { pause: 2000 });
    }
    await soft('close image panel', async () => page.keyboard.press('Escape'));
  });
  await soft('hero text', async () => {
    // edit the text right on the canvas
    await click(canvas.getByText(/hero banner title/i).first(), { pause: 800 });
    await page.keyboard.press('ControlOrMeta+A');
    await type(HERO_TITLE);
    await wait(600);
    await click(canvas.getByText(/add a description for this hero banner/i).first(), { pause: 800 });
    await page.keyboard.press('ControlOrMeta+A');
    await type(HERO_TEXT);
    await wait(800);
  });

  step('Page Builder: product set');
  await soft('product set', async () => {
    await widgetList();
    // the empty region right under the new hero
    const hero = await canvas.getByText(HERO_TITLE).first().boundingBox().catch(() => null);
    const slots = canvas.getByText(/drag and drop widgets here/i);
    let slot = slots.nth(1);
    for (let i = 0; i < await slots.count(); i++) {
      const b = await slots.nth(i).boundingBox().catch(() => null);
      if (b && hero && b.y > hero.y) { slot = slots.nth(i); break; }
    }
    await drag(page.getByText('Product set', { exact: true }).first(), slot, { dx: 200, dy: 10 });
    await wait(2500);
    // "Add product" opens a small search box that already has the cursor in it (no placeholder)
    for (const [q, name] of PRODUCTS) {
      await soft(`add ${name}`, async () => {
        const result = page.getByText(name, { exact: true });
        if (!(await page.getByText('Add product', { exact: true }).nth(1).isVisible().catch(() => false))) {
          // before any product: an "Add product" button; after: the "+" beside "PRODUCTS (n)"
          const btn = await find((r) => r.getByRole('button', { name: /^add product$/i }), 2500).catch(() => null);
          if (btn) await click(btn, { pause: 1200 });
          else {
            const hdr = await (await find((r) => r.getByText(/^products \(\d+\)$/i))).boundingBox();
            const x = 285, y = hdr.y + hdr.height / 2; // the "+" sits at the panel's right edge on that row
            await a.glideTo(x, y); await page.mouse.click(x, y); await wait(1200);
          }
        }
        await page.keyboard.press('ControlOrMeta+A');
        await type(q);
        await wait(2000);
        await click(await find(() => result), { pause: 1500 });
      });
    }
    await soft('close search', async () => page.keyboard.press('Escape'));
  });

  step('Page Builder: publish');
  await soft('publish', async () => {
    await click(await find((r) => r.getByRole('button', { name: /^publish$/i })), { pause: 1500 });
    await soft('confirm', async () => click(await find((r) => r.getByRole('button', { name: /^publish$/i }), 4000), { pause: 4000 }));
    // the first publish sometimes errors though the draft saved: publish once more
    if (await page.getByText(/error saving your changes/i).isVisible().catch(() => false)) {
      await click(await find((r) => r.getByRole('button', { name: /^publish$/i })), { pause: 4000 });
    }
  });

  step('Page Builder: exit');
  await soft('exit', async () => {
    await page.goto(`${ADMIN}/storefront-manager/my-themes`, { waitUntil: 'domcontentloaded' });
    await wait(3000);
    await a.ensureCursor();
  });

  // ---------- Theme carousel off ----------
  step('Storefront > Home page carousel: remove the sample slides');
  await soft('carousel', async () => {
    await storefrontLink('Home page carousel');
    for (let i = 0; i < 5; i++) { // remove from the last slide back, until none are left
      const xs = page.locator('.carousel-slide .remove, [class*="slide"] [class*="remove"], [aria-label*="remove" i]');
      const n = await xs.count();
      if (!n) break;
      await click(xs.nth(n - 1), { pause: 900 });
    }
    await click(await find((r) => r.getByRole('button', { name: 'Save', exact: true })), { pause: 3000 });
  });

  } // end of Part 1

  // ---------- Part 2: Makeswift ----------
  step('Themes: enable Makeswift');
  await storefrontLink('Themes');
  await soft('enable makeswift', async () => {
    await click(await find((r) => r.getByRole('button', { name: /enable makeswift/i }), 3000), { pause: 1500 });
    await hover(await find((r) => r.getByText(/primary editor/i)), { pause: 2500 });
    // confirm in the "Welcome to the Makeswift on Stencil beta" box (its button, not the banner's behind it)
    await click(await find((r) => r.getByRole('dialog').getByRole('button', { name: /enable makeswift/i }).or(r.locator('.modal, [role=dialog]').getByRole('button', { name: /enable/i }))), { pause: 4000 });
  });

  step('Edit in Makeswift');
  // It opens a new tab; the recording follows one tab, so load its address here.
  // On some stores it opens in this tab instead (often via a BigCommerce sign-in page first).
  const popup = page.context().waitForEvent('page', { timeout: 15000 }).catch(() => null);
  await click(await find((r) => r.getByRole('button', { name: /edit in makeswift/i }).or(r.getByRole('link', { name: /edit in makeswift/i }))), { pause: 500 });
  const tab = await popup;
  if (tab) {
    await tab.waitForLoadState('domcontentloaded').catch(() => {});
    const url = tab.url();
    await tab.close();
    await page.goto(url, { waitUntil: 'domcontentloaded' });
  }
  await wait(6000);
  if (/login\.bigcommerce\.com/.test(page.url())) await pauseForYou('Sign in to BigCommerce in the window, then wait for Makeswift to open.');
  await page.waitForURL(/makeswift\.com/, { timeout: 600000 }); // up to 10 min to sign in
  await wait(10000); // the editor is slow the first time
  await a.ensureCursor();
  // first open: a "Welcome to Makeswift" video and an 11-step tour, which covers the editor
  await soft('skip tour', async () => click(await find((r) => r.getByText('Skip tour', { exact: true }), 12000), { pause: 2000 }));
  await soft('close welcome', async () => page.keyboard.press('Escape'));

  const tree = (name) => page.getByText(name, { exact: true }).first();
  const panel = (name) => page.getByText(name, { exact: true }).first();
  const field = (label) => page.getByText(label, { exact: true }).locator('xpath=following::input[1]').first();
  const insert = async (name, target) => {
    await click(page.locator('[data-intercom-target="toolbar-add-components"]'), { pause: 1000 }); // the + under the Box/Text/Image/Button tools
    const b = await target.boundingBox();
    await drag(panel(name), target, { dx: b.width / 2 + (target.__dx || 0), dy: target.__dy ?? b.height / 2, hold: 600 });
    await wait(3000);
  };

  step('Makeswift: tour of the editor');
  await soft('elements', async () => {
    await hover(tree('Header Bottom (Global)'), { pause: 1500 });
    await hover(tree('Header Bottom - /'), { pause: 1500 });
  });

  step('Makeswift: switch the top region from Page Builder to Makeswift');
  await soft('page builder off', async () => {
    await click(tree('Header Bottom - /'), { pause: 1200 });
    // Newer Makeswift has no Page Builder switch on the region: just show the region and move on.
    if (!(await page.getByText(/show page builder content/i).count())) { await wait(1500); return; }
    const box = page.getByText(/show page builder content/i).locator('xpath=following::input[@type="checkbox"][1]');
    if (await box.isChecked({ timeout: 3000 })) { await hover(box.locator('xpath=..'), { pause: 600 }); await box.click({ force: true }); await wait(2500); }
    else await hover(page.getByText(/show page builder content/i), { pause: 1500 }); // already off
  });

  step('Makeswift: slideshow hero');
  await soft('slideshow', async () => {
    // Empty top slots, in order: Header Navigation Bottom (Global), Header Bottom (Global),
    // Header Bottom - / (this page only). Drop into the third.
    await insert('Slideshow', canvas.getByText('Add components here', { exact: true }).nth(2));
    await click(tree('Slideshow'), { pause: 1000 });
    await click(page.getByText('Slides', { exact: true }).locator('xpath=following::button[1]').first(), { pause: 1500 });
    await click(page.getByText('Slide', { exact: true }).last(), { pause: 1500 });
    // image: upload through the file library
    await click(await find((r) => r.getByRole('button', { name: 'Choose', exact: true })), { pause: 1500 });
    const chooser = page.waitForEvent('filechooser', { timeout: 10000 });
    chooser.catch(() => {}); // a step that misses must not crash the take
    await click(await find((r) => r.getByRole('button', { name: /new/i })), { pause: 800 }); // "+ New" opens a small menu
    await click(await find((r) => r.getByText('Upload files', { exact: true })), { pause: 300 });
    await (await chooser).setFiles(HERO);
    await wait(5000);
    // one click on the photo tile (not its file name) applies it and closes the library
    await soft('pick upload', async () => {
      await page.getByText(/uploaded 1 of 1/i).first().waitFor({ timeout: 20000 }).catch(() => {});
      // each file is a tile; hovering it shows a "Choose" button (newest upload first)
      const tile = page.locator('[data-file-manager-grid-index="0"]').first();
      await hover(tile, { pause: 800 });
      await click(tile.getByRole('button', { name: 'Choose', exact: true }), { pause: 2000 });
    });
    // the slide's settings should still be open; if not, reopen them
    if (!(await field('Title').isVisible().catch(() => false))) await click(page.getByText('Slide', { exact: true }).last(), { pause: 1500 });
    for (const [label, text] of [['Alt text', 'Pegline steel wall track with hooks and shelves in a garage'], ['Title', HERO_TITLE], ['Button text', HERO_BUTTON]]) {
      await soft(label, async () => { await click(field(label), { pause: 200 }); await page.keyboard.press('ControlOrMeta+A'); await type(text); });
    }
    await soft('description', async () => {
      await click(page.getByText('Description', { exact: true }).locator('xpath=following::textarea[1]').first(), { pause: 200 });
      await page.keyboard.press('ControlOrMeta+A');
      await type(HERO_TEXT);
    });
    await soft('button link', async () => {
      await click(page.getByText('Button link', { exact: true }).locator('xpath=following::button[1]').first(), { pause: 800 });
      await click(page.getByText('Open URL', { exact: true }), { pause: 800 });
      await click(page.getByText('Button link', { exact: true }).locator('xpath=following::input[1]').first(), { pause: 200 });
      await type('/wall-storage/\n');
    });
    await page.keyboard.press('Escape');
    await wait(1500);
  });

  step('Makeswift: product list');
  // Product List fills the width in a grid (the Product Carousel left-aligns its cards).
  // "Newest" with 5 items gives one full row, with no searching.
  await soft('product list', async () => {
    const counter = canvas.getByText(/^0?1\s*\/\s*0?1$/).first();
    await counter.scrollIntoViewIfNeeded(); // the slideshow is tall: bring its bottom edge on screen
    await wait(800);
    counter.__dx = -600; counter.__dy = 60; // left of it, a little below the slideshow's bottom edge
    await insert('Product List', counter);
    await click(tree('Product List'), { pause: 1000 });
    await hover(page.getByText('Best selling').first(), { pause: 1500 }); // empty on a new store: no orders yet
    await click(page.getByText('Best selling').first(), { pause: 800 });
    await click(page.getByText('Newest', { exact: true }).last(), { pause: 2500 });
    await soft('5 items', async () => {
      const max = page.getByText('Max collection items', { exact: true }).locator('xpath=following::input[1]');
      await click(max, { pause: 200 });
      await page.keyboard.press('ControlOrMeta+A');
      await type('5\n');
      await wait(2500);
    });
  });

  step('Makeswift: publish');
  await soft('publish', async () => {
    await click(page.getByRole('button', { name: 'Publish', exact: true }).first(), { pause: 2000 });
    await hover(page.getByText('Regions', { exact: true }), { pause: 1500 });
    await click(page.getByRole('button', { name: /publish now/i }), { pause: 6000 });
  });

  step('storefront: the new homepage');
  await soft('storefront', async () => {
    await page.goto(`${STOREFRONT}/?nocache=${Date.now()}`, { waitUntil: 'domcontentloaded' });
    await wait(3000);
    await a.ensureCursor();
    await scroll(700, { ms: 2500 });
    await wait(2500);
  });
  step('done');
}
