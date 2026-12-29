// The recording engine: one browser at an exact size (1920x1080 by default), a drawn cursor that
// glides to each click, key-by-key typing, and a sharp MP4 from Chrome's own
// repaint frames. It knows nothing about any one site: a "flow" file drives it, so
// the same engine records admin tutorials, product demos and storefront walkthroughs.

import { chromium } from 'playwright';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import ffmpegPath from 'ffmpeg-static';
import path from 'node:path';
import { readFileSync, existsSync } from 'node:fs';
import { DEFAULTS, pageSize } from './options.mjs';


export async function openBrowser({ profile = path.resolve(process.env.PROFILE_DIR || 'profile'), watch = false, opts = DEFAULTS } = {}) {
  const { pw: W, ph: H, dsf } = pageSize(opts); // the page's own size; the video is opts.width x opts.height
  const ctx = await chromium.launchPersistentContext(profile, {
    // Your installed Chrome by default, so sites see a normal browser.
    // BROWSER_CHANNEL=chromium uses Playwright's own Chromium instead (npx playwright install chromium).
    channel: process.env.BROWSER_CHANNEL === 'chromium' ? undefined : (process.env.BROWSER_CHANNEL || 'chrome'),
    headless: !watch, // off screen by default, so the page is exactly 1920x1080
    viewport: { width: W, height: H },
    screen: { width: W, height: H },
    deviceScaleFactor: dsf, // render sharper than needed, then scale down for crisp text
    chromiumSandbox: process.env.NO_SANDBOX !== '1', // NO_SANDBOX=1 only for containers running as root
    ignoreDefaultArgs: ['--enable-automation'], // no "controlled by automated software" bar
    args: ['--hide-scrollbars', `--window-size=${W},${H + 87}`, '--window-position=0,0'],
  });
  if (opts.redact?.length) await ctx.addInitScript(redactText, opts.redact);
  if (opts.block?.length) {
    // Ads and analytics: a take should not load them, and should not count as a visit.
    const tests = opts.block.map((b) => {
      const m = String(b).match(/^\/(.+)\/([gimsuy]*)$/);
      const re = m && new RegExp(m[1], m[2]);
      return re ? (u) => re.test(u) : (u) => u.includes(b);
    });
    await ctx.route((url) => tests.some((t) => t(url.href)), (route) => route.abort());
  }
  const page = ctx.pages()[0] || (await ctx.newPage());
  return { ctx, page };
}

// Swap private text (your name, your email) for something neutral in every page and iframe,
// before it is painted. Set it in recorder.config.json, which is git-ignored:
//   "redact": [["Jane Smith", "Demo Store"], ["jane@example.com", ""]]
function redactText(pairs) {
  const fix = (n) => {
    // Never touch code: a page's inline script can carry a signed token, and a short word could match inside it.
    if (/^(script|style)$/i.test(n.parentNode?.nodeName || '')) return;
    let v = n.nodeValue;
    for (const [from, to] of pairs) if (v && v.includes(from)) v = v.split(from).join(to);
    if (v !== n.nodeValue) n.nodeValue = v;
  };
  const walk = (root) => {
    if (root.nodeType === 3) return fix(root);
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n = w.currentNode; n; n = w.nextNode()) {
      if (n.nodeType === 3) fix(n);
      else if (n.shadowRoot) watch(n.shadowRoot);
    }
  };
  const seen = new WeakSet();
  const watch = (root) => {
    if (seen.has(root)) return;
    seen.add(root);
    walk(root);
    new MutationObserver((ms) => {
      for (const m of ms) { if (m.type === 'characterData') fix(m.target); m.addedNodes.forEach(walk); }
    }).observe(root, { subtree: true, childList: true, characterData: true });
  };
  const attach = Element.prototype.attachShadow;
  Element.prototype.attachShadow = function (init) { const root = attach.call(this, init); watch(root); return root; };
  watch(document);
}

