# TODO

**The single work queue for the J² Adventures blog.** Last consolidated: 2026-12-15.

This is the primary source of truth for what to work on. Every other planning document is history or detail: [`MODERNIZATION_TODO.md`](MODERNIZATION_TODO.md), [`docs/IMPROVEMENTS.md`](docs/IMPROVEMENTS.md), [`docs/AUDIT-TODO.md`](docs/AUDIT-TODO.md), [`docs/ROADMAP.md`](docs/ROADMAP.md), [`docs/REVIEW-PLAN.md`](docs/REVIEW-PLAN.md), [`docs/branches/`](docs/branches/), and [`.claude/plans/`](.claude/plans/) are archived. Do not start work from them. If an item is not here, it is not queued.

## How to use this file

- Pick the first unchecked item tagged `open`, top to bottom.
- `owner` needs a decision or action from the owner. Skip it and keep going.
- `blocked` cannot proceed; the reason is in the item. Skip unless the blocker changed.
- `watch` is parked until an upstream change. Skip.
- One item per iteration, one writer per tree.
- Tick `[x]` only with the Verify command's real output appended as Evidence.
- Add new work here, never in a new file.

Statuses: `open`, `blocked`, `owner`, `watch`, `done`.

The ready-to-paste loop prompt lives in [`docs/AGENT-LOOP-PROMPT.md`](docs/AGENT-LOOP-PROMPT.md).

## Active queue

### P0 - correctness and security

- [x] **Q-01 · Slug canonicalization** · P0 · done · from `MODERNIZATION_TODO.md`
      Why: `toPostSlug()` slugifies (NFKD, strips accents and punctuation) but the DAL fallback only lowercases and replaces spaces/underscores, so legacy dirty slugs can 404.
      Scope: `web/src/server/dal/posts.ts`, slug helpers, tests.
      Verify: a unit test resolving an accented/punctuated legacy slug; an unknown slug still 404s.
      Evidence: committed on `main` (merge `daa19ca`, deployed as release `20261215T181255`) the SQL `LOWER(REPLACE(...))` fallback was replaced by a JS canonical scan using `toPostSlug()`. `cd web && pnpm exec vitest run tests/unit/posts-dal.test.ts` → 9 passed (RED first: `where(...).limit is not a function`); `pnpm run test` → 238 files / 1,922 tests passed; `pnpm exec tsc --noEmit` → exit 0. `cafe-mountains` resolves `Café & Mountains!`; `does-not-exist` returns null.

- [x] **Q-02 · Admin session lifetime and role re-check** · P0 · done · from `MODERNIZATION_TODO.md`
      Why: the WorkOS cookie can live 14 days. Confirm that a removed admin loses access promptly and that `/admin` re-checks the allowlist and role per request, then write the answer down.
      Scope: `web/src/lib/auth/`, `web/src/proxy.ts`, auth tests, `docs/ARCHITECTURE.md`.
      Verify: auth unit tests plus a short written answer with file references.
      Evidence: answer written in `docs/ARCHITECTURE.md` → "Admin session lifetime". Per-request gate is `getWorkosAdminAccessState()` (`web/src/server/auth/workos-admin.ts`): current `ADMIN_ALLOWED_EMAILS`, live `users.role === admin`, then `checkRecentAuth({ maxAge: 86400 })`; every admin page/panel/action and `/api/admin/*` route calls `requireAdminSession()` (redirect stubs and the layout included). `cd web && pnpm exec vitest run tests/unit/workos-admin.test.ts tests/unit/auth-csrf.test.ts` → 2 files / 27 tests passed (includes "rechecks the current allowlist on every request", "rechecks the live local role on every request", stale/missing `auth_time`).

