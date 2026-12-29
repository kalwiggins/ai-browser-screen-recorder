# Notes for AI coding assistants

This repo records scripted screen recordings of websites. The person describes a walkthrough; you write it as a flow file; they run it; you read the log and fix it.

## The loop
1. **Learn the real screens first.** If you can browse, walk the pages live and note the exact button text, labels and roles. If you can't, ask the person to run the flow with `WATCH=1` once, or to share screenshots. Don't guess selectors from memory: web apps change their UI often.
2. **Write the flow** (see `examples/hello/flow.mjs` for the shape and `examples/bigcommerce/flows/` for real ones). Use Playwright locators, preferring `getByRole`, `getByLabel` and `getByText` over CSS classes.
3. **The person runs it:** `node record.mjs path/to/flow.mjs`.
4. **Read `logs/latest.log`.** It holds every `step()` label, every `soft()` step that was skipped and why, and the error if the take stopped. When a take stops, `videos/error.png` shows the page at that moment.
5. **Fix and run again.** Each take is numbered, so nothing is lost.

## Rules for good takes
- Wrap optional or fragile steps in `soft('name', async () => ...)` so one mismatch doesn't end the take.
- Use the actor's `click`, `type` and `hover`, not `page.click` or `locator.fill`: those skip the visible cursor and typing, and the video looks robotic.
- Add `wait()` beats where the viewer needs a moment to read.
- For a file upload use `upload(box, files)`, never a click on the box: a click opens the system file dialog, which is not part of the page and hangs an off-screen take. A native `<select>` is the same: `hover` it, then `selectOption`.
- A wait nobody wants to watch (an export, a render) goes in `offCamera(...)` or `download(..., { cut: true })`. Report the real time it took (`seconds`) in a caption or end card; don't imply it was instant.
- Return facts from `run()` (file paths, counts, seconds). They are saved as `<video>.result.json` for captions and end cards, so numbers on screen come from the take and not from memory.
- When recording a live public site, set `block` for its analytics and ad hosts.
- Put setup and cleanup (creating or deleting test data) in `prepare({ fresh })`, ideally through the site's API, off camera.
- If the page lives inside an iframe, search both (see `examples/bigcommerce/lib/ui.mjs` for a `find()` helper that checks the page and an iframe and returns the first visible match).
- Never type passwords, card numbers or API keys from a flow, and never script around a CAPTCHA. Use `pauseForYou('...')` and let the person do it in the window (`watch = true`).
- Keep secrets in `.env` (git-ignored), never in flow files, and never print them.

## Options
Cursor, mouse speed, typing speed, video size and more are options (`lib/options.mjs`, documented in `docs/OPTIONS.md`). If the person wants a different feel, set `export const options = { ... }` in the flow rather than changing the engine.

## Files
- `record.mjs`: the runner (finds the flow, opens the browser, records, saves the MP4).
- `lib/engine.mjs`: browser, cursor, actor and recorder. Site-agnostic.
- `lib/options.mjs`: every option and its default, merged from config file, flow and flags.
- `captions.mjs`: joins takes into one video with caption strips, title cards and HTML cards, and writes an `.srt`.
- `session.mjs`: one browser window kept open for many takes.
- `lib/log.mjs`: copies console output into `logs/`.
- `examples/`: flows. Site-specific helpers live next to their flows, not in `lib/`.
