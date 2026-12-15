# AdventureLog integration loop log

Loop agent ledger for the AdventureLog travel integration. One entry per
iteration: phase, task, hypothesis, change, evidence, verdict.

## Iteration 1 - 2026-12-14

Workspace note: the brief named the sibling worktree
`t3-f5b4d4e0-763e4a903326dcf0`; this session is bound to
`t3-507e0740-45037c61d9d5eb45` on `t3/adventurelog-travel-integration-pwa` at
the same commit. The untracked ADR was copied in from the sibling worktree so
the contract travels with the branch.

### Phase 1 - Deploy AdventureLog: PASS

| Task | Evidence |
| --- | --- |
| Pre-flight resources | `free -h`: 6.4 GiB available RAM, 15 GiB swap; `df -h /`: 116 G free; Docker 29.10.2, Compose v5.8.1 |
| Deploy artifacts | `deploy/adventurelog/{docker-compose.yml,.env.example,README.md,adventurelog-backup,adventurelog-backup.service,adventurelog-backup.timer}` |
| Image pinning | `ghcr.io/seanmorley15/adventurelog:v0.14.0@sha256:9b375cba3ba49cca2d020c0b0b6932a3153d8e3dbc08075c1c9384bfd4797807`; `postgis/postgis:16-3.5@sha256:94146ac37bc61e2322f88016056c5920729cb8c64c8542ed590af8fc2abdac07` |
| Stack start | `docker compose up -d --wait`: both containers healthy; bound `127.0.0.1:8015` |
| Health | `curl -fsS http://127.0.0.1:8015/health` -> 200 |
| Admin login | allauth login POST -> 302 + `sessionid`; `GET /admin/` -> 200 |
| Trip with days/stops | collection `9b49fa3e-68c9-4b99-83d5-45f71549d694` "Loop test trip", three day rows, itinerary item for location `718bb1a2-8ca6-4b3a-bf2c-ae6c09724085` |
| Restart persistence | `docker compose restart` + `up -d --wait`; collection still returns `day_count: 3`, `days_until_start: 6` |
| Backup | `adventurelog-backup.timer` active; first run wrote `backups/20261214-0824/{database.dump,media.tar.gz,.env}` (8.6 MB) |
| Restore rehearsal | `pg_restore` into scratch `adventurelog_restore`: `select count(*) from adventures_collection` -> 1, name "Loop test trip"; scratch dropped |
| Ingress | Tunnel `ede2f4c2-…` config version 16 -> 17 with `travel.jsquaredadventures.com -> http://127.0.0.1:8015`; proxied CNAME created; backup `cloudflared-tunnel-config-backup-20261214-*.json` |
| Public HTTPS | `https://travel.jsquaredadventures.com/health` -> 200; login page -> 200 |
| Restic coverage | `/srv/adventurelog` added to `/opt/templetonBak/scripts/backup-restic.sh` (backup `.bak-20261214`), `bash -n` clean |
| API key | Full-account key `blog-integration`; raw value only in `/srv/adventurelog/blog-integration.key` (600) and `/srv/blog/shared/.env` (`ADVENTURELOG_API_KEY`, 600 blog:blog) |

### Phase 2 - Identity: PASS (owner confirmed sign-in)

| Task | Evidence |
| --- | --- |
| WorkOS Connect as OIDC provider | PROVEN: discovery at `WORKOS_ISSUER/.well-known/openid-configuration` returns issuer, authorization, token and jwks endpoints |
| Connect application | Created via API: `connect_app_01M9STJYQY4C5ADGY1K2WQ81KV`, client `client_01M9STJYQXSWPEWVW19JV4T1WF`, redirect `https://travel.jsquaredadventures.com/accounts/oidc/workos/login/callback/`; client secret in `/srv/adventurelog/workos-connect-secret.json` (600) |
| allauth callback path | PROVEN from upstream `documentation/docs/configuration/social_auth/oidc.md`: `/accounts/oidc/<PROVIDER_ID>/login/callback/`; Provider ID `workos` |
| AdventureLog social app | `SocialApp(provider=openid_connect, provider_id=workos, name=WorkOS, settings.server_url=<issuer>)` linked to Site `travel.jsquaredadventures.com` |
| Authorize redirect | `GET /accounts/oidc/workos/login/` -> 302 to `api.workos.com/user_management/authorize` with the correct `client_id`, `redirect_uri`, `response_type=code`, `scope=openid email profile`, and a `state` |
| Owner sign-in | Owner confirmed login after changing the bootstrap password (2026-12-14) |

### Phase 3 - Immich and MCP: PARTIAL

