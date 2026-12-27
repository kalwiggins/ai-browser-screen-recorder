// Chapter 5: Product images.
// On camera: upload two images to the Steel Shelf Brackets, add alt text, make the
// white studio shot the thumbnail (category pages, Google Shopping) and drag the
// installed shot to the top (it leads the product page).
import { copyFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { PRODUCTS } from '../pegline/catalog.mjs';
import { ADMIN, STOREFRONT, hasApi, api, findProducts, findCategory } from '../lib/bc.mjs';
export { signedOut } from '../lib/bc.mjs';

export const title = 'Chapter 5: Product images';
export const video = 'bc-ch05-product-images';
export const start = `${ADMIN}/products`;

const P = PRODUCTS.find((p) => p.key === 'shelf-brackets');
const ASSETS = path.resolve('assets/pegline');
const UPLOAD = path.join(ASSETS, 'upload');
// Descriptive names for the files viewers see uploaded (copies of the catalog images).
const WHITE = { from: 'shelf-brackets-studio.jpg', name: 'pegline-steel-shelf-brackets-white.jpg', alt: 'Pair of steel shelf brackets on a white background' };
const INSTALLED = { from: 'shelf-brackets-installed.jpg', name: 'pegline-steel-shelf-brackets-installed.jpg', alt: 'Steel shelf brackets holding a wood shelf on pegboard' };
let categoryUrl = null, productUrl = null;

export async function prepare({ fresh }) {
  mkdirSync(UPLOAD, { recursive: true });
  for (const f of [WHITE, INSTALLED]) copyFileSync(path.join(ASSETS, f.from), path.join(UPLOAD, f.name));
  if (!hasApi) { console.log('(No BC_ACCESS_TOKEN in .env, so not checking the store first.)'); return; }
  const [product] = await findProducts({ sku: P.sku });
  if (!product) throw new Error(`"${P.name}" isn't in the store. Record chapter 4 first ("npm run record 4").`);
  productUrl = product.custom_url?.url || null;
  categoryUrl = (await findCategory(['Wall Storage', 'Shelves']))?.custom_url?.url || null;
  const images = (await api('GET', `/catalog/products/${product.id}/images`)).data;
  if (images.length && !fresh) throw new Error(`"${P.name}" already has ${images.length} image(s). For a retake: npm run retake 5`);
  for (const im of images) await api('DELETE', `/catalog/products/${product.id}/images/${im.id}`);
  if (images.length) console.log(`Removed ${images.length} old image(s) from "${P.name}" for a fresh take.`);
}

export async function run(a) {
  const { page, click, hover, type, step, wait } = a;
  const app = page.frameLocator('#content-iframe');

  step('open the product');
  await click(app.getByRole('link', { name: P.name, exact: true }).first(), { pause: 3000 });
  await app.locator('#productInput-name').waitFor({ timeout: 20000 });

  step('Images & Videos');
  const nav = app.getByRole('link', { name: /Images & videos/i }).first();
  if (await nav.count()) await click(nav, { pause: 1200 });
  const uploadBtn = app.getByRole('button', { name: 'Upload Images' }).first();
  await hover(uploadBtn, { pause: 600 });

  step('upload both images');
  const chooser = page.waitForEvent('filechooser', { timeout: 10000 });
  await click(uploadBtn, { pause: 300 });
  await (await chooser).setFiles([path.join(UPLOAD, WHITE.name), path.join(UPLOAD, INSTALLED.name)]);
  // Each uploaded image gets a row: drag handle, alt text box, thumbnail radio.
  // Rows are in upload order: 0 = white, 1 = installed.
  const alts = app.getByPlaceholder(/Write a description of this image/);
  await alts.nth(1).waitFor({ state: 'visible', timeout: 30000 });
  await wait(1500);

  step('alt text');
  for (const [f, i] of [[WHITE, 0], [INSTALLED, 1]]) {
    await click(alts.nth(i));
    await type(f.alt, { delay: 30 });
  }

  step('thumbnail: the white studio shot');
  const thumbs = app.locator('label', { hasText: 'Set to thumbnail' });
  const whiteThumb = thumbs.nth(0);
  await click(whiteThumb, { pause: 900 }); // BigCommerce may already pick the first image; clicking it shows where

  step('drag the installed shot to the top');
  // The rows are angular-drag-and-drop list items (HTML5 drag): drag the whole
  // second row onto the top edge of the first, so it's dropped above it.
  const items = app.locator('li[dnd-draggable]');
  await a.drag(items.nth(1).locator('div.imageRow').first(), items.nth(0), { dx: 60, dy: 4, hold: 400 });
  await wait(1200);
  if ((await alts.nth(0).inputValue().catch(() => '')) !== INSTALLED.alt) {
    await items.nth(1).dragTo(items.nth(0), { targetPosition: { x: 60, y: 4 } }); // fallback
    await wait(1200);
  }
  const firstAlt = await alts.nth(0).inputValue().catch(() => '');
  if (firstAlt !== INSTALLED.alt) console.log(`   warning: the installed shot didn't move to the top (first image's alt text: "${firstAlt}")`);

  step('save');
  await click(app.getByRole('button', { name: 'Save', exact: true }).first(), { pause: 4000 });

  step('storefront: category card, then product page');
  try {
    if (categoryUrl) {
      await page.goto(STOREFRONT + categoryUrl, { waitUntil: 'domcontentloaded' });
      await wait(2500);
      await a.ensureCursor();
      const card = page.locator('article.card, .card, li.product').filter({ hasText: P.name }).first();
      // Hovering the image brings up the quick view / compare overlay, so stay on
      // the product name: the white thumbnail is in full view above it.
      const name = card.locator('.card-title a, h3 a, h4 a').filter({ hasText: P.name }).first();
      await hover(name, { pause: 2500 });
      await click(name, { pause: 3000 });
    } else if (productUrl) {
      await page.goto(STOREFRONT + productUrl, { waitUntil: 'domcontentloaded' });
      await wait(2500);
      await a.ensureCursor();
    }
    await hover(page.locator('.productView-image img, .productView-img-container img, main img').first(), { pause: 2500 }); // installed shot leads
  } catch (e) {
    console.log('   storefront part skipped:', e.message.split('\n')[0]);
  }
  step('done');
}
