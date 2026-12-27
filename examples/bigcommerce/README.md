# BigCommerce beginner tutorial

The flows behind a 16-chapter "BigCommerce for beginners" video: start a trial, set up the store, build the catalog, pick a theme, build the homepage, set up shipping, tax and payments, and place a test order. Every chapter records a fictional store, **Pegline Garage Co.**, which sells garage storage.

| Flow | Chapter |
|---|---|
| `bc-01` | Pick a plan and start your trial (you fill in the sign-up form) |
| `bc-02` | Dashboard tour and store settings |
| `bc-03` | Categories and your menu |
| `bc-04` | Add your first product |
| `bc-05` | Product images |
| `bc-06` | Choose a theme and add your logo |
| `bc-07` | Build your homepage (Page Builder, then Makeswift) |
| `bc-08` | Pages you need, and the menu |
| `bc-09` | Shipping |
| `bc-10` | Sales tax |
| `bc-11` | Payments |
| `bc-14` | Test order through checkout |

Chapters 12 (domain) and 13 (analytics) need a real domain and real Google accounts, so they were recorded by hand.

## Setup

1. Start a BigCommerce trial (or record `bc-01`, which walks through it).
2. In the admin, create a store API account (Settings › API › Store-level API accounts) with **Products: modify**, plus Content and Store settings if you want `--fresh` resets for every chapter. Copy the token.
3. In the repo root, copy `.env.example` to `.env` and fill in `BC_STORE_HASH` (the part after `store-` in your admin address) and `BC_ACCESS_TOKEN`.
4. Sign in once in the recorder's browser: `npm run login -- https://login.bigcommerce.com`
5. Optional: make the product images with `npm run bc:images` (needs an OpenRouter or Gemini key; about $1), or drop your own into `assets/pegline/`.

## Record

```bash
npm run bc -- 4            # record chapter 4
npm run bc -- 4 --fresh    # retake, resetting what the last take made
npm run bc:seed -- status  # what's in the store vs the catalog
npm run bc:seed -- --through 5   # set the store to how it looks after chapter 5
```

The seed script puts the store into the state each chapter expects, off camera, so chapters can be recorded in any order and retaken.

## Notes from recording it

- **New stores don't all look the same.** BigCommerce tests new admin layouts constantly; our final store had a new Categories screen, products list and shipping card that our practice store didn't. The flows handle both where we saw both.
- **Free trials can't turn on online payments,** so `bc-11` shows little on a trial store. Use a store on a paid plan or a sandbox.
- **Stores in maintenance mode** show a "Coming Soon" page to anyone not signed in. `bc-14` opens the storefront through the admin's View storefront button to get past it.
