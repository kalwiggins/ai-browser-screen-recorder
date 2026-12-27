// Seeds (and resets) the Pegline Garage Co. demo store through the BigCommerce API,
// off camera, so each tutorial chapter starts from a known state.
//
// Needs a store API account (you make it once; see README). Put in .env:
//   BC_STORE_HASH=abc123xyz
//   BC_ACCESS_TOKEN=...
//
//   node --env-file=.env seed.mjs status              what's there vs the catalog (changes nothing)
//   node --env-file=.env seed.mjs --through 3         fill the store as it should be after chapter 3
//   node --env-file=.env seed.mjs --through 5 --dry-run   show what it would do
//   node --env-file=.env seed.mjs reset --from 4      remove what chapters 4+ add (asks you to add --yes)
//
// It's safe to run again: anything already there (matched by SKU or category
// name) is left alone, so whatever you made on camera is kept.

import '../../lib/log.mjs';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { BRAND, CATEGORIES, PRODUCTS, IMAGES_CHAPTER } from './pegline/catalog.mjs';

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const value = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const DRY = flag('--dry-run');
const ASSETS = path.resolve('assets/pegline');

const HASH = process.env.BC_STORE_HASH;
const TOKEN = process.env.BC_ACCESS_TOKEN;
if (!HASH || !TOKEN) {
  console.error('Missing BC_STORE_HASH or BC_ACCESS_TOKEN. Add them to .env and run with: node --env-file=.env seed.mjs ...');
  process.exit(1);
}
const BASE = process.env.BC_API_BASE || `https://api.bigcommerce.com/stores/${HASH}/v3`;

