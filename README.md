# BDOS

The Board Consulting's Business Development Excellence Operating System. It tracks the proposal pipeline, the proposal library, the BD team, targets and forecasts, contacts and initiatives, and it builds QBRs, half-year reviews, operating plans and one-page snapshots that export to PDF and PowerPoint.

This repository started from the BDOS artifact. The screens and the numbers they show are the same. What changed is everything around them, so a team can rely on it day to day:

- Data is shared through a small server instead of living in each person's browser.
- People sign in. Editors and viewers get different passwords, and the server enforces the difference.
- When two people save at the same time, their changes are merged record by record instead of one overwriting the other. Each browser picks up the team's changes every 15 seconds.
- The server keeps a copy of all data from before the first change of each day (30 days by default) and an audit log of every change and sign-in.
- Copilot's AI answers go through the server. The Anthropic API key never reaches a browser.
- All libraries are bundled, so nothing loads from a CDN.

## Running it

You need Node.js 22.9 or newer.

```bash
npm ci
```

```bash
npm run build
```

Then create a `.env` file from the example and set at least the editor password:

```bash
cp .env.example .env
```

```bash
npm start
```

Open http://localhost:8080 and sign in with your name and the editor password. The first editor to sign in sets up the workspace from the tracker data in `seed/` (571 opportunities from 2024 to 2026). After that the seed is never used again, so nothing you enter is overwritten.

### With Docker

```bash
docker build -t bdos .
```

```bash
docker run -d --name bdos -p 8080:8080 -v bdos-data:/data --env-file .env bdos
```

Keep the `/data` volume. It holds everything.

## Configuration

All settings are environment variables. `.env.example` lists them.

| Variable | What it does |
| --- | --- |
| `BDOS_EDITOR_PASSWORD` | Required. Lets people add and change data. At least 10 characters. |
| `BDOS_VIEWER_PASSWORD` | Optional. View-only access. Must differ from the editor password. |
| `ANTHROPIC_API_KEY` | Optional. Turns on AI answers in Copilot. Without it, Copilot still answers how-to questions and questions about your numbers from its built-in guide. |
| `BDOS_COPILOT_MODEL` | Model for Copilot. Default `claude-opus-5-5`. |
| `BDOS_DATA_DIR` | Where data lives. Default `./data` (`/data` in Docker). |
| `BDOS_BACKUP_DAYS` | How many daily backups to keep. Default 30. |
| `PORT` | Default 8080. |
| `BDOS_TRUST_PROXY` | Set to `true` behind a reverse proxy so sign-in rate limiting sees real client addresses. |
| `BDOS_SECURE_COOKIES` | Cookies are marked Secure when `NODE_ENV=production`. Set `true` or `false` to override. |

Put it behind HTTPS (a reverse proxy such as Caddy or nginx, or your host's TLS) before giving people the address. The passwords and session cookie travel with every request.

Changing a password signs nobody out. To sign everyone out, delete `data/.session-secret` (or change `BDOS_SESSION_SECRET` if you set one) and restart.

## Backups and restoring

The data folder looks like this:

```
data/
  kv/              one file per collection (opportunities, proposals, team, …) and per attachment
  backups/         bdos-YYYY-MM-DD.json, the data as it stood before that day's first change
  audit.log        one line per change and sign-in: when, who, what
  .session-secret  signs session cookies
```

Editors can also download a full backup at any time from `/api/backup` while signed in, and the Data Management page still exports everything to Excel.

To restore a daily backup, stop the server, move the current `data/kv` folder aside, and run:

```bash
node scripts/restore-backup.js data/backups/bdos-2026-12-01.json
```

Then start the server again. Attachments are not in the daily backups. Back up the whole data folder (for example with your host's volume snapshots) if you need them.

## Without the server

`npm run build` also produces a plain static site in `dist/`. Opened from any static host, it works the way the original artifact did: each person's data stays in their own browser, with no sign-in and no sharing. That is fine for a demo and wrong for a team.

## Working on it

```bash
npm run dev
```

This starts Vite on port 5173. If `npm start` is also running, `/api` calls go to it, so you get the full server behaviour with live reload.

```
index.html         page shell
src/app/           the app, split by section (00-core.js … 22-boot.js)
src/lib/merge.js   how simultaneous saves are combined
src/vendor.js      loads the styles and libraries, then starts the app
src/styles/        styles
seed/              tracker data loaded into an empty workspace
server/            the BDOS server: storage, sign-in, Copilot
scripts/           build plugin and the restore script
tests/unit/        merge rules, server, Copilot, checks on the app source
tests/e2e/         browser tests against the real server and the static build
```

The files in `src/app/` are ordinary scripts that share one global scope, because the screens call functions by name from `onclick` attributes. A small Vite plugin joins them in file-name order. To add a section, add a numbered file. `npm test` checks that every function an `onclick` calls exists.

Escape anything people typed with `esc()` before putting it into HTML. With a shared server, one person's text is shown in everyone's browser. `tests/e2e/static.spec.js` fills every field with HTML and fails if any of it runs.

Before pushing:

```bash
npm run check
```

This runs the unit tests, the build, and the browser tests. The browser tests need Chromium from Playwright (`npx playwright install chromium`).

## Known limits

- The server holds all data in memory and writes one file per collection. That suits a team of tens of people and a few thousand records. It is not a database.
- Attachments are capped at 3 MB each, as in the original.
- Merging works per record and per field. If two people change the same field of the same record within a few seconds of each other, the later save wins.
- `npm audit` reports a high-severity advisory in `image-size`, a dependency of `pptxgenjs`. The browser build of `pptxgenjs` does not use it, so it never reaches the app.
- The spreadsheet reader is SheetJS 0.20.3 from the `@e965/xlsx` npm package, which republishes the official SheetJS releases. The `xlsx` package on npm stopped at 0.18.5, which has known flaws when reading crafted files.