- [x] **Q-03 · Remaining dependency-audit highs** · P0 · done · from `MODERNIZATION_TODO.md`
      Why: `pnpm audit --prod` still reports transitive highs (undici, tar, vite, brace-expansion, ...).
      Scope: `web/package.json`, `pnpm-workspace.yaml` overrides, `docs/MODERNIZATION-AUDIT.md`.
      Verify: `cd web && pnpm audit --prod`; every accepted exception recorded with a reason.
      Evidence: `cd web && pnpm audit --prod` → 4 moderate, 0 high/critical/low (the undici/tar/vite/brace-expansion highs are gone). Added `fflate: ">=0.7.5 <0.8.0"` to `pnpm-workspace.yaml` overrides (satori pinned 0.7.3); audit dropped 5 → 4 and the 0.7.5 gzip/gunzip roundtrip works. The remaining 4 (glob ×2, minimatch ×2 via `@sentry/nextjs` build plugins) are recorded as accepted exceptions with reasons in `docs/MODERNIZATION-AUDIT.md` → "Re-check (2026-12-15)". `pnpm run test` → 238 files / 1,922 tests passed; `pnpm exec tsc --noEmit` → clean.

- [x] **Q-04 · Pin Forgejo CI actions by SHA** · P0 · done · from `MODERNIZATION_TODO.md`
      Why: GitHub workflows are pinned (T8.10), but the Forgejo workflow may still use tags.
      Scope: `.forgejo/workflows/`.
      Verify: every `uses:` line is a commit SHA with a version comment, and the YAML still parses.
      Evidence: all 14 `uses:` lines across `blog-gates.yml`, `ci.yml` and `security.yml` now pin `actions/checkout@11d5960…# v4.4.0`, `pnpm/action-setup@b906aff…# v4.3.0` and `actions/setup-node@49933ea…# v4.4.0` (the exact commits `v4` resolved to, from `git ls-remote`). `grep -E "uses: [^ ]+@v[0-9]"` → none; `python3 -c "yaml.safe_load(...)"` parses all three files (jobs intact). Caveat: `ci.yml` and `security.yml` are template-generated, so the `zLeafNinja/ci-workflows` template needs the same pins or a resync will revert them.

### P1 - user-facing quality

- [x] **Q-05 · Theme first paint, system preference, storage fallback** · P1 · done · from 2026-12-15 template-alignment pass
      Why: `NextThemeProvider` renders the light preset until hydration and never consults `prefers-color-scheme` (`web/src/components/theme/theme-provider.tsx:469-496,565`), so dark-mode readers get a light flash on every visit. `localStorage` reads are unguarded in the theme provider and `post-date.tsx`, so blocked storage can throw.
      Scope: theme provider, `web/src/app/layout.tsx`, `web/src/app/globals.css`, `post-date.tsx`, tests.
      Verify: Playwright with `colorScheme: "dark"` and empty storage paints dark; a stored preference wins; blocked `localStorage` still renders. Must respect the CSP nonce.
      Note: the template standard is docs/16 "system preference decides first paint"; the flash is proven from the render path, not yet observed in a browser.
      Evidence: committed on `main` (merge `daa19ca`, deployed as release `20261215T181255`) the presets are emitted as a nonced stylesheet (`THEME_PRESET_CSS`) so a `prefers-color-scheme` media rule paints the first frame; the root layout restores the saved theme cookie server-side and passes the CSP nonce; storage reads/writes in `theme-provider.tsx` and `post-date.tsx` are guarded. Unit test RED first (4 of 5 new tests failed against the old source), then `cd web && pnpm run test` → 239 files / 1,927 tests passed; `pnpm exec tsc --noEmit` clean; `pnpm run lint` 0 errors (2 pre-existing warnings); `E2E_BASE_URL=http://127.0.0.1:3101 pnpm exec playwright test tests/e2e/theme-first-paint.spec.ts` → 3 passed (dark system paints dark pre-hydration, cookie light wins over dark system, blocked storage renders with no page errors, style nonce matches the CSP header); full e2e → 9 passed / 63 skipped / 0 failed.

