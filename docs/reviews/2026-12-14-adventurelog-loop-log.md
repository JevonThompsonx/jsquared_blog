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
