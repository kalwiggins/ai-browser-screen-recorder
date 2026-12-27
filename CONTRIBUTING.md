# Contributing

Thanks for helping. Pull requests are welcome.

- **New example flows:** add a folder under `examples/` with its flows and a short README saying what it records and what it needs (an account, an API key). Keep site-specific helpers in that folder.
- **Engine changes** (`lib/engine.mjs`, `record.mjs`): keep them site-agnostic, and say in the PR how you tested them (`npm run hello` at least).
- **No secrets:** no `.env`, no `profile/` folder, no API keys, store addresses or personal emails in code or examples.
- **Bugs:** open an issue with your OS, Node version, the flow (or the part that fails) and the end of `logs/latest.log`.

By contributing, you agree your contribution is licensed under the MIT License, like the rest of the project.