- [x] **Q-06 · One source for visible dates and meta descriptions** · P1 · done · from 2026-12-15 template-alignment pass
      Why: `getPostDates()` (`web/src/lib/post-dates.ts`) is never imported and `buildMetaDescription()` (`web/src/lib/seo.ts:16`) is never called, although AUDIT-TODO T5.8/T5.9 mark them shipped. Post pages and cards show `post.createdAt` (e.g. `posts/[slug]/page.tsx:284`) while JSON-LD and RSS use `publishedAt ?? createdAt`, so a drafted-then-published post displays the wrong date; metadata still cuts with `slice(0, 160)`.
      Scope: post page, home card, world map, preview, `posts/[slug]/head.tsx`, RSS, sitemap, `seo.ts`, `post-dates.ts`.
      Verify: unit test with `publishedAt != createdAt`, and a description that cuts on a word boundary.
      Evidence: committed on `main` (merge `daa19ca`, deployed as release `20261215T181255`) the visible dates now come from `getPostDates()` on the post page (both `<time>` sites plus Open Graph), home card (3 layouts + "new" badge), world map pins/list, preview page, series page and sitemap; JSON-LD head, RSS and post metadata use the same helper; post metadata and JSON-LD descriptions use `buildMetaDescription()`. RED captured first: post page date + word-boundary description failed, and home-card/map-date assertions failed against the old source. `cd web && pnpm run test` → 240 files / 1,930 tests passed; `pnpm exec tsc --noEmit` clean; `pnpm run lint` 0 errors (2 pre-existing warnings). `pnpm run format:check` still flags only the pre-existing `drizzle/meta/0000_snapshot.json`.

- [x] **Q-20 · Theme choice persists across page loads** · P1 · done · reported 2026-12-15
      Why: `writeStorage()` recursed into itself, so localStorage never saved a theme; `hasStoredThemePreference()` stayed false and the saved DB theme overrode the reader's current choice on every load. `/account` also re-applied the DB theme over the live one, so the settings page could show "Light" after the reader had switched to dark.
      Scope: `web/src/components/theme/theme-provider.tsx`, `web/src/app/account/account-settings.tsx`, `web/tests/unit/theme-provider.test.tsx`.
      Verify: a toggle test proving localStorage and the cookie both change; the full unit suite.
      Evidence: RED first (`expected null to be 'dark'`), then `cd web && pnpm exec vitest run tests/unit/theme-provider.test.tsx` → 6 passed. Final full suite 240 files / 1,925 tests passed; `pnpm exec tsc --noEmit` clean; `pnpm run lint` 0 errors.

### P2 - standards, tests, and SEO

- [x] **T3.2a · Consent banner implementation** · P2 · done · decision 2026-12-15
      Why: T3.2 is decided, but the site still loads Plausible, client Sentry, map tiles and embeds without consent, and view counting still sets cookies.
      Scope: `web/src/lib/consent.ts`, `web/src/components/consent/`, gate Plausible/Sentry/maps/iframe embeds, remove view counting, update `/privacy` and `/cookies`, tests. Answers: theme essential; drop view counting; gate all client Sentry; click-to-load facade always works; localStorage only; 6-month expiry; three categories.
      Verify: consent-store, banner and gating unit tests; a browser check that no optional request fires before consent; `pnpm run test` and `pnpm run test:e2e`.
      Evidence: 2026-12-23. `web/src/lib/consent.ts`, `consent-store.ts` and `web/src/components/consent/` hold the record, the banner and the "Privacy choices" button. Plausible and Sentry start only with consent; maps, Spotify, YouTube and Vimeo load on a click or with the `embeds` choice. The view endpoint, tracker and cookies are gone, and so are the site-wide preconnects to Stadia and Cloudinary. `/cookies` already redirects to `/privacy`. `public-pages-quality.spec.ts` checks that no optional host is contacted before consent. `pnpm run test` → 229 files / 1,915 tests passed; `pnpm run test:e2e` → 61 passed, 16 skipped (admin fixture needed). The Cloudflare beacon is outside the repository, see C-02.

- [x] **Q-07 · Self-canonical paginated feeds** · P2 · done · from 2026-12-15 template-alignment pass
      Why: category and tag metadata call `buildAlternates()` with the base path only (`category/[category]/page.tsx:72`, `tag/[slug]/page.tsx:63`) while `FeedPagination` emits `?page=N` links, so page 2+ canonicalizes to page 1.
      Scope: category and tag `generateMetadata`, pagination tests.
      Verify: a metadata test asserting page 2's canonical keeps `?page=2` (or the path-based equivalent), with `rel="prev"`/`rel="next"` intact.
      Evidence: committed on `main` (merge `daa19ca`, deployed as release `20261215T181255`) both `generateMetadata` functions now read `searchParams.page` via `parsePageParam` and build the canonical with `getFeedPageHref()` - the same helper `FeedPagination` uses for its `rel="prev"`/`rel="next"` links - while the RSS alternate stays on the base feed. RED first: both new tests got the base canonical for page 2. `cd web && pnpm exec vitest run tests/unit/category-page.test.tsx tests/unit/tag-page.test.tsx` → 12 passed; full `pnpm run test` → 240 files / 1,932 tests passed; `pnpm exec tsc --noEmit` clean; Prettier clean on the four files.

