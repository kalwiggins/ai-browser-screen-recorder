# Options

Every setting has a default, so you only set what you want to change. Set them in any of these places; later ones win:

1. **`recorder.config.json`** in the folder you run from, for your usual look (copy [`recorder.config.example.json`](../recorder.config.example.json)).
2. **A flow's `options` export**, for one video: `export const options = { cursor: 'dot', cursorSpeed: 1.5 };`
3. **Command-line flags**, for one take: `--cursor=dot --cursor-speed=1.5`

Flags are the names below in kebab-case (`cursorSpeed` becomes `--cursor-speed`). Turn a true/false option off with `--no-` (`--no-click-ripple`). Run `node record.mjs --help` for the list with defaults.

## Video

| Option | Default | What it does |
|---|---|---|
| `width` | `1920` | Page and video width, in pixels |
| `height` | `1080` | Page and video height. Try `1080x1920` (width 1080, height 1920) for vertical video |
| `pageWidth` | `0` | Lays the page out as if the window were this wide, then enlarges it to fill the video. `0` means the same as `width`. With `width` 1080 and `pageWidth` 430 a site shows its phone layout, 2.5 times larger, so it can be read on a phone |
| `scale` | `2` | Renders at this pixel ratio, then scales down, so text stays sharp. `1` is faster and softer |
| `fps` | `30` | Output frame rate. `60` for very smooth cursor motion |
| `quality` | `16` | x264 CRF: lower is sharper and bigger. 14 to 23 is sensible |
| `encodePreset` | `veryfast` | x264 preset, `ultrafast` to `veryslow`. Slower makes smaller files, not better-looking ones |

## Cursor

| Option | Default | What it does |
|---|---|---|
| `cursor` | `arrow` | `arrow`, `pointer` (a hand), `dot` (a soft circle, good for touch-style demos), `none`, or a path to your own `.png`, `.svg`, `.jpg` or `.gif` |
| `cursorSize` | `28` | Size in pixels |
| `cursorColor` | `#111111` | Fill color of the built-in cursors |
| `cursorOutline` | `#ffffff` | Outline color of the built-in cursors |
| `cursorHotspot` | tip of the arrow | Where the click lands, in pixels inside the cursor: `--cursor-hotspot=2,2`. Set this for your own image |

## Mouse movement

| Option | Default | What it does |
|---|---|---|
| `cursorSpeed` | `1` | How fast the mouse crosses the screen. `2` is twice as fast, `0.5` half |
| `smoothness` | `1` | How many in-between positions each move gets. `2` is smoother (pair it with `--fps=60`) |
| `easing` | `ease-in-out` | How a move speeds up and slows down: `ease-in-out` (natural), `ease-out` (snappy start), `linear` (robotic) |

## Clicks and typing

| Option | Default | What it does |
|---|---|---|
| `clickRipple` | `true` | The ring that pulses where you click |
| `rippleColor` | `rgba(0,133,255,.7)` | Its color |
| `clickPause` | `450` | Milliseconds to wait after each click |
| `typingDelay` | `55` | Milliseconds between keys |
| `typingJitter` | `45` | Up to this many extra random milliseconds per key, so typing looks human. `0` for a steady rhythm |

## Timing

| Option | Default | What it does |
|---|---|---|
| `startBeat` | `1500` | Milliseconds recorded before the flow starts, to trim later |
| `endBeat` | `2500` | Milliseconds recorded after it ends |

## Privacy and clean takes

| Option | Default | What it does |
|---|---|---|
| `block` | none | Requests to refuse, so a take loads no ads and is not counted as a visit by your analytics. A list of address pieces (`"googletagmanager.com"`) or `/regex/`. As a flag: `--block=googletagmanager.com,doubleclick.net` |
| `redact` | none | Config file only. Pairs of text to swap before the page is painted: `[["Jane Smith", "Demo Store"]]`. It covers text on the page only: not what is typed into form fields, not placeholders, not text split across elements, not images. The pairs are visible to the page's own scripts, so use it on sites you trust, and check a take before sharing it |

A single step can override some of these too: `click(el, { pause: 1200 })`, `type('slow', { delay: 120 })`.

## Environment variables

| Variable | What it does |
|---|---|
| `WATCH=1` | Show the browser window instead of recording off screen |
| `BROWSER_CHANNEL` | `chrome` (default), `msedge`, or `chromium` for Playwright's own |
| `PROFILE_DIR` | Where the browser keeps sign-ins (default `profile/`) |
| `VIDEOS_DIR` | Where videos go (default `videos/`) |
| `FLOWS_DIR` | Folder to look in when you give a flow by name or number |
| `RECORDER_CONFIG` | Path to a config file other than `recorder.config.json` |
| `NO_SANDBOX=1` | Only for containers that run as root |

## Recipes

```bash
# Snappy product demo
node record.mjs demo.mjs --cursor-speed=1.8 --typing-delay=25 --click-pause=250

# Calm tutorial, easy to follow
node record.mjs lesson.mjs --cursor-speed=0.7 --typing-delay=90 --click-pause=900

# Vertical video for Shorts, Reels and TikTok
node record.mjs app.mjs --width=1080 --height=1920

# Vertical, with the site's phone layout enlarged to fill the frame
node record.mjs app.mjs --width=1080 --height=1920 --page-width=430 --scale=1

# Silky motion
node record.mjs demo.mjs --fps=60 --smoothness=2

# Your brand's cursor
node record.mjs demo.mjs --cursor=./brand-cursor.png --cursor-size=36 --cursor-hotspot=3,3

# Clean, no click effects
node record.mjs demo.mjs --cursor=dot --no-click-ripple
```
