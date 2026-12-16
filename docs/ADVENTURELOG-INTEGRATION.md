# ADR: AdventureLog travel integration

|                  |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status           | Accepted; implemented Phases 1–7 (2–3 completed by the owner), Phase 8 docs/gates green locally (unit/type/lint green; e2e 68 passed / 1 skipped, only remote hosted AuthKit smoke skipped; T4.10 complete). Automated sync deliberately not scheduled. Phase 7 deployed to production in release `20261214T204313` (merge commit `1d8715a`); the in-blog planner deployed in `20261214T233837` (merge commit `cf33c6e`). The continuation admin cleanup and public site trim are deployed in release `20261215T033939` (merge commit `59dd59d`); e2e verification merged as `3ff91ae` and the authenticated follow-up as `7affcd5`, both pushed to `origin/main` and deployed in release `20261215T055901` (commit `f74fdc6`). |
| Date             | 2026-12-14                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Scope            | `jsquared_blog` + a self-hosted AdventureLog instance on templetonbak                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| External project | [`seanmorley15/AdventureLog`](https://github.com/seanmorley15/AdventureLog), GPL-3.0, v0.14.0 "Abisko" at investigation time                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

## Context

The blog has outgrown a simple wishlist. It already has `wishlist_places`
(pins, visited flag, public flag, linked post, parent places), a MapLibre
"Adventure Map", public wishlist pages, iOverlander imports and an admin
editor. The retired route planner now redirects to `/wishlist`. There is no
trip planning, day-by-day itinerary, lodging/transport, packing lists,
collaboration or offline trip access.

AdventureLog is a self-hosted travel tracker and planner that covers those
gaps, with a documented REST API, an MCP server, OIDC login, an embeddable map,
and an installable PWA. Rather than rebuild it, this project runs it as a
sibling service and integrates narrowly where the blog adds value: admin
entry points, native public pages, post linking, wishlist sync and offline
reading.

## Decision

Run AdventureLog as a separate self-hosted service alongside the blog, and
integrate through its API only. Do not copy its GPL-3.0 frontend code into the
blog, and do not merge its PostgreSQL/PostGIS database with the blog's
SQLite/libSQL database.

| Area         | Decision                                                                                                                                                                       |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Host         | templetonbak, Docker Compose: AdventureLog AIO container + PostGIS, media on a local Docker volume                                                                             |
| Address      | `travel.jsquaredadventures.com` through the existing `templetonbak` Cloudflare Tunnel                                                                                          |
| Access       | Try WorkOS Connect as OIDC identity provider; fallback invite-only AdventureLog local accounts                                                                                 |
| Users        | Owner plus invited travel companions (editors/viewers)                                                                                                                         |
| Visibility   | Admin-only at launch; public trip pages only after the workflow is proven                                                                                                      |
| Blog admin   | Travel entry plus a read-only widget: upcoming trips, countdown, checklist progress                                                                                            |
| Public pages | Native Next.js trip pages rendered from the API (`/trips/[slug]`), not iframes; the `/travel` index was removed by owner decision (2026-12-14)                                 |
| Wishlist     | Two-way sync with field-level ownership; run by a scheduled T3 automation                                                                                                      |
| PWA          | Two installs accepted: the blog PWA plus AdventureLog's own PWA                                                                                                                |
| Offline      | Read-only trip data in the blog PWA (IndexedDB cache, not the HTTP cache)                                                                                                      |
| AI           | AdventureLog MCP server wired into OpenCode and T3                                                                                                                             |
| Media        | Immich for photos (link integration in AdventureLog, plus a blog admin picker that copies chosen previews into local media); AdventureLog local volume for uploads/attachments |
| Backups      | Existing blog backup target: Postgres dump + media archive, restic-snapshotted                                                                                                 |

## Architecture

```
                         Cloudflare (DNS, TLS, WAF)
                           │                    │
        jsquaredadventures.com           travel.jsquaredadventures.com
                           │                    │
                 templetonbak tunnel (ede2f4c2-…)
                     │                        │
        127.0.0.1:3010              127.0.0.1:8015
        jsquared-blog.service       docker: adventurelog (AIO)
                     │                        │
        /srv/blog/shared/blog.db        postgres/postgis container
        /srv/blog/shared/media          media volume
```

- The blog stays a systemd Node service. AdventureLog runs under Docker with
  `restart: unless-stopped`, so it returns after the daily ~04:00 reboot.
- Docker containers on templetonbak have no Mesh route (fail closed); the
  Cloudflare Tunnel runs on the host, so ingress is a loopback port plus a
  tunnel rule, exactly like the blog.
- The blog talks to AdventureLog server-side over the loopback address. No
  CORS, no browser-side API key, no new CSP `connect-src` origin.

## Detailed decisions

### D1. Deployment shape

Use the standard all-in-one deployment (`docker-compose.yml` upstream): one
`app` container (nginx + SvelteKit + Django) and one `postgis/postgis:16-3.5`
database. Pin the image tag or digest; never track `latest` in production.
Host path `/srv/adventurelog` for environment, backups and bind-mounted media.
The repo keeps the deployable artifacts under `deploy/adventurelog/`, matching
the existing `deploy/blog/` and `deploy/listmonk/` convention.

Environment: `SITE_URL=https://travel.jsquaredadventures.com`,
`HOST_PORT=8015`, `DISABLE_REGISTRATION=True`, `ALLOW_PUBLIC_ACCESS=False`,
generated `POSTGRES_PASSWORD`, admin bootstrap credentials stored nowhere in
git.

### D2. Ingress

Add one ingress entry on the host's `cloudflared` configuration for
`travel.jsquaredadventures.com` → `http://127.0.0.1:8015`, plus the matching
tunnel-managed DNS record. No public `*.workers.dev` or direct port exposure.
The owner authorized the agent to make these Cloudflare changes.

### D3. Identity

Preferred: create a WorkOS Connect OAuth/OIDC application whose discovery
endpoint (`/.well-known/openid-configuration`) AdventureLog can consume as a
generic OIDC provider (AdventureLog supports any OIDC provider through allauth
social applications). **This is unverified** for the current WorkOS plan and
must be tested before it is promised.

Fallback: invite-only AdventureLog accounts (registration disabled) for the
owner and companions. No shared passwords; use passkeys or long passwords in a
password manager.

### D4. Media

AdventureLog's Immich integration links photos from an existing Immich server.
Uploads and attachments continue to use AdventureLog's own media storage
(local Docker volume). The Immich base URL and API key are operational
secrets, not repo content. If Immich is unreachable, AdventureLog must keep
working; linking is optional.

The blog also has its own admin-only Immich picker (2026-12-15) for post
featured/gallery/inline images and wishlist image fields. It uses
`IMMICH_URL` + `IMMICH_API_KEY` (server-only, optional) and copies the chosen
1920px preview into local media as WebP, so published pages never call Immich
and never receive the key. The key needs `album.read`, `asset.read`,
`asset.view` and, for album links, `sharedLink.read`; `sharedLink.create` lets
the editor create a missing album link. A dedicated blog key is preferred over
reusing AdventureLog's. Deployed in release `20261215T065027` (commit
`378a926`).