- [x] **Q-08 · axe on every public page, and skeleton semantics** · P2 · done · from 2026-12-15 template-alignment pass
      Why: `@axe-core/playwright` runs only on home, category and login (`web/tests/e2e/smoke.spec.ts:359-390`). Map and search loading skeletons are unmarked animated divs.
      Scope: e2e a11y spec, `map/loading.tsx`, `search/loading.tsx`.
      Verify: axe covers post, about, explore, map, wishlist, series index/detail, tag, search and 404 with the `wcag22aa` tag; skeletons are `aria-hidden` and their regions `aria-busy`; `pnpm run test:e2e` passes.
      Evidence: 2026-12-23. `web/tests/e2e/public-pages-quality.spec.ts` runs axe on these pages in light and dark mode (the series index now lives on `/explore`). It found white text on pale buttons in dark mode, a faint search label and undersized date buttons; all are fixed. The two `loading.tsx` files were deleted instead of annotated, because streaming hid those pages from readers without JavaScript. `pnpm run test:e2e` → 61 passed, 16 skipped.

- [x] **Q-09 · No-JS reading pass** · P2 · done · from 2026-12-15 template-alignment pass
      Why: none of the 19 e2e specs disables JavaScript. Reading is server-rendered, so this is a regression guard.
      Scope: a Playwright project with `javaScriptEnabled: false`.
      Verify: home, one post, about, search results and the login notice all render readable content; no blank page.
      Evidence: 2026-12-23. The `without JavaScript` block in `public-pages-quality.spec.ts` covers all five plus a submitted search. It failed first on search results (see Q-08) and passes now. `pnpm run test:e2e` → 61 passed, 16 skipped.

- [ ] **Q-10 · Slim root providers (re-measure first)** · P2 · open · from `MODERNIZATION_TODO.md`
      Why: after T6.5, re-check what still ships to anonymous readers. Act only on measured weight, not on the old note.
      Scope: `web/src/components/providers/app-providers.tsx`, bundle output.
      Verify: chunk inspection before/after; no functional regression.

- [ ] **Q-11 · Re-verify Turbopack dev and build** · P2 · open · from `MODERNIZATION_TODO.md`
      Verify: `cd web && pnpm run dev` and `pnpm run build:node` both succeed on the current tree.

- [ ] **Q-12 · Homepage feed N+1 review** · P2 · open · from `IMPROVEMENTS.md` P3
      Why: trace the homepage feed query (posts + author + featured image + tags) and confirm joins where it matters.
      Verify: query trace or timing evidence, plus a regression test if a change is made.

- [ ] **Q-13 · Tiptap admin bundle split** · P2 · open · from `IMPROVEMENTS.md` P5
      Why: confirm the editor never enters public chunks; lazy-load it in admin if it does.
      Verify: chunk grep for Tiptap on a public page; admin editor still works.

- [ ] **Q-14 · FTS5 ranking for search** · P2 · open · from `IMPROVEMENTS.md` F1 (body search already shipped)
      Why: search uses LIKE across columns; FTS5 would improve relevance as the corpus grows.
      Verify: benchmark plus search unit tests, with a fallback for short queries.

- [ ] **Q-15 · Responsive pass (R1, R2, R5, R6, R7)** · P2 · open · from `IMPROVEMENTS.md`
      Why: the responsive plan is only partly done. Remaining: admin editor mobile polish, admin sub-pages, public page spacing, `globals.css` polish, and a 320/375/768/1024/1920 QA pass with touch targets.
      Scope: see `docs/responsive-design-plan.md`.
      Verify: the QA pass at all five widths; no horizontal overflow; targets ≥ 44px.

- [ ] **Q-16 · Rate-limit configuration unit test** · P2 · open · from `IMPROVEMENTS.md` S3
      Why: `assertRateLimitConfiguration` exists in `web/src/lib/env.ts` with no unit test covering the fail-closed path.
      Verify: `pnpm exec vitest run` on the new test.

