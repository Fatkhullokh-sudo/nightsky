# NightSky

> "We will make you a star."

A concept for one platform to plan and measure ads across digital channels, TV, radio and digital billboards, starting in Uzbekistan.

**Status: early prototype.** It runs entirely in the browser. It buys no ads, connects to no ad platform and uses made-up data.

## Problem
- One campaign can involve many separate vendors
- Booking is often manual
- No single report across channels

## What works today
| Module | What it does |
|---|---|
| Campaign planner | Splits a budget across channels and shows the 5% + 5% fee model |
| StarScore v0 | Rule-based checklist for headline length, contrast and call to action (not AI yet) |
| Billboard lift | Compares an exposed group with a control group and checks statistical significance |
| Saved campaigns | Keeps plans in your browser |
| Billboard marketplace | Quotes a booking from invented example listings |
| Orders | Simulates requested, accepted, live and completed, or cancelled |

![NightSky prototype](docs/screenshot.png)

## Two-sided app demo
Open `app.html`. An advertiser writes an ad, an automatic keyword check flags risks under the Advertising Law, a partner approves or asks for changes, and a report totals paid orders. Switch roles at the top. The check is a first filter, not legal advice.

See the [product plan](docs/product-plan.md).

## Accounts version
`live.html` has sign-up, login and shared orders on Supabase. See [backend setup](docs/backend-setup.md). Payment is simulated.

## Run it
`index.html` is the website, `live.html` is the signed-in area and `tools.html` has the planning calculators. No installation needed.

Tests (Node 18+): `node --test`

## Market (founder's own estimates, not independently verified)
TAM $150M (Uzbekistan ad market), SAM $60M (digital, TV, DOOH), SOM $3M (5% of SAM).

## Roadmap
See [docs/roadmap.md](docs/roadmap.md).

## Founder
Fatkhullokh Xabibullaev