The album list also backs an album-link attachment in the post editor
(Advanced → Immich album, 2026-12-15), stored in `posts.external_gallery_url` /
`external_gallery_label` and rendered as a pill link on the post. The albums
route reads the album's public share link when the key allows it
(`sharedLink.read`) and the editor fills it in on selection; when an album has no
link, the editor can create one (`sharedLink.create`). Password-protected or
expired links are skipped, and `hasSharedLink` lets the editor warn when no
public link exists yet.

### D5. Data ownership and the wishlist sync contract

The two systems hold different truths. The sync is field-level:

| Field                                                                                       | Owner                                                          |
| ------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `visited`, `visitedYear`                                                                    | AdventureLog (derived from visits; year from the latest visit) |
| `locationLat`, `locationLng`                                                                | AdventureLog (the location point)                              |
| `name`, `locationName`, `description`                                                       | Wishlist (blog presentation)                                   |
| `isPublic`, `detailSlug`, `detailLevel`, `imageUrl`, `isPinned`, `sortOrder`, `externalUrl` | Wishlist                                                       |

Rules:

1. **Identity mapping.** Add `wishlist_places.adventurelog_location_id`
   (text, nullable, unique index). Initial import matches an existing
   AdventureLog location by mapped id, then by normalized name within 150 m;
   otherwise it creates one. Never match by name alone across regions.
2. **No automatic imports of private locations.** Only mapped places sync
   automatically. Unmapped AdventureLog locations appear in the admin widget
   as candidates for one-click linking. This keeps private trip places out of
   the blog by default.
3. **Idempotence.** Each side stores its last-seen `updated_at`/version.
   Updates to AdventureLog use `If-Match` and handle `412 precondition_failed`
   by re-reading `current`, re-applying only owned fields, and retrying once.
