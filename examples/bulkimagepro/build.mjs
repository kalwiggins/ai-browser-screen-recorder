// Turn the newest take of a flow into the finished vertical video: the clip with its caption
// strip, then an end card that quotes what the site really handed back.
//
//   node examples/bulkimagepro/build.mjs compress|crop|heic
//
// The numbers come from the ZIP the tool returned (kept by download()) and from the take's
// .result.json, which is whatever the flow's run() returned. Needs `unzip` (macOS and Linux have it).
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync, statSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const VIDEOS = path.resolve(process.env.VIDEOS_DIR || 'videos');
const name = process.argv[2];
const CARDS = {
  compress: (r) => ({ big: `${r.pct}%`, label: 'smaller', lines: [`${r.count} photos`, `${mb(r.inBytes)} MB \u2192 ${mb(r.outBytes)} MB`, `took ${took(r.seconds)}`] }),
  crop: (r) => ({ big: '4:5', label: `\u00d7 ${r.count} photos`, lines: ['every photo cropped to the same shape', `took ${took(r.seconds)}`], thumbs: true }),
  heic: (r) => ({ big: `${r.count}`, label: 'JPGs in one ZIP', lines: [`from ${r.files} iPhone HEIC photos`, 'converted in the browser', `took ${took(r.seconds)}`] }),
};
if (!CARDS[name]) { console.error(`Which one? node examples/bulkimagepro/build.mjs ${Object.keys(CARDS).join('|')}`); process.exit(1); }
const mb = (b) => (b / 1048576 >= 10 ? (b / 1048576).toFixed(0) : (b / 1048576).toFixed(1));
const took = (s) => (s >= 60 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s` : `${Math.round(s)} seconds`);

// The newest take that finished (it has a .result.json beside it).
const takes = readdirSync(VIDEOS).filter((f) => new RegExp(`^bip-${name}-take\\d+\\.result\\.json$`).test(f))
  .sort((a, b) => statSync(path.join(VIDEOS, b)).mtimeMs - statSync(path.join(VIDEOS, a)).mtimeMs);
if (!takes.length) { console.error(`No finished take of "${name}" in ${VIDEOS}. Record one first: FLOWS_DIR=examples/bulkimagepro/flows node record.mjs ${name}`); process.exit(1); }
const take = takes[0].replace(/\.result\.json$/, '');
const res = JSON.parse(readFileSync(path.join(VIDEOS, takes[0]), 'utf8'));

// What is really in the ZIP.
const out = path.join(VIDEOS, `${take}-unzipped`);
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
execFileSync('unzip', ['-q', '-o', res.zip, '-d', out]);
const got = readdirSync(out).filter((f) => !f.startsWith('.')).sort();
const outBytes = got.reduce((n, f) => n + statSync(path.join(out, f)).size, 0);
// Rounded as the compressor's own results panel rounds, so the card matches the screen before it.
const r = { ...res, count: got.length, outBytes, pct: Math.round((1 - outBytes / res.inBytes) * 100) };
const card = CARDS[name](r);

const thumbs = card.thumbs ? `<div class="thumbs">${got.slice(0, 10).map((f) => `<img src="${pathToFileURL(path.join(out, f)).href}">`).join('')}</div>` : '';
const html = `<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}
body{width:1080px;height:1920px;overflow:hidden;background:#14101f;color:#fff;font-family:"Inter","Helvetica Neue",Helvetica,Arial,sans-serif;position:relative}
.glow{position:absolute;inset:0;background:radial-gradient(1000px 800px at 20% 30%,rgba(109,40,217,.6),transparent 70%)}
.in{position:absolute;left:72px;right:72px;top:290px}
.big{font-size:300px;font-weight:800;letter-spacing:-.05em;line-height:.9;color:#d9f85a}
.label{font-size:84px;font-weight:800;letter-spacing:-.03em;margin-top:6px}
.line{font-size:52px;font-weight:600;margin-top:22px;opacity:.92}.line:first-of-type{margin-top:54px}
.thumbs{display:grid;grid-template-columns:repeat(5,1fr);gap:12px;margin-top:50px}
.thumbs img{width:100%;aspect-ratio:4/5;object-fit:cover;border-radius:14px;display:block}
.url{position:absolute;left:72px;right:72px;bottom:360px;font-size:58px;font-weight:800;letter-spacing:-.02em}
.url small{display:block;font-size:40px;font-weight:600;opacity:.8;margin-top:10px}
</style><div class="glow"></div>
<div class="in"><div class="big">${card.big}</div><div class="label">${card.label}</div>${card.lines.map((l) => `<div class="line">${l}</div>`).join('')}${thumbs}</div>
<div class="url">bulkimagepro.com<small>Free. No account. Up to 50 images.</small></div>`;
writeFileSync(path.join(VIDEOS, `${take}-end.html`), html);

const spec = {
  out: `${take.replace(/-take\d+$/, '')}.mp4`,
  width: 1080,
  height: 1920,
  css: path.relative(VIDEOS, path.join(here, 'look.css')),
  captions: 'top',
  // MUSIC=track.mp3 lays a track under it; MUSIC_VOLUME=0.3 sets how loud (default 0.5)
  ...(process.env.MUSIC ? { music: { file: path.resolve(process.env.MUSIC), volume: Number(process.env.MUSIC_VOLUME) || 0.5 } } : {}),
  parts: [
    { clip: `${take}.mp4` },
    { page: `${take}-end.html`, seconds: 3.2, says: `${card.big} ${card.label}. ${card.lines.join('. ')}. bulkimagepro.com` },
  ],
};
const specFile = path.join(VIDEOS, `${take}.video.json`);
writeFileSync(specFile, JSON.stringify(spec, null, 2));
writeFileSync(path.join(VIDEOS, `${spec.out.replace(/\.mp4$/, '')}.facts.json`), JSON.stringify({ take, ...r, names: got }, null, 2));
execFileSync(process.execPath, [path.join(root, 'captions.mjs'), specFile], { stdio: 'inherit', cwd: root });
