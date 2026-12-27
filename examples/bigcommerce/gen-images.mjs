// Generates the Pegline Garage Co. demo-store images with Nano Banana 3
// through your own Gemini key, or OpenRouter.
//
// Put ONE key in a file named .env in this folder (it's git-ignored):
//   GEMINI_API_KEY=...        (preferred)
//   OPENROUTER_API_KEY=...    (used if there's no Gemini key)
//
//   node --env-file=.env gen-images.mjs --only logo,wall-kit   # a sample first
//   node --env-file=.env gen-images.mjs                        # everything else
//
// Images land in assets/pegline/. Files that already exist are skipped,
// so delete one to make it again.

import { mkdirSync, existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const OUT = path.resolve('assets/pegline');
mkdirSync(OUT, { recursive: true });
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-nano-banana-3';
const OR_MODEL = process.env.OPENROUTER_MODEL || 'google/gemini-nano-banana-3';

const BRAND =
  'Pegline Garage Co. is a do-it-yourself garage organization brand started by a carpenter: ' +
  'contractor-grade powder-coated steel in matte charcoal with safety-orange accents, honest and practical, not flashy.';
const STUDIO =
  'Ecommerce product photo on a pure white seamless background, soft even studio lighting, gentle shadow under the product, ' +
  'sharp focus, true-to-life materials, no text, no logos, no watermark.';
const INSTALLED =
  'Photo of the product installed in a clean, real-looking two-car garage with a gray concrete floor and light drywall, ' +
  'natural daylight from a side window, shot at eye level like a home improvement catalog, believable everyday items, ' +
  'no people, no text, no logos, no watermark.';

const products = [
  ['wall-kit', 'the Pegline Wall Kit: two 8-foot horizontal steel wall tracks with an assortment of hooks, a small shelf and a basket'],
  ['wall-track-8ft', 'a single 8-foot horizontal steel garage wall track rail'],
  ['ceiling-rack', 'a 4 by 8 foot overhead ceiling storage rack with a steel wire grid deck and adjustable drop-down legs'],
  ['bike-hooks-4pack', 'a four-pack of vinyl-coated steel bike hooks for hanging bicycles by the wheel'],
  ['kayak-mount', 'a padded steel wall mount with two arms for storing a kayak horizontally'],
  ['tall-cabinet', 'a tall two-door steel garage storage cabinet with adjustable shelves and a key lock'],
  ['wall-cabinet', 'a wall-mounted steel garage cabinet with two doors, 36 inches wide'],
  ['hook-set', 'a heavy-duty set of assorted steel pegboard hooks in three sizes'],
  ['shelf-brackets', 'a pair of steel pegboard shelf brackets holding a wood shelf'],
  ['wall-shelf', 'a 48 inch steel wall shelf that hangs on a wall track'],
];

const jobs = [
  { id: 'logo', file: 'logo.png', aspect: '1:1',
    prompt: `Simple flat vector logo for "Pegline Garage Co." on a plain white background. A bold geometric mark made from a pegboard hole grid with a single hook, ` +
      `next to clean sturdy sans-serif lettering "PEGLINE" with "GARAGE CO." smaller beneath. Matte charcoal with one safety-orange accent. ` +
      `Spell the words exactly as given. No gradients, no mockup, no extra text.` },
  { id: 'hero', file: 'home-hero.png', aspect: '21:9',
    prompt: `${BRAND} Wide homepage hero photo: a fully organized garage wall, long charcoal steel wall tracks holding bikes, garden tools, a folded ladder and bins, ` +
      `with an overhead ceiling rack above and a tall cabinet at one end. Warm late-afternoon light through the open garage door, inviting and tidy. ` +
      `Leave calm empty wall space on the left third for a headline. No people, no text, no logos.` },
  ...[
    ['cat-wall', 'a garage wall with steel wall tracks, hooks and a shelf holding hand tools and extension cords'],
    ['cat-ceiling', 'an overhead ceiling storage rack holding labeled plastic storage bins above parked space'],
    ['cat-bikes-sports', 'bicycles hanging on wall hooks and a kayak on a padded wall mount in a garage'],
    ['cat-cabinets', 'a row of charcoal steel garage cabinets with a wood work surface'],
  ].map(([id, what]) => ({ id, file: `${id}.png`, aspect: '4:3',
    prompt: `${BRAND} Category banner photo: ${what}. ${INSTALLED}` })),
  ...products.flatMap(([id, what]) => [
    { id, file: `${id}-studio.png`, aspect: '1:1', prompt: `${BRAND} ${STUDIO} The product: ${what}.` },
    { id, file: `${id}-installed.png`, aspect: '4:3', prompt: `${BRAND} ${INSTALLED} The product: ${what}.` },
  ]),
];

const only = (process.argv.find((a) => a.startsWith('--only=')) || process.argv[process.argv.indexOf('--only') + 1] || '')
  .replace('--only=', '').split(',').filter(Boolean);
const todo = jobs.filter((j) => (!only.length || only.includes(j.id)) && !existsSync(path.join(OUT, j.file)));
if (!process.env.GEMINI_API_KEY && !process.env.OPENROUTER_API_KEY) {
  console.error('No key found. Create .env with GEMINI_API_KEY=... (or OPENROUTER_API_KEY=...) and run with --env-file=.env');
  process.exit(1);
}
console.log(`${todo.length} image(s) to make with ${process.env.GEMINI_API_KEY ? 'Gemini ' + GEMINI_MODEL : 'OpenRouter ' + OR_MODEL}`);

async function viaGemini(j) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({
      contents: [{ parts: [{ text: j.prompt }] }],
      generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: j.aspect } },
    }),
  });
  const body = await r.json();
  if (!r.ok) throw new Error(body?.error?.message || r.statusText);
  const part = body.candidates?.[0]?.content?.parts?.find((p) => p.inlineData || p.inline_data);
  const data = part?.inlineData?.data || part?.inline_data?.data;
  if (!data) throw new Error('No image in the response');
  return Buffer.from(data, 'base64');
}
async function viaOpenRouter(j) {
  const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}` },
    body: JSON.stringify({
      model: OR_MODEL, modalities: ['image', 'text'],
      messages: [{ role: 'user', content: j.prompt }],
      image_config: { aspect_ratio: j.aspect },
    }),
  });
  const body = await r.json();
  if (!r.ok) throw new Error(body?.error?.message || r.statusText);
  const url = body.choices?.[0]?.message?.images?.[0]?.image_url?.url;
  if (!url) throw new Error('No image in the response');
  return Buffer.from(url.split(',')[1], 'base64');
}

let ok = 0, failed = 0;
const queue = [...todo];
await Promise.all([1, 2, 3].map(async () => {
  while (queue.length) {
    const j = queue.shift();
    try {
      const buf = process.env.GEMINI_API_KEY ? await viaGemini(j) : await viaOpenRouter(j);
      writeFileSync(path.join(OUT, j.file), buf);
      ok++; console.log('  made', j.file);
    } catch (e) {
      failed++; console.log('  FAILED', j.file, '-', e.message);
    }
  }
}));
console.log(`Done: ${ok} made, ${failed} failed. Images are in assets/pegline/`);