4. **No automatic deletes.** Deleted or missing records are flagged for admin
   review, never silently removed on either side.
5. **Runs.** Hourly T3 scheduled automation by default, with a dry-run mode
   and a JSON summary (created/updated/skipped/conflicts) written to a log.
6. The wishlist table keeps serving `/map` and `/wishlist`; nothing public
   changes shape at launch.

### D6. Blog admin integration

- A Travel entry in the admin surface linking to AdventureLog (dashboard,
  trips, map, calendar).
- A read-only widget on `/admin/travel`: upcoming trips, days until the next
  trip, checklist progress for the next trip.
- Server-side API client with `ADVENTURELOG_BASE_URL` and
  `ADVENTURELOG_API_KEY` (server-only env, never `NEXT_PUBLIC_*`), a short
  timeout, and fail-soft rendering ("temporarily unavailable") when the service
  is down.
- The API key is full-account access (AdventureLog has no read-only keys yet).
  Use one dedicated key named `blog-integration`, stored in
  `/srv/blog/shared/.env` (600 `blog:blog`), rotated if exposed, and never
  logged.

### D7. Native trip pages

`/trips/[slug]` (detail) is a Next.js Server Component that reads AdventureLog
through the server-side client. The `/travel` index was removed by owner
decision (2026-12-14): unpublished trips are admin previews on their slug, and
there is no separate public index. At launch the pages require an admin session
(`requireAdminSession`). Publishing is controlled on the blog side by an
allowlist table (`travel_published_trips`: collection id, slug, published_at,
per-field display flags), per the owner's decision that the blog admin picks
each trip. AdventureLog story visibility is not trusted as the publishing
switch. Costs and reservation details default to hidden on public pages.

### D8. Post linking

Add a `post_travel_links` join table (post id, target type `trip`|`location`,
target id, label). The post editor gets a picker; the post page shows the linked
trip/location card. The existing wishlist `linked_post_id` stays as it is.

### D9. Offline reading in the blog PWA

The blog service worker deliberately never caches `/admin` or `/api`
responses, and `Cache-Control: private/no-store` responses are refused. Private
trip data therefore must not ride the HTTP cache.

Design: a small IndexedDB read cache populated by the trip pages when an admin
views a trip. It stores trip days/stops, notes/checklists, lodging/transport,
and a `fetchedAt` timestamp. The page shows a staleness banner offline and a
"refresh" action online. The cache is cleared on sign-out. The service worker
only keeps caching the app shell and static assets. No offline writes in this
phase.

### D10. MCP and AI tooling

Run `ghcr.io/seanmorley15/adventurelog-mcp` on loopback (port 8017),
`MCP_ALLOW_DESTRUCTIVE=false`, `ADVENTURELOG_URL=http://host.docker.internal`-
style reachability or the host network, one API key per client. Register it:

- OpenCode: MCP server entry in `~/.config/opencode/opencode.json` (HTTP
  transport, header credential, key from a 0600 file).
- T3: `t3_mcp_server_update`.

Keep the MCP endpoint off the public internet.

### D11. Backups, upgrades, operations

- `adventurelog-backup.timer` (root) daily: `pg_dump` from the database
  container, archive of the media volume, 14-day retention, written where the
  existing restic job snapshots it. The blog's own backup timer stays as is.
- Restore must be rehearsed once before the service is trusted: restore the
  dump into a scratch database and list a trip.
- Upgrades are manual and pinned: read the upstream changelog, take a backup,
  `docker compose pull && docker compose up -d`, verify `/health/` and a login.
  PostGIS major upgrades require a dump/restore, not an in-place image bump.
- Pre-flight resource check on templetonbak (`free -h`, `df -h`): upstream
  asks for 2 GB RAM on first boot.

## Alternatives considered

| Alternative                                             | Why rejected                                                                                                                               |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Rebuild the travel UI inside the blog                   | Months of work to match an existing mature app; the integration is cheaper and reversible                                                  |
| Host AdventureLog under a blog subpath for a single PWA | SvelteKit base path is not a verified supported configuration, the AIO nginx serves root, and the root service worker scope would conflict |
| Embed AdventureLog pages in an iframe                   | Weak SEO and offline story, third-party cookie behavior, CSP `frame-src` changes; native pages are better for a blog                       |
| Merge databases or copy models into Drizzle             | Two runtimes with incompatible databases; creates a fork of someone else's schema                                                          |
| Copy AdventureLog's frontend code                       | GPL-3.0 would apply to the copied files; an independent API client stays clean                                                             |
| Cloudflare Access as the only gate                      | The owner chose WorkOS SSO first; Access remains an optional belt-and-braces outer gate                                                    |
| Store media in R2                                       | The owner has Immich and chose it for photos; uploads stay local for simplicity                                                            |

