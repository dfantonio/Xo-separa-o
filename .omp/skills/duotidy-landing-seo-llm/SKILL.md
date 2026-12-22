---
name: duotidy-landing-seo-llm
description: SEO, organic traffic and LLM discoverability for the DuoTidy Astro landing page (www.duotidy.com). Use when building or auditing landing pages, metadata, sitemap, robots, structured data, llms.txt, or performance budgets.
---

# DuoTidy landing — SEO + LLM

## Shape
- Astro SSG. `en` at root, `pt-BR` at `/pt/`. Real HTML, readable with JS disabled.
- Landing on `www.duotidy.com` (indexed); app on `app.duotidy.com` with `noindex`; staging/subdomain has `noindex` + `robots.txt` block until domain is live.

## Pages
Home, how it works, features, FAQ, free/future plans, privacy, terms, guides/content. Each: unique title + description, canonical, `hreflang` (en/pt-BR/x-default), Open Graph + Twitter card, OG image.

## Technical SEO
- `sitemap.xml`, `robots.txt`, semantic HTML, heading hierarchy, descriptive links.
- JSON-LD: `SoftwareApplication`, `FAQPage`, `Organization`.
- Search Console + Bing after final domain; submit sitemap.

## LLM-ready
- `llms.txt` (and `llms-full.txt` if useful): product facts, URLs, features, plans.
- Clean Q&A content accessible without consent wall.
- `robots.txt` explicitly states whether AI crawlers are allowed.

## Performance budget
- LCP < 2.5 s, CLS < 0.1, INP < 200 ms on mobile.
- Optimized images, minimal JS, no blocking fonts.

## Done check
- Lighthouse/SEO/a11y green; no text missing in either locale (`i18n:check`); content renders without JS.
- Reference: `PLAN.md` §3.5 and §4.
