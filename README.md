# AI Browser Screen Recorder

**Never re-record a screen demo again.**

Describe what you want to show. An AI coding assistant (Claude, Cursor, Copilot, whatever you use) or you writes it as a short "flow" file. The recorder plays it in a real browser, off screen at an exact size, with a smooth drawn cursor that glides to every click and key-by-key typing, and saves a sharp MP4 ready for your editor.

![A product being added in a web admin, recorded by this tool: drawn cursor, real typing, no human at the mouse](docs/demo.gif)

*Recorded by this tool, with no one at the mouse (shown at 8× speed).*

No fumbled clicks, no typos, no dead air, no extension banners or "controlled by automated software" bar. Every take is identical, so when the app changes you edit one line and run it again.

## Use it for

- **Product demos and launch videos:** the same flawless walkthrough every time
- **Portfolio videos:** looping walkthroughs of sites you've built
- **Tutorials and courses:** record the screens first, narrate after
- **Onboarding and help docs:** keep videos current when the UI changes
- **Changelogs and release notes:** a short clip of each new feature
- **Bug reports:** the exact steps, recorded the same way every time
- **Social clips:** vertical 1080×1920 for Shorts, Reels and TikTok

## Make it yours

Cursor style and size (arrow, hand, dot or your own image), mouse speed, smoothness and easing, typing speed, click effects, video size and frame rate are all options. Set them per take, per flow, or once in a config file:

```bash
node record.mjs demo.mjs --cursor=pointer --cursor-speed=1.5 --typing-delay=30 --fps=60
```

Every option is in [docs/OPTIONS.md](docs/OPTIONS.md), or run `node record.mjs --help`.

## How it works

```
your idea  →  flow file (JavaScript)  →  real browser, off screen  →  MP4
             written by you or an AI       drawn cursor, real typing     1920×1080, 30 fps
```

- **Engine** (`lib/engine.mjs`): opens the browser, draws the cursor, clicks, types, scrolls, drags, and captures every repaint at Retina sharpness, then encodes with ffmpeg.
- **Flows**: one file per video. A flow says where to start and what to do.
- **Logs**: every run writes to `logs/latest.log`, so an AI assistant can read what happened and fix the flow without you copying anything.

## Quick start

Needs Node 20+ and Google Chrome.

```bash
git clone https://github.com/kalwiggins/ai-browser-screen-recorder
cd ai-browser-screen-recorder
npm install
npm run hello
```

That records a short Wikipedia search to `videos/hello-wikipedia-take01.mp4`.

No Chrome? Use Playwright's Chromium instead:

```bash
npx playwright install chromium
BROWSER_CHANNEL=chromium npm run hello
```

## Write a flow

```js
// my-demo.mjs
export const title = 'Sign up for the newsletter';
export const video = 'newsletter-signup';
export const start = 'https://example.com';

export async function run(a) {
  const { page, click, type, scroll, step } = a;
  step('open the signup form');
  await click(page.getByRole('link', { name: 'Newsletter' }));
  step('fill it in');
  await click(page.getByLabel('Email'));
  await type('you@example.com');
  await scroll(600);
}
```

```bash
node record.mjs my-demo.mjs
```

