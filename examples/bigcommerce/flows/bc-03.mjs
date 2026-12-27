// Chapter 3: Categories and your menu.
// On camera: delete the sample data (products, categories, brands), create the
// top categories, make them visible, reorder, nest Wall Track, show the menu.
// Deleting the samples is permanent, so a store with sample data needs --yes:
//   npm run record 3 -- --yes
import { CATEGORIES, BRAND } from '../pegline/catalog.mjs';
import { ADMIN, STOREFRONT, hasApi, api } from '../lib/bc.mjs';
export { signedOut } from '../lib/bc.mjs';

export const title = 'Chapter 3: Categories and your menu';
export const video = 'bc-ch03-categories-menu';
export const start = `${ADMIN}/dashboard`;

const TOP = ['Wall Storage', 'Ceiling Storage', 'Bikes and Sports', 'Cabinets'];
const CHILD = { name: 'Wall Track', parent: 'Wall Storage' };
const PEGLINE_NAMES = new Set(CATEGORIES.map((c) => c.path.at(-1)));
let sampleTopIds = [];
let sampleTopNames = [];
let sampleProductCount = 0;
let sampleBrands = [];

async function all(url) {
  const out = [];
  for (let page = 1; ; page++) {
    const res = await api('GET', `${url}${url.includes('?') ? '&' : '?'}limit=250&page=${page}`);
    out.push(...res.data);
    if (page >= (res.meta?.pagination?.total_pages || 1)) return out;
  }
}

export async function prepare({ fresh }) {
  if (!hasApi) throw new Error('Chapter 3 needs BC_ACCESS_TOKEN in .env (to check what will be deleted first).');
  const yes = process.argv.includes('--yes');
  const cats = await all('/catalog/categories?include_fields=id,name,parent_id');
  const pegline = cats.filter((c) => PEGLINE_NAMES.has(c.name));
  const samples = cats.filter((c) => !PEGLINE_NAMES.has(c.name));
  sampleTopIds = samples.filter((c) => !samples.some((p) => p.id === c.parent_id) && !pegline.some((p) => p.id === c.parent_id)).map((c) => c.id);
  sampleTopNames = samples.filter((c) => sampleTopIds.includes(c.id)).map((c) => c.name);
  sampleProductCount = (await all('/catalog/products?include_fields=id,sku')).filter((p) => !String(p.sku || '').startsWith('PEG-')).length;
  const brands = await all('/catalog/brands?include_fields=id,name');
  sampleBrands = brands.filter((b) => b.name !== BRAND.name).map((b) => b.name);

  const onCamera = [...TOP, CHILD.name];
  const already = pegline.filter((c) => onCamera.includes(c.name));
  if (already.length && !fresh) {
    throw new Error(`These are made on camera but already exist: ${already.map((c) => c.name).join(', ')}. For a retake: npm run retake 3 (add -- --yes if there's sample data)`);
  }
  if ((samples.length || sampleBrands.length) && !yes) {
    throw new Error(`This take deletes the sample data for good: ${samples.length} categories (and the products in them) and ${sampleBrands.length} brands (${sampleBrands.slice(0, 5).join(', ')}${sampleBrands.length > 5 ? '…' : ''}). To go ahead: npm run record 3 -- --yes`);
  }
  if (fresh && pegline.length) {
    // Children before parents. Products keep existing; "npm run seed:5" puts them back in their categories.
    const depth = (c) => (pegline.find((p) => p.id === c.parent_id) ? 1 + depth(pegline.find((p) => p.id === c.parent_id)) : 0);
    for (const c of [...pegline].sort((x, y) => depth(y) - depth(x))) await api('DELETE', `/catalog/categories/${c.id}`);
    console.log(`Deleted ${pegline.length} Pegline categories for a fresh take. Afterwards run "npm run seed:5" to put the products back in them.`);
  }
}