| Task | Evidence |
| --- | --- |
| MCP image | `ghcr.io/seanmorley15/adventurelog-mcp@sha256:888679a8cb7a74521d4289b04adc413e39a8ad9e004857d011e845129cb7dd26` (upstream publishes no version tag; image version label 0.0.1), `MCP_ALLOW_DESTRUCTIVE=false`, loopback `8017` |
| MCP smoke | initialize -> server `AdventureLog 0.1.0`; `tools/list` -> 51 tools |
| MCP creates a trip day | `set_plan_length(day_count=4)` then `get_day_plan`: 4 days, day 4 = 2026-12-23, original day-1 stop preserved |
| OpenCode registration | `mcp.servers.adventurelog` (remote, `http://127.0.0.1:8017/mcp`, `Authorization: Bearer {file:adventurelog-opencode.key}`); key at `~/.config/opencode/adventurelog-opencode.key` (600); JSON validated. This session now exposes the 51 AdventureLog tools |
| T3 registration | PENDING owner action: registering an HTTP header credential through `t3_mcp_server_update` would require the raw key in the transcript. T3 key `t3-mcp` is created and stored in `/srv/adventurelog/keys/t3-mcp.key` (600) |
| Immich linking | Owner added the Immich integration for the admin user (server URL `https://immich.jsquaredadventures.com`, key stored by AdventureLog). AdventureLog only saves it after `/users/me` returns 200 with the expected fields, so the connection was validated at save time. Photo linking itself is not yet exercised. |

### Phase 4 - Admin travel widget: PASS

- Added `web/src/lib/adventurelog/client.ts` (server-only, zod-validated, 5 s
  timeout, fail-soft errors, no key logging), env entries in
  `web/src/lib/env.ts`, `/admin/travel`, and the admin nav link.
- Unit tests: success, timeout, HTTP failure, malformed payload, unconfigured,
  checklist failure degradation, and page rendering (trip, countdown, 1/2 (50%),
  unavailable, unconfigured, non-admin redirect). Live check against the real
  instance returned `Loop test trip` with checklist `1/2`.

### Phase 5 - Native trip pages, publish allowlist, post linking: PASS

- Migration `web/drizzle/0028_amusing_blue_shield.sql`: `travel_published_trips`
  and `post_travel_links` with FK/query indexes and a unique
  `(post_id, target_type, target_id)`. Applied and verified on a scratch SQLite:
  `Ledger: 29/29 rows (0 hash mismatches)`, `Schema: 24 tables, 54 indexes`,
  `Schema verification passed.`
- DAL `web/src/server/dal/travel.ts` (publish upsert, unpublish, post links,
  post options), slug helpers, server actions on `/admin/travel`.
- Pages: `/travel` (admin-only index) and `/trips/[slug]` (public only when in
  the allowlist, otherwise admin preview or 404).
- Post page renders `PostTravelLinks`; notes are hidden when the publish flag
  says so.
- Tests: publish/update/unpublish and idempotent links against a migrated
  SQLite; trip page public render, notes gate, anonymous 404, admin preview;
  linked-post card render and AdventureLog-down fallback.

### Phase 6 - Wishlist two-way sync: PASS (automation registration pending)

- Migration `0029_slippery_starhawk.sql`: `wishlist_places.adventurelog_location_id`
  (unique), `adventurelog_updated_at`, `adventurelog_synced_at`.
- `web/src/lib/adventurelog/wishlist-sync.ts`: injected core with the ADR field
  ownership, 150 m + normalized-name matching, no private-location imports, no
  auto-deletes, dry-run, JSON summary, and one If-Match/412 retry.
- `web/scripts/sync-adventurelog-wishlist.ts` and `pnpm run
  sync:adventurelog-wishlist` (dry run by default, `-- --apply` to write).
- 10 unit tests: map vs create, far-away same name, pull, push, 412 retry,
  idempotent second run, private locations only counted, missing record flagged,
  dry run writes nothing, visit seeding.
- Deployed runner: `/srv/blog/shared/adventurelog-sync/{sync-bundle.mjs,run-sync.sh}`
  (blog-owned, secrets read from the production env file, never in argv).
- Live apply (2026-12-14): created 9 AdventureLog locations, then seeded the one
  pre-existing visit. Final apply and dry run both report
  `unchanged: 9, created: 0, pulled: 0, pushed: 0, conflicts: 0, missing: 0`.
- T3 scheduled automation not registered: `schedule_task` has no workspace
  strategy control, and an hourly agent run would create a worktree per run and
  spend tokens. Recommend a systemd timer on the wrapper instead.

### Phase 7 - Offline reading in the blog PWA: NOT STARTED (completed in iteration 2)

### Phase 8 - Docs and gates: PARTIAL

- Updated `docs/INDEX.md`, `docs/CHANGELOG.md`, `docs/ADVENTURELOG-INTEGRATION.md`
  status, root `AGENTS.md` travel hosting facts and test counts, added
  `docs/runbooks/adventurelog.md` (manual sync, rebuild, troubleshooting), and
  `docs/decisions/2026-12-14-adventurelog-integrations.md` (integration worth).
