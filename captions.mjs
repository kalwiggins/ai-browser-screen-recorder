// Puts the clips together: a caption strip above or below each clip, title cards between them, one MP4,
// and an .srt file for YouTube.
//
//   node captions.mjs my-video.json [--only=2]
//
// my-video.json (paths are relative to it):
//   { "out": "final.mp4", "width": 1920, "height": 1080, "css": "look.css", "captions": "top",
//     "parts": [
//       { "card": "Install", "sub": "From the App Store", "seconds": 2.5 },
//       (top level) "music": "track.mp3"                  a track under the whole video; or { file, volume, fadeOut }
//       { "page": "end-card.html", "seconds": 3 },       a card drawn from your own HTML file, at the video's size
//       { "clip": "videos/install-take03.mp4", "from": 1.2, "to": 30, "speed": 1 } ] }
//
// Record clips shorter than the final height (say 960 of 1080): the space left over is the strip,
// so a caption never covers the page. "captions" puts it at the "top" (default) or "bottom". Captions come from <clip>.captions.json, which record.mjs
// writes; edit the wording there and run this again. No new take needed.
import './lib/log.mjs';
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import ffmpegPath from 'ffmpeg-static';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const file = process.argv[2];
if (!file || !existsSync(file)) { console.error('Which video? node captions.mjs my-video.json'); process.exit(1); }
const base = path.dirname(path.resolve(file));
const spec = JSON.parse(readFileSync(file, 'utf8'));
const only = Number((process.argv.find((a) => a.startsWith('--only=')) || '').split('=')[1]) || 0;
const W = spec.width || 1920, H = spec.height || 1080, FPS = spec.fps || 30;
const TOP = spec.captions !== 'bottom';
const at = (p) => path.resolve(base, p);
const ff = (args) => execFileSync(ffmpegPath, ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' });
const X264 = ['-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', String(FPS)];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\*(.+?)\*/g, '<em>$1</em>'); // *word* = accent

const LOOK = `body{margin:0;font-family:system-ui,sans-serif;-webkit-font-smoothing:antialiased}
.strip{box-sizing:border-box;background:#15181D;color:#fff;display:flex;align-items:center;justify-content:center;text-align:center;padding:0 80px;font-size:36px;font-weight:500;line-height:1.25}
.card{box-sizing:border-box;background:#F6F7F9;color:#101828;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:22px;padding:0 160px}
.card h1{margin:0;font-size:92px;font-weight:600;letter-spacing:-.02em}.card p{margin:0;font-size:40px;color:#475467}`;

const tmp = mkdtempSync(path.join(tmpdir(), 'captions-'));
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL === 'chromium' ? undefined : 'chrome' });
const page = await browser.newPage({ viewport: { width: W, height: H } });
const css = spec.css ? pathToFileURL(at(spec.css)).href : '';
let shots = 0;
async function draw(cls, h, inner) {
  const html = path.join(tmp, 'p.html'), png = path.join(tmp, `s${shots++}.png`);
  writeFileSync(html, `<!doctype html><meta charset=utf8><style>${LOOK}</style>${css ? `<link rel=stylesheet href="${css}">` : ''}<div class="${cls}" style="width:${W}px;height:${h}px">${inner}</div>`);
  await page.goto(pathToFileURL(html).href);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: png, clip: { x: 0, y: 0, width: W, height: h } });
  return png;
}
const probe = (f) => {
  let out = '';
  try { execFileSync(ffmpegPath, ['-hide_banner', '-i', f], { stdio: 'pipe' }); } catch (e) { out = String(e.stderr); }
  const d = out.match(/Duration: (\d+):(\d+):([\d.]+)/), v = out.match(/Video:.*?, (\d{2,5})x(\d{2,5})/);
  return { dur: +d[1] * 3600 + +d[2] * 60 + +d[3], w: +v[1], h: +v[2] };
};

