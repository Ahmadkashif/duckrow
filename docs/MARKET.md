# Market

All pages were seen on 2026-12-31. "Search result" means that we read a search summary and did not open the page.

## Who buys, and how many
Directors and owners of licensed child care centers with 4 to 8 rooms. The first version covers three states.

- Florida: 6,682 licensed centers in 2023 (search result, [First Five Years Fund, 2024](https://ffyf.org/wp-content/uploads/2024/07/2024-Florida-State-Fact-Sheet.pdf)).
- Iowa: 1,516 licensed centers in 2024 (search result, [First Five Years Fund, 2025](https://www.ffyf.org/wp-content/uploads/2025/09/2025-Iowa-State-Fact-Sheet.pdf)).
- Virginia: **not confirmed**. We found no recent count of all licensed centers.
- United States: 92,613 licensed centers in 2024 in the 40 states with data, and about 1% fewer in 2025 ([Child Care Aware](https://info.childcareaware.org/price-and-supply-2025)).
- How many of them have 4 to 8 rooms, and how often a room falls short: **not confirmed**.

## What they use and pay now
| Product | Ratios and staff planning | Price |
|---|---|---|
| [MyKidReports](https://mykidreports.com/staff-scheduling-software) | Staff scheduling with live ratios. Its page also describes planning lunch cover so that a room does not dip below ratio. | Free up to 5 children, then $0.99 for each enrolled child a month |
| [brightwheel](https://mybrightwheel.com) | Ratio settings for each room, a live view and alerts from attendance. Staff scheduling. | Not public |
| Procare | Ratio alerts from sign-in and clock-in (search result) | Not public |
| PebbleDesk | Child care scheduling that knows ratios (search result, the page did not answer) | $29, or $49 plus $1.50 for each child, a month (search result) |
| Workforce.com | Scheduling from demand, automatic breaks | Not public |

The free way is a whiteboard, a spreadsheet and text messages. That is the real rival.

**Read this plainly.** Live ratio alerts are already sold, and MyKidReports describes planning lunch cover too. We could not use these products, so we compare with what their pages say. A center with 60 children would pay MyKidReports about $59 a month, and gets much more than scheduling for it.

## Where we can be better
For a director who keeps their current child care software and plans lunches and covers by hand: the whole day is planned for them in quarters of an hour, and again after a call-out. Each number opens the state's own text. When the day can't be covered, it says who could stay late or come early. A director can try it at once, without a sales call and without giving any child's name.

## What we measured
300 made-up center days with 4 to 8 rooms (`npm run study`). The simple way keeps staff in their rooms and sends a floater round for lunches. Both ways use the same people.

| | Simple way | Duckrow |
|---|---|---|
| Usual days with a short room | 158 of 300 | 0 of 300 |
| Room changes on those days | 6,322 | 4,109 |
| Hours short after a call-out | 590 | 279 |
| Days still short after a call-out | 282 of 300 | 247 of 300 |

On those 247 days nobody was left to cover every room, even without breaks. Duckrow can't add a person. It also missed 8 breaks on call-out days. The days are made up and have few people to spare, so a real center will see other numbers. A good director also plans better than our simple way.

## Price
**All shares and costs here are our estimates.** We assume that 3,500 centers in the three states fit and can be reached in time.

| Monthly price | Share who would pay | Centers | Income a month | Left after cost to serve |
|---|---|---|---|---|
| $19 | 10% | 350 | $6,650 | $5,775 |
| $29 | 8% | 280 | $8,120 | $7,420 |
| **$49** | 6% | 210 | $10,290 | $9,765 |
| $79 | 3% | 105 | $8,295 | $8,033 |
| $129 | 1% | 35 | $4,515 | $4,428 |

![Estimated demand](demand.svg)

**Cost to serve one center: about $2.50 a month.** Card fees are about $1.72 at $49. Hosting is about $0.50 and email about $0.25. Texts go out from the director's own phone.

**Supply.** With about $50 a month of fixed cost (server, domain, email), two centers at $49 cover it. The larger cost is time: each new state means reading its rules in full, and each state must be read again when its rules change.

**Chosen price:** Center $49 a month, up to 14 rooms and 50 staff. Small center $29 a month, up to 4 rooms and 15 staff. The trial lasts 14 days. One price for a center, because a price for each child asks for a count that we don't otherwise need.

## The first 100 customers
Where: the public lists of licensed centers in Florida, Virginia and Iowa, state child care associations, local early learning coalitions, and director groups on Facebook where the rules allow offers. Start with centers of 4 to 8 rooms in one county, and visit where possible. Aim for 20 conversations before spending on advertising.

First message, for the owner to send (nobody has been contacted):

> Hi [name], when a teacher calls out at 6:40, how do you work out who covers lunch in each room? I've made a tool that plans the whole day against Florida's ratios. You tap who is out, and it shows who moves where and which room would be short.
>
> Would you try it on tomorrow's staff list and tell me what it gets wrong? It takes about 15 minutes. It never asks for children's names. There's a made-up center here if you'd like to look first: [link]

## What the owner must supply
- A domain. duckrow.com and duckrow.app answered a name lookup on 2026-12-31, so others hold them. duckrow.co did not answer, which does not prove that it is free.
- A trademark check on "Duckrow". Two web searches found no product with this name.
- Hosting with https and a disk that is backed up.
- An email sending account and an address for the contact page.
- A Stripe account and two prices, to take money.
- A lawyer's review of the privacy page and the terms, and someone who knows licensing in each state to check our reading of the rules.
