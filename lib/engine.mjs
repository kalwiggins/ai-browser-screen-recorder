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
import { DEFAULTS } from './options.mjs';


export async function openBrowser({ profile = path.resolve(process.env.PROFILE_DIR || 'profile'), watch = false, opts = DEFAULTS } = {}) {
  const W = opts.width, H = opts.height;
  const ctx = await chromium.launchPersistentContext(profile, {
    // Your installed Chrome by default, so sites see a normal browser.
    // BROWSER_CHANNEL=chromium uses Playwright's own Chromium instead (npx playwright install chromium).
    channel: process.env.BROWSER_CHANNEL === 'chromium' ? undefined : (process.env.BROWSER_CHANNEL || 'chrome'),
    headless: !watch, // off screen by default, so the page is exactly 1920x1080
    viewport: { width: W, height: H },
    screen: { width: W, height: H },
    deviceScaleFactor: opts.scale, // render sharper than needed, then scale down for crisp text
    chromiumSandbox: process.env.NO_SANDBOX !== '1', // NO_SANDBOX=1 only for containers running as root
    ignoreDefaultArgs: ['--enable-automation'], // no "controlled by automated software" bar
    args: ['--hide-scrollbars', `--window-size=${W},${H + 87}`, '--window-position=0,0'],
  });
  const page = ctx.pages()[0] || (await ctx.newPage());
  return { ctx, page };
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
  const W = opts.width, H = opts.height;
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
  async function click(locator, { pause = opts.clickPause } = {}) {
    const { x, y } = await centerOf(locator);
    await glideTo(x, y);
    await page.waitForTimeout(180);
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
    await page.mouse.click(x, y);
    await page.waitForTimeout(pause);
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
  const wait = (ms) => page.waitForTimeout(ms);
  const step = (s) => console.log(new Date().toISOString().slice(11, 19), s);
  return { page, ensureCursor, glideTo, hover, click, type, clearAndType, scroll, drag, soft, pauseForYou, wait, step };
}

// Chrome hands over a sharp JPEG every time the page repaints; each frame keeps
// its timestamp, and ffmpeg turns them into an H.264 MP4 at the size and frame rate in the options.
export function recorder(ctx, page, { outDir = path.resolve('videos'), name = 'take', opts = DEFAULTS } = {}) {
  const W = opts.width, H = opts.height;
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
      await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: W * opts.scale, maxHeight: H * opts.scale, everyNthFrame: 1 });
    },
    async finish() {
      if (!cdp) return null;
      await page.waitForTimeout(1000);
      await cdp.send('Page.stopScreencast').catch(() => {});
      stopped = true;
      if (frames.length < 2) return null;
      const lines = [];
      for (let i = 0; i < frames.length; i++) {
        const dur = i < frames.length - 1 ? Math.max(0.001, frames[i + 1].t - frames[i].t) : 1;
        lines.push(`file '${frames[i].file.replace(/'/g, "'\\''")}'`, `duration ${dur.toFixed(4)}`);
      }
      lines.push(`file '${frames[frames.length - 1].file.replace(/'/g, "'\\''")}'`);
      const list = path.join(FRAMES, 'frames.txt');
      writeFileSync(list, lines.join('\n'));
      const out = path.join(outDir, `${name}.mp4`);
      console.log(`Encoding ${frames.length} frames to MP4...`);
      execFileSync(ffmpegPath, [
        '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list,
        '-vf', `scale=${W}:${H}:flags=lanczos,fps=${opts.fps},format=yuv420p`,
        '-c:v', 'libx264', '-preset', String(opts.encodePreset), '-crf', String(opts.quality), '-movflags', '+faststart', out,
      ], { stdio: 'inherit' });
      rmSync(FRAMES, { recursive: true, force: true });
      return out;
    },
  };
}