- [ ] **T8.7a · Bookmark collections (option B)** · P2 · open · plan approved 2026-12-15
      Why: T8.7 is approved, but bookmarks are still a flat unlabeled list.
      Scope: migration (`post_bookmarks.collection` + `(user_id, collection)` index), DAL, `GET /api/bookmarks?collection=`, `PATCH /api/posts/[postId]/bookmark`, `/bookmarks` chips and inline label editing, tests. One label per bookmark, 40-char cap, case-insensitive grouping, labeling only on `/bookmarks`, server-side filtering.
      Verify: the plan's DAL/route/page tests; `pnpm run test` and `pnpm exec tsc --noEmit`.

- [x] **Q-21 · Remove the iOverlander integration** · P2 · done · requested 2026-12-15
      Why: the owner does not want iOverlander links publicized ("blowing the spot"), but still wants the map.
      Scope: migration `0030_drop_ioverlander_url`, wishlist import action/form, `web/src/lib/ioverlander.ts`, editor field, post/world map and post links props, DAL/queries/types, tests, `web/scripts/reconcile-migration-ledger.mjs`.
      Verify: no `ioverlander` reference in `web/src` or `web/tests`; maps still render; full unit suite; typecheck.
      Evidence: `grep -rni ioverlander web/src web/tests` → no matches (only historical docs and old drizzle snapshots remain). `cd web && pnpm run test` → 240 files / 1,925 tests passed; `pnpm exec tsc --noEmit` clean; `pnpm run lint` 0 errors. Migration 0030 generated from the schema; the ledger reconciler now verifies DROP COLUMN. The one stored non-iOverlander URL (captainandstoker.com) was dropped with the column and is recoverable from the pre-migration backup.

- [x] **Q-22 · Immich album links on posts** · P2 · done · requested 2026-12-15
      Why: the owner wants to attach a shareable Immich album link to a post in addition to the existing photo picker.
      Scope: `web/src/components/admin/immich-album-link.tsx`, `web/src/components/blog/post-album-link.tsx`, post editor, post/preview pages, albums route `hasSharedLink`, DAL/queries/types, form schema and admin actions, tests.
      Verify: component + public render + action tests; typecheck.
      Evidence: `cd web && pnpm exec vitest run tests/unit/immich-album-link.test.tsx tests/unit/post-album-link.test.tsx tests/unit/update-post-revision-capture.test.ts tests/unit/immich-routes.test.ts` → 8 files / 64 passed. Stored in `posts.external_gallery_url` / `external_gallery_label` (no migration). The Immich key cannot read share keys (`/api/shared-links` → 403), so the owner pastes the album's public share URL; the editor reports when an album has none.

- [x] **Q-23 · Auto-fill Immich album share links** · P2 · done · permissions granted 2026-12-15
      Why: the owner granted the Immich key `sharedLink.read`, so the album editor can fill the public share URL instead of asking for it.
      Scope: `web/src/lib/immich/client.ts`, the albums route, `immich-album-link.tsx`, tests.
      Verify: share-link mapping test; albums route test; picker test.
      Evidence: `GET /api/shared-links` now returns 200 (6 links, 4 album links). `cd web && pnpm exec vitest run tests/unit/immich-client.test.ts tests/unit/immich-routes.test.ts tests/unit/immich-album-link.test.tsx` → 3 files / 24 passed; full `pnpm run test` → 240 files / 1,928 tests passed; `pnpm exec tsc --noEmit` clean; `pnpm run lint` 0 errors.

- [x] **Q-24 · Create Immich album share links from the editor** · P2 · done · requested 2026-12-15
      Why: the owner wants the blog to create a share link when an album has none, instead of switching to Immich.
      Scope: `createImmichAlbumShareLink` in `web/src/lib/immich/client.ts`, `POST /api/admin/immich/albums/[albumId]/share-link`, the create button in `immich-album-link.tsx`, tests.
      Verify: client POST body/URL test; route auth, UUID, success and failure tests; picker create test.
      Evidence: the key has `sharedLink.create` (an empty POST returns 400 validation, not 403). `cd web && pnpm exec vitest run tests/unit/immich-client.test.ts tests/unit/immich-routes.test.ts tests/unit/immich-album-link.test.tsx` → 3 files / 29 passed; full `pnpm run test` → 240 files / 1,934 tests passed; `pnpm exec tsc --noEmit` clean; `pnpm run lint` 0 errors.

