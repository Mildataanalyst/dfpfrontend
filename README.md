# DFP 2.0 Frontend — v9 Shortlist + 10,000 Bulk

This is the React/Next.js frontend paired with the v6 backend shortlist update.

## What is included

- `/` — Home page as React
- `/repository` — NGO Discovery with Rapid Mode + Bulk Mode
- `/story-discovery` — Story Discovery
- `/progress` — Pilot Progress Tracker
- `/api/update` — saves dashboard data server-side after password check
- `/api/dashboard` — returns saved dashboard data

## Key v9 changes

- Bulk Mode client limit increased to 10,000 rows.
- Repository page wording now treats output as a shortlist, not a raw scan dump.
- Main result cards/table show only reviewable backend rows.
- Download buttons now include:
  - Repository CSV
  - Donor-lite CSV
  - Audit CSV
  - Rejected Audit CSV
  - Scan History CSV
  - Error Log
- Status metrics now show processed, shortlisted, maybe, rejected, and errors.
- A failed/interrupted run can be resumed from checkpoint using the backend resume route.

## Required Vercel environment variables

```env
NEXT_PUBLIC_BACKEND_URL=https://dfp2backend.onrender.com
ADMIN_PASSWORD=choose-a-shared-password
```

Do **not** add Claude or Serper keys to Vercel. Those stay only on Render.

## Backend expected

Repository endpoints expected:

- `POST /repository/start?mode=rapid`
- `POST /repository/start?mode=bulk`
- `POST /repository/resume/{run_id}`
- `GET /repository/status/{run_id}`
- `GET /repository/results/{run_id}?limit=50`
- `GET /repository/export/{run_id}/{repository|donor-lite|audit|rejected|errors|status|history}`
- `GET /repository/history`
- `GET /repository/runs`
- `POST /repository/cancel/{run_id}`

Story endpoints expected:

- `POST /story/start?state=<state>&district=<district>`
- `GET /story/status/{run_id}`
- `GET /story/results/{run_id}`
- `GET /story/export/{run_id}/{stories|audit|errors|status}`
- `POST /story/cancel/{run_id}`

## Progress tracker persistence

The progress tracker uses Upstash Redis through the pinned `@upstash/redis` package.

Expected env vars are either:

```env
UPSTASH_REDIS_REST_URL=...
UPSTASH_REDIS_REST_TOKEN=...
```

or:

```env
KV_REST_API_URL=...
KV_REST_API_TOKEN=...
```

## Local test

```bash
npm install
npm run build
npm run lint
npm run dev
```

## Notes

- The frontend never calls Anthropic or Serper directly.
- External URLs from backend data are sanitized to allow only `http:` and `https:`.
- All external links opened in a new tab use `rel="noopener noreferrer"`.
- The main repository output is intentionally clean. Rejected rows are kept in audit/history files, not shown as result cards.