// New stores (Dec 2026) have the new Categories screen and the new products list: categories are
// a tree with "Add new" (name, parent, visibility in one form), and deleting a category no longer
// deletes its products, so the sample products are deleted first from All products.
// The take for the older screens is kept in bc-03.legacy.mjs.
export async function run(a) {
  const { page, click, hover, type, soft, step, wait } = a;
  const app = page.frameLocator('#content-iframe');
  const nav = page.getByRole('navigation');
  const openProductsLink = async (name) => {
    const link = nav.getByRole('link', { name, exact: true }).first();
    if (!(await link.isVisible().catch(() => false))) await click(page.getByRole('button', { name: /products icon Products/i }));
    await click(link, { pause: 3000 });
  };
  const categoriesPage = (timeout = 20000) => app.getByRole('button', { name: /add new/i }).first().waitFor({ timeout });
  // rows are plain divs: the innermost one holding both the category's link and a checkbox
  const catRow = (name) => app.locator('div').filter({ has: app.getByRole('link', { name, exact: true }) }).filter({ has: app.locator('input[type=checkbox]') }).last();
  // Big Design checkboxes hide the real input: click its label instead
  const tick = async (input, opts = { pause: 400 }) => {
    const id = await input.getAttribute('id');
    const label = id ? app.locator(`label[for="${id}"]`) : null;
    await click(label && (await label.count()) ? label.first() : input, opts);
  };
  const dialog = app.getByRole('dialog').filter({ visible: true }).first();

  if (sampleProductCount) {
    step('delete the sample products');
    await openProductsLink('All products');
    await app.getByRole('link', { name: /\[sample\]/i }).first().waitFor({ timeout: 20000 });
    await wait(1200);
    await tick(app.locator('input[type=checkbox]').first(), { pause: 1200 }); // select all
    // the "..." for more bulk actions is the last button in the bulk bar, just left of "Select all
    // products" (it has no label, and how many buttons come before it depends on the window width)
    const ep = await app.getByRole('button', { name: 'Edit prices', exact: true }).boundingBox({ timeout: 10000 });
    const sa = await app.getByRole('button', { name: /select all products/i }).boundingBox({ timeout: 5000 });
    const boxes = [];
    for (const b of await app.locator('button').all()) {
      const bb = await b.boundingBox().catch(() => null);
      if (!bb || Math.abs(bb.y + bb.height / 2 - (ep.y + ep.height / 2)) > 6 || bb.x <= ep.x || bb.x >= sa.x) continue;
      if (((await b.innerText().catch(() => '')) || '').trim()) continue;
      boxes.push(bb);
    }
    if (!boxes.length) throw new Error('the "..." bulk menu button was not found');
    const m = boxes.sort((p, q) => q.x - p.x)[0];
    const mx = m.x + m.width / 2, my = m.y + m.height / 2;
    await a.glideTo(mx, my);
    await page.mouse.click(mx, my);
    await wait(1000);
    await click(app.getByRole('option', { name: 'Delete', exact: true }), { pause: 1500 });
    await hover(dialog, { pause: 1500 });
    await click(dialog.getByRole('button', { name: /delete/i }).last(), { pause: 4000 });
    await app.getByRole('link', { name: /\[sample\]/i }).first().waitFor({ state: 'hidden', timeout: 30000 }).catch(() => {});
    await wait(1500);
  }

  step('Products > Categories');
  await openProductsLink('Categories');
  await categoriesPage();
  await wait(1500);

  if (sampleTopNames.length) {
    step('delete the sample categories');
    for (const name of sampleTopNames) await soft(`tick ${name}`, async () => tick(catRow(name).locator('input[type=checkbox]').first(), { pause: 300 }));
    await click(app.getByRole('button', { name: 'Delete', exact: true }).first(), { pause: 1500 });
    await hover(dialog, { pause: 2000 }); // "...about to be deleted. This action can't be undone."
    await click(dialog.getByRole('button', { name: /delete categories/i }), { pause: 3500 });
    await wait(1500);
  }

  if (sampleBrands.length) {
    step('delete the sample brands');
    await soft('brands', async () => {
      await openProductsLink('Brands').catch(async () => {
        await page.goto(`${ADMIN}/products/brands`, { waitUntil: 'domcontentloaded' });
        await wait(3000);
        await a.ensureCursor();
      });
      const rows = app.locator('tr').filter({ has: app.locator('input[type=checkbox]') });
      await rows.nth(1).waitFor({ timeout: 20000 });
      for (const name of sampleBrands) {
        const r = rows.filter({ has: app.getByRole('link', { name, exact: true }) }).first();
        await click(r.locator('input[type=checkbox]').first(), { pause: 300 });
      }
      await click(app.locator('button[ng-click*="remove"]').first(), { pause: 1500 }); // the bin icon
      await hover(app.getByText(/permanently remove the selected brand/i), { pause: 1500 });
      await click(app.locator('a.modal-confirm'), { pause: 3000 }); // "OK"
    });
    await openProductsLink('Categories');
    await categoriesPage();
  }

  step('storefront: the menu is empty');
  await soft('empty menu', async () => {
    await page.goto(STOREFRONT, { waitUntil: 'domcontentloaded' });
    await wait(3000);
    await a.ensureCursor();
    await page.goBack({ waitUntil: 'domcontentloaded' });
    await wait(2500);
    await a.ensureCursor();
    await categoriesPage();
  });

  step('create the categories (visible, and Wall Track inside Wall Storage)');
  await click(app.getByRole('button', { name: /add new/i }).first(), { pause: 1500 });
  const names = [...TOP, CHILD.name];
  for (let i = 0; i < names.length; i++) {
    const name = names[i];
    await dialog.locator('input[name="name"]').waitFor({ timeout: 10000 });
    await click(dialog.locator('input[name="name"]'), { pause: 200 });
    await type(name);
    if (name === CHILD.name) {
      await click(dialog.getByPlaceholder(/start typing category name/i), { pause: 300 });
      await type(CHILD.parent.slice(0, 8));
      await wait(1200);
      await click(app.getByText(CHILD.parent, { exact: true }).last(), { pause: 1000 }); // the suggestion
    }
    const vis = dialog.locator('input[type=checkbox]').last(); // "Enable visibility"
    if (!(await vis.isChecked().catch(() => false))) await tick(vis, { pause: 600 });
    await click(dialog.getByRole('button', { name: 'Save and add another', exact: true }), { pause: 2000 });
  }
  await soft('close the form', async () => click(dialog.getByRole('button', { name: 'Cancel', exact: true }), { pause: 2000 }));
  await wait(1500);

  step('the tree');
  await soft('expand Wall Storage', async () => {
    const r = catRow(CHILD.parent);
    const exp = r.getByRole('button').first();
    await hover(r, { pause: 1200 });
    if (!(await catRow(CHILD.name).isVisible().catch(() => false))) await click(exp, { pause: 1200 });
    await hover(catRow(CHILD.name), { pause: 2000 });
  });

  step('storefront: the menu');
  await soft('menu', async () => {
    await page.goto(STOREFRONT, { waitUntil: 'domcontentloaded' });
    await wait(3000);
    await a.ensureCursor();
    const top = page.getByRole('navigation').getByRole('link', { name: 'Wall Storage' }).first();
    await hover(top, { pause: 2500 }); // the dropdown shows Wall Track
  });
  step('done');
}
