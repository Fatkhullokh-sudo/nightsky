# Phase 3.3 — unified futuristic frontend

Status: **draft for visual and regression review**. This branch is stacked on PR #12, which is itself stacked on PR #11. Nothing is merged or deployed. No database, backend, API, authentication, or campaign behavior has been changed.

## Design decisions applied

- Futuristic product language: indigo-to-cyan accents, restrained glow, subtle grid texture, dark chrome, and a clearer visual hierarchy.
- Dense operational layouts remain dense; tables, filters, KPIs, and existing controls are retained.
- Both light and dark modes use the existing `js/theme.js` preference. The app frame remains dark while the workspace surfaces adapt to the selected theme.
- Existing Inter font assets, icons, page markup, JavaScript modules, routes, form IDs, and data hooks are retained.
- One shared stylesheet, `css/experience.css`, is loaded after each page's existing styles so the new presentation stays consistent and can be reverted independently.
- Asset query versions are normalized to `v=22` across the HTML entry points to satisfy the site's single-version check and refresh cached assets.

## Pages covered

- Public landing page: `index.html`
- Campaign simulator: `campaigns.html`
- Account, dashboard and analytics: `live.html`
- Placement marketplace: `market.html`
- Placement map: `map.html`
- Creative studio: `studio.html`
- Help and policy pages: `info.html`
- Not-found and redirect pages: `404.html`, `go.html`

## Preservation rules

This is a presentation-only layer. It does not add mock integrations, pretend that ad platforms are connected, create new AI providers, alter campaign execution, change approval or payment rules, or modify Supabase. Existing practice-mode labels and simulated-data disclosures remain in place.

## Validation required

Run the existing CI workflow before considering this phase reviewable:
- Node unit tests, JavaScript syntax and site-file checks
- Deno type check for the existing Edge Function
- Local PostgreSQL database rules (throwaway CI service only)
- Playwright browser flows, layout and keyboard tests
- axe accessibility checks
- Lighthouse and layout baseline reports
- Dependency audit and Gitleaks secret scan

The GitHub Actions results and a human visual review at desktop, tablet and phone widths are required. A stylesheet-only pass can still expose page-specific contrast, overflow, or specificity regressions; do not merge this PR until those are checked.
