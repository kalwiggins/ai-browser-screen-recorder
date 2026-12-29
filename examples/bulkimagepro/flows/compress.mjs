// Compress ten photos at once, and keep the ZIP so the end card can quote the real saving.
import { options as look, photos, totalBytes } from '../shared.mjs';

export const title = 'BulkImagePro: compress 10 photos';
export const video = 'bip-compress';
export const start = 'https://bulkimagepro.com/';
export const options = look;

let files;
export async function prepare() { files = photos(10); }

export async function run(a) {
  const { page, click, type, upload, download, hover, scroll, caption, wait, step } = a;
  caption('Compress *10 photos* in one go');
  await wait(1400);
  await scroll(270, { ms: 800 });

  step('set a max width');
  caption('Set a max width if you like');
  await click(page.locator('#maxWidth'));
  await type('1920');

  step('add the photos');
  caption('Add up to *50 photos*');
  await upload(page.getByText(/drag & drop up to 50 images/i), files);
  await wait(900);

  step('compress');
  caption('Tap Compress');
  const { file, seconds } = await download(() => click(page.getByRole('button', { name: /compress images/i })), { cut: true });

  caption('One ZIP comes back');
  await hover(page.getByRole('status').first(), { pause: 1900 });
  return { zip: file, seconds, files: files.length, inBytes: totalBytes(files) };
}