Locators are [Playwright locators](https://playwright.dev/docs/locators), so `getByRole`, `getByText` and `getByLabel` all work.

**What the actor gives you:** `click`, `hover`, `type`, `clearAndType`, `scroll`, `drag`, `glideTo`, `highlight`, `caption`, `upload`, `download`, `offCamera`, `wait`, `step` (log a label), `soft` (try a step; if the page doesn't match, log "skipped" and keep recording) and `pauseForYou` (stop until you press Enter, for things only you should do, like a CAPTCHA or a password).

**Files in, files out, and waits you don't want to watch:**

```js
// Put files in an upload box. No system file dialog opens.
await upload(page.getByText('Drop images here'), ['a.jpg', 'b.jpg']);

// Click, wait for the site to hand back a file, and keep it. cut: true leaves the wait out of the video.
const { file, seconds } = await download(() => click(page.getByRole('button', { name: 'Export' })), { cut: true });

// Leave any slow moment out of the video. Captions move up to match.
await offCamera(() => page.getByText('Report ready').waitFor());

return { file, seconds }; // whatever run() returns is saved as <video>.result.json
```

`seconds` is how long the site really took, so a video that cuts a wait can still say how long it was. `captions.mjs` joins takes with caption strips and title cards; a part can also be `{ "page": "end-card.html", "seconds": 3 }`, a card drawn from your own HTML, which is how the BulkImagePro example ends on numbers read from the file the site returned. Add `"music": "track.mp3"` to lay a track under the finished video, looped if short and faded out at the end.

**Optional flow exports:** `prepare({ fresh })` runs before the browser opens (check or reset data, for example through the site's API). `watch = true` always shows the window. `signedOut(url)` stops the take if the start page means you're signed out.

## Let an AI write the flows

This is the point of the project. Open the repo in your AI coding assistant and ask for what you want:

> Write a flow that records adding a product in my store's admin: name "Steel Shelf", price $19.99, then save.

Then run it, and when something doesn't match, tell the assistant "check the log". It reads `logs/latest.log` (and `videos/error.png` when a take stops) and fixes the flow. [AGENTS.md](AGENTS.md) tells assistants how this repo works, so they get it right faster.

What worked best for us: walk the screens once live first (by hand, or with a browser-capable assistant), then write the flow from what's really on the page.

## Sites that need a sign-in

```bash
node record.mjs login https://your-app.com/login
```

Sign in in the window that opens, then close it. The sign-in is kept in `profile/` for later takes. `profile/` is git-ignored; never commit it.

## Commands

| Command | What it does |
|---|---|
| `node record.mjs path/to/flow.mjs` | Record a flow |
| `FLOWS_DIR=dir node record.mjs 4` | Record the flow in `dir` whose name ends in `-04` |
| `node record.mjs <flow> --fresh` | Retake: the flow's `prepare` resets what the last take made |
| `WATCH=1 node record.mjs <flow>` | Watch it live instead of off screen |
| `node record.mjs login <url>` | Sign in once in the recorder's own browser profile |
| `node record.mjs --help` | Every option, with its default |
| `node record.mjs <flow> --cursor=dot ...` | Any option as a flag (see [docs/OPTIONS.md](docs/OPTIONS.md)) |

Each take gets its own number (`-take01`, `-take02`...), so nothing is overwritten.

## Examples

- [`examples/hello/`](examples/hello/): a Wikipedia search. No account needed; start here.
- [`examples/bigcommerce/`](examples/bigcommerce/): a real-world example. This project was built in a day to record a full ecommerce admin tutorial, and those flows are included: 12 flows used for a BigCommerce beginner tutorial (trial sign-up, settings, categories, products, images, themes, homepage, pages, shipping, tax, payments and a test order), plus a seed script that sets a demo store to a known state through the API, so every chapter can be retaken from the same starting point.

- [`examples/bulkimagepro/`](examples/bulkimagepro/): vertical product demos of a free image tool, no account needed. Phone layout enlarged to fill a 9:16 frame, uploads, a processing wait cut out, ads and analytics blocked, and an end card built from the ZIP the tool returned. Put ten photos in `assets/photos`, then `FLOWS_DIR=examples/bulkimagepro/flows node record.mjs crop` and `node examples/bulkimagepro/build.mjs crop`.

## Tips

- **Pace it for narration.** Takes come out fast. Slow the mouse and typing with options, add `wait()` where you'll talk, or record your voice first and fit the video to it.
- **Make steps soft.** Wrap anything that might not match in `soft()`; one changed button shouldn't ruin a take.
- **Admin screens change.** SaaS apps A/B test their UI. If a flow breaks on a new account, the log and `error.png` show where.
- **Don't count your own takes as visitors.** Set `block` to your analytics and ad hosts.
- **Be straight about cuts.** If you cut a wait with `offCamera`, say how long it took; `download()` gives you the number.
- **Don't automate around safeguards.** Use `pauseForYou()` for CAPTCHAs, passwords and payment details.

## Contributing

Pull requests welcome, especially new example flows and engine improvements. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Made by

Built by **Kal Wiggins**, founder of [Epic Design Labs](https://www.epicdesignlabs.com), for his own tutorials and demos.

- Epic Design Labs: [epicdesignlabs.com](https://www.epicdesignlabs.com)
- Ecom Pod on YouTube: [youtube.com/@kalwiggins](https://www.youtube.com/@kalwiggins)
- LinkedIn: [linkedin.com/in/kalwiggins](https://www.linkedin.com/in/kalwiggins/)

## License

[MIT](LICENSE) © Kal Wiggins