async function api(method, url, body, { form } = {}) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const r = await fetch(BASE + url, {
      method,
      headers: { 'X-Auth-Token': TOKEN, Accept: 'application/json', ...(form ? {} : { 'Content-Type': 'application/json' }) },
      body: form ?? (body ? JSON.stringify(body) : undefined),
    });
    if (r.status === 429) { await sleep(Number(r.headers.get('x-rate-limit-time-reset-ms') || 1500)); continue; }
    if (r.status === 204) return null;
    const text = await r.text();
    const json = text ? JSON.parse(text) : null;
    if (!r.ok) {
      const detail = json?.errors ? JSON.stringify(json.errors) : json?.title || text;
      throw new Error(`${method} ${url} → ${r.status}: ${detail}`);
    }
    return json;
  }
  throw new Error(`${method} ${url} → rate limited too many times`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const html = (s) => `<p>${s}</p>`;
const label = (p) => p.join(' › ');
const log = (...a) => console.log(...a);

function imageForm(file, extra = {}) {
  const full = path.join(ASSETS, file);
  if (!existsSync(full)) throw new Error(`Image not found: assets/pegline/${file}`);
  const form = new FormData();
  form.append('image_file', new Blob([readFileSync(full)], { type: 'image/jpeg' }), file);
  for (const [k, v] of Object.entries(extra)) form.append(k, String(v));
  return form;
}

// ---- lookups ----
async function findCategory(name, parentId) {
  const res = await api('GET', `/catalog/categories?name=${encodeURIComponent(name)}&parent_id=${parentId}&limit=5`);
  return res.data.find((c) => c.name === name) || null;
}
async function categoryIds({ create }) {
  const ids = new Map(); // label -> id
  for (const c of CATEGORIES) {
    const parentId = c.path.length > 1 ? ids.get(label(c.path.slice(0, -1))) : 0;
    if (parentId === undefined) { ids.set(label(c.path), undefined); continue; }
    const name = c.path.at(-1);
    let found = parentId === null ? null : await findCategory(name, parentId);
    if (!found && create?.(c)) {
      if (c.onCamera) log(`  ! "${label(c.path)}" is made on camera in chapter ${c.chapter} but isn't in the store, so the seed makes a stand-in`);
      if (DRY) { log(`  would create category ${label(c.path)}`); ids.set(label(c.path), null); continue; }
      found = (await api('POST', '/catalog/categories', {
        name, parent_id: parentId, description: html(c.description), is_visible: true,
        page_title: `${name} | Pegline Garage Co.`, meta_description: c.description,
      })).data;
      log(`  created category ${label(c.path)}`);
      if (c.image) { await api('POST', `/catalog/categories/${found.id}/image`, null, { form: imageForm(c.image) }); log(`    + image ${c.image}`); }
    }
    ids.set(label(c.path), found ? found.id : null);
  }
  return ids;
}
async function findProduct(sku) {
  const res = await api('GET', `/catalog/products?sku=${encodeURIComponent(sku)}&include=images`);
  return res.data[0] || null;
}
async function findBrand() {
  const res = await api('GET', `/catalog/brands?name=${encodeURIComponent(BRAND.name)}`);
  return res.data[0] || null;
}

// ---- status ----
async function status() {
  const cats = await categoryIds({});
  log('Categories');
  for (const c of CATEGORIES) log(`  ${cats.get(label(c.path)) ? '✓' : '·'} ch${c.chapter}${c.onCamera ? ' (on camera)' : ''}  ${label(c.path)}`);
  log(`Brand\n  ${(await findBrand()) ? '✓' : '·'} ch${BRAND.chapter}  ${BRAND.name}`);
  log('Products (images)');
  for (const p of PRODUCTS) {
    const f = await findProduct(p.sku);
    log(`  ${f ? '✓' : '·'} ch${p.chapter}${p.onCamera ? ' (on camera)' : ''}  ${p.name} [${p.sku}]${f ? `  ${f.images.length} image(s)` : ''}`);
  }
  log('\n✓ = in the store, · = not yet');
}

// ---- seed ----
async function seed(through) {
  log(`Seeding the store as it should be after chapter ${through}${DRY ? ' (dry run, nothing changes)' : ''}`);
  const cats = await categoryIds({ create: (c) => c.chapter <= through });

  let brandId = null;
  if (BRAND.chapter <= through) {
    let b = await findBrand();
    if (!b && DRY) log(`  would create brand ${BRAND.name}`);
    else if (!b) {
      b = (await api('POST', '/catalog/brands', { name: BRAND.name, page_title: 'Pegline Garage Co.' })).data;
      if (BRAND.logo) await api('POST', `/catalog/brands/${b.id}/image`, null, { form: imageForm(BRAND.logo) });
      log(`  created brand ${BRAND.name}`);
    }
    brandId = b?.id ?? null;
  }

  for (const p of PRODUCTS.filter((p) => p.chapter <= through)) {
    let found = await findProduct(p.sku);
    if (!found) {
      if (p.onCamera) log(`  ! "${p.name}" is made on camera in chapter ${p.chapter} but isn't in the store, so the seed makes a stand-in`);
      if (DRY) { log(`  would create product ${p.name} [${p.sku}]`); }
      else {
        const body = {
          name: p.name, type: 'physical', sku: p.sku, price: p.price,
          weight: p.weight, width: p.width, height: p.height, depth: p.depth,
          categories: p.categories.map((c) => cats.get(label(c))).filter(Boolean),
          description: html(p.description), is_visible: true,
          page_title: `${p.name} | Pegline Garage Co.`, meta_description: p.description.slice(0, 155),
          ...(brandId ? { brand_id: brandId } : {}),
          ...(p.variants ? { variants: p.variants.values.map(([lab, sku, price, weight]) => ({
            sku, price, weight, option_values: [{ option_display_name: p.variants.option, label: lab }],
          })) } : {}),
        };
        found = { ...(await api('POST', '/catalog/products', body)).data, images: [] };
        log(`  created product ${p.name} [${p.sku}]${p.variants ? ` with ${p.variants.values.length} ${p.variants.option.toLowerCase()} options` : ''}`);
      }
    }
    // A product that's already there (made on camera, or a retake moved a category)
    // gets any catalog categories it's missing.
    if (found && found.categories && !DRY) {
      const want = p.categories.map((c) => cats.get(label(c))).filter(Boolean);
      const missing = want.filter((id) => !found.categories.includes(id));
      if (missing.length) {
        await api('PUT', `/catalog/products/${found.id}`, { categories: [...new Set([...found.categories, ...want])] });
        log(`  put ${p.name} back in ${missing.length} categor${missing.length > 1 ? 'ies' : 'y'}`);
      }
    }
    if (IMAGES_CHAPTER <= through && p.images && (!found || found.images.length === 0)) {
      if (p.onCameraImages) log(`  ! "${p.name}" gets its images on camera in chapter ${IMAGES_CHAPTER}, so the seed adds stand-ins`);
      if (DRY || !found) { log(`  would add ${p.images.length} image(s) to ${p.name}`); continue; }
      for (const [i, [file, alt]] of p.images.entries()) {
        await api('POST', `/catalog/products/${found.id}/images`, null,
          { form: imageForm(file, { is_thumbnail: i === 0, sort_order: i, description: alt }) });
      }
      log(`    + ${p.images.length} image(s) on ${p.name}`);
    }
  }
  log('Done.');
}

// ---- reset ----
async function reset(from) {
  const yes = flag('--yes');
  const plan = [];
  if (from <= IMAGES_CHAPTER && from > 4) {
    for (const p of PRODUCTS) { const f = await findProduct(p.sku); if (f?.images.length) plan.push(['images', f, p.name]); }
  }
  if (from <= 4) {
    // Every product whose SKU starts PEG- (the catalog plus the recorder's test runs).
    let page = 1, all = [];
    for (;;) {
      const res = await api('GET', `/catalog/products?keyword=PEG&include_fields=id,name,sku&limit=250&page=${page}`);
      all.push(...res.data);
      if (page >= (res.meta?.pagination?.total_pages || 1)) break;
      page++;
    }
    for (const f of all.filter((f) => f.sku?.startsWith('PEG-'))) plan.push(['product', f, `${f.name} [${f.sku}]`]);
    const b = await findBrand();
    if (b) plan.push(['brand', b, b.name]);
  }
  if (from <= 3) {
    const cats = await categoryIds({});
    for (const c of [...CATEGORIES].reverse()) { const id = cats.get(label(c.path)); if (id) plan.push(['category', { id }, label(c.path)]); }
  }
  if (!plan.length) return log('Nothing to remove.');
  log(`${yes ? 'Removing' : 'Would remove'} (everything chapters ${from}+ add):`);
  for (const [kind, , name] of plan) log(`  ${kind}: ${name}`);
  if (!yes) return log('\nThis deletes them from the store for good. Run again with --yes to do it.');
  for (const [kind, item] of plan) {
    if (kind === 'images') { for (const im of item.images) await api('DELETE', `/catalog/products/${item.id}/images/${im.id}`); }
    if (kind === 'product') await api('DELETE', `/catalog/products/${item.id}`);
    if (kind === 'brand') await api('DELETE', `/catalog/brands/${item.id}`);
    if (kind === 'category') await api('DELETE', `/catalog/categories/${item.id}`);
  }
  log('Removed.');
}

try {
  if (args[0] === 'status') await status();
  else if (args[0] === 'reset') await reset(Number(value('--from') || 1));
  else if (value('--through')) await seed(Number(value('--through')));
  else log('Usage: seed.mjs status | --through <chapter> [--dry-run] | reset [--from <chapter>] [--yes]');
} catch (e) {
  console.error('\n' + e.message);
  process.exit(1);
}