### P3 - larger or lower urgency

- [ ] **Q-17 · Empty-database e2e suite** · P3 · open · from 2026-12-15 template-alignment pass
      Why: every e2e run uses the seeded fixture database. The template keeps one empty-DB test so seed assumptions cannot hide failures.
      Scope: `playwright.empty.config.ts` plus a migrated empty SQLite file.
      Verify: home, explore, search, wishlist, map and a post 404 render intentionally.

- [x] **Q-18 · PWA manifest truth pass** · P3 · done · from 2026-12-15 template-alignment pass
      Why: T7.6 is marked done with screenshots and a maskable icon, but `web/src/app/manifest.ts` declares neither, even though `public/screenshots/home-*.png` exist.
      Verify: declare the existing screenshots plus a maskable icon (or supersede T7.6 with a correction); `manifest.test.ts` checks every declared asset exists.
      Evidence: 2026-12-23. The manifest declares the screenshots and a maskable icon, and `manifest.test.ts` covers them. `pnpm run test` → 229 files / 1,915 tests passed.

- [x] **Q-19 · Delete superseded remote branches** · P3 · done · from `MODERNIZATION_TODO.md`
      Why: needs explicit authorization before deleting anything on the remote.
      Question for the owner: which remote branches may be deleted?
      Evidence: owner authorized deleting only branches fully merged into `origin/main` (2026-12-15). `git branch -r --merged origin/main` listed only `origin/perf/lighthouse-wave` (0 commits ahead of main), so it was deleted with `git push origin --delete perf/lighthouse-wave`; all unmerged dependabot/renovate branches and the separate `gitlab` remote refs were left in place.

## Waiting on the owner

These are not agent work until the owner answers. The loop must skip them and report them.

- [x] **T3.2 · Consent banner decision** · done · from `docs/AUDIT-TODO.md`
      Seven questions are in `docs/decisions/2026-12-13-consent-banner.md` (theme essential or gated; view counting; Sentry scope; click-to-load vs banner for maps/embeds; consent record storage; expiry; category granularity).
      Evidence: owner answered all seven on 2026-12-15 (theme essential; drop view counting; gate all client Sentry; facade click always; localStorage only; 6-month expiry; three categories); recorded in the memo. Implementation is T3.2a.
- [ ] **T3.4 · Data export and account deletion manual e2e** · owner · from `docs/AUDIT-TODO.md`
      The routes and DAL tests are done. The owner needs to click through `/account` once in a signed-in browser and confirm.
      Note: owner said they would click through on 2026-12-15; awaiting the result.
- [x] **C-01 · Clean up test content in production** · done · from the 2026-12-23 site audit
      The owner approved the cleanup on 2026-12-23. Migration `0031_remove_test_content` deletes the test wishlist places, the tag "elllo" and five invented series, and clears two test tag descriptions. It skips rows that real content uses. `web/tests/unit/remove-test-content-migration.test.ts` covers it, and the seed scripts now refuse the production database.
      Evidence: the owner deployed on 2026-12-23. On the live site `/wishlist` has no test entries, and `/wishlist/washington-we-go`, `/tag/elllo` and the five `/series/` pages return 404. `/api/health` reports ok, and `/tag/adventure` and `/tag/luxury` show no test descriptions.
- [x] **C-03 · Remove seeded and generated content** · done · from the 2026-12-23 site audit
      The owner confirmed on 2026-12-23 that the Banff and Dolomites places are samples and asked to delete anything that does not seem human made. Migration `0032_remove_generated_content` deletes the four seeded wishlist places, the seeded categories no post uses, and five unused tags with generated descriptions. "Van Life" and "Local" stay because "First Adventure" uses them; only their generated descriptions go. Text edited by hand is kept.
      Evidence: after the deploy of `b5a8c33` the five tags and the International, Gear and Road Trips categories return 404, "Van Life" and "Local" lost their generated descriptions, and the origin sitemap lists `first-adventure` and no fixtures. The Banff and Dolomites places survived because production still had the seed ids used before 2026-12-14; migration `0033_remove_original_wishlist_seed` targets those. Hiking and Camping also survived, so either a draft or revision uses them or their text was edited. They were left alone.
      Evidence: after the owner's deploy of `a0a1217` on 2026-12-23, `/wishlist` says no destinations are public, `/map?show=wishlist` does not mention Banff or Dolomites, and `/api/health` reports ok.
