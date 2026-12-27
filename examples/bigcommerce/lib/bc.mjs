// BigCommerce helpers shared by the example flows: the store address and a
// small API client (reads BC_STORE_HASH and BC_ACCESS_TOKEN from .env; never prints them).
import { readFileSync, existsSync } from 'node:fs';

if (existsSync('.env')) for (const line of readFileSync('.env', 'utf8').split('\n')) {
  const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
}

export const HASH = process.env.BC_STORE_HASH;
if (!HASH) { console.error('Set BC_STORE_HASH in .env (the part after store- in your admin address).'); process.exit(1); }
export const ADMIN = `https://store-${HASH}.mybigcommerce.com/manage`;
export const STOREFRONT = process.env.BC_STOREFRONT || `https://store-${HASH}.mybigcommerce.com`;
export const hasApi = Boolean(process.env.BC_ACCESS_TOKEN);

export async function api(method, url, body) {
  const r = await fetch(`https://api.bigcommerce.com/stores/${HASH}/v3${url}`, {
    method,
    headers: { 'X-Auth-Token': process.env.BC_ACCESS_TOKEN, Accept: 'application/json', 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 204) return null;
  const json = await r.json().catch(() => null);
  if (!r.ok) throw new Error(`${method} ${url} → ${r.status}: ${JSON.stringify(json?.errors || json?.title || json)}`);
  return json;
}

export async function findProducts({ sku, name }) {
  const hits = new Map();
  for (const q of [sku && `sku=${encodeURIComponent(sku)}`, name && `name=${encodeURIComponent(name)}`].filter(Boolean)) {
    for (const p of (await api('GET', `/catalog/products?${q}&include_fields=id,name,sku,custom_url`)).data) hits.set(p.id, p);
  }
  return [...hits.values()];
}

// path = ['Wall Storage', 'Shelves']; returns the category or null.
export async function findCategory(path) {
  let parent = 0, found = null;
  for (const name of path) {
    found = (await api('GET', `/catalog/categories?name=${encodeURIComponent(name)}&parent_id=${parent}`)).data.find((c) => c.name === name) || null;
    if (!found) return null;
    parent = found.id;
  }
  return found;
}

export async function findBrand(name) {
  return (await api('GET', `/catalog/brands?name=${encodeURIComponent(name)}`)).data[0] || null;
}

// The recorder calls this after opening a flow's start page: true means the admin
// sent us to a sign-in page, so the take stops and asks you to sign in first.
export const signedOut = (url) => /login\.bigcommerce\.com|\/login/.test(url);
