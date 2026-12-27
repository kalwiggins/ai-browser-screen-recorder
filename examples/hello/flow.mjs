// The smallest useful flow: search Wikipedia, open an article, scroll it.
// Needs no account. Run it:  npm run hello   (or: node record.mjs examples/hello/flow.mjs)
//
// A flow exports:
//   title     shown in the log
//   video     the file name for the MP4 (a take number is added)
//   start     the page the browser opens before recording starts
//   run(a)    what to do; `a` is the actor: click, hover, type, scroll, drag, soft, step, wait...
// and optionally:
//   prepare({ fresh })   runs before the browser opens (check or reset your data here)
//   watch = true         always show the browser window (for steps you do yourself)
//   signedOut(url)       return true if the start page means you are not signed in

export const title = 'Hello: a Wikipedia search';
export const video = 'hello-wikipedia';
export const start = 'https://en.wikipedia.org/wiki/Main_Page';

export async function run(a) {
  const { page, click, type, scroll, hover, soft, step, wait } = a;

  step('search for "screencast"');
  await click(page.getByRole('searchbox').first());
  await type('Screencast');
  await page.keyboard.press('Enter');
  await page.waitForLoadState('domcontentloaded');
  await wait(1500);

  step('read the article');
  await soft('first heading', () => hover(page.locator('h1').first(), { pause: 1200 }));
  await scroll(700, { ms: 1800 });
  await wait(800);
  await scroll(700, { ms: 1800 });
  await wait(1200);
}
