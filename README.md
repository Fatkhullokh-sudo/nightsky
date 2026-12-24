# NightSky

> "We will make you a star."

A website for booking ads in Uzbekistan: billboards, buses, TV, radio and bloggers.

**Status: early test version.** Accounts and orders are real records in a database, payment is simulated and no ad platform is connected.

## Problem
- One campaign can involve many separate vendors
- Booking is often manual
- No single report across channels

## What the website does
- Listings for billboards, buses, TV, radio, Telegram and bloggers
- Orders with review, approval, simulated payment and proof
- Chat, a request board for small budgets, profiles and statistics

## Accounts
`live.html` has sign-up, login and shared orders on Supabase. See [backend setup](docs/backend-setup.md). Payment is simulated.

## Run it
`index.html` is the home page and `live.html` holds log in, sign up and the account pages. No installation needed.

Tests (Node 18+): `node --test`

## Market (founder's own estimates, not independently verified)
TAM $150M (Uzbekistan ad market), SAM $60M (digital, TV, DOOH), SOM $3M (5% of SAM).

## Roadmap
See [docs/roadmap.md](docs/roadmap.md).

## Founder
Fatkhullokh Xabibullaev
