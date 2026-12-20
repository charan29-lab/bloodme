# BLOOD ME

**Every Drop Matters. Every Second Counts.**

Families often juggle social media appeals, uncertain donor availability and separate hospital directories. This independent hackathon MVP combines nearby blood bank discovery, consent-based donor matching and live request tracking. It is intended for demonstration with fictional data.

## Quick start

Use Node 24 and npm from the directory containing package.json.

```sh
npm install
npm run dev
```

Open the address Vite prints. No credentials are needed. Use Explore as Patient and Explore as Donor in separate tabs of the same browser. See [DEMO_GUIDE.md](DEMO_GUIDE.md) for a timed walkthrough.

## Architecture

- React, Vite, React Router, Tailwind v4, Inter and Lucide provide the interface. src/App.jsx owns session selection, protected routes, notifications and refreshes. src/pages contains discovery, registration, dashboard, request creation and tracking. src/context provides shared controls.
- src/utils contains recipient-first red-cell group rules and Haversine distance. Search filters affect browsing. Sending targets consenting, available compatible donors within 50 km.
- src/components/maps lazy loads React Leaflet. src/services/bloodBankService.js prefers the government reference directory, then Overpass, then labeled examples near supported demo cities. OpenStreetMap tiles and external directions need connectivity. Browser location requires localhost or HTTPS. Location queries disclose coordinates to external mapping services.
- src/services/demoService.js stores fictional records in localStorage. Session identity is per tab. Web Locks serialize updates and storage events refresh other tabs. The footer reset replaces shared demo records. Anyone with browser access can inspect demo records. Never enter real personal details.
- src/services/requestService.js uses Supabase Auth, PostgreSQL, scoped database functions, Realtime and periodic refresh. Demo sessions use separate storage and never write demo requests to Supabase.
- supabase/schema.sql defines tables, constraints, indexes, RLS, triggers, contact access, notification dispatch and publication. Only the requester reads the full request. Invited donors receive a limited hospital feed. Contact access ends when a request closes. Fulfillment records only checked donations as requester reported.

## Supabase setup

1. Create a fresh Supabase project. Run supabase/schema.sql once in its SQL editor as the project owner. The migration expects auth.users, auth.uid(), the standard API roles and supabase_realtime publication. seed.sql intentionally inserts nothing.
2. Enable email/password sign-in. Configure the site URL and allow the local and deployed /reset URLs in Auth redirect settings. Configure email delivery for confirmations and password resets.
3. Copy .env.example to .env.local. Set VITE_SUPABASE_URL to the project URL and VITE_SUPABASE_ANON_KEY to the public anon key. Never use service-role credentials. Restart Vite or rebuild after changes.
4. Use separate browser profiles for two real Auth accounts. Register and save the donor profile first with consent and availability enabled. Submit a compatible request from the patient account. Verify notifications, contact visibility before and after consent, closure and Realtime in the target project. Explore buttons intentionally start a demo session. Log out to leave it.

## Verification

```sh
npm run lint
npm run build
npm run test:db
npm run test:banks
npm test
```

The database test runs in PGlite with simulated Supabase roles and identities. The Playwright suite needs Chrome and a running Vite server on port 5173. Override BASE_URL or BROWSER for other hosts or browser channels. It blocks map traffic for deterministic fallback testing. For production testing run npm run preview and set BASE_URL to the printed URL.

## Deploy on Vercel

Import the repository with the package.json directory as root. Choose Vite, npm run build and dist. Leave both variables unset for the hackathon demo or configure both for live mode. Deploy and check direct visits to /find-blood and /blood-banks. vercel.json rewrites SPA routes. Update Supabase redirect settings after assigning the final domain.

## Limits and next steps

- This is not an emergency service. Inventory is historical and requires direct confirmation. No clinical approval is provided. Screening is preliminary. Blood banks and qualified clinicians must determine suitability, components and crossmatching. See [Lifeblood component compatibility](https://www.lifeblood.com.au/health-professionals/products/component-compatibility).
- Manual search covers the bundled city list. Distances use straight lines from city centres or device coordinates. Public map data varies. Demo contact actions are simulated. The share link opens WhatsApp for user review. Notifications are in-app only.
- Before real patient use, obtain clinical, privacy and security review, add identity verification, stronger abuse controls, retention and expiry policies, audit logs, verified inventory and hospital-side donation confirmation. Validate hosted Auth and Realtime independently.

## Government reference data

Read [the source review](GOVERNMENT_DATA.md) before deployment. The local reference selection contains 12 public facilities across four cities and 96 packed red cell group reports. The demo banner refers to BLOOD ME accounts and requests. Facility contacts on official cards are real. Do not call them for a presentation.

The public search returned district directory and inventory arrays. The adapter joins them on hospitalCode. Only a reviewed city allowlist is retained. Blood stock strings are parsed by exact group, with explicitly reported zeros preserved and missing values left unknown. Records without a plausible point use address directions. The directory and stock were observed minutes apart. The retrieval date on each combined card records the stock capture. Source timestamps remain in portal time without assuming a timezone. Reports are always cached, labeled historical after 24 hours since retrieval and never a promise of stock.

### Server-side sync

1. Apply supabase/government.sql after supabase/schema.sql. The three new tables contain no links to patient or donor data. Anonymous users can read the two public data tables. Sync logs and write functions are restricted to the server role.
2. Obtain approval for reuse and automated access before enabling the Node job. Confirm quota, paths, scope, retention, timestamp semantics and data licensing with C-DAC. Do not publish the bundled reference selection without confirming redistribution rights.
3. In a trusted Node 24 environment only, set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and ERAKTKOSH_AUTHORIZED=yes in ignored .env.server. Never prefix these secrets with VITE_. Leave the public Vite variables configured separately.
4. Run npm run sync:banks -- --snapshot for the reviewed local selection or npm run sync:banks to fetch the two approved district pairs. This CLI job runs independently of the search API. It only requests the observed e-RaktKosh host, refuses redirects and stops on errors. No background polling of government services occurs.
5. A Postgres lock limits runs to once per district per 30 minutes including failures. Each district refresh commits atomically. Inspect data_sync_logs after a run. The same-origin /api/blood-banks handler merges newer public Supabase records with the reference snapshot. GET caches results for one minute per district. Refresh reports sends a POST with X-Bloodme-Refresh set to 1, which bypasses that cache. Only explicitly authorized servers with database credentials can refresh upstream, subject to the shared district cooldown. Otherwise refresh rereads stored reports. Location coordinates, blood group, component and distance stay in the browser during government searches. If the API is unavailable, the client uses the bundled reference snapshot. Use Vercel Node 24 for the API and set server secrets only in the protected deployment environment. Local Vite reads server credentials from the process environment. To remove withdrawn records, remove them from both the bundled selection and database and rebuild.
6. For additional coverage, verify district and component identifiers, review facility cities and extend the allowlist in server/government.js. The local test uses embedded PostgreSQL and synthetic adapter inputs. It makes no external API calls.
