// AI Browser Screen Recorder: records a scripted walkthrough of any website as a
// sharp 1920x1080 MP4, with a drawn cursor that glides to each click and
// key-by-key typing. The engine is lib/engine.mjs; what to do on the page is a
// "flow" file (see README and examples/).
//
//   node record.mjs examples/hello/flow.mjs      record a flow file
//   node record.mjs 4                            with FLOWS_DIR set, record the flow ending in -04.mjs
//   node record.mjs login https://example.com    open the browser to sign in once, then close it
//   node record.mjs <flow> --fresh               ask the flow to reset what its last take made
//   WATCH=1 node record.mjs <flow>               watch it live instead of off screen
//   node record.mjs --help                       every option (cursor, speed, size, typing...)

import './lib/log.mjs';
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import readline from 'node:readline/promises';
import { openBrowser, actor, recorder } from './lib/engine.mjs';
import { loadOptions, flagOptions, helpText } from './lib/options.mjs';

if (process.argv.includes('--help') || process.argv.includes('-h')) {
  console.log(`Usage:
  node record.mjs <flow.mjs | name | number> [--fresh] [options]
  node record.mjs login <url>
  WATCH=1 node record.mjs <flow>     watch it live

${helpText()}

Examples:
  node record.mjs examples/hello/flow.mjs --cursor=dot --cursor-speed=1.5
  node record.mjs my-flow.mjs --width=1280 --height=720 --fps=60 --no-click-ripple
  node record.mjs my-flow.mjs --cursor=./my-cursor.png --cursor-size=32 --cursor-hotspot=2,2`);
  process.exit(0);
}
try { flagOptions(); } catch (e) { console.error(e.message); process.exit(1); }
const args = process.argv.slice(2).filter((x) => !x.startsWith('--'));
const arg = args[0] || '';
const fresh = process.argv.includes('--fresh');
const VIDEOS = path.resolve(process.env.VIDEOS_DIR || 'videos');
mkdirSync(VIDEOS, { recursive: true });

if (arg === 'login') {
  const url = args[1] || process.env.LOGIN_URL;
  if (!url) { console.error('Which site? node record.mjs login https://your-site.com/login'); process.exit(1); }
  const { ctx, page } = await openBrowser({ watch: true, opts: loadOptions() });
  await page.goto(url);
  console.log('\nSign in in the browser window (including any 2-step code).');
  console.log('When you are signed in, close that window. The sign-in is kept in profile/ for later takes.\n');
  await new Promise((r) => ctx.on('close', r));
  process.exit(0);
}

// Find the flow: a file path, or a name or number inside FLOWS_DIR.
function findFlow(a) {
  if (a && existsSync(a)) return path.resolve(a);
  const dir = process.env.FLOWS_DIR && path.resolve(process.env.FLOWS_DIR);
  if (dir && existsSync(dir)) {
    const files = readdirSync(dir).filter((f) => f.endsWith('.mjs'));
    const hit = /^\d+$/.test(a)
      ? files.find((f) => f.replace(/\.mjs$/, '').endsWith(`-${a.padStart(2, '0')}`))
      : files.find((f) => f.replace(/\.mjs$/, '') === a);
    if (hit) return path.join(dir, hit);
    console.error(`No flow "${a}" in ${dir}. Flows: ${files.map((f) => f.replace(/\.mjs$/, '')).join(', ')}`);
    process.exit(1);
  }
  console.error('Which flow? Try: node record.mjs examples/hello/flow.mjs');
  process.exit(1);
}
const file = findFlow(arg);
const key = path.basename(file, '.mjs');

// A dangling wait (a file picker that never opened) must not kill the take.
process.on('unhandledRejection', (e) => console.log(`   ignored: ${String(e?.message || e).split('\n')[0]}`));
const flow = await import(pathToFileURL(file).href);
const watch = process.env.WATCH === '1' || flow.watch === true;
const opts = loadOptions(flow);
console.log(`Recording ${flow.title || key}${fresh ? ' (fresh take)' : ''}`);

// Only one recording at a time: they share one browser profile.
const LOCK = path.resolve('.recording.lock');
if (existsSync(LOCK)) {
  const pid = Number(readFileSync(LOCK, 'utf8'));
  let alive = false;
  if (pid > 0) try { process.kill(pid, 0); alive = true; } catch {}
  if (alive) { console.error(`Another recording is still running (process ${pid}). Wait for it to finish.`); process.exit(1); }
}
writeFileSync(LOCK, String(process.pid));
process.on('exit', () => { try { if (readFileSync(LOCK, 'utf8') === String(process.pid)) writeFileSync(LOCK, ''); } catch {} });

try {
  await flow.prepare?.({ fresh });
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

// Each take gets its own number, so nothing is overwritten.
const RUN_FILE = path.resolve('.run-count');
const run = (existsSync(RUN_FILE) ? parseInt(readFileSync(RUN_FILE, 'utf8'), 10) || 0 : 0) + 1;
writeFileSync(RUN_FILE, String(run));
const name = `${flow.video || key}-take${String(run).padStart(2, '0')}`;

const { ctx, page } = await openBrowser({ watch, opts });
const a = actor(page, opts);
const rec = recorder(ctx, page, { outDir: VIDEOS, name, opts });
let failed = false, result;
try {
  a.step('open start page');
  await page.goto(flow.start, { waitUntil: 'domcontentloaded' });
  if (flow.signedOut && flow.signedOut(page.url())) throw new Error('Not signed in: run "node record.mjs login <url>" first.');
  await page.waitForTimeout(2500);
  await rec.start();
  await a.ensureCursor();
  await page.waitForTimeout(opts.startBeat); // a beat at the start to trim later
  result = await flow.run(a);
  await page.waitForTimeout(opts.endBeat); // a beat at the end
} catch (e) {
  failed = true;
  console.error('\nStopped:', e.message);
  await page.screenshot({ path: path.join(VIDEOS, 'error.png') }).catch(() => {});
  console.error(`A screenshot of where it stopped is in ${path.relative(process.cwd(), VIDEOS)}/error.png`);
}

const out = await rec.finish({ captions: a.captions, cuts: a.cuts }).catch((e) => { console.error('Encoding failed:', e.message); return null; });
if (out) console.log('Video saved:', out);
// Whatever run() returns (counts, sizes, how long the site took) is kept beside the video,
// for an end card or a caption to quote.
if (out && result && typeof result === 'object') writeFileSync(out.replace(/\.mp4$/, '.result.json'), JSON.stringify(result, null, 2));
if (watch && process.stdin.isTTY) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  await rl.question('\nPress Enter to close the browser... ');
  rl.close();
}
await ctx.close();
process.exit(failed ? 1 : 0);
