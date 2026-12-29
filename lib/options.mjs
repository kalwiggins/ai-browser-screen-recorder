// Every setting a take can change, with its default. Later sources win:
//   1. the defaults below
//   2. recorder.config.json in the folder you run from (optional)
//   3. a flow's `export const options = { ... }`
//   4. command-line flags: --cursor-speed=1.5 --cursor=dot --typing-delay=30 ...
// Flag names are the keys below in kebab-case (cursorSpeed -> --cursor-speed).
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

export const DEFAULTS = {
  // Video
  width: 1920,          // page and video width in pixels
  height: 1080,         // page and video height
  scale: 2,             // render at this pixel ratio, then scale down (2 = Retina-sharp text)
  pageWidth: 0,         // lay the page out as if the window were this wide, then enlarge it to fill the video.
                        // 0 = same as width. For vertical video try 430: the site shows its phone layout, big enough to read.
  fps: 30,              // output frame rate
  quality: 16,          // x264 CRF: lower is sharper and bigger (14-23 is sensible)
  encodePreset: 'veryfast', // x264 preset: ultrafast ... veryslow (slower = smaller file)

  // Cursor
  cursor: 'arrow',      // 'arrow', 'pointer', 'dot', 'none', or a path to a .png/.svg/.jpg
  cursorSize: 28,       // pixels
  cursorColor: '#111111', // fill for the built-in arrow and pointer (dot uses it too)
  cursorOutline: '#ffffff',
  cursorHotspot: null,  // [x, y] in pixels inside the cursor where the click lands (default: the arrow's tip; center for 'dot')

  // Movement
  cursorSpeed: 1,       // 2 = twice as fast across the screen, 0.5 = half
  smoothness: 1,        // frames per glide: 2 = twice as many, smoother but slower to render
  easing: 'ease-in-out', // 'ease-in-out', 'ease-out', 'linear'

  // Clicks
  clickRipple: true,    // the ring that pulses where you click
  rippleColor: 'rgba(0,133,255,.7)',
  highlightColor: '#2445A8', // the box drawn by highlight()
  clickPause: 450,      // ms to wait after each click

  // Typing
  typingDelay: 55,      // ms between keys
  typingJitter: 45,     // up to this many extra random ms per key, so it looks human

  // Beats you can trim later
  startBeat: 1500,      // ms recorded before the flow starts
  endBeat: 2500,        // ms recorded after it ends

  // Privacy (config file only): [[text on the page, what to show instead], ...]
  redact: null,

  // Requests to refuse, so a take loads no ads and never counts as a visit in your analytics.
  // Each entry is a piece of the address ("googletagmanager.com") or a /regex/.
  block: null,
};

const kebab = (k) => k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
const camel = (k) => k.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

function coerce(key, raw) {
  const d = DEFAULTS[key];
  if (raw === undefined || raw === '') return true; // a bare flag: --click-ripple
  if (typeof d === 'number') { const n = Number(raw); if (Number.isNaN(n)) throw new Error(`--${kebab(key)} wants a number`); return n; }
  if (typeof d === 'boolean') return !/^(false|0|no|off)$/i.test(raw);
  if (key === 'cursorHotspot') return raw.split(',').map(Number);
  if (key === 'block') return raw.split(',').map((x) => x.trim()).filter(Boolean);
  return raw;
}

export function flagOptions(argv = process.argv.slice(2)) {
  const out = {};
  for (const a of argv) {
    const m = a.match(/^--([a-z][a-z0-9-]*)(?:=(.*))?$/);
    if (!m) continue;
    let key = camel(m[1]);
    let raw = m[2];
    if (key.startsWith('no') && !(key in DEFAULTS)) { const k = key[2].toLowerCase() + key.slice(3); if (k in DEFAULTS) { key = k; raw = 'false'; } }
    if (key in DEFAULTS) out[key] = coerce(key, raw);
  }
  return out;
}

export function loadOptions(flow = {}, argv) {
  let file = {};
  const p = path.resolve(process.env.RECORDER_CONFIG || 'recorder.config.json');
  if (existsSync(p)) file = JSON.parse(readFileSync(p, 'utf8'));
  const opts = { ...DEFAULTS, ...file, ...(flow.options || {}), ...flagOptions(argv) };
  for (const k of Object.keys({ ...file, ...(flow.options || {}) })) if (!(k in DEFAULTS)) console.warn(`Unknown option "${k}" (ignored). Run: node record.mjs --help`);
  return opts;
}

// The page is laid out at pageWidth and drawn enlarged, so the video is still width x height.
// Returns the page's own size in CSS pixels and the pixel ratio to render it at.
export function pageSize(opts = DEFAULTS) {
  const zoom = opts.pageWidth > 0 ? opts.width / opts.pageWidth : 1;
  return { pw: Math.round(opts.width / zoom), ph: Math.round(opts.height / zoom), dsf: opts.scale * zoom, zoom };
}

export function helpText() {
  const lines = Object.entries(DEFAULTS).map(([k, v]) => `  --${kebab(k)}=${v === null ? '' : v}`);
  return `Options (defaults shown; also settable in recorder.config.json or a flow's \`options\`):\n${lines.join('\n')}`;
}
