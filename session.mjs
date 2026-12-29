// One browser window that stays open for many takes. For sites that ask a person to sign in or
// pass a "verify you are human" check: you do that once, by hand, and every flow then records in
// the same window.
//
//   node session.mjs <url> [more urls]      open the window (one tab per url) and wait for flows
//   node session.mjs run <flow.mjs>         record a flow in the open window
//   node session.mjs run <flow.mjs> --dry   run it without recording (to look around)
//   node session.mjs stop                   close the window
//
// If a page shows a human check during a flow, the flow stops and says so. It never answers one.
import { readFileSync, writeFileSync, existsSync, rmSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const JOB = path.resolve('.session-job.json'), DONE = path.resolve('.session-done.json'), PID = path.resolve('.session-pid');
const args = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const running = () => { try { process.kill(Number(readFileSync(PID, 'utf8')), 0); return true; } catch { return false; } };

if (args[0] === 'run' || args[0] === 'stop') {
  if (!running()) { console.error('No session window is open. Start one: node session.mjs <url>'); process.exit(1); }
  if (existsSync(JOB)) { console.error('Another flow is still running.'); process.exit(1); }
  rmSync(DONE, { force: true });
  writeFileSync(JOB, JSON.stringify(args[0] === 'stop' ? { stop: true } : { flow: path.resolve(args[1]), dry: args.includes('--dry') }));
  while (!existsSync(DONE)) { if (!running()) { rmSync(JOB, { force: true }); if (args[0] === 'stop') process.exit(0); console.error('The session window was closed.'); process.exit(1); } await sleep(200); }
  await sleep(50);
  const r = JSON.parse(readFileSync(DONE, 'utf8'));
  console.log(r.log.join('\n'));
  process.exit(r.ok ? 0 : 1);
}

await import('./lib/log.mjs');
const { openBrowser, actor, recorder } = await import('./lib/engine.mjs');
const { loadOptions } = await import('./lib/options.mjs');
if (running()) { console.error('A session window is already open.'); process.exit(1); }
const VIDEOS = path.resolve(process.env.VIDEOS_DIR || 'videos');
mkdirSync(VIDEOS, { recursive: true });
rmSync(JOB, { force: true });
const HEIGHT = Number(process.env.SESSION_HEIGHT) || undefined;
const base = loadOptions({ options: HEIGHT ? { height: HEIGHT } : {} }, []);
const { ctx, page: first } = await openBrowser({ watch: true, opts: base });
writeFileSync(PID, String(process.pid));
let open = true;
ctx.on('close', () => { open = false; });
await first.goto(args[0] || 'about:blank').catch(() => {});
for (const u of args.slice(1)) await (await ctx.newPage()).goto(u).catch(() => {});
await first.bringToFront();
console.log('Window open. Sign in and pass any human check by hand, then leave it open.');

const isCheck = async (p) => /just a moment|verify you are human/i.test(await p.title().catch(() => '')) || (await p.locator('iframe[src*="challenges.cloudflare.com"]').count().catch(() => 0)) > 0;

while (open) {
  if (!existsSync(JOB)) { await sleep(300); continue; }
  const job = JSON.parse(readFileSync(JOB, 'utf8'));
  const log = [];
  let ok = true;
  if (job.stop) { await ctx.close(); writeFileSync(DONE, JSON.stringify({ ok, log: ['Closed.'] })); rmSync(JOB, { force: true }); break; }
  const real = console.log;
  console.log = (...a) => { real(...a); log.push(a.map(String).join(' ')); };
  let page, rec, a;
  try {
    const flow = await import(`${pathToFileURL(job.flow).href}?t=${Date.now()}`);
    const opts = loadOptions({ options: { ...(HEIGHT ? { height: HEIGHT } : {}), ...(flow.options || {}) } }, []);
    page = await ctx.newPage();
    a = { ...actor(page, opts), ctx, isCheck };
    if (flow.start) {
      await page.goto(flow.start, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1500);
      if (await isCheck(page)) throw new Error('HUMAN CHECK: a person needs to complete it in the window.');
      await flow.ready?.(a); // wait for the page to settle, off camera
    }
    if (!job.dry) {
      const RUN = path.resolve('.run-count');
      const n = (existsSync(RUN) ? parseInt(readFileSync(RUN, 'utf8'), 10) || 0 : 0) + 1;
      writeFileSync(RUN, String(n));
      rec = recorder(ctx, page, { outDir: VIDEOS, name: `${flow.video || path.basename(job.flow, '.mjs')}-take${String(n).padStart(2, '0')}`, opts });
      await rec.start();
      await a.ensureCursor();
      await page.waitForTimeout(opts.startBeat);
    }
    await flow.run(a);
    if (!job.dry) await page.waitForTimeout(opts.endBeat);
  } catch (e) {
    ok = false;
    console.log(`Stopped: ${e.message.split('\n').slice(0, 4).join(' | ')}`);
    if (page && await isCheck(page)) console.log('HUMAN CHECK is showing: a person needs to complete it in the window.');
    await page?.screenshot({ path: path.join(VIDEOS, 'error.png'), scale: 'css' }).catch(() => {});
  }
  const out = await rec?.finish({ captions: a.captions, cuts: a.cuts }).catch((e) => { ok = false; console.log(`Encoding failed: ${e.message}`); });
  if (out) console.log('Video saved:', out);
  if (page && !(await isCheck(page))) await page.close().catch(() => {}); // leave a check open for the person
  console.log = real;
  writeFileSync(DONE, JSON.stringify({ ok, log }));
  rmSync(JOB, { force: true });
}
rmSync(PID, { force: true });
process.exit(0);
