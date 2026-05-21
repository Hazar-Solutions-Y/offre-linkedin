# Offre-LinkedIn

Personal MVP to centralise freelance opportunities scattered across LinkedIn email
alerts, Free-Work, and direct recruiter messages — all from a single Gmail account.

## Stack

- Next.js 16 (app router) + TypeScript + Tailwind v4
- Prisma 6 + SQLite (local file `prisma/dev.db`)
- `googleapis` for Gmail readonly access
- No hosting, no auth UI — runs locally only

## Quick start

```bash
npm install
cp .env.example .env
# Fill GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET (see "Google OAuth setup" below)
npm run db:push      # create SQLite DB from schema
npm run dev          # http://localhost:3000
```

## Google OAuth setup

The app needs `gmail.readonly` scope. One-time setup in Google Cloud:

1. **Create / select a project** at https://console.cloud.google.com/
2. **Enable Gmail API** under *APIs & Services → Library*
3. **OAuth consent screen** (External, "Testing" status is enough):
   - Add your own Gmail address as a test user
   - Add scope `https://www.googleapis.com/auth/gmail.readonly`
4. **Create OAuth 2.0 credentials** of type *Web application*:
   - Authorized redirect URI: `http://localhost:3000/api/auth/google/callback`
5. Copy the Client ID and Secret into `.env`:
   ```
   GOOGLE_CLIENT_ID=...
   GOOGLE_CLIENT_SECRET=...
   GOOGLE_REDIRECT_URI=http://localhost:3000/api/auth/google/callback
   ```
6. Restart the dev server, go to `/setup`, click **Connecter Google**, authorize.
   The refresh token is stored locally in `.gmail-token.json` (gitignored).

## Usage

- **`/`** Dashboard with counts by status + last 10 offers + Sync button
- **`/offers`** Filterable list (status, source, contract, full-text)
- **`/offers/[id]`** Detail view with status mutations + notes textarea
- **`/setup`** Gmail connection state + reconnect

Click **Sync Gmail** on the dashboard to pull the last 30 days of relevant emails
(LinkedIn job alerts, Free-Work, recruiter direct emails). Deduplication is by
`gmail_message_id`, so repeated syncs are cheap.

## Source signals & filters

Ingestion includes:

- `jobalerts-noreply@linkedin.com` — LinkedIn saved-search alerts
- `jobs-listings@linkedin.com` — LinkedIn job postings
- `messages-noreply@linkedin.com` — LinkedIn recruiter / DM notifications
- `contact@free-work.com` — Free-Work mission newsletters
- Direct emails with `mission`, `freelance`, `opportunité`, `TJM` in the subject

Filtered out (noise):
- LinkedIn newsletters, post engagement alerts, plain connection invitations
- Malt / Comet / Jump platform newsletters without a real offer signal

## Parser heuristics

Per sender, the parser extracts: `company`, `title`, `tjmMin/Max`, `contractType`
(freelance / CDI / CDD / portage), `location`, `remote`. When a field can&apos;t
be inferred, it&apos;s left null and visible in the detail view.

## Schema

See `prisma/schema.prisma`. Three models: `Offer`, `Contact`, `SyncLog`.

## Scripts

```
npm run dev          # Next.js dev server
npm run build        # production build
npm run lint
npm run db:push      # push schema → SQLite (no migration history)
npm run db:migrate   # named migration (use when promoting to durable schema)
npm run db:studio    # Prisma Studio at :5555
```

## Roadmap (not done yet)

- Pagination on `/offers` (currently caps at 200)
- Cron / scheduled ingest (manual button for now)
- HTML body parsing for Free-Work newsletter (extract individual offers)
- LinkedIn message body fetch + parse (currently just subject)
- Multi-source dedup when the same mission lands via two channels