- Gates: `pnpm run test` -> 225 files / 1,862 tests passed;
  `pnpm exec tsc --noEmit` -> clean; `pnpm run lint` -> 0 errors (2 pre-existing
  warnings in `cdn-image.tsx` and `worker-entry.ts`).
- Blog changes deployed to production in two releases: `20261214T153804`
  (commit `08a4950`, migration 0028) and `20261214T175044` (commit `76fa610`,
  migration 0029). Health `ok` after each; ledger 30/30.
- E2E not run.

### Overall (after iteration 1)

- PASS: 1, 2, 4, 5, 6. PARTIAL: 3, 8. NOT STARTED: 7 (done in iteration 2).
- No automation is registered by the owner's decision: no T3 task, cron or
  systemd timer for the wishlist sync. Run it by hand when asked.
- Exact next actions for the owner:
  1. Link a photo in AdventureLog to exercise the Immich integration end to end.
  2. Paste the T3 MCP key into T3 settings if AdventureLog tools are wanted in
     T3-native threads.
  3. Decide whether to proceed with Phase 7 (offline reading).

## Iteration 2 - 2026-12-14

Workspace: `t3-4166fb36-f879a63ba9674d85`, branch
`t3/adventurelog-offline-reading` (branched from the AdventureLog integration
branch after the documentation commits). Phase 7 was implemented on request,
committed as `3bff9e2`, merged into `main` as merge commit `1d8715a`, pushed to
`origin/main`, and deployed with owner approval.

### Phase 7 - Offline reading in the blog PWA: PASS

| Task | Evidence |
| --- | --- |
| Full trip detail API mapping | `web/src/lib/adventurelog/client.ts` now parses collection notes, checklists (names + checked state), lodging and transportations; resolves itinerary record names from collection records (v0.14 `object_name` is the model class); drops prices and reservation numbers from the mapped detail. `tests/unit/adventurelog-client.test.ts` covers the full mapping. |
| Display-filtered cache model | `web/src/lib/travel/display.ts` produces the serializable `TripDisplay`; strips top-level notes and day note items when `showNotes` is false, so hidden notes cannot reach the cache. `tests/unit/trip-display.test.ts` passes. |
| IndexedDB read cache | `web/src/lib/travel/offline-cache.ts` stores `{slug, collectionId, fetchedAt, trip}` in `j2-travel-offline` / `trips`, supports get/list (newest first)/clear and degrades to no-ops without IndexedDB. `tests/unit/offline-cache.test.ts` uses an in-test IndexedDB fake (3 tests). |
| Trip page rendering and cache population | `/trips/[slug]` renders days/stops, top-level notes, checklists with checked counts, lodging and transport, and mounts `TripOfflineBanner` which writes the snapshot to IndexedDB, shows the offline "Fetched at `<fetchedAt>`" staleness banner, and offers Refresh only online. `tests/unit/trip-page.test.tsx`, `tests/unit/trip-offline-banner.test.tsx` pass. |
| Offline shell | `web/public/offline.html`, `offline.js`, `offline.css` render `/trips/<slug>` and `/travel` from IndexedDB, show the staleness banner with `fetchedAt`, and expose Refresh when `navigator.onLine` returns. `tests/unit/offline-shell.test.ts` covers full-section rendering, cached-trip list and missing-trip message. |
| Service worker rules | `web/public/sw.js` bumped to cache version `v5`, precaches the offline shell + assets, falls back to `/offline.html` on failed navigation, and adds `/trips` and `/travel` to uncached HTML. `/admin` and `/api` never-cache prefixes are unchanged; `/api/auth/logout` remains untouched. `tests/unit/sw.test.ts` verifies both rules, offline fallback and precache set. |
| Cache cleared on sign-out | `web/src/components/auth/logout-link.tsx` clears IndexedDB before navigating to `/api/auth/logout`; wired into `admin-auth-button.tsx`, `comments.tsx` and `account-settings.tsx`, and account deletion clears the cache before sign-out. `tests/unit/logout-cache-clear.test.tsx` passes. |
| Verification gates | `pnpm run test` -> 230 files / 1,880 tests passed (from `web/`); `pnpm exec tsc --noEmit` -> clean; `pnpm run lint` -> 0 errors, 2 pre-existing warnings (`cdn-image.tsx:79`, `worker-entry.ts:129`). |
| Documentation | ADR status and Phase 7 row updated; runbook offline-reading section + shared-device caveat + known gaps; `docs/INDEX.md`, `docs/CHANGELOG.md`, root `AGENTS.md` travel/test facts updated. |
| Commit, merge, push, deploy | Feature commit `3bff9e2` on `t3/adventurelog-offline-reading`; merge commit `1d8715a` on `main`; pushed `origin/main` (`0596203..1d8715a`). `sudo deploy/blog/verify-host.sh` passed; `sudo deploy/blog/deploy.sh main` deployed release `20261214T204313` (previous `20261214T175044`), backup `blog-20261214-2043.db`, ledger 30/30, 24 tables / 55 indexes, schema verification passed. Internal and public `/api/health` -> `"status":"ok"`, `https://jsquaredadventures.com/offline.html` -> 200, `sw.js` cache version `v5`, `jsquared-blog.service` active. |

