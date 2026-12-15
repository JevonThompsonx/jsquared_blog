# MODERNIZATION_TODO

> **⛔ HISTORICAL (2026-12-15).** This file is no longer a work queue. Its open items were merged into [`TODO.md`](TODO.md). Do not start work from this file; keep it for history and detail.

> Continuation checklist for the next session.
> Last updated: 2026-12-15.
> Deploy target: local origin on templetonbak (`docs/runbooks/local-origin.md`,
> `deploy/blog/`). Vercel is suspended; do not re-enable it.

## Current state

- Repository is Prettier-clean: `pnpm run format:check` passes at the root.
  Generated artifacts are excluded in `.prettierignore` (`pnpm-lock.yaml`,
  `web/drizzle/meta/`, `web/public/maplibre-worker.js`).
- `main` contains the audit port plus a formatting pass. Gates at that point:
  `tsc --noEmit` clean, ESLint 0 errors (2 pre-existing warnings in
  `web/src/components/blog/cdn-image.tsx` and `web/worker-entry.ts`),
  Vitest 189 files / 1596 tests passing, `build:node` successful.
- Production runs the standalone release under `/srv/blog/current`; check the
  live commit with `sudo cat /srv/blog/current/RELEASE.json`.

## Done recently (do not redo)

- CSP `style-src` nonce interpolation + a non-tautological middleware test.
- Critical dependency advisories cleared (`next`, `@sentry/nextjs`, `zod`,
  Tiptap, `ws` override). Re-check before bumping again.
- Sentry no longer attaches local variable values (`includeLocalVariables`).
- Service worker no longer caches `/preview`, `/account`, `/bookmarks`, or
  `no-store`/`private` responses.
- `revalidateTag("posts", "max")` on publish/unpublish/cron/restore/bulk delete;
  category and tag feeds are tagged too.
- Media assets referenced by post revisions are no longer deleted on save.
- Comment delete tombstones when replies exist; like/bookmark inserts use
  `onConflictDoNothing`.
- Wishlist DB errors surface instead of rendering an empty list / 404.
- Author like count is a real query; series previews no longer show "Part 0".
- Map page sends only map fields across the RSC boundary; `CdnImage` falls back
  to `<img>` for hosts Next cannot optimize.
- IP rate gate before Supabase auth lookups; early 413 on oversized uploads.
- pnpm overrides live only in `pnpm-workspace.yaml`; dead root `pnpm` field
  removed. `pnpm install --frozen-lockfile` works.
- Playwright output ignored, test artifact untracked, `prettier`/`lint-staged`
  declared in `web`, `.gitattributes` added, `forceConsistentCasingInFileNames`
  enabled.
- `.forgejo/workflows/blog-gates.yml` now runs `pnpm run format:check`.
- `web/package.json` declares the same Node `engines` floor as the root manifest
  (`>=22.13`); `@types/node` 26.4.1 already matches the host runtime (26.4.0).
- Related-post candidate queries are cached (`getRelatedCandidatePosts`,
  tagged `posts`, 1h backstop) keyed by stable identity fields only, and the
  related section streams inside `<Suspense>` instead of blocking the article.
  The `eslint-disable` inventory (19 entries) was re-checked: each one carries
  a reason, so none were removed without gate proof.
- `globals.css` was split: map contrast, filter dropdown, admin delete button
  and lightbox animation now live in `world-map.css`, `theme-select.css`,
  `admin-dashboard.css` and `post-gallery.css`, imported by the components that
  use them (1361 lines left in the global sheet).
- Prose images without stored dimensions are wrapped in a `.prose-image-frame`
  (3/2 reservation, `object-fit: contain`) so they no longer shift the text
  below; images with width/height keep their natural flow.
- The site header no longer calls `useSearchParams()` (it reads the query after
  mount), and the home search box now navigates to `/search?q=`, which removes
  the `?search=` branch from the home page.