// Built-in cursors, drawn at 28x28 and scaled to cursorSize.
const ARROW = (fill, line) => `<svg viewBox="0 0 28 28" width="100%" height="100%"><path d="M4 2 L4 22 L9.5 16.8 L13.2 25 L16.6 23.5 L12.9 15.5 L20.5 15.5 Z" fill="${fill}" stroke="${line}" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
const POINTER = (fill, line) => `<svg viewBox="0 0 28 28" width="100%" height="100%"><path d="M10 3.5c1.2 0 2 .9 2 2v7.2l.9-.2c1.1 0 1.9.7 2.1 1.6l.6-.1c1.1 0 1.9.7 2.1 1.6l.5-.1c1.2 0 2.1.9 2.1 2.1v4.4c0 2.8-2.3 5-5.1 5h-2.4c-1.7 0-3.3-.9-4.2-2.3l-4-6.2c-.6-.9-.3-2.1.6-2.6.8-.5 1.8-.3 2.4.4L8 18.5V5.5c0-1.1.9-2 2-2z" fill="${fill}" stroke="${line}" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
const DOT = (fill, line) => `<svg viewBox="0 0 28 28" width="100%" height="100%"><circle cx="14" cy="14" r="9" fill="${fill}" fill-opacity=".55" stroke="${line}" stroke-width="2"/></svg>`;

function cursorMarkup(o) {
  const c = String(o.cursor || 'arrow');
  const px = o.cursorHotspot && o.cursorHotspot.map((v) => v / o.cursorSize); // pixels -> fraction
  if (c === 'none') return { html: '', hot: [0, 0] };
  if (c === 'arrow') return { html: ARROW(o.cursorColor, o.cursorOutline), hot: px || [4 / 28, 2 / 28] };
  if (c === 'pointer') return { html: POINTER(o.cursorColor, o.cursorOutline), hot: px || [10 / 28, 3.5 / 28] };
  if (c === 'dot') return { html: DOT(o.cursorColor, o.cursorOutline), hot: px || [0.5, 0.5] };
  // a file: png, jpg, gif or svg
  const file = path.resolve(c);
  if (!existsSync(file)) throw new Error(`Cursor image not found: ${c}`);
  const ext = path.extname(file).slice(1).toLowerCase();
  const mime = ext === 'svg' ? 'image/svg+xml' : ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
  const src = `data:${mime};base64,${readFileSync(file).toString('base64')}`;
  return { html: `<img src="${src}" style="width:100%;height:100%;display:block">`, hot: px || [0, 0] };
}

