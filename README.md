# BDOS

The Board Consulting's Business Development Excellence Operating System. It tracks the proposal pipeline, the proposal library, the BD team, targets and forecasts, contacts and initiatives, and it builds QBRs, half-year reviews, operating plans and one-page snapshots that export to PDF and PowerPoint.

This repository started from the BDOS artifact. The screens and the numbers they show are the same. What changed is everything around them, so a team can rely on it day to day:

- Data is shared through a server (on Vercel, with Neon Postgres) instead of living in each person's browser.
- Everyone signs in with their own work email. Owners decide who is an Owner, Editor or Viewer from the Team Access page, and the server enforces it.
- When two people save at the same time, their changes are merged record by record instead of one overwriting the other. Each browser picks up the team's changes every 15 seconds.
- A copy of all data is taken before the first change of each day (30 days are kept), and an audit log records every change and sign-in.
- Copilot's AI answers go through the server. The Anthropic API key never reaches a browser.
- All libraries are bundled, so nothing loads from a CDN.

Added since the artifact:

- BD Initiatives have a plan, steps and key milestones (each with dates and a responsible person), a log of dated notes, and export as a report (PDF) or to Excel.
- Historical Business has a Compare years button: year against year by sector or by client, with sent, won and hit rate, and an Excel export.
- Historical Business shows each year (including the current year to date) by month and sector: a grid of proposals per sector per month (number, value sent or value won), where any cell, month or sector lists its proposals, and a proposal list with month, sector and status filters, grouping by month or sector, and an Excel export.
- Proposals to Prepare & Submit can be shared via Outlook, one proposal or the whole list. Team members have an email address in BD Calibers for this.
- BD Updates Meeting (right under Executive Center): each meeting starts with the top-potential open proposals on the agenda. For each one the team writes discussion notes and next steps (who, by when, done). Open steps carry over to the next meeting, last meeting's notes sit beside this meeting's, and any meeting can be compared with an earlier one. Meetings export as a report (PDF), to Excel, or go out via Outlook.
- Performance & Analytics exports as a report (PDF) or to Excel (the numbers behind every chart).
- A refresh button at the top fetches the team's latest changes straight away.
- Works on phones: the menu slides out from the ☰ button, and pages, tables and windows fit the screen.
- Light or dark view, from the sun/moon button at the top (remembered per person).
- Executive Center: the summary banner collapses, and the Company Target is hidden for everyone until it is switched back on in Settings.
- BD Updates Meeting: proposals can be sorted by latest added, fee, likelihood, month, client or owner, with a second sort, and filtered by department, owner, sector and potential at the same time.
- 2026 comes straight from Proposal_Tracking.xlsx (1 December 2026). A workspace set up before that is brought in line automatically, once, the first time an editor or owner opens BDOS (updated statuses and fees, new proposals added, nothing removed, notes and links kept). For later versions of the Excel, use Data Management, Update from the proposal tracker, which shows a preview of every change before applying it.
- BDOS installs as an app with its own icon: on iPhone, open it in Safari, tap Share, then Add to Home Screen; on a computer, use the install icon in Chrome or Edge's address bar (Safari on Mac: File, then Add to Dock). The icon is drawn by `scripts/icons/make-icons.mjs`.

## Deploying on Vercel with Neon

You do this once, in the Vercel dashboard.

