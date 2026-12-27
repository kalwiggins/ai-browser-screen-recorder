// Chapter 4: Add your first product.
// Made on camera: the Steel Shelf Brackets, and the Shelves category from the product form.
import { PRODUCTS, BRAND } from '../pegline/catalog.mjs';
import { ADMIN, STOREFRONT, hasApi, api, findProducts, findCategory, findBrand } from '../lib/bc.mjs';
export { signedOut } from '../lib/bc.mjs';

export const title = 'Chapter 4: Add your first product';
export const video = 'bc-ch04-add-product';

const P = PRODUCTS.find((p) => p.key === 'shelf-brackets');
const NEW_CATEGORY = ['Wall Storage', 'Shelves'];
const DESCRIPTION = [
  'Turn any board into a shelf on Pegline wall track or pegboard.',
  'Powder-coated steel, sold as a pair.',
];
const BULLETS = ['Holds 60 lb per pair', 'Fits Pegline wall track and quarter-inch pegboard', 'Comes in 8, 10 and 12 inch lengths'];
const STOCK = '25', LOW_STOCK = '5';
const SEO = {
  title: 'Steel Shelf Brackets for Wall Track and Pegboard | Pegline',
  url: '/steel-shelf-brackets/',
  meta: 'Powder-coated steel shelf brackets that hold 60 lb a pair on Pegline wall track or pegboard. In 8, 10 and 12 inch lengths.',
};

// Before the browser opens: is the store ready for this chapter, and is this a retake?
export async function prepare({ fresh }) {
  if (!hasApi) { console.log('(No BC_ACCESS_TOKEN in .env, so not checking the store first.)'); return; }
  if (!(await findCategory(['Wall Storage']))) throw new Error('Wall Storage is missing. Run "npm run seed:3" first.');
  if (!(await findBrand(BRAND.name))) throw new Error(`The ${BRAND.name} brand is missing. Run "npm run seed:3" first.`);
  const products = await findProducts({ sku: P.sku, name: P.name });
  const shelves = await findCategory(NEW_CATEGORY);
  if ((products.length || shelves) && !fresh) {
    const what = [products.length && `"${P.name}"`, shelves && 'the Shelves category'].filter(Boolean).join(' and ');
    throw new Error(`${what} already in the store. For a retake: npm run retake 4`);
  }
  for (const p of products) { await api('DELETE', `/catalog/products/${p.id}`); console.log(`Deleted the old "${p.name}" [${p.sku}] for a fresh take.`); }
  if (shelves) { await api('DELETE', `/catalog/categories/${shelves.id}`); console.log('Deleted the old Shelves category (run "npm run seed:4" afterwards to put the 48 inch shelf back in it).'); }
}