const EASINGS = {
  'ease-in-out': (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  'ease-out': (t) => 1 - Math.pow(1 - t, 3),
  linear: (t) => t,
};

// Everything a flow uses to act on the page like a person would.
export function actor(page, opts = DEFAULTS) {
  const { pw: W, ph: H } = pageSize(opts);
  let cur = { x: W / 2, y: H / 2 };
  const mark = cursorMarkup(opts);
  const size = opts.cursorSize;

  async function ensureCursor() {
    await page.evaluate(({ x, y, html, size, hot, ripple, rippleColor }) => {
      if (document.getElementById('__cursor')) return;
      const c = document.createElement('div');
      c.id = '__cursor';
      c.innerHTML = html;
      Object.assign(c.style, {
        position: 'fixed', left: x + 'px', top: y + 'px', width: size + 'px', height: size + 'px',
        marginLeft: -hot[0] * size + 'px', marginTop: -hot[1] * size + 'px', zIndex: 2147483647, pointerEvents: 'none',
        transition: 'transform 120ms ease', filter: 'drop-shadow(0 1px 2px rgba(0,0,0,.35))',
        transformOrigin: `${hot[0] * 100}% ${hot[1] * 100}%`,
      });
      document.documentElement.appendChild(c);
      if (!ripple) return;
      const r = document.createElement('div');
      r.id = '__ripple';
      Object.assign(r.style, {
        position: 'fixed', width: '34px', height: '34px', borderRadius: '50%',
        border: `3px solid ${rippleColor}`, zIndex: 2147483646, pointerEvents: 'none',
        opacity: 0, transform: 'translate(-50%,-50%) scale(.4)',
      });
      document.documentElement.appendChild(r);
    }, { ...cur, html: mark.html, size, hot: mark.hot, ripple: opts.clickRipple, rippleColor: opts.rippleColor });
  }
  const ease = EASINGS[opts.easing] || EASINGS['ease-in-out'];
  async function glideTo(x, y) {
    await ensureCursor();
    const from = { ...cur };
    const dist = Math.hypot(x - from.x, y - from.y);
    // time to cross follows the distance; cursorSpeed scales it, smoothness adds frames
    const ms = Math.max(150, Math.min(800, dist * 0.65)) / Math.max(0.1, opts.cursorSpeed);
    const steps = Math.max(6, Math.round((ms / 16) * Math.max(0.25, opts.smoothness)));
    const pause = ms / steps;
    for (let i = 1; i <= steps; i++) {
      const t = ease(i / steps);
      const px = from.x + (x - from.x) * t, py = from.y + (y - from.y) * t;
      await page.mouse.move(px, py);
      await page.evaluate(([a, b]) => {
        const c = document.getElementById('__cursor');
        if (c) { c.style.left = a + 'px'; c.style.top = b + 'px'; }
      }, [px, py]);
      await page.waitForTimeout(Math.max(0, pause - 4));
    }
    cur = { x, y };
  }
  async function centerOf(locator) {
    await locator.waitFor({ state: 'visible', timeout: 15000 });
    await locator.scrollIntoViewIfNeeded();
    await page.waitForTimeout(250);
    const b = await locator.boundingBox();
    if (!b) throw new Error('No box for element');
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  }
  async function hover(locator, { pause = 400 } = {}) {
    const { x, y } = await centerOf(locator);
    await glideTo(x, y);
    await page.waitForTimeout(pause);
  }
  const cuts = []; // spans left out of the video, filled by offCamera()
  // The little "press" the cursor makes, and the ring around it.
  async function pulse(x, y) {
    await page.evaluate(([a, b]) => {
      const c = document.getElementById('__cursor');
      const r = document.getElementById('__ripple');
      if (c) { c.style.transform = 'scale(.85)'; setTimeout(() => (c.style.transform = ''), 140); }
      if (r) {
        r.style.left = a + 'px'; r.style.top = b + 'px';
        r.animate(
          [{ opacity: 0.9, transform: 'translate(-50%,-50%) scale(.4)' },
           { opacity: 0, transform: 'translate(-50%,-50%) scale(1.4)' }],
          { duration: 450, easing: 'ease-out' },
        );
      }
    }, [x, y]);
  }
  async function click(locator, { pause = opts.clickPause } = {}) {
    const { x, y } = await centerOf(locator);
    await glideTo(x, y);
    await page.waitForTimeout(180);
    await pulse(x, y);
    await page.mouse.click(x, y);
    await page.waitForTimeout(pause);
  }
  // Add files to an upload box. The cursor goes to it and presses, and the files are handed to
  // its file input directly, so no system file dialog ever opens (one would stop an off-screen take).
  // `locator` is the box people click or drop onto. The input is looked for inside it, then on the
  // page; pass { input } if the page has several.
  // { cut: true } leaves out the moment the page takes to read the files (a few seconds for big ones).
  async function upload(locator, files, { input, pause = 900, cut = false } = {}) {
    const { x, y } = await centerOf(locator);
    await glideTo(x, y);
    await page.waitForTimeout(180);
    await pulse(x, y);
    let target = input;
    if (!target) {
      const self = await locator.evaluate((el) => el.matches('input[type="file"]')).catch(() => false);
      const inside = locator.locator('input[type="file"]');
      target = self ? locator : (await inside.count()) ? inside.first() : page.locator('input[type="file"]').first();
    }
    if (cut) await offCamera(() => target.setInputFiles(files), { lead: 350, tail: 0 });
    else await target.setInputFiles(files);
    await page.waitForTimeout(pause);
  }
  // Leave a wait out of the video. Whatever happens while `work` runs (an upload, a render, a slow
  // page) is cut when the take is encoded, and captions move up to match. `work` is a function or a
  // promise; its result is returned. lead and tail are the moments kept either side of the cut.
  async function offCamera(work, { lead = 700, tail = 250 } = {}) {
    await page.waitForTimeout(lead);
    const cut = { a: Date.now() / 1000, b: 0 };
    cuts.push(cut);
    const began = Date.now();
    try {
      return await (typeof work === 'function' ? work() : work);
    } finally {
      cut.b = Date.now() / 1000;
      console.log(`   off camera: ${((Date.now() - began) / 1000).toFixed(1)} s cut`);
      await page.waitForTimeout(tail);
    }
  }
  // Do something that makes the site hand back a file, and keep the file.
  //   const zip = await download(() => click(button));                  // wait on camera
  //   const zip = await download(() => click(button), { cut: true });   // cut the wait out
  // Returns { file, seconds }: where it was saved, and how long the site really took.
  async function download(action, { cut = false, dir = path.resolve(process.env.VIDEOS_DIR || 'videos', 'downloads'), timeout = 600000 } = {}) {
    const coming = page.waitForEvent('download', { timeout });
    coming.catch(() => {}); // reported by the await below
    const began = Date.now();
    await action();
    let seconds = 0;
    // Saving a big file takes a moment too; with cut, that is left out along with the wait.
    const fetch = async () => {
      const d = await coming;
      seconds = +((Date.now() - began) / 1000).toFixed(1);
      mkdirSync(dir, { recursive: true });
      const file = path.join(dir, d.suggestedFilename());
      await d.saveAs(file);
      return file;
    };
    const file = cut ? await offCamera(fetch) : await fetch();
    return { file, seconds };
  }
  async function type(text, { delay = opts.typingDelay } = {}) {
    for (const ch of text) {
      if (ch === '\n') await page.keyboard.press('Enter');
      else await page.keyboard.type(ch);
      await page.waitForTimeout(delay + Math.random() * opts.typingJitter);
    }
    await page.waitForTimeout(350);
  }
  async function clearAndType(locator, text) {
    await click(locator);
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.press('Backspace');
    await type(text);
  }
  // Scroll smoothly (for storefront walkthroughs): dy pixels over ms milliseconds.
  async function scroll(dy, { ms = 1200 } = {}) {
    const steps = Math.max(10, Math.round(ms / 16));
    for (let i = 0; i < steps; i++) { await page.mouse.wheel(0, dy / steps); await page.waitForTimeout(16); }
    await page.waitForTimeout(300);
  }
  // Drag with the real mouse in small steps (works with jQuery UI sortables).
  // to: a locator, plus an offset from its top-left.
  async function drag(from, to, { dx = 20, dy = 10, hold = 300 } = {}) {
    const a = await centerOf(from);
    await glideTo(a.x, a.y);
    await page.mouse.down();
    await page.waitForTimeout(hold);
    await page.mouse.move(a.x + 5, a.y + 5, { steps: 4 });
    const b = await to.boundingBox();
    const tx = b.x + dx, ty = b.y + dy;
    const steps = 30;
    for (let i = 1; i <= steps; i++) {
      const px = a.x + (tx - a.x) * ease(i / steps), py = a.y + (ty - a.y) * ease(i / steps);
      await page.mouse.move(px, py);
      await page.evaluate(([x, y]) => { const c = document.getElementById('__cursor'); if (c) { c.style.left = x + 'px'; c.style.top = y + 'px'; } }, [px, py]);
      await page.waitForTimeout(20);
    }
    cur = { x: tx, y: ty };
    await page.waitForTimeout(hold);
    await page.mouse.up();
    await page.waitForTimeout(800);
  }
  // Run an optional step; if the page doesn't match, log it and carry on.
  async function soft(name, fn) {
    try { await fn(); } catch (e) { console.log(`   ${name} skipped: ${e.message.split('\n')[0]}`); }
  }
  // Pause the take until you press Enter in Terminal (for steps only you can do).
  async function pauseForYou(message) {
    console.log(`\n>>> ${message}\n>>> Press Enter in Terminal when you're done.`);
    if (!process.stdin.isTTY) throw new Error('This step needs you: run it in Terminal with WATCH=1');
    const { createInterface } = await import('node:readline/promises');
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    await rl.question('');
    rl.close();
  }
  // Captions are only noted here, with the time; captions.mjs draws them afterwards, so the
  // wording can change without a new take. caption('') clears the current one.
  const captions = [];
  function caption(text) {
    captions.push({ t: Date.now() / 1000, text });
    console.log(`   caption: ${text}`);
  }
  // Draw a box around something for a moment. Works across iframes, like click().
  async function highlight(locator, { ms = 2500, pad = 8 } = {}) {
    await locator.waitFor({ state: 'visible', timeout: 15000 });
    await locator.scrollIntoViewIfNeeded();
    await page.waitForTimeout(250);
    const b = await locator.boundingBox();
    if (!b) throw new Error('No box for element');
    await page.evaluate(([b, pad, color]) => {
      const d = document.createElement('div');
      d.className = '__highlight';
      Object.assign(d.style, {
        position: 'fixed', left: b.x - pad + 'px', top: b.y - pad + 'px',
        width: b.width + pad * 2 + 'px', height: b.height + pad * 2 + 'px', boxSizing: 'border-box',
        border: `4px solid ${color}`, borderRadius: '12px', zIndex: 2147483645, pointerEvents: 'none',
        boxShadow: '0 4px 18px rgba(16,24,40,.18)', opacity: 0, transition: 'opacity 250ms ease',
      });
      document.documentElement.appendChild(d);
      requestAnimationFrame(() => requestAnimationFrame(() => (d.style.opacity = 1)));
    }, [b, pad, opts.highlightColor]);
    await page.waitForTimeout(ms);
    await page.evaluate(() => document.querySelectorAll('.__highlight').forEach((d) => { d.style.opacity = 0; setTimeout(() => d.remove(), 300); }));
    await page.waitForTimeout(300);
  }
  const wait = (ms) => page.waitForTimeout(ms);
  const step = (s) => console.log(new Date().toISOString().slice(11, 19), s);
  return { page, ensureCursor, glideTo, hover, click, type, clearAndType, scroll, drag, soft, pauseForYou, wait, step, caption, captions, highlight, upload, download, offCamera, cuts };
}

// Chrome hands over a sharp JPEG every time the page repaints; each frame keeps
// its timestamp, and ffmpeg turns them into an H.264 MP4 at the size and frame rate in the options.
export function recorder(ctx, page, { outDir = path.resolve('videos'), name = 'take', opts = DEFAULTS } = {}) {
  const W = opts.width, H = opts.height;
  const { pw, ph, dsf } = pageSize(opts);
  const FRAMES = path.join(outDir, `frames-${Date.now()}`);
  const frames = [];
  let cdp, stopped = false;
  return {
    async start() {
      mkdirSync(FRAMES, { recursive: true });
      cdp = await ctx.newCDPSession(page);
      cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
        if (stopped) return; // a late frame after finish() must not crash the take
        const file = path.join(FRAMES, `f${String(frames.length).padStart(6, '0')}.jpg`);
        frames.push({ file, t: metadata.timestamp });
        writeFileSync(file, Buffer.from(data, 'base64'));
        await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
      });
      await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: Math.ceil(pw * dsf), maxHeight: Math.ceil(ph * dsf), everyNthFrame: 1 });
    },
    async finish({ captions = [], cuts = [] } = {}) {
      if (!cdp) return null;
      await page.waitForTimeout(1000);
      await cdp.send('Page.stopScreencast').catch(() => {});
      stopped = true;
      const end = Date.now() / 1000;
      if (frames.length < 2) return null;
      // offCamera() spans: frames inside one are dropped, and time is closed up around it.
      const spans = cuts.filter((c) => c.b > c.a);
      const cutBetween = (from, to) => spans.reduce((n, c) => n + Math.max(0, Math.min(to, c.b) - Math.max(from, c.a)), 0);
      const kept = frames.filter((f) => !spans.some((c) => f.t > c.a && f.t < c.b));
      // The last frame painted during a cut is how the page looks when the cut ends. Keep it, at that
      // moment: if nothing repaints afterwards, the video would otherwise sit on the screen from before.
      for (const c of spans) {
        const inside = frames.filter((f) => f.t > c.a && f.t < c.b);
        if (inside.length) kept.push({ file: inside[inside.length - 1].file, t: c.b });
      }
      kept.sort((x, y) => x.t - y.t);
      const lines = [];
      for (let i = 0; i < kept.length; i++) {
        const next = i < kept.length - 1 ? kept[i + 1].t : end;
        const span = next - kept[i].t - cutBetween(kept[i].t, next);
        const dur = i < kept.length - 1 ? Math.max(0.001, span) : Math.max(1, span); // hold a still screen to the end
        lines.push(`file '${kept[i].file.replace(/'/g, "'\\''")}'`, `duration ${dur.toFixed(4)}`);
      }
      lines.push(`file '${kept[kept.length - 1].file.replace(/'/g, "'\\''")}'`);
      const list = path.join(FRAMES, 'frames.txt');
      writeFileSync(list, lines.join('\n'));
      const out = path.join(outDir, `${name}.mp4`);
      console.log(`Encoding ${kept.length} frames to MP4...`);
      execFileSync(ffmpegPath, [
        '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list,
        '-vf', `scale=${W}:${H}:flags=lanczos,fps=${opts.fps},format=yuv420p`,
        '-c:v', 'libx264', '-preset', String(opts.encodePreset), '-crf', String(opts.quality), '-movflags', '+faststart', out,
      ], { stdio: 'inherit' });
      rmSync(FRAMES, { recursive: true, force: true });
      if (captions.length) {
        const t0 = frames[0].t;
        const onFilm = (t) => Math.max(0, t - t0 - cutBetween(t0, t)); // a moment's place in the video, once the cuts are out
        const at = captions.map((c) => ({ start: +onFilm(c.t).toFixed(2), text: c.text }));
        writeFileSync(path.join(outDir, `${name}.captions.json`), JSON.stringify({ duration: +onFilm(end).toFixed(2), captions: at }, null, 2));
      }
      return out;
    },
  };
}