const segs = [], srt = [];
let clock = 0;
for (const [i, p] of spec.parts.entries()) {
  if (only && i + 1 !== only) continue;
  const seg = path.join(tmp, `seg${i}.mp4`);
  if (p.page) {
    const png = path.join(tmp, `s${shots++}.png`);
    await page.goto(pathToFileURL(at(p.page)).href);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: png, clip: { x: 0, y: 0, width: W, height: H } });
    const s = p.seconds || 3;
    ff(['-loop', '1', '-t', String(s), '-i', png, '-vf', `fade=in:0:8,format=yuv420p`, ...X264, seg]);
    if (p.says) srt.push([clock, clock + s, p.says]);
  } else if (p.card) {
    const png = await draw('card', H, `<h1>${esc(p.card)}</h1>${p.sub ? `<p>${esc(p.sub)}</p>` : ''}`);
    const s = p.seconds || 2.5;
    ff(['-loop', '1', '-t', String(s), '-i', png, '-vf', `fade=in:0:8:color=0xF6F7F9,format=yuv420p`, ...X264, seg]);
    srt.push([clock, clock + s, [p.card, p.sub].filter(Boolean).join('. ')]);
  } else {
    const clip = at(p.clip), speed = p.speed || 1;
    const info = probe(clip);
    const from = p.from || 0, to = Math.min(p.to || info.dur, info.dur), len = (to - from) / speed;
    const side = clip.replace(/\.mp4$/, '.captions.json');
    const caps = p.captions || (existsSync(side) ? JSON.parse(readFileSync(side, 'utf8')).captions : []);
    const stripH = H - info.h;
    const inputs = ['-ss', String(from), '-to', String(to), '-i', clip];
    let graph = `[0:v]setpts=(PTS-STARTPTS)/${speed},fps=${FPS},pad=${W}:${H}:0:${TOP ? stripH : 0}[v0]`, last = 'v0', n = 1;
    if (stripH > 0) { inputs.push('-i', await draw('strip', stripH, '')); graph += `;[v0][1:v]overlay=0:${TOP ? 0 : info.h}[v1]`; last = 'v1'; n = 2; }
    for (const [k, c] of caps.entries()) {
      const a = Math.max(0, (c.start - from) / speed), b = Math.min(len, ((caps[k + 1]?.start ?? to) - from) / speed);
      if (!c.text || b <= a) continue;
      const h = stripH > 0 ? stripH : 120;
      inputs.push('-i', await draw('strip', h, `<span>${esc(c.text)}</span>`));
      graph += `;[${last}][${n}:v]overlay=0:${TOP ? 0 : H - h}:enable='between(t,${a.toFixed(3)},${b.toFixed(3)})'[v${n}]`;
      last = `v${n++}`;
      srt.push([clock + a, clock + b, c.text]);
      if (c.text.length / 17 > b - a) console.log(`   short on time: "${c.text}" shows for ${(b - a).toFixed(1)} s`);
    }
    ff([...inputs, '-filter_complex', graph, '-map', `[${last}]`, '-an', ...X264, seg]);
  }
  segs.push(seg);
  const d = probe(seg).dur;
  console.log(`${String(i + 1).padStart(2)}  ${clock.toFixed(1).padStart(6)} s  ${d.toFixed(1)} s  ${p.card || path.basename(p.page || p.clip)}`);
  clock += d;
}
await browser.close();
const list = path.join(tmp, 'list.txt');
writeFileSync(list, segs.map((s) => `file '${s}'`).join('\n'));
const out = at(only ? (spec.out || 'final.mp4').replace(/\.mp4$/, `-part${only}.mp4`) : spec.out || 'final.mp4');
// "music": "track.mp3" or { "file": "track.mp3", "volume": 0.5, "fadeOut": 1.5 }: a track laid under
// the whole video, looped if it is shorter, faded out at the end. Use music you have the right to post.
const music = spec.music && (typeof spec.music === 'string' ? { file: spec.music } : spec.music);
if (music && !only) {
  const vol = music.volume ?? 0.5, fade = Math.min(music.fadeOut ?? 1.5, clock);
  ff(['-f', 'concat', '-safe', '0', '-i', list, '-stream_loop', '-1', '-i', at(music.file),
    '-filter_complex', `[1:a]volume=${vol},afade=t=in:d=0.25,afade=t=out:st=${(clock - fade).toFixed(3)}:d=${fade}[a]`,
    '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', clock.toFixed(3), '-movflags', '+faststart', out]);
} else ff(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', out]);
const ts = (s) => new Date(Math.round(s * 1000)).toISOString().slice(11, 23).replace('.', ',');
writeFileSync(out.replace(/\.mp4$/, '.srt'), srt.map(([a, b, t], i) => `${i + 1}\n${ts(a)} --> ${ts(b)}\n${t.replace(/\*/g, '')}\n`).join('\n'));
rmSync(tmp, { recursive: true, force: true });
console.log(`Video saved: ${out} (${clock.toFixed(1)} s)`);