### Overall (after iteration 2)

- PASS: 1, 2, 4, 5, 6, 7. PARTIAL: 3 (Immich photo linking untested, T3 MCP key
  pending), 8 (docs done, e2e not run).
- No automation is registered by the owner's decision: no T3 task, cron or
  systemd timer for the wishlist sync. Run it by hand when asked.
- NOT VERIFIED: real-browser network-off verification and e2e. Phase 7 is
  deployed in production release `20261214T204313` (merge commit `1d8715a`).
- Exact next actions for the owner:
  1. Link a photo in AdventureLog to exercise the Immich integration end to end.
  2. Paste the T3 MCP key into T3 settings if AdventureLog tools are wanted in
     T3-native threads.
  3. Optionally verify offline reading in a browser on the deployed release
     (open a trip online, then disconnect the network).

## Iteration 3 - 2026-12-14 - in-blog planner, admin cleanup, site trim

Workspace: `t3-8a9ac985-3cd1adc888afab6d` on branch
`t3/travel-planner-admin-site-trim`, cut from `origin/main` (`862a1de`).
Owner intent: keep the self-hosted AdventureLog as the private planning
backend, make the blog the primary planning UI (Wanderlog-like), then clean up
the admin area and trim the public site. AdventureLog stays standalone; the
blog integrates through its API only.

Baseline (iteration 3 start): `pnpm run test` 230 files / 1,880 tests passed;
`pnpm exec tsc --noEmit` clean; `pnpm run lint` 0 errors, 2 pre-existing
warnings (`cdn-image.tsx:79`, `worker-entry.ts:129`). AdventureLog health
`{"ok":true,"backend":"reachable"}` on `127.0.0.1:8015`.

### Plan and acceptance criteria