- The root layout no longer reads `headers()` for the CSP nonce; Next applies
  the nonce to its own scripts and the Plausible script is external, so the
  layout is free of that dynamic API.

## Next backlog (prioritized)

### P0 - correctness / security

- [ ] **Slug canonicalization.** `toPostSlug()` slugifies (`NFKD`, strips
      accents/punctuation) but the DAL fallback only lowercases and replaces
      spaces/underscores (`web/src/server/dal/posts.ts`, "Normalized fallback").
      Legacy dirty slugs can 404. Fix needs a canonical slug column or an
      explicit bounded JS-side match, not a wider SQL guess.
- [ ] **Admin session lifetime / role re-check.** WorkOS cookie max age is
      14 days (`WORKOS_COOKIE_MAX_AGE=1209600`); confirm whether a removed admin
      keeps access that long and whether `/admin` re-checks the allowlist per
      request.
- [ ] **Remaining audit highs.** `pnpm audit --prod` still reports transitive
      highs (undici, tar, vite, brace-expansion, ...). Triage and bump where
      safe; record what cannot move and why.
- [ ] **Pin CI actions by SHA** in the Forgejo workflow template
      (`.forgejo/workflows`), if not already done.

### P1 - performance / Lighthouse

- [ ] **BLOCKED: nonce CSP vs static rendering.** Next.js documents that a
      per-request nonce requires dynamic rendering, because static pages are
      generated at build time with no request headers. The owner chose a
      per-route split (nonce only on sensitive routes), but a second blocker was
      proven by an actual build: prerendering executes each page's DB code, and
      CI has no database or env, so `pnpm run build` fails at
      `/(blog)/categories`. Static rendering needs a build-time DB/env (e.g. a
      migrated file DB in CI) plus a post-deploy revalidation warm-up. Until
      that infrastructure exists, the routes stay `force-dynamic`.
- [ ] **Slim root providers** (`web/src/components/providers/app-providers.tsx`):
      auth/session, theme, Sentry replay and legacy Supabase client currently
      ship to anonymous readers.
- [x] **Server-render the initial feed cards** (`home-feed.tsx` is now a server
      component). Load-more is a client sentinel that advances `?limit=` (max
      100), and pull-to-refresh calls `router.refresh()`. `HomePostCard` is a
      server component; only `CdnImage` and `PostDate` remain client islands.
      The infinite-feed e2e spec was rewritten for the URL contract.
      `filtered-feed.tsx` (tag/category/search) still uses the `/api/posts`
      client path.
- [x] **Granular `<Suspense>` on the post page** for related posts (done); map
      and comments are already client islands, so they do not block the shell.
- [x] **Prose inline images**: `.prose-image-frame` reserves a 3/2 box for
      images without stored dimensions (done). Routing through `cdnImageUrl`
      still happens in `enhanceProseImagesHtml`.
- [x] **Split `globals.css`** into component-level imports (map, filter
      dropdown, admin delete, lightbox), done.
- [ ] Re-verify Turbopack dev/build once the above land.

### P2 - tooling / hygiene

- [x] Add `pnpm run format:check` to CI now that it passes (blog-gates).
- [x] Align `@types/node` with the runtime and add `engines` to `web/package.json`.
- [x] Re-check the `eslint-disable` inventory (19 entries, all justified).
- [ ] Delete superseded remote branches (majors are reviewed manually). Needs
      owner authorization before deleting anything on the remote.

### Template-alignment pass (2026-12-15)

Assessed against the siteTemplate docs 13-23 as updated 2026-12-14 from the
kinkythinking.com and miruro.to teardowns. J² already meets most of that bundle:
a branded real-404, sitemap/robots/RSS, `noindex` private routes, revalidatable
public HTML instead of `no-store`, a zoomable viewport, reduced-motion CSS, a
skip link, light/dark themes, hub pages, and server-rendered reading. These are
the gaps verified against the tree; nothing here duplicates
`docs/AUDIT-TODO.md`.

