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

- [ ] **Remove `force-dynamic` from public routes** (26 files) and the root
      layout's `headers()` nonce read (`web/src/app/layout.tsx`). This is the
      biggest TTFB/LCP win but needs Suspense boundaries / PPR so the nonce and
      admin-session reads do not force every page dynamic. Plan before editing.
- [ ] **Slim root providers** (`web/src/components/providers/app-providers.tsx`):
      auth/session, theme, Sentry replay and legacy Supabase client currently
      ship to anonymous readers.
- [ ] **Server-render the initial feed cards**; keep only load-more as a client
      island (`home-feed.tsx`, `filtered-feed.tsx`).
- [ ] **Granular `<Suspense>` on the post page** for related posts, comments and
      map so the hero/prose stream first.
- [ ] **Prose inline images**: route through `cdnImageUrl` and emit
      width/height (or an aspect-ratio wrapper) in `web/src/lib/content.ts`.
- [ ] **Split `globals.css`** (1516 lines) into route-level imports (map,
      lightbox, print).
- [ ] Re-verify Turbopack dev/build once the above land.

### P2 - tooling / hygiene

- [ ] Add `pnpm run format:check` to CI now that it passes.
- [ ] Align `@types/node` with the runtime (and `web/package.json` `engines`).
- [ ] Re-check the `eslint-disable` inventory; remove only with gate proof.
- [ ] Delete superseded remote branches (majors are reviewed manually).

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
