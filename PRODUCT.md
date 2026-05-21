# PRODUCT.md — Offre-LinkedIn

## Register

`product` — this is a triage tool used daily, not a marketing surface. Design serves the workflow, not the brand.

## Users

Single user: **Khaled Ebdelli**, Lead Full Stack JS engineer (10+ years), based in France, currently searching for freelance missions.

Daily context:
- Receives 30+ LinkedIn email alerts per week, plus Free-Work newsletters and direct recruiter emails, almost all in French
- Currently triages everything inside Gmail itself, which means useful offers get buried under newsletter / network noise within 24 hours
- Wants a personal cockpit where each opportunity is one row, status is one click, and the noise is filtered out — *not* another inbox

## Product purpose

Centralize freelance opportunities from a single Gmail account, normalize them into rows (company, title, TJM, contract, location, status), and surface a clean triage queue.

Core workflow: **Sync Gmail → glance at the dashboard → filter by status / source / contract → mark as interested / applied / declined → keep a note → done**.

The tool replaces:
- Manual Gmail labelling for job leads
- The mental TODO of "I should follow up on the message Molka sent 3 weeks ago"
- The spreadsheet some freelances keep about who they've already pitched

It explicitly does *not* replace:
- LinkedIn itself (no DMs, no profile management here)
- The actual application / negotiation conversation (those happen in Gmail / LinkedIn)
- A CRM (no pipeline forecasting, no revenue analytics)

## Tone & voice

French-first interface. Pragmatic, terse, dev-tool register — labels like "Postulé", "Décliné", "TJM", "Reçu il y a 3 jours". Zero marketing copy, no exclamation marks, no emojis-as-decoration, no "Welcome back!" greetings. Empty states inform, they don't cheer.

The tone is a senior dev's personal CLI rebuilt with a UI: efficient, opinionated, no apology.

## Anti-references

Designs to actively *not* look like:

- **LinkedIn itself** — overloaded blue UI, infinite scroll, mixed-priority feed
- **Generic SaaS dashboards** — purple→blue gradients, hero-metric tiles, card-in-card layouts, "Welcome back, Khaled!" headers
- **Notion-style overload** — too many panes, too many configurable views, decision fatigue
- **Slack / Linear marketing pages** — this is not a brand surface, no need for editorial polish

Aesthetic family to avoid (would-be guesses):
- "Freelance tracker for devs → dark with green accent" (Linear clone)
- "Job triage tool → blue and white SaaS clean" (LinkedIn lookalike)

## Strategic principles

1. **Glance over click.** The dashboard must answer "anything new and freelance today?" in under 2 seconds without scrolling.
2. **Status mutation is one click.** The pill / button to mark `interested` / `applied` must be present on every row that matters — no detail-page detour required for the most common action. (Today: detail page only — a known regression to fix.)
3. **No state, no loading shimmer for empty.** The empty state shows the next concrete action ("Lance une sync") — never a fake spinner.
4. **Filters are queries, not preferences.** Filters reload the URL, they're shareable / bookmarkable, never stored as preferences.
5. **Local-only, never auth UI.** No login, no multi-tenant code, no abstractions for a "team" that doesn't exist. The day this needs auth is the day this is no longer the same product.

## Surfaces in scope

- `/` — Dashboard (KPIs by status, last 10 offers, Sync button)
- `/offers` — Filterable list (status, source, contract, full-text)
- `/offers/[id]` — Detail view (raw email subject + snippet, status mutations, notes)
- `/setup` — Gmail OAuth connection + setup instructions

Out of scope for now: contacts page, pipeline view, calendar integration, mobile-first responsive (desktop is the daily driver).