export async function run(a) {
  const { page, click, hover, type, clearAndType, step, wait } = a;
  const frameEl = () => page.locator('#content-iframe');
  const app = page.frameLocator('#content-iframe');

  step('Products > Add');
  await click(page.getByRole('button', { name: /products icon Products/i }));
  await click(page.getByRole('link', { name: 'Add', exact: true }).filter({ visible: true }).first(), { pause: 2500 });
  await app.locator('#productInput-name').waitFor();
  await hover(app.locator('#productInput-name'), { pause: 1200 }); // "the red stars are the required fields"

  step('basic information');
  await click(app.locator('#productInput-name'));
  await type(P.name);
  await click(app.locator('#productInput-sku'));
  await type(P.sku);
  await hover(app.locator('#productInput-type'), { pause: 900 }); // Physical is the default
  await clearAndType(app.locator('#productInput-price'), P.price.toFixed(2));
  await click(app.locator('#productInput-brand'));
  await type(BRAND.name.slice(0, 4));
  await click(app.getByRole('option', { name: BRAND.name }).first(), { pause: 600 });
  await clearAndType(app.locator('#productInput-weight'), String(P.weight));
  const unit = (await app.locator('#productInput-weight').locator('xpath=..').innerText().catch(() => '')).trim();
  if (/ounce/i.test(unit)) console.log('   note: the store weighs in ounces. Set it to pounds in Settings (chapter 2) before the final take.');

  step('categories');
  const frame = await (await frameEl().elementHandle()).contentFrame();
  const checkboxFor = async (name) => {
    const id = await frame.evaluate((n) => {
      const box = [...document.querySelectorAll('[id^=category-checkbox-select-]')].find((c) => {
        const li = c.closest('li');
        return li && li.firstElementChild && li.firstElementChild.textContent.replace(/Select Category|Expand Category|Add sub-category/g, '').trim() === n;
      });
      return box?.id || null;
    }, name);
    if (!id) throw new Error(`Category "${name}" isn't in the list`);
    const label = app.locator(`label[for="${id}"]`);
    return (await label.count()) ? label.first() : app.locator(`#${id}`);
  };
  const wallRow = app.locator('li', { has: app.locator(':scope > *', { hasText: 'Wall Storage' }) }).first();
  const expand = wallRow.getByRole('button', { name: /Expand Category/i }).first();
  if (await expand.count()) await click(expand, { pause: 700 });
  await click(await checkboxFor('Hooks and Accessories'));
  // Adding a sub-category from here is a nice extra, not essential (seed:4 makes it if it's missing):
  // if the + or its box doesn't show on this store, skip it and carry on.
  await a.soft('add a sub-category here', async () => {
    await hover(wallRow.locator(':scope > *').first(), { pause: 500 });
    const plus = wallRow.locator('.category-node-add-button').first();
    await plus.waitFor({ state: 'attached', timeout: 3000 });
    await plus.evaluate((b) => b.scrollIntoView({ block: 'center' }));
    await click(plus, { pause: 700 });
    const input = app.locator('#create-category-name-input');
    await input.waitFor({ timeout: 4000 });
    await click(input);
    await type(NEW_CATEGORY.at(-1));
    await click(app.getByRole('button', { name: /^\s*done\s*$/i }).first(), { pause: 1500 });
  });

  step('description');
  const body = app.frameLocator('#ui-tinymce-1_ifr').locator('body');
  await click(body);
  await type(DESCRIPTION.join(' '), { delay: 25 });
  await type('\n', { delay: 25 });
  await click(app.locator('[aria-label="Bullet list"]').first(), { pause: 400 });
  await type(BULLETS.join('\n'), { delay: 25 });

  step('inventory');
  await click(app.locator('label[for="productInput-inventory_tracking-none"]').or(app.locator('#productInput-inventory_tracking-none')).first());
  await click(app.locator('label[for="productInput-inventory_tracking-variants"]').or(app.locator('#productInput-inventory_tracking-variants')).first());

  step('variant option');
  await click(app.getByRole('button', { name: 'Add Variant Option', exact: true }), { pause: 1500 });
  await click(app.getByRole('button', { name: '+ Add Variant Option' }), { pause: 800 });
  await click(app.getByPlaceholder('e.g. Color, Size, etc...'));
  await type(P.variants.option);
  await page.keyboard.press('Escape');
  const values = P.variants.values.map(([name, sku, price]) => ({ name, sku, price: price !== P.price ? price.toFixed(2) : null }));
  for (let i = 0; i < values.length; i++) {
    if (i > 0) await click(app.getByRole('button', { name: '+ Add Another Value' }));
    await click(app.getByPlaceholder('Enter value here').nth(i));
    await type(values[i].name);
  }
  await click(app.getByRole('button', { name: 'Save Variants' }), { pause: 2000 });

  step('variant SKUs and prices');
  const table = app.locator('bc-worksheet.variant-table');
  const rows = table.locator('tr.vs-repeat-repeated-element');
  await rows.first().waitFor({ state: 'visible', timeout: 15000 });
  await rows.first().scrollIntoViewIfNeeded();
  await wait(1500);
  const fill = async (cell, text) => { await click(cell, { pause: 300 }); await page.keyboard.press('ControlOrMeta+A'); await type(text); };
  for (const v of values) {
    const row = rows.filter({ has: app.locator('td.variant-column', { hasText: new RegExp(`^\\s*${v.name}\\s*$`) }) });
    const skuCell = row.locator('td.sku-column');
    await fill(skuCell, v.sku);
    if (v.price) await fill(row.locator('td.price-column'), v.price);
  }
  await click(table.locator('td.variant-column').first(), { pause: 1200 }); // click off the last cell so it commits

  step('dimensions');
  await clearAndType(app.locator('#productInput-width'), String(P.width));
  await clearAndType(app.locator('#productInput-height'), String(P.height));
  await clearAndType(app.locator('#productInput-depth'), String(P.depth));

  step('SEO fields');
  await clearAndType(app.locator('#productInput-page_title'), SEO.title);
  await clearAndType(app.locator('#productInput-custom_url'), SEO.url);
  await click(app.locator('#productInput-meta_description'));
  await type(SEO.meta, { delay: 25 });

  step('save');
  await click(app.getByRole('button', { name: 'Save', exact: true }), { pause: 4000 });

  // Stock lives in the new inventory screen, which opens from a saved product.
  step('stock (Edit inventory)');
  try {
    await click(app.getByRole('button', { name: 'Edit inventory' }).first(), { pause: 3000 });
    for (const v of values) {
      const row = app.locator('tr', { hasText: v.sku }).first();
      await row.waitFor({ state: 'visible', timeout: 15000 });
      const texts = await row.locator('td').allInnerTexts();
      const skuIdx = texts.findIndex((t) => t.trim() === v.sku);
      await fill(row.locator('td').nth(skuIdx + 1), STOCK); // Adjust by
      await fill(row.locator('td').nth(skuIdx + 3), LOW_STOCK); // Low stock
    }
    await click(app.getByRole('button', { name: 'Save and exit' }).first(), { pause: 3000 });
  } catch (e) {
    console.log('   stock step skipped:', e.message.split('\n')[0]);
  }

  step('storefront');
  try {
    await page.goto(STOREFRONT + SEO.url, { waitUntil: 'domcontentloaded' });
    await wait(2500);
    await a.ensureCursor();
    await hover(page.locator('h1').first(), { pause: 1200 });
    await click(page.getByText(values.at(-1).name, { exact: true }).first(), { pause: 1500 }); // the price changes
    await hover(page.locator('.productView-price, [data-product-price-without-tax]').first(), { pause: 1500 });
    await click(page.locator('.breadcrumbs a, nav[aria-label*="readcrumb"] a').filter({ hasText: NEW_CATEGORY.at(-1) }).first(), { pause: 3000 });
  } catch (e) {
    console.log('   storefront part skipped:', e.message.split('\n')[0]);
  }
  step('done');
}

export const start = `${ADMIN}/dashboard`;
