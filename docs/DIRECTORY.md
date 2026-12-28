# Shop directory (`/directory/`)

Public catalog of machine shops by country. No company contact details are published: a buyer picks a shop, sends an RFQ through us, and a person forwards it.

## What is where

| Piece | Path |
|---|---|
| Data (public facts only) | `directory/data/shops.json` |
| Generator | `scripts/build-directory.js` (run by `npm run build`, before the blog build) |
| Generated pages | `directory/index.html`, `directory/<cc>/`, `directory/<cc>/<slug>/`, `directory/claim/` (do not edit by hand) |
| Search index, sitemap list | `directory/data/index.json`, `directory/data/urls.json` (generated; `build-blog.js` appends the URLs to `sitemap.xml`) |
| Backend | `worker/intake/` (Cloudflare Worker + D1), endpoints below |

`shops.json` record: `id, slug, cc, country, name, city, founded, employees (band), processes, materials, certs, source`.
It never contains website, phone, email, street, registry id or coordinates.

## Front end

- Hub `/directory/`: country list, client-side search (name/city) and filters (country, process, material, certification) over `data/index.json`.
- Country pages and shop profiles are static HTML (indexable, in sitemap, BreadcrumbList + Organization JSON-LD without contacts).
- Each profile has an RFQ form (`POST /api/rfq`, `shop_id` = profile id) and links to `/directory/claim/` (claim / correct / remove, `POST /api/claim`).
- ITAR/EAR notice on the hub and in every RFQ form; the form has an export-control field.

## Back end (`worker/intake`, deployed at `https://pm-intake.pmrfq.workers.dev`)

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/rfq` | buyer request for one listed shop (stored `new`) |
| POST | `/api/claim` | claim / correct / remove request (stored `open`) |
| GET | `/api/admin/rfqs?status=new\|forwarded\|closed\|spam&format=json\|csv` | admin list (Bearer `ADMIN_TOKEN`) |
| POST | `/api/admin/rfqs/:id/status` | set status |
| GET | `/api/admin/claims?status=open\|done\|rejected&format=json\|csv` | admin list |
| POST | `/api/admin/claims/:id/status` | set status |

Same protections as `/api/shop`: origin allow-list, JSON only, 20 KB cap, honeypot, 5 POSTs per IP per hour (all forms share the limit), optional Turnstile.
Tables `rfqs` and `claims` are in `worker/intake/schema.sql` (additive migration, `CREATE TABLE IF NOT EXISTS`). Tests: `cd worker/intake && npm test` (RFQ, claim and directory-data tests).

## Operating it

1. New RFQ or claim: a poller on the operator's server notifies the owner (Telegram) with shop, material, quantity, export-control flag. Buyer email/text are read through the admin API, never sent to chat.
2. Forward an RFQ by email to the shop yourself, then set the RFQ status to `forwarded`.
3. Removal request: honour it. Add the id to the removal list (`apply_claims.py` on the operator's server does this from open `remove` claims), re-publish, `npm run build`, commit. Then set the claim to `done`.
4. Refresh data: collect (registries/OSM) → read the shop's own site → publish → `shops.json` → `npm run build`. The pipeline and its acceptance checks live outside this repo.

## Rules the data follows

- A shop is listed only if its **own website** shows machining (milling, turning, Swiss, 5-axis, grinding or EDM). A registry code alone is not enough: codes changed meaning between classifications and produced lock-smith firms in one test.
- Legal entities only; sole traders and natural persons are excluded.
- Capabilities are read automatically and are labelled as not verified.
- Licences: Brønnøysund Register Centre (NLOD 2.0), Finnish Patent and Registration Office (CC BY 4.0), © OpenStreetMap contributors (ODbL). Attribution is shown on the hub.

## Rollback

- Site: revert the PR.
- Worker: `wrangler rollback 448573d5-eb4e-46b2-b34c-0c67f5b2afb8` (the version before this change). The new tables can stay; they are unused by the old version.