If you already have a Vercel project (for example `bdos-tbc`) that was created by uploading the original artifact, it is not connected to this repository, so pushes here never reach it. Connect it: open the project, Settings, Git, Connect Git Repository, choose `salmagmorgan/BDOS`, branch `main`. Then do steps 2 to 6 below. Under Settings, Build and Deployment, the Framework Preset should read Vite (this repository's `vercel.json` sets the rest).

1. In Vercel, choose Add New, then Project, and import the `salmagmorgan/BDOS` repository from GitHub. If it isn't listed, let Vercel's GitHub app see the repository (Vercel shows a link to adjust its GitHub permissions). Vercel reads `vercel.json`, so leave the build settings as they are.
2. Before the first deploy, open Environment Variables and add `BDOS_SETUP_PASSWORD` (at least 10 characters; give it only to the owners). Add `ANTHROPIC_API_KEY` if you want AI answers in Copilot. Then deploy. The first deploy will show "BDOS is not configured yet" until the database is connected. That is expected.
3. Open the project's Storage tab, choose Create Database, pick Neon (Serverless Postgres), and connect it to the project. For environments, tick Production only. Vercel then sets `DATABASE_URL` for you.
4. Redeploy (Deployments, the latest one, Redeploy) so the function picks up `DATABASE_URL`.
5. Open the site. Mostafa or Youssef enters their work email and any password; BDOS sees they are an owner and asks for the setup password, their name and their own new password. The first sign-in sets up the workspace from the tracker data in `seed/` (589 proposals from 2024 to 2026, with 2026 as in the tracker of 1 December 2026). After that the seed is never used again, so nothing anyone enters is overwritten.
6. The owner opens Administration, then Team Access, and adds everyone else.

The tables are created automatically on first use. There is nothing to run against the database.

Every push to `main` deploys again. Pull requests get preview deployments. Because the database is connected to Production only, previews show "not configured" for data. If you want previews to work, connect the database to Preview too and turn on Neon's branching for previews in the Neon integration settings, so each preview gets its own copy and can't change real data.

Vercel's Hobby plan is for personal, non-commercial use. A company workspace belongs on the Pro plan.

## Who can do what

There are three kinds of access:

| Access | Can do |
| --- | --- |
| Owner | Everything, plus the Team Access page and backups |
| Editor | Add and change data |
| Viewer | Look, search, filter and export, but change nothing |

Owners manage access in Administration, then Team Access (the page only shows for owners). To add someone, enter their name, work email and access, then send them the invite link it shows, by copying it or with Send via Outlook. The link works once, for 7 days; they choose their own password with it. From the same page an owner can change someone's access (it applies at once), send a new link when someone forgets their password (the old password stops working), or remove access (they are signed out straight away).

Mostafa Serag and Youssef Ottuzbir are owners by default (`BDOS_OWNER_EMAILS`). Listed owners can't be removed or demoted from the app, so nobody can lock the team out. Only `@theboardconsulting.com` addresses can be invited (`BDOS_ALLOWED_EMAIL_DOMAINS`).

Everyone can change their own password by clicking their name at the top right.

## Configuration

All settings are environment variables. `.env.example` lists them.

| Variable | What it does |
| --- | --- |
| `BDOS_SETUP_PASSWORD` | Required, at least 10 characters. Owners use it once, the first time they sign in, to prove who they are. (`BDOS_EDITOR_PASSWORD`, its old name, still works.) |
| `BDOS_OWNER_EMAILS` | Owners, separated by commas. Default `m.serag@theboardconsulting.com,y.otuzbir@theboardconsulting.com`. |
| `BDOS_ALLOWED_EMAIL_DOMAINS` | Which addresses owners can invite. Default `theboardconsulting.com`. Set it empty to allow any. |
| `DATABASE_URL` | Postgres connection string. Set by Vercel's Neon integration. `POSTGRES_URL` also works. Without it, the Node server keeps data in files instead. |
| `ANTHROPIC_API_KEY` | Optional. Turns on AI answers in Copilot. Without it, Copilot still answers how-to questions and questions about your numbers from its built-in guide. |
| `BDOS_COPILOT_MODEL` | Model for Copilot. Default `claude-opus-5-5`. |
| `BDOS_BACKUP_DAYS` | How many daily backups to keep. Default 30. |
| `BDOS_SESSION_SECRET` | Optional, at least 32 characters. Signs session cookies. When unset, a random one is created once and kept in the database (or data folder). |
| `BDOS_DATA_DIR` | File store only. Default `./data` (`/data` in Docker). |
| `PORT`, `BDOS_TRUST_PROXY`, `BDOS_SECURE_COOKIES` | Node server only. See `.env.example`. |

To sign everyone out at once, set `BDOS_SESSION_SECRET` to a new random value (or change it) and redeploy.

## Backups and restoring

Signed-in owners can download:

- everything as it is now, from `/api/backup`
- any daily copy, from `/api/backup?day=2026-12-01` (the list of days is at `/api/backups`)

The Data Management page still exports everything to Excel too. Neon also keeps its own history of the database, which you can restore from in the Neon console within your plan's restore window.

Attachments are not in the daily copies. They are in the database (and in Neon's own history), just not in the JSON downloads.

To restore a JSON backup, point `DATABASE_URL` at an empty database (a new Neon branch is easiest), then run:

```bash
DATABASE_URL="postgres://…" node scripts/restore-backup.js bdos-2026-12-01.json
```

When it's done, switch the Vercel project's `DATABASE_URL` to that branch, or copy the data across in the Neon console.

## Running it on your own machine

You need Node.js 22.9 or newer.

```bash
npm ci
```

```bash
npm run build
```

```bash
cp .env.example .env
```

Set at least `BDOS_SETUP_PASSWORD` in `.env`, then:

```bash
npm start
```

Open http://localhost:8080. With `DATABASE_URL` in `.env`, it uses that Postgres database. Without it, data goes into files under `data/`:

```
data/
  kv/              one file per collection (opportunities, proposals, team, …) and per attachment
  backups/         bdos-YYYY-MM-DD.json, the data as it stood before that day's first change
  audit.log        one line per change and sign-in
  .session-secret  signs session cookies
```

A Dockerfile is included for hosts that run containers. Mount a volume at `/data` if you use the file store.

## Without any server

`npm run build` also produces a plain static site in `dist/`. Opened from any static host, it works the way the original artifact did: each person's data stays in their own browser, with no sign-in and no sharing. That is fine for a demo and wrong for a team.

## Working on it

```bash
npm run dev
```

This starts Vite on port 5173. If `npm start` is also running, `/api` calls go to it, so you get the full server behaviour with live reload.

```
index.html           page shell
src/app/             the app, split by section (00-core.js … 22-boot.js)
src/lib/merge.js     how simultaneous saves are combined
src/vendor.js        loads the styles and libraries, then starts the app
src/styles/          styles
seed/                tracker data loaded into an empty workspace
api/index.js         the Vercel Function (all /api/* requests)
server/api.js        the API itself, shared by Vercel and the Node server
server/store/        storage: postgres.js (Neon) and file.js
server/app.js        the Node server (npm start, Docker)
scripts/             build plugin and the restore script
tests/unit/          merge rules, API on both stores, the Vercel adapter, Copilot, app source checks
tests/e2e/           browser tests on the Node server, on the Vercel function with Postgres, and as a static site
```

The files in `src/app/` are ordinary scripts that share one global scope, because the screens call functions by name from `onclick` attributes. A small Vite plugin joins them in file-name order. To add a section, add a numbered file. `npm test` checks that every function an `onclick` calls exists.

Escape anything people typed with `esc()` before putting it into HTML. With a shared server, one person's text is shown in everyone's browser. `tests/e2e/static.spec.js` fills every field with HTML and fails if any of it runs.

The Postgres tests use PGlite, a real Postgres that runs inside Node, so they need no database server. Before pushing:

```bash
npm run check
```

This runs the unit tests, the build, and the browser tests. The browser tests need Chromium from Playwright (`npx playwright install chromium`).

## Sharing via Outlook

The Share via Outlook buttons (on proposals in preparation, the whole preparation list, initiatives, and invite links) open a dialog with To, Cc, subject and message filled in. You can edit them, then choose Outlook on the web or the Outlook app; Outlook opens with the email ready and you press Send there. BDOS never sends email itself. Addresses come from each person's Work email in BD Calibers, so add those once. Very long messages are shortened to fit an email link; Copy text gives the full version.

## Clicking through the numbers

Most numbers in BDOS open the proposals behind them: the summary and cards on the Executive Center, the bars, slices, heat-map cells and country and department rows in Performance & Analytics, the cards, sector rows and compare rows in Historical Business, the counts on each BD Caliber, and the quarters in the Forecast. The list that opens shows sent, won, lost, pending and hit rate for just those proposals, sorts by value, date, client or stage, and exports to Excel. Clicking a proposal opens its details with a link back to the list.

In a proposal's details, the client name lists every proposal for that client, the owner lists everything they own, the sector and department tags list that year's proposals in them, and "Discussed in BD meetings" links to each meeting that had it on the agenda. On a meeting, the client and owner of each item work the same way.

## Proposal Pipeline, Proposal Library and Historical Business

The Proposal Pipeline and the Proposal Library each open with cards for Total, Consulting, Pulse and Cross-Practice, showing the number of proposals and their value, and how many were commissioned and for how much. Click a card to show that department only. Under the cards, commissioned value is compared between Consulting and Pulse, with Cross-Practice deals shared out by the amounts entered on each deal. The status chips (All statuses, Submitted, Commissioned, Lost) filter by status, with counts.

The library opens on the year being viewed; its year filter also offers earlier years and All years. For a single year, "By month and sector" shows the same month-by-sector grid as Historical Business. Historical Business covers past years only, so the current year lives in the pipeline and the library. Compare years can still set the current year to date against a past year.

## Retainer clients

Press Add Retainer, next to New Proposal on the Executive Center and the Proposal Pipeline (or choose Retainer client at the top of the New Proposal form). A retainer has a start month, an end month and a total contract value. The total is split equally across the months, both ends included, and each month counts toward the year it falls in, so a 12-month retainer from July 2026 counts half in 2026 and half in 2027. A new retainer starts as Commissioned; change the status if it is still being pitched.

If the amounts change during the contract, tick "Adjust the amount month by month" and type the amount for any month. The total contract value then becomes the sum of the months. "Split equally again" spreads the current total evenly, and unticking the box goes back to an equal split of the total. From a retainer's details, Adjust months opens the same form.

Retainers count in the hit rate, the totals and every chart, once, in their start year. The Proposals vs. Retainers panel on the Executive Center, in Performance & Analytics and in Historical Business compares the two: sent, value sent, won, won value, hit rate and the revenue counting in the year. The pipeline filter can show proposals only or retainers only, and retainers carry a "retainer" tag showing the months and the monthly amount.

## Page links and the Back button

Each page has its own address, such as `#/pipeline`, `#/meetings/<id>`, `#/historical/2025` or `#/historical/compare`. The browser's Back and Forward buttons move between pages, a reload keeps you on the same page, and the link button at the top right copies the address of the page you're on, so you can send a colleague straight to a meeting or a year.

## Known limits

- Attachments are capped at 3 MB each, as in the original. Vercel limits a request to 4.5 MB, and a 3 MB file is about 4.2 MB once encoded, so the cap must not go higher on Vercel.
- Each open browser checks for changes every 15 seconds. With 20 people working all day that is roughly 20,000 small function calls a day, well within Vercel Pro's included usage.
- Merging works per record and per field. If two people change the same field of the same record within a few seconds of each other, the later save wins.
- `npm audit` reports a high-severity advisory in `image-size`, a dependency of `pptxgenjs`. The browser build of `pptxgenjs` does not use it, so it never reaches the app.
- The spreadsheet reader is SheetJS 0.20.3 from the `@e965/xlsx` npm package, which republishes the official SheetJS releases. The `xlsx` package on npm stopped at 0.18.5, which has known flaws when reading crafted files.