- [ ] **Theme first paint (P1).** `NextThemeProvider` renders the light preset
      until hydration and never consults `prefers-color-scheme`
      (`web/src/components/theme/theme-provider.tsx:469-496,565`), so a dark-mode
      reader sees a light flash on every visit. Add a CSP-nonce-safe pre-paint
      bootstrap or read the existing `j2_theme` cookie server-side, default to
      the system preference when nothing is stored, and keep a no-JS fallback.
      Route `localStorage` access through a try/catch helper: the theme provider
      and `post-date.tsx` call it unguarded, so blocked storage can throw.
      Verify: Playwright with `colorScheme: "dark"` and empty storage paints
      dark; blocked storage still renders.
- [ ] **One source for visible dates and descriptions (P1).** `getPostDates()`
      (`web/src/lib/post-dates.ts`) is never imported and
      `buildMetaDescription()` (`web/src/lib/seo.ts:16`) is never called, though
      AUDIT-TODO T5.8/T5.9 mark them shipped. Post pages and cards show
      `post.createdAt` (e.g. `posts/[slug]/page.tsx:284`) while JSON-LD and RSS
      use `publishedAt ?? createdAt`, so a drafted-then-published post displays
      the wrong date; metadata still cuts with `slice(0, 160)`. Wire both
      helpers through the visible date, JSON-LD, OG, RSS and sitemap. Verify:
      unit test with `publishedAt != createdAt` and a word-boundary description.
- [ ] **Self-canonical paginated feeds (P2).** Category and tag metadata call
      `buildAlternates()` with the base path only
      (`category/[category]/page.tsx:72`, `tag/[slug]/page.tsx:63`) while
      `FeedPagination` emits `?page=N` links, so every page 2+ canonicalizes to
      page 1. Include the page parameter for page >= 2 (or move to `/page/N`)
      and keep the existing `rel="prev"`/`rel="next"` links. Verify: metadata
      test for page 2.
- [ ] **axe on every public page (P2).** `@axe-core/playwright` runs only on
      home, category and login (`web/tests/e2e/smoke.spec.ts:359-390`). Add the
      post, about, explore, map, wishlist, series index/detail, tag, search and
      404 pages, and include the `wcag22aa` tag. While there, mark the map and
      search loading skeletons `aria-hidden` and give their regions
      `aria-busy` (`map/loading.tsx`, `search/loading.tsx`). Verify:
      `pnpm run test:e2e`.
- [ ] **No-JS reading pass (P2).** None of the 19 e2e specs disables
      JavaScript. Add a Playwright project with `javaScriptEnabled: false`
      covering home, one post, about, search results and the login notice; the
      reading path must work and no page may be blank. Verify: the new project
      passes.
- [ ] **Empty-database e2e suite (P3).** Every e2e run uses the seeded fixture
      database; there is no empty-DB suite. Add `playwright.empty.config.ts`
      against a migrated empty SQLite file asserting home, explore, search,
      wishlist, map and a post 404 render intentionally. Verify: the empty suite
      passes.
- [ ] **PWA manifest truth pass (P3).** T7.6 is marked done with screenshots and
      a maskable icon, but `web/src/app/manifest.ts` declares neither (and its
      comment says screenshots are omitted although
      `public/screenshots/home-*.png` exist). Declare the existing screenshots
      plus a maskable icon, or supersede T7.6 with a correction. Verify:
      `manifest.test.ts` checks every declared asset exists.

## Verification before shipping

```bash
cd web
pnpm exec tsc --noEmit
pnpm run lint
pnpm run test
cd ..
pnpm run format:check
```

Deploy only from a committed/tagged ref with a clean worktree:

```bash
git tag prod-live-$(date -u +%Y%m%dT%H%M%S)
sudo deploy/blog/verify-host.sh
git switch --detach <tag>
sudo deploy/blog/deploy.sh <tag>
curl -fsS http://127.0.0.1:3010/api/health
```
