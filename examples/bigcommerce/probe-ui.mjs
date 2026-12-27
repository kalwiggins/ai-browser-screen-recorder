// Looks at the new store's Categories and product screens and saves what it finds, so you (or an AI assistant) can
// re-walk chapters 3 to 5 without your Chrome. Changes nothing: it opens screens and menus, then
// closes them without saving. Run: node --env-file=.env probe-ui.mjs   (about a minute)
import { openBrowser } from '../../lib/engine.mjs';
import { ADMIN, api } from './lib/bc.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';

const OUT = 'logs/probe';
mkdirSync(OUT, { recursive: true });
const { ctx, page } = await openBrowser({ watch: false });
const app = page.frameLocator('#content-iframe');
const wait = (ms) => page.waitForTimeout(ms);
page.on('dialog', (d) => d.accept().catch(() => {})); // "leave this page?" when moving off an unsaved form

async function dump(name) {
  await wait(1500);
  await page.screenshot({ path: `${OUT}/${name}.png` }).catch(() => {});
  let txt = `URL ${page.url()}\n\n== top page ==\n`;
  txt += await page.locator('body').ariaSnapshot().catch((e) => `(${e.message})`);
  const hasFrame = await page.locator('#content-iframe').count();
  if (hasFrame) txt += `\n\n== #content-iframe ==\n` + await app.locator('body').ariaSnapshot().catch((e) => `(${e.message})`);
  writeFileSync(`${OUT}/${name}.txt`, txt);
  console.log('saved', name);
}
const tryStep = async (name, fn) => { try { await fn(); } catch (e) { console.log(`  ${name}: ${e.message.split('\n')[0]}`); } };
const clickText = async (re) => {
  for (const root of [page, app]) {
    const l = root.getByText(re).first();
    if (await l.isVisible().catch(() => false)) { await l.click(); return true; }
  }
  for (const root of [page, app]) {
    const l = root.getByRole('button', { name: re }).first();
    if (await l.isVisible().catch(() => false)) { await l.click(); return true; }
  }
  throw new Error(`no ${re}`);
};

// 1. Categories
await page.goto(`${ADMIN}/products/categories`, { waitUntil: 'domcontentloaded' });
await wait(6000);
await dump('01-categories');
await tryStep('version menu', async () => { await clickText(/^version$/i); await dump('02-categories-version-menu'); await page.keyboard.press('Escape'); });
await tryStep('row menu', async () => {
  for (const root of [page, app]) {
    const b = root.getByRole('button', { name: /more|actions|options/i }).first();
    if (await b.isVisible().catch(() => false)) { await b.click(); break; }
  }
  await dump('03-categories-row-menu'); await page.keyboard.press('Escape');
});
await tryStep('select all', async () => { await dump('04-categories-before-select'); });
await tryStep('add new', async () => { await clickText(/^add new$/i); await dump('05-categories-add-new'); });
await tryStep('add new submenu', async () => { await clickText(/^category$/i); await dump('06-categories-new-category-form'); });

// 2. Products list and Add product
await page.goto(`${ADMIN}/products`, { waitUntil: 'domcontentloaded' });
await wait(6000);
await dump('07-products-list');
await page.goto(`${ADMIN}/products/add`, { waitUntil: 'domcontentloaded' });
await wait(7000);
await dump('08-product-add');
await tryStep('scroll product add', async () => { await page.mouse.wheel(0, 2500); await dump('09-product-add-lower'); await page.mouse.wheel(0, 3000); await dump('10-product-add-lowest'); });

// 3. An existing product (images section)
await tryStep('edit product', async () => {
  const p = (await api('GET', '/catalog/products?limit=1')).data[0];
  await page.goto(`${ADMIN}/products/edit/${p.id}`, { waitUntil: 'domcontentloaded' });
  await wait(7000);
  await dump('11-product-edit');
  await clickText(/images (&|and) videos/i).catch(() => {});
  await dump('12-product-edit-images');
});

// 4. Brands
await page.goto(`${ADMIN}/products/brands`, { waitUntil: 'domcontentloaded' });
await wait(6000);
await dump('13-brands');

await ctx.close();
console.log(`Done. Everything is in ${OUT}/`);