## Security and privacy

- Travel data is private by default (`ALLOW_PUBLIC_ACCESS=False`, admin-only
  blog pages). Public trip pages are opt-in per trip.
- API key: server-only env, 600 file, never in logs, repo, prompts or reports.
- No browser-side calls to AdventureLog; CSP unchanged.
- Offline cache holds private data in the browser profile; clear on sign-out
  and document the shared-device caveat.
- Guest links are not enabled at launch.
- The travel subdomain is internet-reachable but gated by AdventureLog login
  (and WorkOS if D3 succeeds). Adding Cloudflare Access later is a one-rule
  change.

## Implementation phases

| Phase | Work                                                      | Acceptance criteria                                                                                   | Estimate |
| ----- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | -------- |
| 1     | Deploy the stack, tunnel route, DNS, backups              | Login works; a trip with days/stops persists across a container restart; backup restores into scratch | 2–3 h    |
| 2     | WorkOS OIDC attempt, fallback accounts                    | Owner and one companion can sign in                                                                   | 1–2 h    |
| 3     | Immich linking, MCP container, OpenCode + T3 registration | Assistant creates a trip day through MCP; a photo links                                               | 1–2 h    |
| 4     | Admin travel widget and links                             | Widget shows real data and degrades when AdventureLog is down; unit tests pass                        | 3–4 h    |
| 5     | Native trip pages, publish allowlist, post linking        | Admin-only page renders; a published trip is public; a post shows its linked trip                     | 4–6 h    |
| 6     | Wishlist two-way sync automation                          | Dry run shows the diff; edits converge; no duplicates after two runs                                  | 4–6 h    |
| 7     | Offline read cache                                        | Trip days, notes, checklists, lodging/transport readable with the network off, with staleness shown   | 4–8 h    |
| 8     | Docs, runbook, full gates                                 | `pnpm run test`, `tsc --noEmit`, `lint` pass; INDEX/AGENTS/CHANGELOG updated                          | 2–3 h    |

Estimates are rough and exclude waiting on upstream or deployment surprises.

### Implementation status (2026-12-14)

| Phase | Status                                                                                                                                                                                                                                                                                |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | PASS - stack, tunnel, backups, restore rehearsal                                                                                                                                                                                                                                      |
| 2     | PASS - WorkOS OIDC configured; owner signed in                                                                                                                                                                                                                                        |
| 3     | PARTIAL - MCP done and registered in OpenCode; Immich saved but photo linking not exercised; T3 registration optional                                                                                                                                                                 |
| 4     | PASS - widget, publish controls, post-link picker                                                                                                                                                                                                                                     |
| 5     | PASS - allowlist pages and post cards                                                                                                                                                                                                                                                 |
| 6     | PASS - core, migration 0029, manual runner applied and converged; no automation by decision                                                                                                                                                                                           |
| 7     | PASS - IndexedDB read cache (days/stops, notes/checklists, lodging/transport, fetchedAt), precached offline shell, offline staleness banner, online refresh, cache cleared on sign-out; trip/travel HTML never HTTP-cached. Deployed in release `20261214T204313` (commit `1d8715a`). |
| 8     | PASS (local) - docs updated; unit/type/lint gates green (235 files / 1,891 tests); e2e 68 passed / 1 skipped (only hosted AuthKit remote smoke skipped); T4.10 admin editor spec added and passing; hosted AuthKit smoke needs remote HTTPS                                           |

### In-blog planner (2026-12-14)

The blog is now the primary planning UI. `/admin/travel/[collectionId]` edits
AdventureLog trips through the write client (days and itinerary items, notes,
checklists, lodging, transport, place search and recommendations), while
`/admin/travel` is a single trip table with publishing controls. AdventureLog's
own UI remains the escape hatch. The public `/travel` index was removed by owner
decision; `/trips/[slug]` is canonical. Deployed in release `20261214T233837`
(merge commit `cf33c6e`).

### Admin cleanup and public site trim (2026-12-14 continuation)

