// Chapter 1: Pick a plan and start your trial (the opening chapter of a BigCommerce beginner tutorial).
// The recorder shows the pricing pages, then pauses while YOU fill in the sign-up
// form, tick the CAPTCHA and confirm the email (automation can't, and shouldn't try to fake it).
// Run it live: WATCH=1 npm run record 1
export const title = 'Chapter 1: Pick a plan and start your trial';
export const watch = true; // you fill in the sign-up form
export const video = 'bc-ch01-start-trial';
export const start = 'https://www.bigcommerce.com/';

export async function prepare() {
  if (!process.stdin.isTTY) {
    throw new Error('Chapter 1 needs you to fill in the sign-up form, so run it in Terminal: npm run record 1');
  }
}

export async function run(a) {
  const { page, click, hover, scroll, soft, step, wait, pauseForYou } = a;

  step('cookie banner: necessary cookies only');
  await soft('cookie banner', async () => {
    const btn = page.getByRole('button', { name: /reject|decline|necessary only|only necessary/i }).first();
    await btn.waitFor({ state: 'visible', timeout: 4000 });
    await click(btn, { pause: 800 });
  });

  step('pricing');
  await click(page.getByRole('link', { name: /^pricing$/i }).first(), { pause: 3000 });
  await a.ensureCursor();
  await scroll(500, { ms: 1400 });
  for (const plan of ['Core', 'Growth', 'Scale', 'Performance']) {
    await soft(`hover ${plan}`, () => hover(page.getByText(plan, { exact: true }).first(), { pause: 1100 }));
  }
  await scroll(700, { ms: 1800 });
  await wait(1200);
  await scroll(-1200, { ms: 1500 });

  step('start the free trial');
  await click(page.getByRole('link', { name: /free trial|try it free|start your trial/i }).first(), { pause: 3000 });
  await a.ensureCursor();

  step('your turn: sign-up form');
  await pauseForYou('In the Chrome window: fill in the form (store name: Pegline Garage Co.), answer the business-size and region questions, tick the CAPTCHA, and confirm the email until you reach the new dashboard. (Blur the password in your editor.)');
  await wait(2500);
  await a.ensureCursor();
  await soft('dashboard beat', () => hover(page.locator('main, body').first(), { pause: 2000 }));
  step('done');
  console.log('\nNew store: put its hash in .env (BC_STORE_HASH, the part after store- in the admin URL), make a new "Pegline seed" API token there, then carry on with chapter 2.');
}