| Phase | Acceptance criteria |
| --- | --- |
| P1 planner spike | Client exposes `createTrip`, `addItineraryItem`, `moveItineraryItem`, `deleteItineraryItem`, `searchPlaces`, all zod-validated and reusing `AdventureLogUnavailableError` without logging the key. `/admin/travel/[collectionId]` lists the day plan, searches a place, adds a stop and reorders it. Unit tests cover success/timeout/HTTP/malformed for the client and page render + one interaction. Live round-trip (create throwaway trip, add stop, move it, delete trip) recorded with IDs only. |
| P2 write client | Trip create/patch (If-Match on patch), day create/patch, item create/patch/delete, note, checklist (+ item toggle), lodging and transportation create/patch. Mapped types carry no prices or reservation numbers unless a display flag opts in. Unit tests per operation and for one 412 re-read/retry. |
| P3 planner UI | Day-by-day editor: add stop from search, recommended stops near a day, reorder, edit times, delete with confirm; notes/checklist toggle; lodging and transport forms; empty/loading/error/AdventureLog-down states; mobile layout; tests for main flows and degraded state. |
| P4 travel admin simplification | One trip table (dates, checklist, publish state, linked post) replacing the Next trip + Upcoming + Blog publishing duplication. Publish/unpublish works for every trip including past ones. `unlinkTripFromPostAction` wired or deleted; unused `?error=` redirects surfaced or removed. One "Open AdventureLog ↗" link. |
| P5 admin shell and cleanup | Persistent admin shell with 4 nav items (Posts, Travel, Wishlist, Organize). Wishlist list + one shared add/edit form; iOverlander prefill fixed; post-ID input replaced by a picker. The 5 unused `/api/admin/posts*` routes deleted after a caller check. Dead LinkEditorPanel/PostLinkPicker removed or wired. Dashboard decluttered (no auth hero when signed in, real edit page, no stale copy or page-jump controls). Categories/Tags/Seasons merged into `/admin/organize` with tabs. Editor advanced fields collapsed. Comments queue folded into post detail or global; Moderate hidden at 0 comments. |
| P6 public site trim | Zero indexable URL loss. Shared `(blog)/layout.tsx` + PageHero/TaxonomyCard/SeasonIcon; /categories + /tags + /series indexes merged into /explore with 308 redirects and header/footer/sitemap/not-found updates; one map surface with a Stories ⇄ Wishlist toggle; /bookmarks folded into /account as a Saved tab with a redirect; password/email auth pages collapsed to redirect stubs; /cookies merged into /privacy; /about interest cards slimmed; /author/[id] comment excerpts removed; adjacent CopyLinkButton removed; sitemap/robots agree on /terms, /author/*, /wishlist/[slug], /trips/*. /travel left alone (owner gate). |
| P7 gates and handoff | Full gates green with file/test counts recorded; docs/INDEX.md, docs/CHANGELOG.md, ADR status, runbook, AGENTS.md test counts and this log updated, including NOT VERIFIED items; exact deploy command reported for owner approval without deploying. |

Per-item gate: `cd web && pnpm run test && pnpm exec tsc --noEmit && pnpm run lint`.
Lint must stay at 0 errors; the 2 pre-existing warnings are allowed. No push,
PR or deploy without the owner. Owner gates: /travel direction, production
deploy, destructive schema or service changes, and any ADR/code contradiction.

### P1 - planner spike: PASS

- Hypothesis: the v0.14 write API can be driven from the existing server-side
  client with the same fail-soft error type, and the admin page can chart a
  trip without touching AdventureLog's UI.
- Change: `web/src/lib/adventurelog/client.ts` gained `searchPlaces`,
  `createTrip`, `addItineraryItem`, `moveItineraryItem`, `deleteItineraryItem`
  (all zod-validated; `requestJson` now accepts a `RequestInit` and tolerates
  `204`). New `/admin/travel/[collectionId]` page plus server actions for
  add/move/delete; it lists the day plan, searches a place and adds it to a day
  or Ideas, and reorders/removes stops.
- Discovery: AdventureLog's Django CSRF check rejects `DELETE` unless the
  request carries `Origin: <AdventureLog site origin>` ("Cross-site DELETE form
  submissions are forbidden"); `Origin: http://127.0.0.1:8015` is rejected.
  Added optional `ADVENTURELOG_ORIGIN` (documented in `web/.env.example`), sent
  on non-GET/HEAD requests.
- Commands run: `pnpm vitest run tests/unit/adventurelog-client.test.ts
  tests/unit/admin-trip-planner-page.test.tsx` -> 2 files / 25 tests passed;
  full gate `pnpm run test` -> 231 files / 1,898 tests passed;
  `pnpm exec tsc --noEmit` clean; `pnpm run lint` -> 0 errors, 2 pre-existing
  warnings.
- Live round-trip (real instance, `ADVENTURELOG_ORIGIN` set, throwaway data
  deleted afterwards): search "Paris" -> 4 results; created trip
  `3cea8126-566b-415e-a4e9-0f734acc83a9`; created location
  `97bf9067-5140-4831-8d7a-12361cfe2f03`; added item
  `fbae0f05-819d-40c6-a15f-83df0563a2c3` on day 1; moved it to day 2; verified
  by re-reading the plan; deleted the item. The trip and location were then
  deleted with HTTP 204 each.
- NOT VERIFIED: the production `ADVENTURELOG_ORIGIN` value is not set yet
  (owner action at deploy); the planner page was not exercised in a browser
  (unit render only).

### P2 - complete the write client: PASS

- Hypothesis: every planner record type can be written through the same
  server-side client, keeping prices and reservation numbers out of mapped
  results.
- Change: `updateTrip` (If-Match, one 412 re-read/re-apply/retry, then a
  conflict result), `createDay`/`updateDay`, `reorderItineraryItems`,
  `createNote`/`updateNote`, `createChecklist`/`updateChecklist`,
  `createLodging`/`updateLodging`,
  `createTransportation`/`updateTransportation`. All responses are
  zod-validated; lodging and transport mappings drop `price` and
  `reservation_number`.
- Discovery 1: Node's fetch sees weakened ETags (`W/"…"`) through the proxy
  even though the stored validator is strong, so `If-Match` failed with 412.
  `readEtag` now strips the `W/` marker (also used by the wishlist location
  path).
- Discovery 2: the OpenAPI schema says `PATCH /days/{id}` returns `PlanState`;
  the running v0.14 returns the day object itself. `updateDay` validates the
  day, not the documented wrapper.
- Commands run: `pnpm vitest run tests/unit/adventurelog-client.test.ts` ->
  30 tests passed; full gate `pnpm run test` -> 231 files / 1,909 tests passed;
  `pnpm exec tsc --noEmit` clean; `pnpm run lint` -> 0 errors, 2 pre-existing
  warnings.
- Live check (throwaway records, all deleted afterwards): trip
  `532506eb-b1b6-43aa-8357-a1c8f5ef0d21`; `updateTrip` ok with a new ETag;
  days `49100df9-34d0-4d00-98d3-fa8ad1405d7f` and
  `04285a07-9189-49aa-941e-1244d7eca36d`; note
  `6fff50d0-d07e-432c-b85b-c64feb4859fc`; checklist
  `494a91f3-5204-461f-8909-a6fa796d5c09`; lodging
  `f26ac9cb-db22-4f86-89fa-74803da719d1`; transport
  `827d90fb-a198-4c3f-9e07-2575cc1b1fcb`; item
  `572fb8fe-8e12-4443-8df3-623ee919a199` reordered to day 2. Cleanup: notes,
  checklists, lodging, transport and the trip each HTTP 204.
- NOT VERIFIED: no UI consumes these yet (P3); `ADVENTURELOG_ORIGIN` is still
  unset in the production env.

### P3 - planner UI: PASS

- Hypothesis: the admin planner can cover the Wanderlog-style loop (search,
  add, recommend, reorder, edit times, remove, notes, checklists, lodging,
  transport) with server-rendered forms, no client-side state.
- Change: the `/admin/travel/[collectionId]` page is now the full editor. Day
  plan with move up/down, inline time editing and a two-step remove; add-day
  form; place search; recommended stops (category + day, anchored on the day's
  first location or the trip's first point); notes; checklist item toggles and
  checklist creation; lodging and transport creation. Added `loading.tsx` and
  `error.tsx`. Layout is single-column on mobile and two columns from `lg`.
- Client: `getRecommendations` (zod-validated, category enum from the API) and
  trip location coordinates on `TripDetail`.
- Commands run: `pnpm vitest run` on the planner page (11 tests) and the client
  (30 tests); full gate `pnpm run test` -> 231 files / 1,917 tests passed;
  `pnpm exec tsc --noEmit` clean; `pnpm run lint` -> 0 errors, 2 pre-existing
  warnings.
- Live note: `GET /api/recommendations` on the real instance answers HTTP 503
  `upstream_error` ("No recommendation source is available right now"), so the
  degraded branch is what a real request hits today; the success branch is
  covered by the mocked client test. Every write the UI calls was live-verified
  in P2.
- NOT VERIFIED: recommendations with a working upstream source; real-browser
  and mobile layout (unit render only).

### P4 - simplify the travel admin: PASS

- Hypothesis: one table over every AdventureLog trip can replace the Next
  trip / Upcoming / Blog publishing duplication without losing a control.
- Change: `/admin/travel` now renders a single table (trip, dates, checklist,
  published state, linked post, actions) over `listTrips({limit:100})` rather
  than upcoming trips only, so past trips can be published or unpublished too.
  Each row has a publish form (slug + display flags) or an unpublish button.
  The linked-post column shows the post and wires `unlinkTripFromPostAction`;
  linking stays a compact form below the table. The unused `?error=` redirects
  are now surfaced as a banner. Four AdventureLog pills became one
  "Open AdventureLog ↗" link. When AdventureLog is down the page still lists
  published trips with their unpublish controls.
- DAL: `listTravelLinksWithPosts()` joins links to their post (title, slug).
- Removed: `getTravelOverview`, `UpcomingTrip` and `TravelOverview` from the
  client (the old page was their only consumer), plus their two obsolete tests;
  the unconfigured case is now tested through `listUpcomingTrips`.
- Commands run: `pnpm vitest run` on the travel page and DAL (10 tests); full
  gate `pnpm run test` -> 231 files / 1,919 tests passed;
  `pnpm exec tsc --noEmit` clean; `pnpm run lint` -> 0 errors, 2 pre-existing
  warnings.
- NOT VERIFIED: real-browser table layout; the publish button for a past trip
  is unit-rendered, not clicked live.

### P5 - admin shell and cleanup: PARTIAL

- Done: persistent admin shell in `web/src/app/admin/layout.tsx` with four
  nav items (Posts, Travel, Wishlist, Organize), account button and signed-in
  label; per-page `SiteHeader` and the five Dashboard back-pills removed.
  Categories/Tags/Seasons merged into `/admin/organize` tabs (panels and
  actions moved to `components/admin/taxonomy`, old routes redirect). The
  dashboard nav-card grid is gone. Five unused `/api/admin/posts*` routes were
  deleted after `git grep` showed no in-repo caller (their route tests went
  too); `[postId]/comments` and the revisions routes stay because the comments
  panel and revision history call them. `LinkEditorPanel` and `PostLinkPicker`
  had no production consumer and were deleted. The wishlist iOverlander
  prefill is its own form now (it used to submit the create form) and the raw
  post-id input is a post picker. The dashboard hides the auth hero when signed
  in, moved the inline editor to `/admin/posts/[postId]/edit` (the old redirect
  route is gone), dropped the stale GitHub/Cloudinary notes and the page-jump
  and page-size controls, and hides "Moderate comments" at 0 comments.
- Commands run: full gate after each chunk; final `pnpm run test` -> 225 files
  / 1,876 tests passed; `pnpm exec tsc --noEmit` clean; `pnpm run lint` -> 0
  errors, 2 pre-existing warnings.
- Remaining (not done, context budget): the wishlist still uses per-row inline
  edit forms instead of one shared add/edit form (drawer or detail page); the
  post editor's Song/External links/Series/Location fields are not yet
  collapsed under "Advanced", and its static prose boxes and unused import
  remain; the comments queue is still per-post rather than global/folded into
  post detail.
- NOT VERIFIED: browser layout of the new admin shell; all checks above are
  unit/render-level.

### P6 - public site trim: PARTIAL (owner decision applied)

- Owner decision (2026-12-14): "/travel: I haven't used any travel routes yet
  so you can delete if needed" -> delete, keeping `/trips/[slug]` canonical.
- Change: removed `web/src/app/(blog)/travel/page.tsx`; no header, footer or
  sitemap referenced it. ADR D7 and the runbook now say the index is gone and
  the offline shell keeps its cached-trip listing. The rest of P6 (shared
  layout, /explore merge, one map surface, bookmarks/account, auth stubs,
  cookies/privacy, about, author, copy-link, SEO pass) is not done.
- Commands run: `pnpm run test` -> 225 files / 1,875 tests passed;
  `pnpm exec tsc --noEmit` clean; `pnpm run lint` -> 0 errors, 2 pre-existing
  warnings.
- NOT VERIFIED: browser check of /travel returning 404 after deploy.

## Iteration 3 wrap-up - 2026-12-14

Owner instruction: delete `/travel` if unused, then merge, push and deploy.
That was done from `t3/travel-planner-admin-site-trim`:

- Merge commit `cf33c6e` on `main`, pushed to `origin/main`, host verified, and
  deployed as release `20261214T233837` (previous `20261214T204313`).
  Pre-migration backup `blog-20261214-2338.db`; ledger 30/30; 24 tables / 55
  indexes; schema verification passed.
- `ADVENTURELOG_ORIGIN=https://travel.jsquaredadventures.com` added to
  `/srv/blog/shared/.env` (backup `.env.bak-20261214-153734-adventurelog-origin`,
  mode 600 blog:blog) so planner deletes no longer hit Django's Origin check.
- Post-deploy checks: internal and public `/api/health` report `ok`,
  `jsquared-blog.service` active, `/travel` -> 404, `/admin` -> 200.
- NOT VERIFIED: no published trip exists yet, so `/trips/[slug]` has no live
  page to check; real-browser planner/admin layout; recommendations against a
  working upstream source (the instance answers 503 `upstream_error`); e2e.

### Remaining queue for a continuation session

- P5 remainder: one shared wishlist add/edit form (drawer or detail page);
  post-editor "Advanced" collapse for Song/External links/Series/Location plus
  the static prose boxes and unused import; comments queue global or folded
  into post detail.
- P6 remainder: shared `(blog)/layout.tsx` + PageHero/TaxonomyCard/SeasonIcon;
  merge /categories + /tags + /series indexes into /explore with 308s; one map
  surface with a Stories/Wishlist toggle; fold /bookmarks into /account as a
  Saved tab; collapse password/email auth pages into redirect stubs; merge
  /cookies into /privacy; slim /about interest cards; trim /author/[id]; remove
  the adjacent CopyLinkButton; SEO consistency pass. (`/travel` is done.)
- P7: e2e, final gates, and any further doc updates.

## Iteration 4 - 2026-12-14 - continuation: P5 remainder, P6 trim, P7 gates

Workspace: `t3-2afc891b-c4e5aa9891477b8e` on branch
`t3/site-trim-continuation`, cut from `main` after the iteration 3 deploy
(`7db3474`). Committed as `bc59229` (admin), `900e968` (site) and `dbf5195`
(docs), merged into `main` as `425595c`, and pushed to `origin/main`
(`7db3474..425595c`). Deployed as release `20261215T033939` (previous `20261214T233837`) from merge commit `59dd59d`: pre-migration backup `blog-20261215-0339.db`, ledger 30/30, 24 tables / 55 indexes, schema verification passed, internal and public `/api/health` ok, `jsquared-blog.service` active, and the 308 redirects plus `/explore`, `/map`, `/map?show=wishlist`, `/account?tab=saved` and `/privacy` verified live.

### P5 remainder - admin cleanup: PASS

- Wishlist: one shared `web/src/components/admin/wishlist-place-form.tsx`
  serves both `/admin/wishlist` (create) and the new
  `/admin/wishlist/[placeId]` page (edit, link a post, delete). The row list
  replaced the per-row inline forms; delete redirects to `/admin/wishlist`.
  `web/src/server/dal/admin-wishlist-places.ts` and
  `web/src/app/admin/wishlist/actions.ts` carry the needed queries/actions.
  Tests: `admin-wishlist-page.test.tsx`,
  `admin-wishlist-detail-page.test.tsx`, `admin-wishlist-actions.test.ts`.
- Post editor: Song, Series, Location and External Links collapsed under one
  `<details data-testid="post-editor-advanced">` titled "Advanced" in
  `web/src/components/admin/post-editor-form.tsx`; the static prose boxes and
  unused `getContentConversionWarnings` import removed. Test:
  `web/tests/unit/post-editor-form.test.tsx`.
- Comments: the standalone `/admin/posts/[postId]/comments` route is now a
  redirect stub to `/admin/posts/[postId]/edit#comments`; the comments panel
  renders inside the post edit page and the dashboard "Moderate comments" link
  targets the edit page anchor. Tests updated:
  `admin-post-comments-page.test.tsx`, `admin-post-edit-page.test.tsx`.
- NOT VERIFIED: browser layout of the wishlist detail page and the editor
  disclosure (unit/render only).

### P6 - public site trim: PASS

- Shared shell: new `web/src/app/(blog)/layout.tsx` renders one `SiteHeader`
  and the per-page headers were removed from 23 pages. New shared
  `web/src/components/blog/page-hero.tsx`, `taxonomy-card.tsx` and
  `season-icon.tsx` back the explore/taxonomy pages, loading states and feeds.
- Taxonomy hub: `/categories`, `/tags` and `/series` indexes merged into the
  new `/explore` page; all three routes are `permanentRedirect("/explore")`
  (308) stubs. Header/footer/not-found/sitemap links updated.
- Map: `/map` is the single map surface with a Stories ⇄ Wishlist toggle
  (`?show=wishlist`); `/wishlist` now renders pinned + grouped lists only and
  links to `/map?show=wishlist`. The embedded map was removed from `/wishlist`.
- Account: `/bookmarks` folded into `/account?tab=saved` via the new
  `web/src/app/account/saved-posts.tsx` client component and Saved tab in
  `account-settings.tsx`; `/bookmarks` is a 308 redirect to
  `/account?tab=saved`, and the account login redirect preserves the tab.
- Auth and legal: `forgot-password`, `reset-password` and `verify-email` are
  308 stubs to `/login`; `/cookies` is a 308 stub to `/privacy#cookies` with
  the cookie content merged into `/privacy` and its effective date set to
  December 14, 2026.
- Trims: `/about` interest cards slimmed to `/explore#categories` links;
  `/author/[id]` comment excerpts removed (counts remain); the adjacent
  `CopyLinkButton` removed and `web/src/components/blog/copy-link-button.tsx`
  deleted.
- SEO: `web/src/app/sitemap.ts` now lists `/explore`, `/terms`, author
  profiles, wishlist detail slugs and published trips; `web/src/app/robots.ts`
  allows `/explore`, `/trips/*`, `/privacy`, `/terms`, `/accessibility` and
  keeps every detail route allowed. No indexable URL was removed.
- Tests added/updated: `blog-layout.test.tsx`, `explore-page.test.tsx`,
  `explore-redirects.test.tsx`, `series-index-redirect.test.tsx`,
  `retired-route-redirects.test.tsx`, `robots.test.ts`, plus updated
  `account-page`, `account-settings`, `admin-wishlist-*`, `map-page`,
  `sitemap`, `site-header`, `site-footer`, `mobile-nav`, page tests and
  `bookmarks-page` (now asserting the redirect). E2E specs
  (`smoke.spec.ts`, `public-bookmarks-error-states.spec.ts`,
  `helpers/admin.ts`) were updated for `/account?tab=saved` and
  `/admin/posts/[postId]/edit#comments` but not run.
- NOT VERIFIED: browser layout of `/explore`, `/map?show=wishlist`, the Saved
  tab and the redirect stubs; e2e.

### P7 - gates and handoff: PARTIAL (e2e not run)

- Gate from `web/`:
  - `pnpm run test` -> 235 files / 1,889 tests passed.
  - `pnpm exec tsc --noEmit` -> clean.
  - `pnpm run lint` -> 0 errors, 2 pre-existing warnings
    (`cdn-image.tsx:79`, `worker-entry.ts:129`).
- Docs updated: `docs/INDEX.md`, `docs/CHANGELOG.md`,
  `docs/ADVENTURELOG-INTEGRATION.md` status, `docs/runbooks/adventurelog.md`,
  root `AGENTS.md` test counts, and stale route/component references in
  `docs/ARCHITECTURE.md`, `docs/CODING.md` and `README.md`.
- NOT VERIFIED: `pnpm run test:e2e`. Playwright's webServer uses the dummy env
  from `.env.test.example` (unreachable test DB), and this worktree has no
  runnable local database, so the updated specs were not executed.
- Merge, push and deploy done: merge commit `425595c` on `main`, pushed to
  `origin/main` (`7db3474..425595c`), docs record `59dd59d`, then
  `sudo deploy/blog/verify-host.sh` passed and
  `sudo deploy/blog/deploy.sh 59dd59d` deployed release `20261215T033939`
  (previous `20261214T233837`).
