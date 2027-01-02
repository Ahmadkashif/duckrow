# Status

Duckrow (folder p15-ratioplan), 2027-01-02. Port 5215, tests 5315.

## Acceptance criteria

The criteria are in `docs/PRODUCT.md`. "Journey" is `tests/e2e/journey.spec.ts`, run at 360 px and 1280 px.

| # | Criterion, in short | Proof |
|---|---|---|
| 1 | Staff needed matches the text of each state, with its source. A group over the limit is never covered | `tests/engine` rule tests and `group.test.ts` (one below, at and one above each limit, and each exception); `tests/api/group.test.ts`; journeys |
| 2 | A staff list and a sign-in report become a center, unread and doubtful lines are shown and left out | `tests/engine/read.test.ts` and `staff-words.test.ts`; journeys "set up a center" and "sign-in times" |
| 3 | Children, staff and staff needed for every quarter of an hour | `tests/engine`; journey |
| 4 | No room is left short when a plan without a shortage exists | `tests/engine`: 400 small days agree with a full search; `npm run study` |
| 5 | A day that can't be covered says where, when, how many, and what would fix it | `tests/engine/plan.test.ts`; journey |
| 6 | A call-out is planned in under 2 seconds, the past stays | `tests/engine/plan.test.ts`; slowest of 600 plans 388 ms |
| 7 | A named person approves, a short plan needs a reason | `tests/api/days.test.ts`; journey "a plan that is short" |
| 8 | A move made by hand is kept | `tests/engine/plan.test.ts` |
| 9 | A teacher's link shows only their day, ends, and can be switched off | `tests/api/share.test.ts`; journey |
| 10 | One printed page, PDF and spreadsheets, record of approved plans | `tests/api/days.test.ts`; journey |
| 11 | Centers can't see each other | `tests/api/isolation.test.ts` |
| 12 | A center in another state is told so and gets no ratios | The state is a required choice with a note beside it; `tests/api` |

## Checks

Run on 2026-12-31, or on the date given, from a clean copy without `node_modules`, except Lighthouse.

- `npm test`: 35 engine tests and 63 API tests pass (January 2, 2027).
- `npm run test:e2e`: 16 of 16 pass on January 2, 2027 (8 journeys at two sizes, axe WCAG 2.1 AA, no page wider than the screen).
- `npm run typecheck` and `npm run build` pass. `npm ci` reports 0 known vulnerabilities.
- `docker compose up`: builds, becomes healthy, opens the home page and the sample, and makes a PDF.
- Lighthouse on the production build, for home, pricing and method: 99 or 100 for performance on a phone, 100 on a laptop, and 100 for accessibility on both.
- Home page weight: about 262 KB before pictures, 395 KB with those a phone loads.
- Walked as a new Virginia director on a phone, from sign-up to a call-out, with no browser errors. It found three faults, all fixed. Hours typed as "7:00-3:30" before a room starting with A or P were misread. Lines that could not be read were lost once the others were added. The state was preset to Florida, and must now be chosen.

## Known limits

- Group size is checked in Virginia only. Florida's statute gives no limit that we found. Iowa's rule gives no number: the state assigns it for each center, and Duckrow says that it does not check it.
- Duckrow can't know when a group is outdoors, at a meal, on a trip or in a special activity. The director says so for each day, in the room.
- Not used at a real center yet, and nobody from a licensing office has checked our reading of the rules.
- Three states. Mixed "balanced" groups in Virginia, field trips, water, transport, evening and overnight care are not planned.
- Monday to Friday only, up to 60 days ahead, in steps of 15 minutes.
- When a day can't be covered, the planner may drop a break. It says whose, and approval then needs a reason. It does not know the labor law on breaks.
- It plans from the children you expect. It does not count who is really there.
- Staff messages go out from the director's own phone or mail program.
- Real email sending (SMTP) and Stripe payments are written but were not tried against the real services, because we have no keys.
- One server with one SQLite file. It does not spread over several servers. English only.

## The owner must supply

- A domain (duckrow.com and duckrow.app are held by others), and hosting with https and a disk that is backed up.
- A trademark check on the name "Duckrow".
- Someone who knows licensing in Florida, Virginia and Iowa to check `src/engine/rules.ts`, and to read it again when a state changes its rules.
- An SMTP account (`SMTP_URL`, `MAIL_FROM`) and an address for the contact page (`CONTACT_EMAIL`).
- Stripe keys and two prices, to take money. Until then the trial has no end.
- A lawyer's review of `privacy` and `terms` in `src/app/(site)/` (both are drafts and lack the company's name and address).