- [x] **C-04 · Remove leftover test accounts** · done · from the 2026-12-23 site audit
      The owner asked for this on 2026-12-23. `/author/wishlist-seed-admin` and `/author/e2e-admin-author` were public. Migration `0034_remove_test_accounts` deleted both, plus `e2e-commenter` from the same old script if it exists. An account is kept whole if it owns content or has a WorkOS sign-in.
      Evidence: after the owner's deploy of `643e4a2` on 2026-12-23, the author pages of all three accounts return 404, `/author/github-user-104575457` and `/posts/first-adventure` return 200, and `/api/health` reports ok.
- [ ] **C-05 · Remove the last unused categories and tags** · blocked · from the 2026-12-23 site audit
      The owner asked for this on 2026-12-23. Migration `0035_remove_unused_taxonomy` deletes the categories Hiking and Camping and the tags "adventure" and "luxury". Any that a post uses, drafts included, is kept.
      Blocked on: the next deploy, which needs the owner's `sudo`.
      Verify after the deploy: `/category/hiking`, `/category/camping`, `/tag/adventure` and `/tag/luxury` return 404. One that still returns 200 is used by a draft; `/admin/categories` and `/admin/tags` show the count.
- [x] **C-02 · Cloudflare Web Analytics beacon** · done · from the 2026-12-23 site audit
      Evidence: the owner decided on 2026-12-23 to keep it for now. `/privacy` discloses it.
- [x] **T8.7 · Bookmark collections** · done · from `docs/AUDIT-TODO.md`
      Five questions are in `docs/decisions/2026-12-13-bookmark-collections-plan.md` (option B vs C; one vs several labels; cap and case; label at bookmark time; server-side filtering).
      Evidence: owner approved option B, one label, the proposed label policy, labeling only on `/bookmarks`, and server-side filtering on 2026-12-15; recorded in the plan. Implementation is T8.7a.

## Parked and declined

Do not work these; they are recorded so they are not re-proposed.

- **ISR / static rendering conversion** - declined by the owner on 2026-12-13 (AUDIT-TODO T6.1). Keep the per-request CSP nonce and dynamic rendering.
- **Push notifications** - dropped by the owner on 2026-12-13 (IMPROVEMENTS F10).
- **Vercel deploy previews** - impossible while Vercel is suspended (IMPROVEMENTS O4).
- **TypeScript 7** - watch upstream only (IMPROVEMENTS M1/M2/M3). On 2026-12-23 `typescript-eslint` and `eslint-config-next` still did not support it, and Dependabot ignores the major. ESLint 10 is in use.

## Archive index

The files below still contain detail and history. They are not queues.

| File                    | State                                                                          |
| ----------------------- | ------------------------------------------------------------------------------ |
| `MODERNIZATION_TODO.md` | Historical continuation list; open items merged here on 2026-12-15             |
| `docs/IMPROVEMENTS.md`  | Historical high-level backlog (last updated 2026-06-18); triaged on 2026-12-15 |
| `docs/AUDIT-TODO.md`    | 2026-12-11 audit state machine; only the owner items remain open               |
| `docs/ROADMAP.md`       | Historical 10-branch plan; all branches merged                                 |
| `docs/REVIEW-PLAN.md`   | Completed Phase 1.1 bug-bash log; remaining checkboxes are a template          |
| `docs/branches/`        | Per-branch implementation checklists for merged branches                       |
| `.claude/plans/`        | Harness-local plans for another checkout; never a project queue                |

### Dispositions from `docs/IMPROVEMENTS.md`

- **M6** (`@types/node`) - done via the modernization list.
- **P4** (ISR tuning) - declined with T6.1.
- **F3** (newsletter segmentation UI) - shipped as T8.4.
- **F5** (iOverlander import) - shipped as T8.5.
- **F12** (comment bulk moderation) - shipped as T8.3.
- **O3** (bundle-size budget) - shipped as T8.8.
- **F10** (push notifications) - dropped by the owner.
- **O4** (Vercel previews) - not possible while Vercel is suspended.
