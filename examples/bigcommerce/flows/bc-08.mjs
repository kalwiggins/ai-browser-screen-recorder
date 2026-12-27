// Chapter 8: Pages you need (and the menu)
// Walked live in the sandbox 2026-12-20. Storefront > Web pages: what's there, create About Us
// (in the menu) and a Privacy Policy (kept out of the menu), show that a hidden page still works by
// its URL, then turn the blog off and delete the sample post.
import { ADMIN, STOREFRONT, api, hasApi } from '../lib/bc.mjs';
export { signedOut } from '../lib/bc.mjs';
import { finder } from '../lib/ui.mjs';

export const title = 'Chapter 8: Pages you need (and the menu)';
export const video = 'bc-ch08-pages-menu';
export const start = `${ADMIN}/dashboard`;

const PAGES = [
  {
    name: 'About Us', url: '/about-us/', inMenu: true, sort: 1,
    text: 'Pegline started in a two-car garage that had no room for cars. We make steel wall storage that installs in an afternoon and holds up for decades.',
  },
  {
    name: 'Privacy Policy', url: '/privacy-policy/', inMenu: false, sort: 9,
    text: 'Your privacy policy goes here. Use a template reviewed for your country and update it whenever you add an app that collects customer data.',
  },
];

// --fresh deletes last take's About Us and Privacy Policy through the API, which needs the store
// API account's "Content" scope set to modify (the Pegline seed key started with Products only).
export async function prepare({ fresh } = {}) {
  if (!hasApi) { console.log('No API key: delete About Us and Privacy Policy by hand before a retake.'); return; }
  let pages;
  try { pages = (await api('GET', '/content/pages?limit=250')).data; }
  catch (e) {
    console.log('Can\'t read web pages through the API (give the API account Content: modify).');
    console.log('Until then, delete About Us and Privacy Policy by hand (Storefront > Web pages) before a retake.');
    return;
  }
  const old = pages.filter((p) => PAGES.some((x) => x.name.toLowerCase() === String(p.name).toLowerCase()));
  if (!old.length) return;
  if (!fresh) throw new Error(`${old.map((p) => p.name).join(' and ')} already exist. Run "npm run retake 8" to delete them first.`);
  await api('DELETE', `/content/pages?id:in=${old.map((p) => p.id).join(',')}`);
  for (const p of old) console.log(`Deleted the old "${p.name}" page for a fresh take.`);
}

export async function run(a) {
  const { page, click, hover, type, scroll, soft, step, wait } = a;
  const { app, find } = finder(page, wait);
  const nav = page.getByRole('navigation');
  const storefrontLink = async (name) => {
    const shown = await find(() => nav.getByRole('link', { name, exact: true }), 1200).then(() => true, () => false);
    if (!shown) {
      // the entry is a <button> inside <li role="menuitem">
      await click(await find((r) => r.locator('li[role="menuitem"] button').filter({ hasText: 'Storefront' })), { pause: 1500 });
      await wait(800);
    }
    await click(await find(() => nav.getByRole('link', { name, exact: true })), { pause: 3500 });
  };
  const row = (name) => app.locator('tr').filter({ has: app.getByRole('link', { name, exact: true }) }).first();

  step('Storefront > Web pages');
  await storefrontLink('Web pages');
  await soft('the list', async () => {
    await hover(await find((r) => r.getByText('Visible', { exact: true })), { pause: 2000 }); // the menu setting
    await hover(row('Contact Us'), { pause: 1500 });
    await hover(row('Shipping & Returns'), { pause: 1500 });
  });

  for (const p of PAGES) {
    step(`create ${p.name}`);
    await soft(p.name, async () => {
      await click(await find((r) => r.getByText('Create a Web Page', { exact: true })), { pause: 3500 });
      await click(await find((r) => r.locator('#pagetitle')), { pause: 200 });
      await type(p.name);
      await wait(800); // the URL fills itself in from the name
      await hover(await find((r) => r.locator('#page_custom_url')), { pause: 1200 });
      const body = app.frameLocator('#wysiwyg_ifr').locator('body');
      await click(body, { pause: 300 });
      await type(p.text);
      await wait(600);
      // "Navigation Menu: Yes, show this web page on the navigation menu" (ticked by default)
      const menu = await find((r) => r.locator('#pagestatus'));
      await hover(menu, { pause: 1200 });
      if ((await menu.isChecked()) !== p.inMenu) await click(menu, { pause: 800 });
      await soft('parent page', async () => hover(await find((r) => r.locator('#pageparentid'), 3000), { pause: 1200 }));
      await soft('sort order', async () => {
        const sort = await find((r) => r.locator('#pagesort'), 3000);
        await click(sort, { pause: 200 });
        await page.keyboard.press('ControlOrMeta+A');
        await type(String(p.sort));
      });
      await soft('seo fields', async () => hover(await find((r) => r.locator('#pagemetatitle'), 3000), { pause: 1200 }));
      await click(await find((r) => r.getByRole('button', { name: 'Save & Exit', exact: true }).or(r.getByText('Save & Exit', { exact: true }))), { pause: 3500 });
    });
  }

  step('the list now');
  await soft('list', async () => {
    await hover(row('About Us'), { pause: 1500 });
    await hover(row('Privacy Policy'), { pause: 1500 });
  });

  step('storefront: the menu and a hidden page');
  await soft('storefront', async () => {
    await page.goto(`${STOREFRONT}/?nocache=${Date.now()}`, { waitUntil: 'domcontentloaded' });
    await wait(3000);
    await a.ensureCursor();
    await hover(page.getByRole('link', { name: /about us/i }).first(), { pause: 2000 }); // in the menu, after the categories
    await page.goto(`${STOREFRONT}/privacy-policy/`, { waitUntil: 'domcontentloaded' });  // not in the menu, still works
    await wait(3000);
    await a.ensureCursor();
    await scroll(400, { ms: 1500 });
    await wait(1500);
  });

  step('Storefront > Blog: turn it off, delete the sample post');
  await page.goto(`${ADMIN}/content/blog`, { waitUntil: 'domcontentloaded' });
  await wait(4000);
  await a.ensureCursor();
  await soft('blog', async () => {
    const vis = await find((r) => r.locator('#blog_visibility'));
    await hover(await find((r) => r.getByText('Blog visibility', { exact: true })), { pause: 1500 });
    if (await vis.isChecked()) await click(vis.locator('xpath=..'), { pause: 2000 });
    // the sample post: its "..." menu > Delete, then confirm
    const post = app.locator('tr').filter({ hasText: /your first blog post/i }).first();
    if (await post.count()) {
      await hover(post, { pause: 1000 });
      await click(post.getByRole('button', { name: 'Options' }), { pause: 1000 }); // menu: Unpublish, View, Edit, Delete
      // Delete asks with the browser's own "Are you sure?" box (not drawn in the recording); answer OK
      page.once('dialog', (d) => d.accept().catch(() => {}));
      await click(post.getByRole('link', { name: 'Delete', exact: true }), { pause: 3000 });
    }
  });
  step('done');
}
