# J² Adventures — Changelog

> **For any agent opening this repo:** This file logs completed work. When you finish a branch, add an entry here. Format follows [Keep a Changelog](https://keepachangelog.com/).

**Format:** Each entry groups changes by branch. Within a branch, items are grouped by type (Added, Changed, Fixed, Removed, Security).

---

## [Unreleased] — 2026-11-26

### Dependabot settings and jsdom 31 (2026-12-24)

- **Fixed** Dependabot opening every update twice: one entry now covers the pnpm workspace. The `/web` entry's pull requests also left the lockfile out of date, and the TypeScript 7 rule covered only that entry.
- **Added** a seven-day `cooldown`, so new releases wait before Dependabot proposes them. Security updates are not delayed. See the [Dependabot options reference](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference#cooldown-).
- **Changed** `jsdom` to 31.3.0 (PR #101, test tool only). The other 18 updates (PR #98) wait, because all of them are younger than seven days.
- **Security** overrode `cross-spawn` to 7.1.1 or later. It clears one critical and two high advisories in the lint tools (Windows only, never shipped). `pnpm audit` now reports 1 moderate and 1 low; `pnpm audit --prod` is unchanged at 1 low.
- **Verified** `pnpm run test` → 231 files / 1,931 tests; `pnpm exec tsc --noEmit` clean; `pnpm run lint` 0 errors (2 pre-existing warnings); `pnpm run build:node` succeeds.

### Unused categories and tags (2026-12-23)

- **Removed** through migration `0035_remove_unused_taxonomy` (deployed as `ceea6cd` and checked on the live site): the categories Hiking and Camping and the tags "adventure" and "luxury", unless a post or draft uses them. Saved revisions that point at a deleted category lose that pointer.
- **Verified** `pnpm run test` → 231 files / 1,931 tests; `pnpm exec tsc --noEmit` clean; `pnpm run lint` 0 errors (2 pre-existing warnings); `db:migrate:node` and `db:verify` pass on the e2e database.

### Test account cleanup (2026-12-23)

- **Removed** through migration `0034_remove_test_accounts` (deployed as `643e4a2` and checked on the live site): the accounts `wishlist-seed-admin`, `e2e-admin-author` and `e2e-commenter`, left by old seed and e2e scripts. An account that owns content or has a WorkOS sign-in is kept whole.
- **Verified** `pnpm run test` → 231 files / 1,930 tests; `pnpm exec tsc --noEmit` clean; `pnpm run lint` 0 errors (2 pre-existing warnings); a rehearsal with `db:migrate:node` and `db:verify` on a database at the live schema version removed only those accounts and left no dangling references.

### Homepage wishlist section (2026-12-23)

- **Changed** the homepage to leave out the "A few pins are still daydreams" section while the public wishlist is empty or cannot be loaded. It returns when an unvisited public place exists. Requested by the owner.
- **Verified** the two new tests failed first; `pnpm run test` → 231 files / 1,928 tests; `pnpm run test:e2e` → 61 passed, 16 skipped (admin fixture needed); `pnpm exec tsc --noEmit` clean; `pnpm run lint` 0 errors (2 pre-existing warnings); `pnpm run build:node` succeeds.

### Generated content cleanup and sitemap fix (2026-12-23)

- **Removed** through migration `0032_remove_generated_content` (deployed as `b5a8c33`): the seeded wishlist places, the seeded categories no post uses, and five unused tags with generated descriptions. "Van Life" and "Local" keep their names and lose their generated descriptions.
- **Fixed** the wishlist part of that cleanup with migration `0033_remove_original_wishlist_seed`: production still had the seed ids used before 2026-12-14, so 0032 missed the sample places. Deployed as `a0a1217` and checked on the live site.
- **Fixed** the sitemap, which listed two test fixture posts after release `ea75151`. It was prerendered on the build machine, where a cached test database query was reused. It is now generated per request.
- **Verified** `pnpm run test` → 231 files / 1,926 tests; `pnpm run test:e2e` → 61 passed, 16 skipped (admin fixture needed); `pnpm exec tsc --noEmit` clean; `pnpm run lint` 0 errors (2 pre-existing warnings); `pnpm run build:node` succeeds and marks `/sitemap.xml` dynamic.

### Test content cleanup and major dependency updates (2026-12-23)

- **Removed** public test content through migration `0031_remove_test_content`: five test wishlist places, the tag "elllo", two test tag descriptions and five invented series. Rows that real content uses are skipped. Deployed and checked on the live site the same day.
- **Added** a guard so the development seed scripts accept only a local SQLite file outside `/srv`.
- **Changed** `@sentry/nextjs` to 11.27.0 (PR #94), `emoji-picker-react` to 5.2.1 and `dotenv` to 18.0.10.
- **Security** Sentry 11 collects user info, cookies, headers, bodies and database values by default. `web/src/lib/sentry-privacy.ts` switches every category off, and the build fails if Sentry adds one. `pnpm audit --prod` now reports 1 low advisory (GHSA-3924-r96c-gp9w).
- **Removed** the unused `@sentry/cli` and `vercel` dev dependencies, and the `github-actions` Dependabot block (there are no workflows). Dependabot now ignores TypeScript majors until the lint tools support version 7.
- **Decided** (owner) to keep the Cloudflare Web Analytics beacon, disclosed on `/privacy`.
- **Fixed** the pin on `@next/bundle-analyzer`: the audit entry below says it was held back, but the lockfile had 16.5.3, then six days old. It is now 16.5.2.
- **Verified** `pnpm run test` → 231 files / 1,922 tests; `pnpm run test:e2e` → 61 passed, 16 skipped (admin fixture needed); `pnpm exec tsc --noEmit` clean; `pnpm run lint` 0 errors (2 pre-existing warnings); `pnpm run build:node` succeeds.

### Site audit: what it promises against what it does (2026-12-23)

- **Fixed** link styling site-wide: an unlayered `a { color: inherit }` rule overrode every Tailwind text colour and hover underline on links.
- **Fixed** post cards without a photo. The fallback pointed at `placehold.co`, which `next/image` rejects, so the homepage crashed in development. Cards now show a local gradient. Uncategorised posts link to Explore instead of a missing archive.
- **Fixed** the map worker, which was MapLibre 6.19.0 running against a newer library. It is now the 6.22.0 file, and a test keeps the two in step.
- **Fixed** search results that stayed hidden without JavaScript, and made the page's search form work without it. The map and search `loading.tsx` skeletons caused it and are gone.
- **Fixed** dark-mode contrast (404, error and avatars), undersized date buttons, a clipped search placeholder, and Enter keys in the admin editor that fired while composing Japanese, Chinese or Korean text.
- **Added** the consent banner (T3.2a). Analytics, browser error reports, maps and media load only with permission or a click. The site no longer opens connections to Stadia and Cloudinary on every page.
- **Added** each author's stories to their page, place names to search, and outside links to posts without a map.
- **Changed** Explore, the sitemap and search suggestions to show only categories, tags, series and authors with published stories. Empty archives are `noindex`.
- **Changed** `/privacy` to match reality: removed false Cloudflare Access claims, and disclosed YouTube, Vimeo and the Cloudflare Web Analytics beacon.
- **Removed** view counting (owner decision 2026-12-15): endpoint, tracker, cookies and displays. The `view_count` column stays.
- **Security** merged the grouped dependency update (GitHub PR #96) and overrode `domutils`. `pnpm audit --prod` went from 2 high and 7 moderate to 0 high and 3 moderate, all through `@sentry/nextjs`. Releases younger than seven days were held back (`next`, `eslint-config-next`, `@next/bundle-analyzer`, `@cloudflare/vite-plugin`).
- **Added** `pnpm run seed:e2e` and `public-pages-quality.spec.ts` (axe in both themes, no sideways scroll at 320, 768 and 1280 px, no third party before consent, reading without JavaScript).
- **Added** `.mwgrc`, which opts this repository out of telemetry from Google's Modern Web Guidance tool. That tool's guides informed this pass.
- **Verified** `pnpm run test` → 229 files / 1,915 tests; `pnpm run test:e2e` → 61 passed, 16 skipped (admin fixture needed); `pnpm exec tsc --noEmit` clean; `pnpm run lint` 0 errors (2 pre-existing warnings); `pnpm run build:node` succeeds.

### Test suite prune (2026-12-16)

- **Removed** 15 unit test files that could not catch a real regression, after auditing all 240: exact duplicates (`account-saved-tab` vs the superset `saved-posts-tab`; the categories/tags/series redirect tests vs the table-driven `explore-redirects`), tautologies (E2E fixture constants asserted against their own literals, loading-skeleton CSS class names, static-page prose regexes), dead-deployment config parity (Vercel cron schedules, on a suspended rollback path), CI YAML string mirrors, dependency-version policy checks, and test-harness internals already covered by the effective Playwright config tests.
- **Kept** the substantive suite: security boundaries (WorkOS host/allowlist/redirect validation, CSRF, admin trust), DAL and migration integrity, route status codes, sanitization, and component branch behaviour.
- **Verified** `cd web && pnpm run test` → 229 files / 1,906 tests passed; `pnpm exec tsc --noEmit` clean; `pnpm run lint` 0 errors (2 pre-existing warnings).

### Immich album share links auto-fill (2026-12-15)

- **Changed** the Immich albums route to read album share links (`sharedLink.read` is granted on the key) and return a `shareUrl` for each album. Selecting an album in the post editor now fills its public share URL; password-protected or expired links are skipped.
- **Added** `POST /api/admin/immich/albums/<albumId>/share-link` (admin-only, UUID-validated, 10 requests/min) and a "Create public share link" button in the editor. It creates an album link in Immich (`sharedLink.create`), allows downloads but not uploads, and fills the returned URL.
- **Verified** the share-link mapping and create tests, albums route tests (share URL merged; share-link read failure still returns albums; create auth/validation/failure), and picker auto-fill and create tests. `cd web && pnpm run test` → 240 files / 1,934 tests passed; `pnpm exec tsc --noEmit` clean; `pnpm run lint` 0 errors (2 pre-existing warnings).

### Round 2 — theme persistence, iOverlander removal, Immich album links (2026-12-15)

- **Fixed** theme persistence: `writeStorage()` in `web/src/components/theme/theme-provider.tsx` called itself recursively, so every localStorage write was swallowed by its own catch and `hasStoredThemePreference()` was always false. The saved DB theme was therefore re-applied on every load and could override the theme the reader had just chosen. `/account` no longer re-applies the saved DB theme over the theme already in effect; the global sync still restores it when there is no local preference.
- **Removed** the iOverlander integration: dropped `posts.ioverlander_url` (migration `0030_drop_ioverlander_url`), the wishlist iOverlander import action and form, `web/src/lib/ioverlander.ts`, the editor's iOverlander field, and the iOverlander links on the post map, world map and post links. MapLibre/OSM maps and generic `post_links` external links are unchanged.
- **Changed** migration-ledger reconciliation (`web/scripts/reconcile-migration-ledger.mjs`) to verify `ALTER TABLE ... DROP COLUMN` effects instead of counting them as unverifiable DML.
- **Added** Immich album links to posts: Advanced → Immich album in the post editor selects an album from the existing admin albums route, sets a button label and the album's public share URL, stored in the already-present `posts.external_gallery_url` / `external_gallery_label` columns (no migration). `PostAlbumLink` renders it as a pill on the post and preview pages.
- **Changed** the Immich albums route to surface `hasSharedLink`. The configured key cannot read share keys (`GET /api/shared-links` → 403), so the owner pastes the public share link; the editor warns when an album has none.
- **Verified** theme regression RED first (`expected null to be 'dark'`), then the final full suite `cd web && pnpm run test` → 240 files / 1,925 tests passed; `pnpm exec tsc --noEmit` clean; `pnpm run lint` 0 errors (2 pre-existing warnings). One stored non-iOverlander link (`captainandstoker.com` on "First Adventure") was dropped with the column and is recoverable from the pre-migration backup.

### Owner decisions recorded (2026-12-15)

- **Decided** the consent banner scope (T3.2): theme essential, view counting dropped, all client Sentry gated, click-to-load facade always works, localStorage-only consent record, 6-month expiry, three categories.
- **Approved** bookmark collections (T8.7): option B, one label per bookmark, 40-char cap with case-insensitive grouping, labeling only on `/bookmarks`, server-side filtering.

### Queue Q-07 — self-canonical paginated feeds (2026-12-15)

- **Fixed** category and tag page metadata to canonicalize to the current page (`?page=N`) using the same `getFeedPageHref()` helper as the prev/next links, instead of always canonicalizing to page 1.
- **Verified** RED first, then 12 passed in the two page test files, full unit suite 240 files / 1,932 tests, typecheck clean.

### Queue Q-06 — one source for dates and meta descriptions (2026-12-15)

- **Fixed** visible post dates to use `getPostDates()` (publication date, never earlier than creation) on the post page and related links, home cards in all three layouts plus the "new" badge, world-map pins and list, preview page, series page, and sitemap; JSON-LD, RSS and post metadata now share the same helper.
- **Fixed** post metadata and JSON-LD descriptions to use `buildMetaDescription()` (word-boundary truncation with an ellipsis) instead of `slice(0, 160)`.
- **Verified** RED captured first for the post-page date/description and for the home-card and map dates, then 240 files / 1,930 tests, typecheck clean, lint 0 errors (2 pre-existing warnings).

### Queue Q-05 — theme first paint (2026-12-15)

- **Fixed** the light flash for dark-mode readers: the theme presets are now also emitted as a nonced stylesheet scoped by `data-theme-mode`/`data-theme-look`, with a `prefers-color-scheme: dark` rule that paints the correct dark preset before React hydrates. The root layout restores the saved `j2_theme` cookie server-side and passes the request CSP nonce, so an explicit choice wins on the first frame too.
- **Fixed** unguarded `localStorage` in the theme provider and `PostDate`; blocked or full storage now degrades instead of throwing.
- **Verified** unit RED captured first (4 of 5 new tests failed on the old source), then 239 files / 1,927 tests, typecheck clean, lint 0 errors (2 pre-existing warnings), and Playwright `theme-first-paint.spec.ts` 3 passed (dark system, stored cookie wins, blocked storage) with the style nonce matching the CSP header; full e2e 9 passed / 63 skipped / 0 failed.

### Queue Q-04 — Forgejo CI actions pinned (2026-12-15)

- **Security** pinned every `uses:` in `.forgejo/workflows/` to a commit SHA with a version comment (`actions/checkout` v4.4.0, `pnpm/action-setup` v4.3.0, `actions/setup-node` v4.4.0), matching what the moving `v4` tags resolved to. All three YAML files still parse. `ci.yml`/`security.yml` are template-generated, so the upstream `zLeafNinja/ci-workflows` template needs the same pins.

### Queue Q-03 — dependency audit (2026-12-15)

- **Changed** `pnpm-workspace.yaml` to override `fflate` to `>=0.7.5 <0.8.0` (satori 0.33.5 pins the vulnerable 0.7.3); `pnpm audit --prod` dropped from 5 to 4 moderate, 0 high.
- **Documented** the remaining `glob`/`minimatch` moderates (Sentry build plugins only) as accepted exceptions with reasons in `docs/MODERNIZATION-AUDIT.md`.
- **Verified** full unit suite 238 files / 1,922 tests, `pnpm exec tsc --noEmit` clean, and an fflate 0.7.5 gzip/gunzip roundtrip.

### Queue Q-02 — admin session lifetime (2026-12-15)

- **Documented** the admin session answer in `docs/ARCHITECTURE.md`: the sealed `wos-session` cookie may live `WORKOS_COOKIE_MAX_AGE` (14 days), but admin access is re-evaluated per request against the current allowlist, the live local `users.role`, and a 24-hour `checkRecentAuth` window, so a removed or demoted admin is denied on the next request.
- **Verified** `pnpm exec vitest run tests/unit/workos-admin.test.ts tests/unit/auth-csrf.test.ts` (2 files / 27 tests).

### Queue Q-01 — slug canonicalization (2026-12-15)

- **Fixed** legacy post slugs containing accents, punctuation or repeated separators now resolve: `getPublishedPostRecordBySlug` falls back to the same `toPostSlug()`/`slugify()` canonicalization used to build links, replacing the SQL `LOWER(REPLACE(...))` fallback that could not match a link like `cafe-mountains` to a stored `Café & Mountains!`. Unknown slugs still return null.
- **Verified** `pnpm exec vitest run tests/unit/posts-dal.test.ts` (9 passed, RED captured first), full unit suite 238 files / 1,922 tests, `pnpm exec tsc --noEmit` clean.

### Immich photo picker (2026-12-15)

- **Added** a server-only Immich client (`web/src/lib/immich/client.ts`): album listing, cursor-based image search, and 1920px preview fetching. Responses are Zod-validated, requests time out after 8 s, redirects are never followed, and the API key is sent only in the `x-api-key` header (never logged, never in a URL).
- **Added** optional `IMMICH_URL` / `IMMICH_API_KEY` to the Zod env schema and `.env.example`; the feature degrades to unconfigured when either is missing.
- **Added** admin-only routes `/api/admin/immich/albums`, `/assets`, `/assets/[assetId]/thumbnail` (private, nosniff) and `/import`; all are auth-gated, rate-limited and UUID-validated.
- **Added** a shared `ImmichPicker` (portaled dialog with album select, thumbnail grid, paging) wired into the post media manager (featured + gallery), the rich-text editor image panel, and the wishlist create/detail image field.
- **Changed** picked photos to be copied into local media as WebP before use, so public pages, the PWA and offline reading never depend on Immich and private photos are never hotlinked.
- **Verified** 238 test files / 1,919 tests, typecheck clean, lint 0 errors (2 pre-existing warnings); real-browser picker flows for the wishlist field, post featured image and inline editor; full e2e 68 passed / 1 skipped. The key was copied into the local and production env files without ever being printed.
- **Deployed** as release `20261215T065027` (previous `20261215T055901`) from commit `378a926` on `main`: pre-migration backup `blog-20261215-0650.db`, ledger 30/30, 24 tables / 55 indexes, schema verification passed, internal and public `/api/health` ok, `jsquared-blog.service` active, host verification passed; anonymous `/api/admin/immich/albums` returns 401.

### Travel planner, admin shell and site trim (2026-12-14)

- **Added** the in-blog trip planner: the server-side AdventureLog write client (trip/day/itinerary/note/checklist/lodging/transport, zod-validated, one `If-Match`/412 retry, no prices or reservation numbers in mapped results) and `/admin/travel/[collectionId]` with a day-by-day editor, place search, recommended stops, inline times, two-step removal, notes, checklist toggles, lodging and transport forms, and loading/error/down states.
- **Added** `ADVENTURELOG_ORIGIN` (sent on writes; AdventureLog rejects `DELETE` without a matching Origin) and ETag normalization for weakened proxy ETags.
- **Changed** the admin surface into a persistent shell with four nav items (Posts, Travel, Wishlist, Organize); Categories/Tags/Seasons now live as tabs on `/admin/organize`; `/admin/travel` is one trip table with per-row publish/unpublish (past trips included), linked post and unlink; the post editor moved to `/admin/posts/[postId]/edit`; the wishlist iOverlander prefill and post picker were fixed. One shared `WishlistPlaceForm` now serves `/admin/wishlist` (create) and the new `/admin/wishlist/[placeId]` page (edit, post link, delete); the editor's Song, Series, Location and External Links fields collapse under "Advanced"; the per-post comments queue is folded into `/admin/posts/[postId]/edit#comments` with the old route as a redirect.
- **Changed** the public site: shared `(blog)/layout.tsx` header and `PageHero`/`TaxonomyCard`/`SeasonIcon` components; `/categories`, `/tags` and `/series` indexes merged into `/explore` (308 redirects); `/map` is the single map surface with a Stories ⇄ Wishlist toggle; `/bookmarks` folded into `/account?tab=saved` (308 redirect); auth recovery pages redirect to `/login`; `/cookies` merged into `/privacy#cookies`; `/about` interest cards slimmed to `/explore` links; `/author/[id]` comment excerpts and the adjacent `CopyLinkButton` removed; sitemap and robots aligned for `/explore`, `/terms`, author, wishlist and trip URLs.
- **Removed** the admin-only `/travel` index (owner decision; `/trips/[slug]` stays canonical), five unused `/api/admin/posts*` routes, `LinkEditorPanel` and `PostLinkPicker`, the wishlist per-row inline forms, the post editor prose boxes and unused import, and `web/src/components/blog/copy-link-button.tsx`.
- **Verified** 225 test files / 1,875 tests, typecheck and lint (0 errors, 2 pre-existing warnings); live AdventureLog round-trips for every write type with throwaway records deleted afterwards.
- **Verified** the continuation on branch `t3/site-trim-continuation` (commits `bc59229`, `900e968`, `dbf5195`; merged as `425595c`): 235 test files / 1,889 tests, typecheck clean, lint 0 errors and 2 pre-existing warnings.
- **Verified** e2e for the admin cleanup and public site trim on branch `t3/e2e-verification-site-trim` (merged as `3ff91ae`, pushed to `origin/main`, not deployed): local SQLite test environment with seeded fixtures; `pnpm run test:e2e` -> 55 passed / 13 skipped; stale specs aligned with the admin shell and `/search?q=`; real-browser spot checks of `/explore`, `/map?show=wishlist`, `/account?tab=saved`, the redirect stubs and the signed-out admin shell; unit 235 files / 1,889 tests, typecheck clean, lint 0 errors / 2 pre-existing warnings.
- **Verified** authenticated e2e and T4.10 on the follow-up branch `t3/e2e-verification-site-trim` (commits `539cf1e`, `79b14d1`, `436492a`, `2afe2a8`; merged as `7affcd5`, pushed to `origin/main`, not deployed): captured operator admin storage state; isolated admin storage state to authenticated describes (fixed public tests silently running signed in) and aligned stale admin smoke specs with the admin shell, clone/edit route, shared wishlist detail form and tags tab; fixed an `AccountSettings` profile-load race that could leave a permanent spinner when provider state changed mid-request (TDD); added `web/tests/e2e/admin-editor.spec.ts` (type, bold formatting, image upload with alt text, save, published public page assertion); fixed wishlist seed ids to UUIDs accepted by the admin detail route. Full e2e `68 passed / 1 skipped` (only hosted AuthKit signup smoke needs remote HTTPS + `E2E_AUTHKIT_HOSTED_SMOKE=1`); authenticated real-browser spot checks of admin shell, wishlist detail, editor Advanced disclosure and Saved tab; unit 235 files / 1,891 tests, typecheck clean, lint 0 errors / 2 pre-existing warnings.
- **Deployed** release `20261214T233837` from merge commit `cf33c6e` on `main`: ledger 30/30, 24 tables / 55 indexes, schema verification passed, internal and public `/api/health` ok, `/travel` 404, `jsquared-blog.service` active.
- **Deployed** the continuation as release `20261215T033939` (previous `20261214T233837`) from merge commit `59dd59d` on `main`: pre-migration backup `blog-20261215-0339.db`, ledger 30/30, 24 tables / 55 indexes, schema verification passed, internal and public `/api/health` ok, `jsquared-blog.service` active; live checks confirm the 308 redirects (`/categories`, `/tags`, `/series` to `/explore`; `/bookmarks` to `/account?tab=saved`; `/cookies` to `/privacy#cookies`; recovery pages to `/login`) and 200 for `/explore`, `/map`, `/map?show=wishlist`, `/account?tab=saved` and `/privacy`.
- **Deployed** the authenticated e2e/T4.10 follow-up as release `20261215T055901` (previous `20261215T033939`) from commit `f74fdc6` (merge `7affcd5`) on `main`: pre-migration backup `blog-20261215-0559.db`, ledger 30/30, 24 tables / 55 indexes, schema verification passed, internal and public `/api/health` ok, `jsquared-blog.service` active, host verification passed; live checks returned 200 for `/`, `/explore`, `/map`, `/privacy` and `/account?tab=saved`.
- **Not verified yet**: the single hosted AuthKit signup smoke (requires remote HTTPS + `E2E_AUTHKIT_HOSTED_SMOKE=1`); real-browser planner layout; recommendations against a working upstream source (the instance currently answers 503). All deployed changes are recorded on the Deployed lines.

### AdventureLog travel integration

- **Added** the self-hosted AdventureLog stack on templetonbak: pinned `adventurelog:v0.14.0` + `postgis:16-3.5` + the MCP server, loopback-bound `8015`/`8017`, `travel.jsquaredadventures.com` through the existing tunnel, daily PostgreSQL/media backup with a rehearsed restore, and `/srv/adventurelog` in the restic coverage.
- **Added** WorkOS Connect as the OIDC identity provider for AdventureLog (`provider_id=workos`), with registration disabled and public access off.
- **Added** the blog-side integration: a server-only AdventureLog API client, `/admin/travel` with upcoming trips, countdown, checklist progress, publish/unpublish controls, and a post-link picker, plus `/travel` and `/trips/[slug]` pages gated by the `travel_published_trips` allowlist.
- **Added** migration `0028` with `travel_published_trips` and `post_travel_links`, and linked-trip cards on post pages.
- **Added** migration `0029` mapping wishlist places to AdventureLog locations, the two-way sync core (field ownership, 150 m matching, no private imports, no auto-deletes, dry-run, `If-Match`/412 retry, visit seeding), and the manual CLI `pnpm run sync:adventurelog-wishlist`.
- **Added** `deploy/adventurelog/` host contract, the operations runbook, the ADR, and the integration-worth assessment.
- **Added** Phase 7 offline reading in the blog PWA: the trip page now loads notes, checklists, lodging and transport, stores a display-filtered snapshot in IndexedDB (`j2-travel-offline`, with `fetchedAt`), shows an offline staleness banner and online Refresh action, and clears the cache on sign-out/account deletion. Service worker `v5` precaches `/offline.html`, `/offline.js` and `/offline.css`, falls back to the offline shell on failed navigations, never caches `/trips` or `/travel` HTML, and leaves the `/admin` and `/api` never-cache rules untouched.
- **Verified** 230 test files / 1,880 tests, typecheck, lint (0 errors, 2 pre-existing warnings), migration apply/verify on a scratch database, a live trip with days and stops surviving a container restart, and a `pg_dump` restore into a scratch database.
- **Verified** the live wishlist sync: 9 locations created, then converged (`unchanged: 9`, every other counter 0) on both apply and dry run.
- **Deployed** Phase 7 to production as release `20261214T204313` from merge commit `1d8715a` on `main` (feature commit `3bff9e2`, pushed to `origin/main`). Pre-migration backup `blog-20261214-2043.db`, ledger 30/30, 24 tables / 55 indexes, schema verification passed, internal and public `/api/health` report `ok`, `offline.html` serves 200, service worker `v5` is live, `/srv/blog/current` points at the new release, and `jsquared-blog.service` is active.
- **Not verified yet**: Immich photo linking end to end; offline reading in a real browser with the network disabled. Automated sync is deliberately not set up.

### Lighthouse mobile performance

- **Fixed** `/favicon.ico` redirecting to `http://localhost:3010/icon.svg` in production (it used `request.url`, the internal tunnel origin); it now redirects to the public `SITE_URL`.
- **Fixed** the comments "Create account" CTA contrast (2.09:1): an unlayered `a { color: inherit }` reset was overriding its text-color utility.
- **Changed** the first-adventure post's "here" gallery link text to a descriptive label.
- **Changed** Sentry Session Replay to initialize only on `/admin`, `/account` and `/preview`, with its code lazily imported; unused logs capture removed.
- **Changed** hero images to `preload` + `fetchPriority="high"` (Next 16 deprecates `priority`).
- **Changed** prose images to q=60 with 400/600 srcset widths and column-accurate `sizes`; `images.qualities`/`imageSizes` configured.
- **Changed** `/map` to defer MapLibre until the map is in view (pointer) or tapped (touch).
- **Removed** zod from the public post shell and the Radix dialog from the initial header chunk.
- **Verified** Lighthouse mobile medians: home 78 -> 92, post 74 -> 84, map 69 -> 82; post a11y 96 -> 100, SEO 85 -> 92. Desktop post median stays 97. Post mobile LCP improved 5.2 s -> ~4.0 s but did not reach 2.5 s (PARTIAL).
- **Verified** 215 test files / 1803 tests, typecheck and lint pass.

### Production hardening and local-origin deploy

- **Added** the versioned host contract under `deploy/blog/`: systemd units, backup helper, `deploy.sh`, and `verify-host.sh`.
- **Added** runtime env fail-fast for `CRON_SECRET`, admin allowlist, site URL, WorkOS runtime values, rate-limit driver, media root, hostname, and port.
- **Added** migration runner, schema verifier, and ledger reconciler; committed snapshots `0025` and `0026`.
- **Added** case-insensitive primary-email uniqueness index with a duplicate-email preflight.
- **Added** impersonation denial, safe auth-failure logging, public CSRF guards, and health/readiness probes.
- **Added** production dependency audit gate and migration drift check in CI.
- **Fixed** deploy release ownership so code is root:blog read-only and only `.next/cache` is writable by `blog`.
- **Fixed** pre-deploy backup to cover the migrated database, verify its path, size, and SQLite integrity.
- **Fixed** rollback to re-verify the previous release's health and report when it cannot.
- **Fixed** production schema drift by applying missing `0010`, `0023`, and `0026` DDL and reconciling the ledger to 27/27.
- **Deployed** release `20261126T045528` from squash commit `9d72dbd` on `main`; health reports `ok` and `verify-host.sh` passes.
- **Merged** the branch to `main` as squash `9d72dbd`, keeping current main dependency updates and moving the audit/migration gates to `.forgejo/workflows/blog-gates.yml`.
- **Verified** 1,596 unit tests, typecheck, lint, production audit, build/package, migration verification, production smoke, and read-only cache writes.

### WorkOS Magic Auth and admin access repair

- **Fixed** the signup redirect loop caused by the WorkOS dashboard Sign-up URL override pointing at `/api/auth/signup`; the override is now empty and `/signup` reaches the hosted AuthKit sign-up screen.
- **Enabled** Magic Auth email one-time codes and passkeys for all readers/admins; retained configured OAuth providers. No application passwords are generated or required.
- **Changed** admin access to WorkOS-only after Cloudflare Blog Admin Access removal; `next.` remains Access-gated.
- **Fixed** the GitHub-created reader account by adding it to the allowlist and promoting the same local row in place; local ID, profile, and content FKs are unchanged.
- **Provisioned** verified WorkOS identities for the three owner inboxes and service admin, each mapping to its existing local admin row.
- **Added** signed-in non-admin switch-account recovery, fixed callback error codes, accurate email-code recovery copy, and Magic Auth Playwright fixture capture without passwords.
- **Hardened** admin provisioning to promote existing rows only and refuse missing/duplicate/conflicting identities; expanded the identity audit with provider-email and admin-link parity checks.
- **Fixed** Playwright's local default port to `127.0.0.1:3100` so it cannot silently reuse Open WebUI on port 3000.
- **Verified** 1,541 unit tests, typecheck, lint, build/package, hosted signup, five-admin route/nav parity, reader denial, Magic Auth `auth_time` refresh behavior, production auth redirects, and authenticated admin Playwright; live release `20261125T2019`.

---

## [Unreleased] — 2026-11-24

### WorkOS AuthKit repair cycle 1

- **Fixed** anonymous pages no longer receive pending PKCE verifier cookies or AuthKit-induced `no-store`; real login initiation still sets its verifier and redirects.
- **Added** forced reauthentication for live stale admin sessions with a clamped `maxAge` (maximum 24 hours).
- **Changed** callback identity mapping never promotes admins. Added dry-run-by-default `workos:provision-admins` for explicit, idempotent local admin provisioning without WorkOS secrets.
- **Changed** AuthKit callbacks and logout roots are selected per validated apex/`www`/`next`/localhost request host; hostile hosts are rejected.
- **Added** duplicate provider/subject auditing and `IF NOT EXISTS` on migration 0025's unique index.
- **Changed** E2E fixture capture to write `playwright/.auth/admin.json` plus origin metadata; removed dead public password-fixture helpers and commands.
- **Added** rate limits to login/signup/callback, lazy WorkOS env caching, cross-site logout rejection, and deployed public-site URL validation.
- **Docs:** recorded that staging `example.com` is reserved for Test Organization SSO; real email/password smoke must use an owner-controlled non-example inbox.
- **Fixed (repair cycle 2):** Playwright now loads deterministic dummy WorkOS values from `.env.test.example` into the managed dev-server environment while preserving explicit overrides, so the documented clean-checkout E2E command starts without manual exports.

### WorkOS AuthKit reader/admin migration (implementation complete; cutover pending)

- **Changed** reader and admin authentication to WorkOS AuthKit 4.6.3 in keyless PKCE mode. `wos-session` is the only application session; Better Auth, Auth.js, GitHub OAuth, and Access-JWT admin modules/routes are removed.
- **Added** transactional identity mapping through `auth_accounts.provider='workos'`, preserving existing `users.id`, profiles, and content FKs. Verified normalized email links existing users or creates a reader/profile; conflicting, unverified, and synthetic legacy identities fail closed.
- **Changed** admin authorization to require a live WorkOS session, verified email, current `ADMIN_ALLOWED_EMAILS`, local admin role, and `auth_time` <= 24 hours. Cloudflare Access remains the outer edge gate during soak.
- **Added** migration `0025_workos_identity.sql` with a unique provider/subject index. Better Auth tables and legacy env vars remain for one code-rollback cycle.
- **Changed** proxy composition to use AuthKit header partitioning while retaining CSP nonces, CSRF checks, rate limits, and prefetch session headers; internal `x-workos-*` headers never reach browsers.
- **Added** safe hosted sign-in/sign-up/logout routes, callback mapping with a validated public base URL, operator scripts, SDK-`sealedSession` fixture capture, WorkOS runbook, and standalone dependency smoke checks.
- **Removed** local password/reset/verification forms and the Better Auth/Auth.js runtime dependencies. Password and email management now live in AuthKit.
- **Verified locally** 180 unit-test files / 1,434 tests, typecheck, lint (0 errors), standalone Node build, 4 unauthenticated Playwright auth-flow tests, packaged WorkOS module resolution, and a packaged-server smoke. Production cutover/live authenticated smoke remain orchestrator-owned.

### Origin moved from gaia CT153 to templetonbak

- **Changed** the production origin host from gaia CT153 to **templetonbak** (`100.96.0.7`), served by `jsquared-blog.service` on `127.0.0.1:3010` under the `blog` user.
- **Changed** Cloudflare ingress/DNS for `jsquaredadventures.com`, `www.`, and `next.` to the `templetonbak` tunnel (`ede2f4c2-…`); the gaia tunnel no longer carries the blog.
- **Moved** `/srv/blog` (release, SQLite DB, media, env) to templetonbak. The gaia service and its cron timers are disabled and retained as rollback material.
- **Added** templetonbak systemd timers for scheduled publishing and daily SQLite backups.
- **Tradeoff:** templetonbak reboots daily at ~04:00 local and has a WiFi-only uplink; expect a short 5xx window during the reboot.
- **Docs:** local-origin runbook, Cloudflare page, architecture, setup, README, AGENTS, and the templetonbak device repo updated.

### Local reader auth — Better Auth (templetonbak; superseded by WorkOS)

> Historical entry retained for rollback context. Better Auth is no longer a live
> authentication path; WorkOS AuthKit replaced it on 2026-11-24.

- **Changed** public reader authentication from Supabase Auth to local Better Auth 1.7.27. Signup, email verification, login, logout, password reset, and change password all run against SQLite on templetonbak (self-service email change is deferred); no Supabase runtime dependency remains.
- **Changed** the user model mapping: Better Auth writes to the existing `users` table (`modelName: "users"`, `email → primaryEmail`) and owns new `session`, `account`, and `verification` tables, so every comment/bookmark/profile FK still uses `users.id`.
- **Added** `drizzle/0024_easy_rachel_grey.sql`: `users.name`, `users.email_verified`, `users.image`, a unique email index, and the three auth tables.
- **Added** `/api/public-auth/*`, `/forgot-password`, `/reset-password`, `/verify-email`, and a POST-confirm verification page. Password reset revokes all sessions; sessions are HttpOnly/Secure/SameSite=Lax with a 14-day absolute lifetime.
- **Added** transactional auth email through Resend, with a guarded `AUTH_EMAIL_TRANSPORT=console` mode for local/smoke testing, plus origin checks on all cookie-authenticated mutations.
- **Removed** `@supabase/supabase-js`, `lib/supabase/*`, the Supabase keepalive route, legacy Supabase reader rows, and Supabase origins from CSP/image patterns. Privacy page and docs updated.
- **Fixed** the pre-existing upstream Supabase outage: reader login/comments/bookmarks now work locally without the dead project.

### Local origin migration — Node/Next on gaia CT153, SQLite, self-hosted media

- **Changed** production origin from the Cloudflare Worker to a Next 16 standalone Node process on gaia LXC `153`, behind the existing `gaia` Cloudflare Tunnel. Cloudflare still provides DNS/TLS/WAF/Access; the Worker is retained as a rollback artifact with no custom domains and no cron schedules.
- **Changed** the database from Turso to local SQLite (`file:` URL) with WAL, `busy_timeout`, and `foreign_keys` per connection; `file:` URLs no longer require an auth token.
- **Changed** images from Cloudinary/Cloudflare Images to content-addressed local WebP. Uploads are re-encoded with `sharp` (EXIF/GPS stripped), served at `/media/*`, optimized through `/_next/image`, and social cards are rendered by `/api/og-image/*` at 1200×630 JPEG. Orphan files are deleted only when unreferenced.
- **Changed** rate limiting to an explicit in-process driver (`RATE_LIMIT_DRIVER=memory`) for the single Node process; Cloudinary is optional at boot.
- **Added** `/api/health`, `scripts/package-standalone.mjs`, `scripts/migrate-local-media.mjs`, systemd cron/backup timers, and `docs/runbooks/local-origin.md`.
- **Fixed** soft-404s: loading boundaries above routes that call `notFound()` were removed, so missing posts/tags/categories/series/authors return a real 404 instead of `200 OK`.
- **Fixed** admin CSRF behind the tunnel by accepting forwarded host/proto; Access now accepts multiple AUDs for apex + staging.
- **Docs:** `CLOUDFLARE.md`, `docs/ARCHITECTURE.md`, `docs/INDEX.md`, privacy page, and `AGENTS.md` updated for the local origin. Full record: `docs/reviews/2026-11-24-local-origin-migration.md`.

### Local-first newsletter — Listmonk on gaia CT152

- **Added** self-hosted Listmonk 6.2.0 + Postgres 17 on gaia LXC `152`, behind the gaia Cloudflare Tunnel at `listmonk.jsquaredadventures.com`.
- **Added** Listmonk Access apps for `/admin*`, `/api*`, and `/subscription/form` (four owner emails + `blog-newsletter-v3` service token); public confirmation/unsubscribe pages stay open.
- **Changed** the blog newsletter path from Resend contacts/segments to a server-side proxy to Listmonk's public subscription API. Double opt-in, unsubscribe, and the subscriber list now live on the local server; the browser never talks to Listmonk directly. Repeat/already-confirmed addresses get the same uniform 201 response, avoiding enumeration.
- **Added** local continuity backups: Turso schema/data dump + content-addressed image mirror (`web/scripts/backup-blog-data.mjs`), daily `pg_dump` timer on CT152, and CT152 added to `pbs-gaia-guests`. The mirror fails only on missing critical (published/media) images and prunes backups after 90 days.
- **Hardened** Listmonk: `/subscription/form` is Access-gated (the blog uses the API), public archive disabled, URL/UUID env validation, and repeat/already-confirmed signups return the same 201 as new ones.
- **Added** reproducible deployment files under `deploy/listmonk/` (compose, env template, backup units) and the Listmonk runbook.
- **Cancelled** Cloudflare Images Basic ($5/mo, effective end of period) after exporting all 17 assets; no published content referenced `imagedelivery.net`.
- **Docs:** `docs/runbooks/listmonk.md`, `CLOUDFLARE.md`, `docs/INDEX.md`, README/SETUP/ARCHITECTURE updated.

---

## [Unreleased] — 2026-11-23

### Branch: `t3/blog-audit-hardening-optimization` (audit + hardening pass)

Six parallel audits (security, access, privacy, SEO, performance/Lighthouse, UX/a11y) plus live Lighthouse and Cloudflare API inspection. Full evidence in `docs/reviews/2026-11-23-blog-audit-findings.md`; plan/acceptance in `docs/reviews/2026-11-23-blog-improvement-plan.md`.

#### Security

- **Fixed** CSP `style-src` nonce was a plain string, so production sent the literal `${nonce}` and logged CSP violations. Now a real template literal, with a regression test.
- **Fixed** rate limiting trusted the first `X-Forwarded-For` hop; Cloudflare appends the real IP, so attackers could rotate XFF and bypass every bucket. Now prefers `cf-connecting-ip`, uses the last XFF hop as fallback, and hashes the identifier before using it as a Redis key.
- **Fixed** `avatarUrl` accepted any host; a non-allowlisted URL made `next/image` throw and 500 author/post pages. Now allowlists presets and the same Cloudinary/Supabase/approved-image hosts as `next.config.ts`.
- **Fixed** public comment payloads returned moderation fields and hidden-row existence. Public list now filters hidden/deleted rows (and orphaned replies) and strips moderation metadata; post-card/comment counters count only visible rows.
- **Fixed** user emails were logged in Access-denial and newsletter-failure paths; logs now keep only the domain/boolean.
- **Added** `prosemirror-view >= 1.42.3` and `sanitize-html >= 2.18.0` overrides for the admin paste-XSS and sanitizer advisories.
- **Updated** `next`/`eslint-config-next` 16.4.6, `@sentry/nextjs` 10.75.2, `zod` 4.6.6, `maplibre-gl` 6.19.0, and `vite` 8.3.3; added `nanoid`, `source-map-js`, and `postcss` overrides. `pnpm audit --prod` now reports **0 critical/high** (13 moderate/low, all build-only).

#### Access / Cloudflare

- **Disabled** `*.workers.dev` on both `jsquared-blog` and `jsquared-blog-preview`; production is only reachable through the apex/www custom domains (verified 404 on the default hostnames).
- **Added** `jnshaver@gmail.com` to the **Blog Admin** Access policy and to the Worker `ADMIN_ALLOWED_EMAILS` secret.
- **Enabled** Always Use HTTPS, minimum TLS 1.2, Early Hints, and edge HSTS; added a 1-hour edge cache rule for `sitemap.xml`, `robots.txt`, and `feed.xml` (sitemap/robots confirmed `cf-cache-status: HIT`; feed still returns `BYPASS`).

#### Privacy

- **Removed** exact EXIF GPS coordinates from the public post payload and gallery UI; camera/lens/date metadata stays. Delivery URLs now request `fl_force_strip` so Cloudinary clears EXIF/IPTC/XMP from delivered images.
- **Added** `/privacy` covering analytics, cookies, accounts, newsletter, media, service providers, retention, and data requests; linked from the footer.
- **Changed** Sentry server no longer attaches local variables; client/edge request bodies, headers, cookies, and query strings are scrubbed; replay masking is pinned (`maskAllText`, `blockAllMedia`, `maskAllInputs`).
- **Changed** `/account`, `/bookmarks`, `/preview`, auth, and settings responses are explicitly `no-store`; CSP report logs strip URL query strings.

#### SEO

- **Fixed** missing dynamic entities (posts, tags, categories, series, wishlist, author) now call `notFound()` during metadata generation; categories validate existence. Because vinext still streams a 200 shell, `worker-entry.ts` now converts a crawler's rendered not-found body to a real HTTP 404 (human traffic keeps streaming).
- **Fixed** sitemap `lastmod` used request time for every non-post URL and capped posts at 100; now uses real post/series dates and paginates all published posts.
- **Added** canonicals across public routes, default 1200×630 OG image + dimensions, richer BlogPosting JSON-LD (logo, language, section, keywords, author URL, breadcrumbs), category-feed 404s, RSS author/enclosure/category fields, and `/series` index.
- **Changed** `/search`, `/bookmarks`, and auth/account shells are `noindex`; PWA manifest screenshots/icons resolve.
- **Fixed** route titles no longer hardcode `– J²Adventures` on top of the root template, which produced `… | J²Adventures | J²Adventures` on static and taxonomy pages.
- **Fixed** category links now slugify display names (`Van Life` → `/category/van-life`), matching the slug lookup instead of 404ing on multi-word categories; RSS `<author>` uses the valid email format.

#### Performance

- **Changed** Cloudinary URLs are width-aware (`w_*`, `c_limit`) with `srcSet`; prose images are resized at render time and get dimensions/keyboard semantics; MapLibre on post pages is dynamically imported; the service worker no longer caches authenticated pages or `no-store` HTML.
- **Fixed** server pages no longer pass a `loader` function directly into `next/image` (React throws at the Server Component boundary). A `CdnImage` client wrapper owns the loader and uses it only for Cloudinary sources; local images keep Next's optimizer.
- **Fixed** Tiptap/ProseMirror was pulled into every public page because `lib/utils.ts` imported `lib/content.ts`, which imported the Thoughts Tiptap extension. The pure Thoughts helpers now live in `lib/tiptap/thoughts-block-shared.ts`, and the pure text helper lives in `lib/html-text.ts`, removing the editor and `sanitize-html` from public card/date/nav chunks (admin editor keeps them).
- **Changed** `public/maplibre-worker.js` is now the v6.19.0 module worker matching `maplibre-gl`; the old vendored file was v5.20.1. The preview page also uses the dynamic map wrapper.
- **Fixed** map popup/thumbnail images (and series/bookmarks/wishlist cards) route through the Cloudinary-aware image component, eliminating the `/map` `400 fl_force` request and serving width-correct variants.
- **Added** `/.well-known/security.txt` with the security contact and canonical URL.
- **Added** Cloudinary preconnect and a default OG image; LCP hero keeps priority.
- **Hardened** Cloudinary transform parsing against folder-style public IDs and removed the double-transform case from OG image generation; added a server/client image-boundary regression test that scans every server module.

#### Accessibility / UX

- **Fixed** light-theme accent contrast (sage/lichen) to ≥4.5:1, 404/error pages now expose `<main id="main-content">` + one `<h1>`, global focus-visible styling, form error semantics, print-hidden chrome, focus restore/return, and reduced-motion-aware TOC scrolling.
- **Fixed** dead `/series` footer link (new index), mobile menu text breakpoint, bookmark error feedback, and `/account` unauthenticated fallback.

#### Tests

- **Fixed** the stale `isAdminAuthViaAccess` mock that left 9 admin-page tests red on the production branch.
- **Added** regression tests for CSP nonce interpolation, client-IP trust order/hashing, avatar URL allowlisting, theme contrast, UX semantics, sitemap, RSS, category feed, and JSON-LD.

---

## [Unreleased] — 2026-08-24

### Branch: `feat/phase1-modernization` (P0 security wave — SEC-1/SEC-3 + test baseline)

#### Security

- **Changed** `sendDefaultPii: true` → `false` in all three live Sentry entry points (`web/sentry.server.config.ts`, `web/sentry.edge.config.ts`, `web/src/instrumentation-client.ts`). Previously shipped client IP + request headers (incl. cookies/authorization) to Sentry. Stack traces and route names still ship; identity is attached explicitly/minimally via `Sentry.setUser` where a session exists.
- **Added** `/api/csp-report` endpoint (log-only CSP violation collector, rate-limited, non-fatal) and wired it via the `Reporting-Endpoints` header + `report-to` CSP directive. CSP violations are now observable; no enforcement change yet (review real reports before tightening).

#### Added

- **Added** `web/tests/unit/sentry-pii-regression.test.ts` — static guard asserting every live Sentry entry point keeps `sendDefaultPii: false`, so SEC-1 cannot silently regress.

#### Removed

- **Removed** 3 orphaned `/about` social-link tests (`web/tests/unit/about-page.test.tsx`). The social section was intentionally removed in `87723ba` to comply with AGENTS.md Scope Constraints (no social-media features); the tests were never updated. Unit suite is now intentionally green (1121/1121).

#### Review: Auth compatibility (`SEC-5` scope, no code change)

- Auth surface is **compatible** with the SEC-1/CSP changes: Sentry init and CSP `proxy.ts` do not touch the NextAuth v4 admin flow (`/api/auth/[...nextauth]`) or the Supabase public bearer flow. CSRF protection in `proxy.ts` still gates admin state-changing routes via same-origin + `sec-fetch-site` checks; adding the `Reporting-Endpoints`/`report-to` headers does not weaken it.
- **Findings (epic, not in this change):** next-auth is pinned at `4.24.14` on App Router; `next-auth` v5 migration remains the tracked SEC-5 epic. `getServerSession(buildAdminAuthOptions())` re-builds options per call (acceptable, memoized handler in route.ts). Admin JWT enrichment (`userId/role/githubLogin/avatarUrl`) is intact; no PII is now sent to Sentry so enriched JWT fields stay local. GitHub admin allowlist (`AUTH_ADMIN_GITHUB_IDS`) + `account?.provider === "github"` check remain the only admin admission gates.
- No breaking changes required for SEC-1/SEC-3; documented here so a future v5 migration does not re-introduce `sendDefaultPii` or drop the CSP report endpoint.

### Branch: `feat/phase1-modernization` (perf pilot — SPD-6, SPD-5/EFF-1)

#### CI

- **Changed** (SPD-6) `e2e` job in `.github/workflows/ci.yml` to cache the Playwright browser binaries (`~/.cache/ms-playwright`) keyed on the resolved Playwright version. The heavy `playwright install --with-deps` path now only runs on a cache miss; on a hit we just run `install-deps` (fast, no re-download). Cuts several minutes per PR.
- **Fixed** the E2E `webServer` command in `web/playwright.config.ts`. It used `pnpm run dev -- --port <port>`, which expands to `next dev -- --port <port>`. The `--` separator ends Next's own argument parsing, so `--port <port>` was treated as a project-directory positional and Next failed with `Invalid project directory provided, no such directory: .../web/--port` — the E2E job's dev server never started, so the whole E2E job failed (0 tests). Changed to `pnpm run dev --port <port>` so `--port` is passed as a real flag to `next dev` (`-p, --port <port>`). Verified via a live CI re-run: the dev server now starts (`next dev --port 3000`) and the E2E suite executes (27 passed). Updated `web/tests/unit/playwright-config.test.ts` to assert the corrected command.

#### Known environmental limitation (not a code defect — do NOT "fix" with mocks)

- The `e2e` CI job still reports 21 failing content-dependent tests. Root cause is **environmental, not a code bug**: CI only sets placeholder Turso/Supabase creds (`TURSO_DATABASE_URL=https://test-db.turso.io`, etc.) and never provisions a real database. Every DB query returns `SERVER_ERROR: HTTP 404`, so pages render empty/error and content-dependent E2E tests cannot pass. `pnpm run seed:e2e` (required by the suite) also cannot run in CI because it needs `SUPABASE_SERVICE_ROLE_KEY`, which CI does not provide. To make the E2E job fully green in CI, provision a real test Turso database + run migrations + supply `SUPABASE_SERVICE_ROLE_KEY` and run `seed:e2e` in the `e2e` job — a secrets/infra decision for the repo owner, out of scope for this command-bug fix.

#### Changed

- **Changed** (SPD-5 / EFF-1) `web/src/server/queries/posts.ts`: `listPublishedPosts` and `getPublishedPostBySlug` now both use `unstable_cache` tagged `["posts"]`. `getPublishedPostBySlug` was previously **uncached** (hit 3×/request via page/`head`/`generateMetadata`); it is now a distinct cache entry per slug. The time-based TTL is a 1h backstop — `revalidateTag("posts", "max")` (already fired by publish/unpublish/delete/admin actions) is the primary, on-demand invalidation path, retiring reliance on a short time window.
- **Updated** `web/tests/unit/posts-queries-cache.test.ts` to assert the new 1h TTL backstop + `posts` tag (the old test pinned the 30–60s window).

#### Investigated (not adopted — documented to prevent re-litigation)

- **Evaluated** the React 19 `'use cache'` + `cacheTag`/`cacheLife` API for the SPD-5 pilot. In Next.js 16.2.9 these primitives are gated behind `experimental.cacheComponents` (top-level `cacheComponents: true`): `cacheTag()` throws `E886` at runtime without it. Enabling the flag compiles, but it is the **Cache Components** rendering model and forces an app-wide constraint — the production build failed on **34 routes** with _"Uncached data was accessed outside of `<Suspense>`"_ (every dynamic page must be either statically cacheable or wrap its data in `<Suspense>`). That is a sweeping rendering-model migration, not a small pilot, and it would regress the currently-green build. The same tag-based dedup + on-demand `revalidateTag` semantics are achievable with the stable `unstable_cache` API (already in use in this file), so we implemented the pilot there instead. If true `'use cache'` is wanted later, it must be its own branch with a full Suspense migration + build-gate.

## [0.5.0] — 2026-06-18

### Branches: `chore/trivial-dev-scripts`, `chore/env-and-style-docs`, `chore/sentry-release-ci`, `chore/github-id-zod-validation`, `chore/dependabot-automerge`, `chore/e2e-in-ci`, `feat/map-wishlist-overlay`, `feat/image-focal-point-ui`, `feat/comment-threading-cap`, `feat/admin-metrics-and-preview`, `feat/responsive-account-auth`, `feat/bundle-analysis`, `feat/about-page-and-pwa`, `docs/backlog-update`, `docs/final-changelog`

Backlog sprint: 15 branches covering 20+ backlog items plus inline TODOs. Each branch developed and verified independently with tests, typecheck, and lint gates.

#### Additional fixes (post-batch)

- **Fixed** type errors from loop agent batches — `comments.tsx` `repliedTo` prop now uses `thread.authorDisplayName`; `admin-posts.ts` `getAdminEditablePostById` now includes `commentCount` and `bookmarkCount` subqueries
- **Removed** social links section from about page (Instagram, YouTube, TikTok)
- **Fixed** dependabot automerge workflow — replaced nonexistent `dependabot/automerge@v4` action with `gh pr merge --auto --squash` via GitHub CLI
- **Added** scope constraint to AGENTS.md: no social media integrations or features

#### Branch: `chore/trivial-dev-scripts` (Batch 1)

- **Added** `lint:fix` script (`eslint . --fix`) to `web/package.json`
- **Added** `test:watch` script (`vitest`) to `web/package.json`
- **Removed** legacy `test-api.sh` smoke test (superseded by Playwright E2E)
- **Updated** README.md project structure to remove test-api.sh reference

#### Branch: `chore/env-and-style-docs` (Batch 2)

- **Added** `web/.env.test.example` with dummy values for unit tests
- **Added** `.env.test.example` to `.gitignore` exception list
- **Updated** README.md to reference example file instead of inline code block
- **Added** `docs/STYLEGUIDE.md` with design tokens, component patterns, and conventions

#### Branch: `chore/sentry-release-ci` (Batch 3)

- **Added** `SENTRY_RELEASE: ${{ github.sha }}` env var to CI workflow for Sentry release tagging

#### Branch: `chore/github-id-zod-validation` (Batch 4)

- **Changed** `AUTH_ADMIN_GITHUB_IDS` validation from `z.string().optional()` to a Zod transform that splits comma-separated IDs, validates numeric-only, and throws clear errors for non-numeric IDs
- **Added** 3 unit tests for the validation transform

#### Branch: `chore/dependabot-automerge` (Batch 5)

- **Added** `.github/workflows/dependabot-automerge.yml` to auto-merge minor/patch Dependabot PRs after CI passes

#### Branch: `chore/e2e-in-ci` (Batch 6)

- **Added** E2E test job to CI workflow (4th parallel job)
- Playwright installs Chromium and runs `pnpm run test:e2e`

#### Branch: `feat/map-wishlist-overlay` (Batch 7)

- **Added** `?show=wishlist` query param to `/map` page
- **Added** wishlist places overlay on map with different pin color (#c27a3a)
- **Added** toggle button to switch between "Posts only" and "Posts + Wishlist"
- **Updated** map page tests for new searchParams prop

#### Branch: `feat/image-focal-point-ui` (Batch 8)

- **Added** clickable image preview for focal point setting in admin media manager
- Click on image calculates relative x/y (0-100 range)
- Crosshair indicator shows current focal point position
- Range sliders kept as fallback for precise adjustment

#### Branch: `feat/comment-threading-cap` (Batch 9)

- **Changed** comment visual nesting to cap at depth 3
- Replies beyond depth 3 are flattened to depth 3 level
- **Added** "replied to @author" label for flattened deep replies
- Data model unchanged (unlimited nesting preserved)

#### Branch: `feat/admin-metrics-and-preview` (Batch 10)

- **Added** `commentCount` and `bookmarkCount` to `AdminPostRecord` type
- **Added** subqueries to fetch comment and bookmark counts in admin post list
- **Added** view, comment, and bookmark count display per post in admin dashboard

#### Branch: `feat/responsive-account-auth` (Batch 11)

- **Changed** account settings heading from `text-3xl` to `text-2xl` on mobile
- **Changed** account settings card padding from `p-6` to `p-4` on mobile
- **Changed** account settings form rows to stack vertically on mobile
- **Changed** login form card padding from `p-8` to `p-6` on mobile
- **Changed** signup form card padding from `p-8` to `p-6` on mobile

#### Branch: `feat/bundle-analysis` (Batch 12)

- **Added** `@next/bundle-analyzer` as dev dependency
- **Added** bundle analyzer wrapper to `next.config.ts` (enabled via `ANALYZE=true`)
- **Added** `build:analyze` script to `web/package.json`

#### Branch: `feat/about-page-and-pwa` (Batch 13)

- **Updated** about page social links comment from TODO to descriptive note
- **Added** `web/public/README.md` with PWA icon and screenshot instructions

#### Branch: `docs/backlog-update` (Batch 14)

- **Verified** and marked D1 (CHANGELOG.md exists), D4 (responsive plan cross-reference), F2 (RSS feeds exist) as done
- **Updated** IMPROVEMENTS.md last updated date to 2026-06-18

---

## [0.4.6] — 2026-06-15

### Branches: `fix/branch-4-taxonomy-queries`, `fix/branch-2-backtop-a11y`, `fix/branch-7-search-perf`, `fix/branch-10-print-scope`, `fix/branch-5-tags-admin-error`, `fix/branch-9-orphan-cleanup`, `fix/homepage-footer-spacing`, `fix/branch-6-revision-race`, `fix/concerns-phase1-phase2`

Review-bash round 2. Eight independent fix branches covering 7 audit issues (A1, A2, A3, A4, A5, A6, A7, A8, A9) and 5 concern fixes (C1, C2, C5, C12, C13, C15, C16, C17, C18, C19, C20, C21, C22). Each branch was developed and verified in its own worktree using TDD, with a concerns gate pass before the next phase. All branches squashed into main via local merges.

#### Branch: `fix/branch-4-taxonomy-queries` (Phase 1)

- **Category DAL queries by slug (A1)** — `listPublishedPostRecordsByCategory` and `countPublishedPostsByCategory` in `web/src/server/dal/posts.ts` now match on `categories.slug` instead of `categories.name`. The taxonomy page now returns the right posts.
- **Tag count filters by published status (A2)** — `listAllTagsForBrowse` in `web/src/server/dal/taxonomy-browse.ts` uses `COUNT(CASE WHEN posts.status = 'published' THEN posts.id END)` so the tag counts on the browse page no longer include drafts or scheduled posts.
- **Category page title uses display name (C5)** — New `getCategoryNameBySlug(slug)` in `web/src/server/dal/categories.ts` looks up the display name. The category page, feed XML, and empty-state title all use the display name with a slug fallback for legacy links.
- **Concerns addressed in `fix/concerns-phase1-phase2`** — Wrapper `listPublishedPostsByCategory` param renamed `category` → `categorySlug` (C1). Test inputs use slugs not URL-encoded names (C2).

#### Branch: `fix/branch-2-backtop-a11y` (Phase 2)

- **BackToTop keyboard focus (A3)** — `web/src/components/ui/back-to-top.tsx` now sets `aria-hidden={!visible}` and `tabIndex={visible ? 0 : -1}` so the button is not keyboard-focusable when invisible. 3 new tests cover the hidden / visible / scroll-back-to-top states.

#### Branch: `fix/branch-7-search-perf` (Phase 3)

- **Search pushed to DB (A4)** — New `searchPublishedPostRecords(query, limit, offset)` DAL function in `web/src/server/dal/posts.ts` uses a single `selectDistinct` query with `LEFT JOIN`s to categories, mediaAssets, postTags, and tags. Applies case-insensitive `LIKE` across 5 columns (title, excerpt, contentPlainText, categories.name, tags.name). `ESCAPE '\\'` plus `escapeLikeWildcards()` so user-supplied `%` and `_` are literal text. The old O(n) JS filter in `listPublishedPostsUncached` is gone. 8 new tests in `posts-dal-search.test.ts`.

#### Branch: `fix/branch-10-print-scope` (Phase 4)

- **Print button-hide scoped to chrome (A5)** — `web/src/app/globals.css` replaces the global `button:not([data-print-show])` rule with scoped `header button / nav button / footer button` rules. Article-body buttons (post gallery image-zoom, TOC) are now visible in print so images print correctly. 6 new tests in `globals-print-styles.test.ts`.

#### Branch: `fix/branch-5-tags-admin-error` (Phase 5)

- **Tags admin handles DAL errors (A6)** — `web/src/app/admin/tags/page.tsx` wraps `listAllTagsWithCounts()` in try/catch. On failure: `console.error` is logged and a "Tag data is temporarily unavailable" message is rendered in place of the list. Matches the existing categories page pattern. 1 new test.

#### Branch: `fix/branch-9-orphan-cleanup` (Phase 6)

- **post_links cleanup on delete (A7)** — `web/src/server/posts/delete.ts` now deletes `post_links` rows in the same transaction as the post delete. `post_links.post_id` is a NOT NULL FK; without this cleanup, deleted posts left orphaned rows. Audit incorrectly listed `seasons` (which has no FK to posts); concern C15 documents the audit inaccuracy. 2 new tests.

#### Branch: `fix/homepage-footer-spacing` (Phase 7)

- **Homepage "Next up" → footer gap (A9)** — `pt-8` → `pt-8 pb-8` on the "Next up" section container, and `mt-20` → `mt-16` on the site footer. Net ~48px reduction in the visual gap. 2 new tests (one on each file).

#### Branch: `fix/branch-6-revision-race` (Phase 8)

- **Revision race fix (A8)** — `createPostRevision()` in `web/src/server/dal/post-revisions.ts` replaced the read-then-insert pattern with a single atomic `INSERT` that uses a SQL subquery to compute the next `revision_num`: `(SELECT COALESCE(MAX(revision_num), 0) + 1 FROM post_revisions WHERE post_id = ?)`. The SELECT and INSERT execute as one statement, so two concurrent calls cannot interleave the read and write. Uses `.returning()` to get the actual `revision_num` back. 4 new tests in `post-revisions-dal-race.test.ts`. (C20: `restorePostRevisionAtomically()` has the same pattern; flagged for follow-up.)

#### Concerns Gate

A concerns gate was run after each phase's main fix. Concerns raised:

- **C1-C5, C12-C22** — Documented in `docs/REVIEW-PLAN.md`. Most closed (no action required). 7 open concerns (C6, C7, C12, C13, C15, C18, C20) flagged for future follow-up branches.

#### Verification on main

- `pnpm run test` — **1108/1108 pass** (+34 vs pre-review baseline of 1074)
- `tsc --noEmit` — clean
- `pnpm run lint` — clean

---

## [0.4.7] — 2026-06-15

### Branch: `fix/open-concerns-batch` (Phase 10)

Addresses all 7 open concerns from the round-2 review (C6, C7, C12, C13, C15, C18, C20). TDD-driven; +9 new tests.

- **C20 — revision restore race** — `restorePostRevisionAtomically()` in `web/src/server/dal/post-revisions.ts` replaced its read-then-insert pattern (the `max(revisionNum)` SELECT followed by an INSERT) with a single atomic INSERT that computes the next `revisionNum` via a SQL subquery — same pattern as the `createPostRevision()` fix from Phase 8. Two concurrent restore calls (from separate connections) now serialize at the DB level and each sees its own pre-insert state, so duplicate `revision_num` values are impossible. The unused `max` import was removed. 3 new tests in `post-revisions-dal-race.test.ts` verify only one `select` call (the post snapshot), a single `insert`, and a `sql` template containing `MAX+COALESCE+1` in the revisionNum subquery.
- **C6 — extracted `escapeLikePattern` helper** — `web/src/server/dal/posts.ts` exports the wildcard-escape helper (previously `escapeLikeWildcards`, internal-only). JSDoc now explains the backslash-first ordering requirement so future maintainers don't break the order. 3 new unit tests verify backslash escapes first, wildcards (`%`, `_`, `\`) are escaped to literal text, and plain text is returned unchanged.
- **C7 — search query length validation at DAL boundary** — new `MAX_SEARCH_QUERY_LENGTH = 200` constant in `web/src/server/dal/posts.ts`. `searchPublishedPostRecords` throws `Error("search query exceeds maximum length of 200 characters (got N)")` when the query exceeds the cap. Defense-in-depth: the Zod validator in the search route already caps at 200, so the DAL also enforces for any future internal caller (cron job, migration, etc.). 1 new test.
- **C12 — positive `data-testid` on load-failed branches** — `web/src/app/admin/tags/page.tsx` now renders `data-testid="admin-tags-load-failed"` on the load-failed paragraph; the same change was applied to `web/src/app/admin/categories/page.tsx` (`admin-categories-load-failed`) for consistency. The existing tags test was upgraded from a negative assertion to a positive one.
- **C13 — Sentry `captureException` on admin load failures** — both `web/src/app/admin/tags/page.tsx` and `web/src/app/admin/categories/page.tsx` now call `captureException(error, { area: "admin-tags" })` (or `admin-categories`) on DAL load failure. The `console.error` was retained for dev-time visibility — mirrors the existing pattern elsewhere in the admin app. 2 new tests (one per page) verify Sentry is called with the error and area context.
- **C15 — document the audit mistake about `seasons`** — added a code comment in `web/src/server/posts/delete.ts` near the `post_links` cleanup step explaining that the original audit (A7) incorrectly mentioned `seasons` cleanup. `seasons.created_by_user_id` references `users.id`, not `posts.id`; no seasons cleanup is needed. The comment documents the audit inaccuracy for future maintainers.
- **C18 — document the global footer margin trade-off** — added a JSDoc on the `SiteFooter` component in `web/src/components/layout/site-footer.tsx` explaining that the `mt-16` change (was `mt-20`) is global and applied to every page, with the homepage "Next up" section adding its own `pb-8`. Sparse pages may feel slightly closer to the footer. Per-page layout changes are out of scope; this is an accepted design trade-off.

#### Verification on main

- `pnpm run test` — **1120/1120 pass** (+12 vs pre-0.5.0 baseline of 1108)
- `tsc --noEmit` — clean
- `pnpm run lint` — clean

#### Concerns Gate

- C6, C7, C12, C13, C15, C20 — **Fixed**
- C18 — **Closed** (design trade-off accepted; documented in code)
- 11 of the 22 originally catalogued concerns remain already-closed (no action); 7 are now Fixed; 1 Closed → all open concerns from round-2 review are resolved

---

## [0.4.5] — 2026-06-15

### Branches: `feat/performance-and-reliability` (PR #50), `feat/site-search` (PR #51), `chore/cleanup-and-hardening` (PR #52), `feat/polish` (PR #53)

#### Branch: `feat/performance-and-reliability` (PR #50)

- **Public post query caching** — `listPublishedPosts()` in `web/src/server/queries/posts.ts` is now wrapped with Next.js `unstable_cache()` (30s TTL, tag `['posts']`). The cache invalidates via `revalidateTag('posts', 'max')` on bulk publish/unpublish, create/update post, and delete post actions. Note: Next.js 16's `revalidateTag` requires a second `profile` argument; `"max"` is used throughout.
- **Wishlist images → `next/image`** — The raw `<img>` (with eslint-disable) on `web/src/app/(blog)/wishlist/page.tsx` is now a `<Image>` from `next/image` with `width=1200 height=192 sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"`. The eslint-disable comment was removed.
- **Sentry in 500 catch blocks** — `captureException(error, { route, ...context })` from `@/lib/sentry` is now wired into 7 public 500 paths: posts list, bookmarks, post-view, post-comments (GET+POST), post-bookmark (GET+POST), comment-delete, comment-like. Error context is forwarded to Sentry.
- **Related posts: date + reading time** — Each related post card now renders the `PostDate` component and a reading-time string, matching the `HomePostCard` style.
- **Rate limit fails hard in production** — `web/src/lib/rate-limit.ts` now `throw new Error(...)` instead of `console.warn` when `isDeployedEnvironment` is true and Upstash env vars are missing. Dev still warns so the dev experience is preserved.

#### Branch: `feat/site-search` (PR #51)

- **`/search` page** — New route at `web/src/app/(blog)/search/page.tsx`. Reads the `q` query param (Zod-validated, trimmed, max 200 chars), calls `listPublishedPosts(20, 0, q)` for the first page, and renders the existing `FilteredFeed` for pagination via `/api/posts?search=...`. Pre-fills the `SearchInput` and shows a "No results for `q`" empty state (with suggestions) when no posts match.
- **Search page loading skeleton** — `web/src/app/(blog)/search/loading.tsx` mirrors the page layout with an animated hero placeholder and 8 `PostCardSkeleton` cards.
- **Header search routes to `/search`** — `site-header.tsx` and `mobile-nav.tsx` form actions are now `/search`, the input name is `q`, and `navigateToSearch` builds `/search?q=…` URLs. The pathname guard now keys off `/search` so the live debounce is consistent on the new page.
- **Cmd+K / Ctrl+K shortcut** — `site-header.tsx` registers a `window` keydown listener that prevents default and focuses the desktop search input when `metaKey` (macOS) or `ctrlKey` (Windows/Linux) is held with `K`. The shortcut works from any page. The placeholder was updated to `"Search stories… (⌘K)"` on both desktop and mobile. The listener is removed on unmount.

#### Branch: `chore/cleanup-and-hardening` (PR #52)

- **Song preview endpoint uses Zod** — `POST /api/admin/song-preview` now validates the request body with `z.object({ url: z.string().url().max(2048) })` via `safeParse`. Invalid payloads return **400** with a `details` array of Zod issues; bad JSON also returns 400. Valid Spotify and other HTTPS URLs continue to return 200 with the same `{ song, source, artworkUrl? }` payload.
- **Retired route planner is rate-limited** — `POST /api/route-plans` runs a per-IP rate limit (10 req/min) before the 410 reply, so the endpoint is throttled like every other public route. The 410 response and the nodejs runtime are preserved.
- **Cloudinary orphans cleaned up on post delete** — `web/src/server/posts/delete.ts` now collects every `mediaAssets` row referenced by the deleted posts' gallery and featured image before the transaction commits, then issues a best-effort `uploader.destroy` for each Cloudinary-hosted asset after the transaction succeeds. Supabase-hosted assets are skipped. Failures are logged via `captureException` and `console.error` but do not undo the post deletion, so partial Cloudinary outages can't strand rows.
- **Proxy request logging** — `web/src/proxy.ts` now logs `[proxy] <METHOD> <PATH> <STATUS> <DURATIONms>` to `console.info` in production only. The 403 short-circuit (cross-site admin mutations) and the 200 fall-through both go through the same logger. Env is read at call time so tests can flip it per-case.
- **Cron health observability** — `GET /api/cron/publish-scheduled` now emits a Sentry breadcrumb tagged `cron` after every run with `{ scanned, published, errors, nowIso }`. `errors` is the count of revalidation / wishlist-deactivation failures observed during the run. `web/src/lib/sentry.ts` gained an `addBreadcrumb(message, data?, category?)` helper alongside the existing `captureException`.
- **New `web/src/server/cloudinary/destroy-asset.ts`** — `destroyCloudinaryAsset({ publicId, resourceType })` (HMAC-signed `POST /image/destroy` against the Cloudinary REST API) and `logCloudinaryCleanupError` (Sentry capture + console.error) keep the route handler thin and let tests mock the destroy call without stubbing global `fetch`.

#### Branch: `feat/polish` (PR #53)

- **Print styles** — Extended the `@media print` block in `globals.css` to explicitly hide the comments section, share buttons, copy-link button, bookmark button, newsletter signup form, skip link, back-to-top, and post map (in addition to the existing header/nav/footer/reading-progress-bar/table-of-contents/related-posts-section). Author card and post meta now have explicit `page-break-inside: avoid` so they survive across page breaks.
- **Reading progress a11y** — `<ReadingProgressBar />` now renders a visually hidden `role="status"` `aria-live="polite"` region that announces "Reading progress: 25%/50%/75%" at each milestone and "Reading complete. 100% scrolled." at 100%. Announcement is derived directly from `progress` so React keeps the live region stable between same-milestone scrolls and the screen reader does not re-announce.
- **Social media section on /about** — New "Follow along on the trail" section lists Instagram, YouTube, and TikTok with placeholder URLs marked `TODO`. Each link is a labelled icon button inside `<nav aria-label="Social media links">`, opens in a new tab with `rel="noopener noreferrer"`, and ships with descriptive `aria-label` text.
- **PWA manifest completeness** — `app/manifest.ts` now sets `lang: "en"`, declares `categories: ["travel", "blog", "lifestyle"]`, and includes a `screenshots` array with desktop and mobile placeholder entries (file paths marked `TODO` until the captures land in `/public/screenshots/`). The SVG icon now carries an explicit `purpose: "any"`.
- **Accessibility statement page** — New `/accessibility` route (`app/(blog)/accessibility/page.tsx`) with WCAG 2.2 AA commitment statement, eight documented accessibility features (skip link, landmarks, keyboard nav, ARIA, contrast, live regions, reduced motion, print), a known-limitations list, and an `accessibility@jsquaredadventures.com` contact mailto. Linked from the site footer.
- **Footer accessibility link** — `site-footer.tsx` now exposes "Accessibility" alongside Home / Map / About / Wishlist in the Explore column.

#### Tests

- **+66 tests** across 12 new test files and 8 extended files. Total test count: **1008 → 1074**.
- New unit tests cover: post-query cache invalidation, related-posts date+reading-time, wishlist `<Image>` rendering, `/search` page (4 cases), site-header Cmd+K shortcut (11 cases), admin song preview Zod (4 cases), `/api/route-plans` rate limiting, post delete Cloudinary cleanup (5 cases), proxy request logging (3 cases), cron health breadcrumb, print styles block structure, reading progress a11y live region (11 cases), about-page social links, PWA manifest, accessibility page, and footer accessibility link.

---

## [0.4.4] — 2026-06-15

### Branches: `feat/taxonomy-browse` (PR #48), `feat/admin-taxonomy-crud` (PR #49), `feat/revision-completeness` (PR #47), `fix/footer-polish` (PR #46), `docs/knowledge-base` (PR #45)

#### Branch: `feat/taxonomy-browse` (PR #48)

- **/tags and /categories browse pages** — New public landing pages listing all tags and categories with post counts. Cards link through to the existing per-taxonomy feeds.
- **Sitemap entries** — `/tags` and `/categories` added as static entries (weekly change frequency, priority 0.6).
- **Navigation** — `site-header.tsx` and `mobile-nav.tsx` now expose Tags and Categories with active-state highlighting.
- **DAL** — New `web/src/server/dal/taxonomy-browse.ts` exposing `listAllTagsForBrowse()` and `listAllCategoriesForBrowse()` (uses `COUNT(CASE WHEN posts.status = 'published')` so unpublished posts don't inflate counts).
- **Tests** — 19 new tests across 5 files (DAL, /tags page, /categories page, header nav, mobile nav, sitemap update).

#### Branch: `feat/admin-taxonomy-crud` (PR #49)

- **/admin/categories page** — New admin surface for category CRUD. Lists every category with name, slug, post count, description, and creation/update timestamps. Inline rename and description form per row, plus a "Create category" form. "Delete" button is disabled and tooltipped when the category still has posts attached.
- **/admin/tags page extended** — Added "Create tag" form and per-row "Delete tag" button. Existing tag description editing is preserved. Delete is disabled when posts still reference the tag.
- **Admin nav** — New "Manage categories" entry placed before "Manage tags".
- **Server actions** — `createCategoryAction`, `updateCategoryAction`, `deleteCategoryAction` in `web/src/app/admin/categories/actions.ts`; `createTagAction`, `deleteTagAction` in `web/src/app/admin/tags/actions.ts`. All validate with Zod and surface stable redirects for `InvalidCategory`, `SlugTaken`, `CategoryInUse`, etc.
- **DAL** — New `web/src/server/dal/categories.ts` (`listAllCategoriesWithCounts`, `getCategoryBySlug`, `getCategoryById`, `categorySlugExists`, `createCategory`, `updateCategory`, `deleteCategory`). `admin-tags.ts` extended with `createTag`, `updateTag`, `deleteTag`, `tagSlugExists`, plus `TagInUseError` / `TagSlugConflictError` sentinels. Audit timestamps populated/refreshed.
- **Forms** — New `web/src/server/forms/admin-taxonomy.ts` Zod schemas. Slugs auto-normalised to `^[a-z0-9]+(?:-[a-z0-9]+)*$`, descriptions capped at 500 chars.
- **Tests** — ~70 new test cases across 8 files covering DAL, actions, page rendering, error surfaces, and disabled-delete states.

#### Branch: `feat/revision-completeness` (PR #47)

- **post_revisions metadata columns** — Added nullable columns to capture the full post state in every revision: `layout_type`, `category_id` (FK → `categories.id`), `featured_image_id` (FK → `media_assets.id`), `location_name`, `location_lat`, `location_lng`, `location_zoom`. Migration `0023_post_revisions_metadata.sql`.
- **DAL** — `web/src/server/dal/post-revisions.ts` extended: `createPostRevision`, `listPostRevisions`, `getPostRevisionById` now handle the new fields. `restorePostRevisionAtomically` snapshots the live post's expanded fields into a pre-restore revision, then writes every captured field (layout, category, featured image, location, song) back onto the post. Defensive against missing columns via `getPostColumnCapabilities()`.
- **Column capabilities** — `web/src/server/dal/post-column-capabilities.ts` extended with `categoryId` and `featuredImageId` flags.
- **Admin actions** — `updateAdminPostAction` now selects and forwards the expanded post fields to `createPostRevision`.
- **API routes** — List and detail routes return the expanded record plus resolved `categoryName`, `featuredImageUrl`, `featuredImageAlt`, location lat/lng/zoom, and song fields.
- **Admin UI** — `revision-history.tsx` detail panel now shows layout, category, featured image preview, location, and song metadata.
- **Tests** — New `web/tests/unit/post-revisions-dal-expanded.test.ts` (7 cases) covers snapshot+restore of every expanded field, capability-based omission, and the post-not-found path. Updated 4 existing tests for the new record shape.

#### Branch: `fix/footer-polish` (PR #46)

- **Removed "All rights reserved"** from the footer copyright line. Now just `© {year} J² Adventures`.
- **Improved page-to-footer transition** — `mt-20` (80px) breathing room + a 100px `::before` gradient fade on the footer's top edge. The gradient uses a new `--footer-fade-color` CSS variable (light: `#d7dfd2`, dark: `#111812`) that matches the bottom tone of the page background, so the sage/cream blend flows smoothly into the card-bg footer body instead of starting with a hard border.
- **Tests** — Footer test updated to match the new copyright copy and verify the gradient class.

#### Branch: `docs/knowledge-base` (PR #45)

- **Created `docs/KNOWLEDGE_BASE.md`** — 28 entries across 8 categories (SQLite/Drizzle, Turso, React 19 Testing, Next.js App Router, Vitest, Tooling, Security/CSP, Code Quality). Every entry has `Discovered in`, `Last verified`, `Problem`, `Gotcha`, `Solution`, `Verified` fields. Future agents must add entries for non-obvious gotchas and update entries in place (with date change) when proven wrong.
- **Deleted `docs/LESSONS.md`** — its 9 entries from the bun→pnpm migration were merged into KNOWLEDGE_BASE.md in the new entry format.
- **Updated `AGENTS.md`** — new "Knowledge Base" section pointing to the file and explaining the agent's responsibilities (consult, add, update, challenge).
- **Updated `docs/ARCHITECTURE.md`** and `README.md` — point to KNOWLEDGE_BASE.md.

---

## [0.4.3] — 2026-06-15

### Branch: `chore/schema-hardening` (PR #44)

#### Database schema

- **wishlist_places.linked_post_id FK** — Added foreign key to `posts.id` (rebuilt table to actually enforce the constraint; original migration 0014's inline `REFERENCES` was parsed but not enforced by SQLite on `ALTER TABLE ADD COLUMN`). Invalid inserts now fail with FOREIGN KEY constraint error.
- **wishlist_places.parent_id FK** — Drizzle schema updated with `.references()` to match the existing FK in the DB (no migration needed).
- **wishlist_places.linked_post_id index** — Added for join performance.
- **post_tags.tag_id index** — Added to speed up tag-listing queries.
- **series.updated_at** — Added (rebuilt for NOT NULL constraint). Existing rows populated from `created_at`.
- **categories.created_at, categories.updated_at** — Added (rebuilt for NOT NULL). Existing rows populated with current time.
- **tags.created_at, tags.updated_at** — Added (rebuilt for NOT NULL). Existing rows populated with current time.

#### Application code

- **DAL inserts** — All insert paths for series, categories, and tags now set `created_at`/`updated_at`:
  - `src/server/dal/series.ts`
  - `src/app/admin/actions.ts` (category and tag upsert)
  - `scripts/seed-series-categories.ts`
  - `scripts/import-supabase.ts`

#### Migrations

- `0021_wishlist_linked_post_fk.sql` — rebuild wishlist_places with FK on linked_post_id
- `0022_schema_hardening_timestamps.sql` — rebuild series/categories/tags with audit timestamps, add post_tags index

#### UI cleanup (companion)

- **Homepage newsletter section removed** — The "Stay on the trail" section above the footer was redundant. Footer (added in 0.4.2) is the preferred location for newsletter signup.

#### Data integrity verified

All row counts preserved before/after migration: 18 categories, 13 tags, 5 series, 9 wishlist_places, 2 post_tags. FK constraint on `linked_post_id` verified by attempting invalid insert (rejected with FOREIGN KEY constraint error).

---

## [0.4.2] — 2026-06-15

### Branch: `feat/layout-footer-and-nav` (PR #43)

#### Added

- **Site footer** — New `<SiteFooter />` component renders on every page with brand, navigation (Home, Map, About, Wishlist), discovery (Tags, Categories, Series, RSS), newsletter re-CTA, back-to-top anchor, copyright, and social media links (Instagram, YouTube)
- **Back-to-top button** — New `<BackToTop />` floating button appears after scrolling 500px, smooth scroll to top, respects `prefers-reduced-motion`
- **Footer unit tests** — 7 new tests covering brand, navigation links, discovery links, newsletter form, back-to-top anchor, copyright year, and accessible landmark
- **Back-to-top unit tests** — 6 new tests covering accessibility label, initial hidden state, visibility after scroll, scroll-to-top behavior, and `prefers-reduced-motion` handling

#### Changed

- **Global error page** — Now uses `@media (prefers-color-scheme: dark)` to show appropriate colors, eliminating the jarring light-mode flash dark-mode users experienced

#### Fixed

- **Dark mode global error** — Page no longer renders with hardcoded light colors when user prefers dark mode

---

## [0.4.1] — 2026-06-15

### Branch: `feat/seo-and-discovery` (PR #42)

#### Added

- **`robots.txt`** with crawl directives — allows public pages (posts, tags, categories, series, authors, wishlist, map, about), disallows admin/api/account/preview/auth routes, references sitemap.xml, declares canonical host
- **Twitter card meta tags** on post pages — adds `twitter.images` so shared links on Twitter/X show the post's featured image
- **Expanded sitemap** — now includes static pages (`/map`, `/about`, `/wishlist`), all category pages, all tag pages, and all series pages (not just homepage and posts)
- **Sitemap unit tests** — 4 new tests covering base entry, static pages, taxonomy entries, and database failure fallback

#### Changed

- **`SITE_URL` is now env-driven** — reads from `NEXT_PUBLIC_SITE_URL` env var with fallback to production URL, allowing the same code to work across dev/staging/prod
- **Seasonal hero** — populated with kicker ("Travel stories from the road") and subtitle ("Field notes, maps, and photo-led stories from the places we wander.") instead of empty strings
- **Vitest config** — stubs `NEXT_PUBLIC_SITE_URL=https://jsquaredadventures.com` for consistent test runs across environments

---

## [0.4.0] — 2026-06-15

### Changed

- **CI/CD infrastructure** — Added `.github/workflows/ci.yml` with 3 parallel jobs (lint, typecheck, test) on Node 24 with pnpm caching
- **Dependabot configuration** — Lowered open PR limits (npm: 5, github-actions: 3) to reduce noise
- **TypeScript** — Upgraded to 6.0.2 with config fixes (removed deprecated `baseUrl`, dropped `dom.iterable`, bumped target to ES2020)
- **Documentation** — Fixed sanitize-html version drift (2.17.2 → 2.17.5), corrected package manager line in AGENTS.md, deduplicated wishlist section in SETUP.md, documented pnpm-workspace.yaml security overrides

### Security

- **CI hardening** — Added `FORCE_JAVASCRIPT_ACTIONS_TO_NODE24=true` to opt in to Node 24 before GitHub's forced upgrade

### Added

- **Improvement tracking** — Created `docs/IMPROVEMENTS.md` (M/S/P/F/R/D/O sections) and `docs/ROADMAP.md` (10-branch plan) for systematic feature work

---

## [0.3.1] — 2026-06-15

### Changed

- **Dependencies** — Merged 29 minor/patch updates via dependabot group PR #35
- **Node.js** — Bumped to 24.0.0 in `.tool-versions` and `package.json` engines (stays `>=22.13` for backward compat)

### Fixed

- **Test isolation** — Stubbed `CI=""` in `playwright-config.test.ts` for two webServer tests that depend on local behavior

---

## Format Guide for Future Entries

```markdown
## [X.Y.Z] — YYYY-MM-DD

### Branch: `feat/branch-name` (PR #N)

#### Added

- New feature or capability

#### Changed

- Changes to existing functionality

#### Fixed

- Bug fixes

#### Removed

- Removed features or code

#### Security

- Security improvements
```

---

## See Also

- [`docs/ROADMAP.md`](ROADMAP.md) — Active branch plan and status
- [`docs/IMPROVEMENTS.md`](IMPROVEMENTS.md) — High-level feature backlog
