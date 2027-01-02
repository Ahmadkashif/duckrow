# Duckrow

Plans a child care center's day so that every room has enough adults, and plans it again when a teacher calls out. For directors of centers in Florida, Virginia and Iowa. (Folder name: ratioplan.)

![The day after a call-out](docs/screenshots/out-laptop.png)

## What it does

1. Add the rooms with the children you expect, or fill them in from a sign-in report. The report is read in the browser. Children's names are not sent.
2. Paste the staff list. Lines that can't be read, or hold words that aren't understood, are shown and left out. Staff times are rounded inward to full quarters of an hour.
3. See the day in quarters of an hour: children, staff, and the staff the state's rule asks for. A group larger than Virginia allows is shown as a problem. Breaks and covers are placed for you. Each number opens the rule and its official text.
4. Tap who is out. The rest of the day is planned again. If it can't be covered, it says which room, when, and who could stay late, come early or share a room.
5. Move anyone yourself. Your choice is kept when the rest is planned again.
6. Approve the plan with your name. A plan with a gap needs a reason. Each approved plan is kept.
7. Staff read their own day by link, without an account. The day prints on one page and downloads as spreadsheets.

It is a planning aid. The director stays responsible for the ratios.

## Run it

Node 24 or newer.

```sh
npm install
npm run build && npm start     # http://127.0.0.1:5215
npm run seed                   # optional: an account with a sample center, prints the password
```

Or `docker compose up --build`. "Open the sample center" on the home page needs no account.

Settings are in `.env.example`. All are optional on your own computer. Without `SMTP_URL`, emails are kept: `npm run outbox`. In production set `APP_URL` with https.

## Tests

```sh
npm test                               # engine and API tests
npx playwright install chromium        # once, or set PW_CHANNEL=chrome
npm run test:e2e                       # whole journeys at 360 px and 1280 px, with axe
npm run typecheck
```

## What we measured

`npm run study` makes up 300 center days with 4 to 8 rooms. The simple way keeps staff in their rooms and sends a floater round for lunches. Both use the same people.

| | Simple way | Duckrow |
|---|---|---|
| Usual days with a short room | 158 of 300 | 0 of 300 |
| Room changes on those days | 6,322 | 4,109 |
| Hours short after a call-out | 590 | 279 |
| Days still short after a call-out | 282 of 300 | 247 of 300 |

On those 247 days nobody was left to cover every room, even without breaks. Duckrow also missed 8 breaks on call-out days. The days are made up, with few people to spare. It has not been measured at a real center. The slowest plan took 388 ms on our machine.

On 400 small made-up days in Florida and Virginia, a search of every possible plan agreed with the planner about whether the day could be covered.

## How it is built

- `src/engine/`: the states' rules, the planner, the checks and the reading of lists. No framework, runs in the browser.
- `src/client/`: the screens. The rooms are drawn from the plan.
- `src/product/`: centers, days, approvals, the printed sheet. `src/server/` is the shared base: accounts, workspaces, plans, share links.
- One Node process and one SQLite file.

**When a state changes its rules:** edit `src/engine/rules.ts`, with the new link and date, and run `npm test`. Approved plans keep the day as it was planned.

`npm run backup` copies the database, files and secret into one folder, also while the app runs. To restore, stop the app and put them back in `DATA_DIR`. Keep the secret: staff links are worked out from it.

`npm run pictures` takes the pictures again from a running server.

More: `docs/PRODUCT.md`, `docs/MARKET.md`, `brand/BRAND.md`, `STATUS.md`, `DATA_LICENSES.md`.

## Licence

Copyright (c) 2026 Ahmad Kashif. AGPL-3.0, see `LICENSE`: if you host a changed version for others, you must share your changes. Fonts and packages by others keep their own licences, listed in `DATA_LICENSES.md`.
