# PDP Audit Lab

A fast, in-browser **product-detail-page (PDP) conversion audit** for DTC and marketplace marketers. Paste a page's HTML and get a weighted score, category breakdown, a ranked fix list (score gain × impact ÷ effort) and an editable, clearly-labelled illustrative upside estimate. Nothing leaves your browser.

**Live demo:** https://yashsarkar1806-creator.github.io/pdp-audit-lab/?demo=medium

## Why it exists
Most PDP audits are subjective opinion decks. This turns the usual CRO checklist into 26 explicit, testable checks so a marketer can say *what* is missing, *how much* it matters and *what to fix first*.

## What it checks (26 checks, 8 categories)
Value proposition (H1, title, benefit bullets) · Price clarity (visible price, MRP anchor, payment options incl. UPI/COD/EMI/Afterpay) · Call to action (action wording, sticky/repeated CTA) · Trust & proof (ratings, returns, shipping, security) · Media (image count, alt text, video) · Search & sharing (Product JSON-LD, aggregateRating, meta description, Open Graph, canonical) · Speed & mobile (viewport, image dimensions, lazy-load, render-blocking scripts) · Content depth (FAQ, copy length, specs).

## How scoring works
Each check has a weight and returns 0-1 (pass ≥ 0.9, partial, fail). Score = weighted average × 100. Fix priority = (weight × shortfall ÷ total) × impact ÷ effort, so cheap, high-impact fixes rise to the top. Edit weights in `core.js`.

## Upside estimate: read this
The revenue figure assumes each audit point is worth a fixed relative conversion lift (default 0.6%, capped at 35%). Those defaults are **illustrative assumptions I chose, not measured results**. Replace them with your own and validate with an A/B test.

## Limitations
- Static HTML only: it cannot see content rendered by JavaScript after load, real page speed or visual design.
- Checks are heuristics (keyword and markup based), not a replacement for user research.
- Fetching a live URL is not built in because browsers block cross-origin requests; paste the source instead.

## Data
All sample pages are **synthetic**, for a fictional brand (Chaiwala Co). No real company data is used.

## Run it
```
open index.html            # or serve the folder
node --test test/core.test.js   # 17 tests, Node 18+
```

## Files
`core.js` (parser, checks, scoring, upside, Markdown export) · `samples.js` · `app.js` / `index.html` / `style.css` (UI) · `test/core.test.js`

## Licence
MIT
