# MODERNIZATION_TODO

> Continuation checklist for the next session.
> Last updated: 2026-12-10.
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
