// Crop ten photos to 4:5. The end card shows the cropped photos themselves.
import { options as look, photos, totalBytes } from '../shared.mjs';

export const title = 'BulkImagePro: crop 10 photos to 4:5';
export const video = 'bip-crop';
export const start = 'https://bulkimagepro.com/bulk-crop/';
export const options = look;

let files;
export async function prepare() { files = photos(10); }

export async function run(a) {
  const { page, click, upload, download, hover, scroll, caption, wait, step } = a;
  caption('Crop *10 photos* to 4:5 for Instagram');
  await wait(1400);
  await scroll(330, { ms: 800 });

  step('pick the shape');
  caption('Pick the shape');
  const shape = page.locator('main select').first();
  await hover(shape, { pause: 300 });
  // A real click would open the system's own list, which is not part of the page and is not filmed.
  await shape.selectOption({ label: 'Instagram Portrait (4:5)' });
  await wait(900);

  step('add the photos');
  caption('Add up to *50 photos*');
  await upload(page.getByText(/drag & drop images here/i), files);
  await wait(900);

  step('crop');
  caption('Tap Crop');
  const { file, seconds } = await download(() => click(page.getByRole('button', { name: /crop images/i })), { cut: true });

  caption('One ZIP comes back');
  await wait(1700);
  return { zip: file, seconds, files: files.length, inBytes: totalBytes(files) };
}
