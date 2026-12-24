# pm-intake — shop intake Worker

Cloudflare Worker + D1 that receives shop profiles from `/for-shops/` and stores them for review.
Nothing here is wired into the live site yet: the form shows "not yet active" until `data-endpoint` in
`for-shops/index.html` is set to the deployed Worker URL, and the page is `noindex` and not linked.

## Data flow

`/for-shops/` form → `POST /api/shop` (JSON) → validation (`schema.js`) → D1 table `shops` (status `pending`)
→ you review via the admin API → `verified` shops feed the public catalog pages (next step).

Public pages will only ever show anonymised capabilities of `verified` shops. Company name and contact never leave D1.

## Endpoints

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/api/shop` | none (origin allow-list, honeypot, rate limit, optional Turnstile) | submit a profile |
| GET | `/api/admin/shops?status=pending&format=json\|csv` | `Authorization: Bearer ADMIN_TOKEN` | list / export |
| POST | `/api/admin/shops/:id/status` `{"status":"verified"}` | same | `pending`, `verified`, `rejected` |
| GET | `/api/health` | none | liveness |

Re-submitting with the same email updates the row and sends it back to `pending` (a `rejected` shop stays rejected).
Rate limit: 5 submissions per IP per hour (IP stored only as a salted hash, purged after 2 days).

## Deploy (needs a Cloudflare account; free plan is enough)

```bash
cd worker/intake
npx wrangler login
npx wrangler d1 create pm-intake            # copy database_id into wrangler.toml
npx wrangler d1 execute pm-intake --remote --file=schema.sql
npx wrangler secret put ADMIN_TOKEN         # long random string
npx wrangler secret put IP_SALT             # another random string
npx wrangler deploy                         # prints https://pm-intake.<account>.workers.dev
```

Then set `data-endpoint="https://pm-intake.<account>.workers.dev/api/shop"` in `for-shops/index.html`.
CORS is controlled by `ALLOWED_ORIGINS` in `wrangler.toml`.

A custom domain (e.g. `intake.precisionmachining.co`) requires the domain's DNS to be on Cloudflare.

Optional spam layer: create a Turnstile widget, `wrangler secret put TURNSTILE_SECRET`, and add the widget token
to the form payload as `cf_token`. Without the secret the check is skipped.

## Schema changes

`schema.js` is the single source of truth (enums, limits). A test fails if `for-shops/index.html` drifts from it.
Add a field: edit `schema.js`, the form, and the tests; the `data` column is JSON, so no migration is needed.

## Tests

```bash
cd worker/intake && npm test
```

Runs the Worker against a real in-memory SQLite (Node 22+ `node:sqlite`, same engine as D1).