On branch `t3/site-trim-continuation` (commits `bc59229`, `900e968`,
`dbf5195`; merged as `425595c`; deployed in release `20261215T033939`): one
shared
`WishlistPlaceForm` with `/admin/wishlist/[placeId]`; the post editor's
advanced fields collapsed under "Advanced"; the per-post comments queue folded
into `/admin/posts/[postId]/edit#comments`; one shared `(blog)/layout.tsx`
header with `PageHero`/`TaxonomyCard`/`SeasonIcon`; `/categories`, `/tags` and
`/series` indexes merged into `/explore` (308 redirects); `/map` as the single
map surface with a Stories ⇄ Wishlist toggle; `/bookmarks` folded into
`/account?tab=saved` (308 redirect); auth recovery pages collapsed to
`/login`; `/cookies` merged into `/privacy#cookies`; `/about` and
`/author/[id]` trims; adjacent
`CopyLinkButton` removed; sitemap and robots aligned. Gates: 235 files / 1,891
tests, typecheck clean, lint 0 errors. E2E verified locally on
`t3/e2e-verification-site-trim` (merged as `3ff91ae`, authenticated follow-up
merged as `7affcd5`, pushed to `origin/main` and deployed in release
`20261215T055901` from commit `f74fdc6`): 68 passed / 1 skipped (only the
hosted AuthKit signup smoke needs a remote HTTPS run). T4.10
`web/tests/e2e/admin-editor.spec.ts` passes; real-browser spot checks passed for
public trim routes, the signed-out and signed-in admin shell, wishlist detail
page, editor `Advanced` disclosure and `Saved` tab. See the iteration 4 entry in
[`docs/reviews/2026-12-14-adventurelog-loop-log.md`](./reviews/2026-12-14-adventurelog-loop-log.md)
and [`docs/reviews/2026-12-15-e2e-loop-log.md`](./reviews/2026-12-15-e2e-loop-log.md).

Operating instructions, including how to run the sync by hand and rebuild its
bundle, are in [`docs/runbooks/adventurelog.md`](./runbooks/adventurelog.md).
Integration worth is assessed in
[`docs/decisions/2026-12-14-adventurelog-integrations.md`](./decisions/2026-12-14-adventurelog-integrations.md).

## Verification gates (before or during implementation)

| Item                                                                         | Status                                                                           |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| WorkOS Connect can act as AdventureLog's OIDC provider                       | UNKNOWN — verify in WorkOS dashboard first                                       |
| Immich integration semantics (link vs upload) and credentials                | UNKNOWN — verify against the running instance                                    |
| templetonbak RAM/disk headroom for the stack                                 | UNKNOWN — measure before deploy                                                  |
| Exact allauth OIDC callback path for the social application                  | UNKNOWN — read from the AdventureLog admin/provider guide                        |
| AdventureLog API key creation in v0.14                                       | PROVEN (documented in `documentation/docs/configuration/api_keys.md`)            |
| REST API covers collections, days, itinerary, lodging, transport, checklists | PROVEN (routers in `backend/server/adventures/urls.py`)                          |
| PWA manifest and service worker exist upstream                               | PROVEN (`frontend/static/manifest.json`, `frontend/src/service-worker/indes.ts`) |
| MCP server image and env                                                     | PROVEN (documented in `documentation/docs/configuration/mcp_server.md`)          |
| No app webhooks; sync must poll                                              | PROVEN (only Stripe billing has a webhook)                                       |

## Open questions (non-blocking)

- Immich base URL and where its API key is stored.
- Sync cadence (hourly proposed) and whether a manual "sync now" button is wanted.
- Exact field display flags for public trip pages (costs, reservations, notes).
- Whether to add Cloudflare Access as an outer gate later.

## Evidence appendix

Investigated 2026-12-14 from a shallow clone of the upstream repository and
the local blog checkout:

- Upstream: `README.md`, `docker-compose.yml`, `docker/docker-compose.advanced.yml`,
  `.env.example`, `backend/server/API.md`, `backend/server/main/api_urls.py`,
  `backend/server/adventures/urls.py`, `backend/server/openapi/schema.yaml`,
  `frontend/static/manifest.json`, `frontend/src/service-worker/indes.ts`,
  `frontend/src/app.html`, `documentation/docs/{configuration,usage,install,troubleshooting}/*`.
- Blog: `web/src/drizzle/schema.ts`, `web/src/app/(blog)/{map,wishlist,route-planner}`,
  `web/src/app/admin/*`, `web/src/app/manifest.ts`, `web/public/sw.js`,
  `web/src/components/pwa-registry.tsx`, `web/src/proxy.ts`,
  `docs/runbooks/local-origin.md`, `CLOUDFLARE.md`.
