// Convert eight iPhone HEIC photos to JPG.
// HEIC files are read from assets/heic (or HEIC_DIR). On a Mac, if that folder is empty, they are
// made from the first eight photos in PHOTOS_DIR with sips, at an iPhone's 4032 px.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { options as look, photos, totalBytes } from '../shared.mjs';

export const title = 'BulkImagePro: HEIC to JPG, 8 at a time';
export const video = 'bip-heic';
export const start = 'https://bulkimagepro.com/convert/heic-to-jpg/';
export const options = look;

const HEIC_DIR = path.resolve(process.env.HEIC_DIR || 'assets/heic');
let files;
export async function prepare() {
  try { files = photos(8, /\.hei[cf]$/i, HEIC_DIR); return; } catch (e) { if (process.platform !== 'darwin') throw e; }
  mkdirSync(HEIC_DIR, { recursive: true });
  photos(8).forEach((src, i) => execFileSync('sips', ['-Z', '4032', '-s', 'format', 'heic', src, '--out', path.join(HEIC_DIR, `IMG_${4101 + i}.HEIC`)], { stdio: 'ignore' }));
  files = photos(8, /\.hei[cf]$/i, HEIC_DIR);
}

export async function run(a) {
  const { page, click, upload, download, scroll, caption, wait, step } = a;
  caption('iPhone *HEIC* photos to JPG, 8 at a time');
  await wait(1400);
  await scroll(270, { ms: 800 });

  step('add the photos');
  caption('Add your HEIC photos');
  await upload(page.getByText(/drag & drop up to 50 files/i), files, { cut: true });
  await wait(900);

  step('convert');
  caption('Tap Convert');
  const { file, seconds } = await download(() => click(page.getByRole('button', { name: /^convert to/i })), { cut: true });

  caption('One ZIP of JPGs comes back');
  await wait(1700);
  return { zip: file, seconds, files: files.length, inBytes: totalBytes(files) };
}
