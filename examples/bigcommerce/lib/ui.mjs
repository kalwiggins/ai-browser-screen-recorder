// Finding things in the BigCommerce admin, which renders some pages in the
// top page and some inside #content-iframe, and sometimes keeps hidden copies
// of the same label. find() returns the first *visible* match in either.
export function finder(page, wait) {
  const app = page.frameLocator('#content-iframe');
  const firstVisible = async (loc) => {
    const n = Math.min(await loc.count().catch(() => 0), 12);
    for (let i = 0; i < n; i++) if (await loc.nth(i).isVisible().catch(() => false)) return loc.nth(i);
    return null;
  };
  const find = async (make, timeout = 10000) => {
    const end = Date.now() + timeout;
    do {
      for (const root of [page, app]) {
        const hit = await firstVisible(make(root));
        if (hit) return hit;
      }
      await wait(250);
    } while (Date.now() < end);
    throw new Error(`not found within ${timeout} ms`);
  };
  return { app, find };
}
