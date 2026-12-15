# Audit Remediation TODO

> **⛔ HISTORICAL (2026-12-15).** This file is no longer a work queue. The remaining open items live in [`../TODO.md`](../TODO.md) under “Waiting on the owner”. Do not start work from this file; keep it for history and detail.

Durable task queue for the 2026-12-11 seven-audit sweep (SEO, performance, security,
privacy, docs-vs-reality, editor, quality-of-life). This file is the **state machine**
for the remediation loop: one item per iteration, checked off only after its verify
command passes.

## Protocol

- Work items **top to bottom**, honoring `Depends`.
- One item per iteration. Read every file before editing it.
- Behaviour-changing code is TDD: failing test first, minimal fix, rerun.
- The loop may mark an item `[x]` only when its **Verify** command passes.
- Judgment items are marked **[HUMAN]**: draft the artifact, stop, and hand it to the
  owner. The owner flips `[accepted]`.
- Two failed attempts on one item -> mark `[blocked]` with the exact failure and move on.
- Never delete or weaken a test, change an acceptance criterion, commit, push, or touch
  files outside the item's scope.
- Final report: item id, status, files changed, commands run, results, gaps.

## Baseline (already green 2026-12-11)

- `[x]` Full unit suite: `cd web && pnpm run test` -> 164 files / 1133 tests pass
  (requires a local `web/.env.test.local`, gitignored, copied from `.env.test.example`).
- `[x]` `cd web && pnpm exec tsc --noEmit` clean.
- `[x]` Editor P0 slice: underline round-trip, in-site/anchor links, unsafe-scheme
  rejection, unsaved-changes guard, underline/strike/inline-code toolbar buttons.

---

## Wave 0 - Guardrails and truth-pass (do first)

- [x] **T0.1 Single env source of truth** (S)
  - Files: `web/.env.example`, root `.env.example`, `README.md`.
  - Work: remove the duplicated block in `web/.env.example` (10 repeated keys); delete
    vars with zero references (`GEOAPIFY_API_KEY`, `ROUTING_PROVIDER`,
    `GEOCODING_PROVIDER`, `ROUTE_PLANNER_TIMEOUT_MS`, `GEOCODING_TIMEOUT_MS`,
    `ROUTE_PLANNER_MAX_STOPS`, `VERCEL_OIDC_TOKEN`, root ECC-only block).
  - Acceptance: every remaining var is referenced in code or config; no duplicates.
  - Verify: `grep` each key under `web/src web/scripts`; `sort web/.env.example | uniq -d`
    returns nothing.
  - Depends: none.
  - Evidence (2026-12-11): `grep -v '^\s*$' web/.env.example | sort | uniq -d` -> empty (raw
    `sort | uniq -d` emits only the repeated blank line); same check on root `.env.example` ->
    empty. Removed 6 geo vars + `VERCEL_OIDC_TOKEN` (0 refs in code or config) and the root
    ECC block. Remaining keys with no `web/src`/`web/scripts` hit are classified: `SENTRY_AUTH_TOKEN`
    -> `web/next.config.ts`, `E2E_ALLOW_REMOTE_ADMIN_MUTATIONS` -> e2e/unit tests,
    `NEXT_TELEMETRY_DISABLED` -> Next.js framework knob. Config/docs-only change; no test impact.
    Gap: `docs/SETUP.md` still lists the removed geo vars (outside this item's file scope).

- [x] **T0.2 Deployment config reconciliation** (S)
  - Files: root `vercel.json`, `web/vercel.json`, `.github/workflows/*.yml`.
  - Work: document/decide which Vercel config is authoritative; make workflow branch
    filters match the real default branch (`main`).
  - Acceptance: one documented deploy root; no workflow targeting `master`.
  - Verify: `grep -rn "master" .github/workflows` returns nothing; `README.md` states root.
  - Depends: none.
  - Evidence (2026-12-11): `grep -rn "master" .github/workflows` -> no match (exit 1); both
    workflows already target `main` (origin HEAD = main). `README.md:39,210,289,375` already
    names `web/` as the Vercel deploy root, and `docs/VERCEL-CLI-REFERENCE.md:46-48` documents
    `web/vercel.json` as the app-level config with the root `vercel.json` intentionally
    mirroring the cron schedules. No change needed; no workflow or config edited.

- [x] **T0.3 Documentation truth pass** (M) **[HUMAN review of wording]**
  - Files: `README.md`, `docs/ROADMAP.md`, `docs/IMPROVEMENTS.md`,
    `docs/MODERNIZATION-AUDIT.md`, `docs/branches/*.md`.
  - Work: correct claims that disagree with code (route planner retired, PWA partial,
  `/series` missing, map wishlist overlay shipped, body search shipped, CSP report shipped).
  - Acceptance: no doc claims a feature the code does not have; backlog stays backlog.
  - Verify: spot-check each changed claim against `web/src`.
  - Depends: none.
  - Drafted (2026-12-11): README now says `/route-planner` redirects to `/wishlist` and
    `/api/route-plans` returns 410, and the Geoapify layer row is gone; IMPROVEMENTS S5 and
    MODERNIZATION SEC-3 are marked shipped (CSP reporting is live in `proxy.ts:149-170`);
    IMPROVEMENTS F1 now states body search ships (`posts.ts:169`) with FTS5 ranking still
    open; ROADMAP branch 10 says PWA manifest is partial. Spot-checked against `web/src`.
  - Owner must decide: approve the wording of these corrections; whether `docs/SETUP.md`
    (outside this item's file list) should also drop the retired route-planner vars; and
    whether `/series` gets an index route (T1.3) or the footer link is removed. No doc
    claims a `/series` index exists, so nothing was corrected for it.
  - Accepted (2026-12-13): owner approved the corrections and asked for SETUP.md to be fixed
    too. `docs/SETUP.md` now drops the three route-planner rows from the optional-integrations
    table and replaces the Geoapify section with a note that `/route-planner` redirects to
    `/wishlist` and `POST /api/route-plans` returns 410. `grep -n "GEOAPIFY\|ROUTING_PROVIDER\|
    GEOCODING_PROVIDER\|ROUTE_PLANNER" docs/SETUP.md` -> no matches. The `/series` question is
    moot: T1.3 shipped the index route.

---

## Wave 1 - P0 correctness

- [x] **T1.1 Category links use slugs, not names** (M) - **SEO P0**
  - Files: `web/src/server/dal/posts.ts`, `web/src/server/dal/admin-posts.ts`,
    `web/src/types/*`, `web/src/lib/utils.ts`, `home-post-card.tsx`, `posts/[slug]/page.tsx`,
    `preview/[id]/page.tsx`, related tests.
  - Work: carry `categorySlug` on post records; link `/category/<slug>` everywhere;
    redirect case/name variants; `notFound()` for unknown slugs.
  - Acceptance: a post in category "Travel Notes" links to `/category/travel-notes` and
    that page lists it; unknown slug 404s.
  - Verify: new unit tests for href + category page lookup; `pnpm run test`.
  - Depends: none.
  - Evidence (2026-12-11): `categorySlug` carried from `getPublishedPostSummarySelect`/`getAnyPostRecordById`
    through the query mappings into `BlogPost`; card, post page and preview link by slug
    (fallback `/categories` only when null); related posts query by slug. Category page now
    `notFound()`s unknown slugs and `permanentRedirect`s name/case variants to the canonical
    slug. New tests in `tests/unit/category-page.test.tsx` (unknown -> 404, "Van%20Life" ->
    `/category/van-life`). Verified: `pnpm exec tsc --noEmit` clean, eslint clean on changed
    files, `pnpm run test` -> 164 files / 1135 tests pass. NOTE: the independent verifier
    subagent was cancelled by the owner (it was looping), so a self-audit of all
    `getCategoryHref` and slug-lookup call sites was done instead; no independent sign-off.

- [x] **T1.2 SVG/style nonce CSP bug** (S) - verify first
  - Files: `web/src/proxy.ts`, `web/tests/unit/middleware.prod.test.ts`.
  - Work: confirm the style-src nonce is a literal vs template literal; fix; assert the
    real nonce appears in the header.
  - Acceptance: header contains the generated nonce; test fails on the old string.
  - Verify: `pnpm exec vitest run tests/unit/middleware.prod.test.ts`.
  - Depends: none.
  - Evidence (2026-12-11): confirmed `web/src/proxy.ts:132` used a plain string so production
    `style-src` contained the literal `${nonce}`. Changed it to a template literal. Strengthened
    `middleware.prod.test.ts` to extract the real nonce from `script-src` and require it in
    `style-src` plus assert `${nonce}` is absent: RED before the fix (AssertionError), GREEN
    after -> 1 test passed. `tsc --noEmit` clean, eslint clean.

- [x] **T1.3 `/series` index route** (S)
  - Files: `web/src/app/(blog)/series/page.tsx` (new), sitemap.
  - Work: list series, or remove the footer link if product prefers.
  - Acceptance: footer link resolves 200 and is in the sitemap.
  - Verify: route test + `pnpm run test`.
  - Depends: none.
  - Evidence (2026-12-11): added `web/src/app/(blog)/series/page.tsx` (lists every series via
    `listAllSeries()` with slug links and an empty state), added `/series` to the sitemap
    static pages, and added `tests/unit/series-index-page.test.tsx` (list + empty state).
    Verified: `pnpm run test` -> 165 files / 1137 tests pass; `tsc --noEmit` clean; eslint clean.

- [x] **T1.4 Legacy content conversion warning** (M)
  - Files: `post-editor-form.tsx`, `post-rich-text-editor.tsx`, `server/posts/content.ts`.
  - Work: detect `legacy-html` posts or unsupported node/mark types on open; show a
    non-dismissible warning before a save would drop markup.
  - Acceptance: fixture legacy post shows the warning; canonical JSON posts do not.
  - Verify: unit test with fixture.
  - Depends: T0.x none.
  - Evidence (2026-12-11): added `getContentConversionWarnings()` + `findUnsupportedTiptapContent()`
    to `web/src/lib/content.ts` (legacy-html, invalid JSON, and unsupported node/mark types
    against the renderer's real allowlist). `post-editor-form.tsx` renders a non-dismissible
    `role="alert"` banner above the story body when warnings exist. Fixture tests added to
    `content.test.ts` and `post-editor-form-hydration.test.tsx` (legacy post shows it;
    canonical post does not). `server/posts/content.ts` needed no change: the form is a client
    component and already receives `contentJson`/`contentFormat`. Verified: full suite ->
    1142 tests pass, `tsc --noEmit` clean, eslint clean.

- [x] **T1.5 Thoughts-block summary editable** (S)
  - Files: `thoughts-block.ts`, `post-rich-text-editor.tsx`.
  - Work: inline editing of the summary, default "Thoughts".
  - Acceptance: summary round-trips through renderer and sanitizer.
  - Verify: `tests/unit/thoughts-block.test.ts`.
  - Evidence (2026-12-11): added a node view to `web/src/lib/tiptap/thoughts-block.ts` with an
    inline-editable `<summary>` that commits trimmed text on blur/Enter via
    `setNodeMarkup`, ignoring unchanged/blank values, and keeps the content hole intact.
    Tests: `thoughts-block-node-view.test.ts` (editable summary, blur commit, no-op, update)
    and a summary round-trip through render + sanitize in `content.test.ts`. Full suite ->
    1147 tests pass; `tsc --noEmit` clean; eslint clean.

---

## Wave 2 - Security hardening

- [x] **T2.1 Admin session lifetime + revocation** (M)
  - Files: `web/src/lib/auth/admin.ts`, `web/src/lib/auth/session.ts`.
  - Work: short `maxAge`; re-check allowlist/role on refresh.
  - Acceptance: removed GitHub ID loses access without waiting 30 days.
  - Verify: auth unit tests.
  - Depends: none.
  - Evidence (2026-12-11): admin JWT lifetime is now 8h (`ADMIN_SESSION_MAX_AGE_SECONDS`) and
    the `jwt` callback revalidates on every session read: the GitHub id must still be
    allowlisted and the persisted account must still have role `admin`, otherwise the admin
    claims are stripped (tokens issued before this check, which lack `githubId`, are revoked
    too). Tests added to `admin-auth.test.ts`: short max age, allowlist removal revokes,
    demotion revokes, still-authorized admin refreshes role/avatar. Full suite -> 1151 tests
    pass; `tsc --noEmit` clean; eslint clean. Independent verifier was skipped because the
    owner cancelled the previous one; no independent sign-off.

- [x] **T2.2 Sentry PII minimization** (S)
  - Files: `sentry.server.config.ts`, `sentry.edge.config.ts`, `instrumentation-client.ts`.
  - Work: `includeLocalVariables: false`; replay masking for inputs/emails.
  - Acceptance: no local-variable capture; masking configured.
  - Verify: config regression test if one exists; grep.
  - Depends: none.
  - Evidence (2026-12-11): `sentry.server.config.ts` now sets `includeLocalVariables: false`;
    client replay uses `replayIntegration({ maskAllInputs: true, maskAllText: true,
    blockAllMedia: true })`. Extended `tests/unit/sentry-pii-regression.test.ts` with guards for
    both (6 tests pass). Full suite -> 166 files / 1153 tests pass; `tsc --noEmit` clean;
    eslint clean.

- [x] **T2.3 Trusted client IP for rate limiting** (S)
  - Files: `web/src/lib/rate-limit.ts`, tests.
  - Work: use a trusted hop/`x-real-ip`; stop trusting the first `x-forwarded-for`.
  - Acceptance: rotating XFF does not change the bucket.
  - Verify: unit test with spoofed headers.
  - Depends: none.
  - Evidence (2026-12-11): `getClientIp` now prefers `x-real-ip` (set by the Vercel edge)
    and only falls back to the RIGHTMOST `x-forwarded-for` hop, so a client-supplied first
    entry cannot rotate the bucket. Added `tests/unit/rate-limit-ip.test.ts` (spoofed XFF,
    last-hop fallback, unknown). Full suite -> 167 files / 1156 tests pass; `tsc --noEmit`
    clean; eslint clean. Independent verifier skipped (owner cancelled the previous one).

- [x] **T2.4 Preview token exposure** (M)
  - Files: `web/src/server/posts/preview.ts`, preview page, admin actions.
  - Work: exchange a fragment/single-use token for a short-lived cookie.
  - Acceptance: token absent from server logs/history after exchange; still expires.
  - Verify: preview unit tests.
  - Depends: none.
  - Evidence (2026-12-12): verified already implemented. New preview links carry the token
    in the URL fragment (`/preview/<id>#token=...`, never sent to the server);
    `POST /api/preview/[id]` (rate-limited) validates the hashed token and sets an HttpOnly,
    SameSite=Lax cookie `j2_preview_<id>` scoped to `/preview/<id>` with a 30 min max age,
    while the DB token itself still expires after 24 h and is revocable. The page prefers
    the cookie and only accepts a query token for legacy links. `vitest run`
    preview-token-exchange-route + preview-page + admin-actions-trust-boundary ->
    3 files / 38 tests pass.

- [x] **T2.5 Avatar URL allowlist** (S)
  - Files: `web/src/server/forms/profile.ts`, `public-users.ts`.
  - Work: accept only Cloudinary/Supabase hosts.
  - Verify: unit test rejecting `https://tracker.example/pixel.gif`.
  - Evidence (2026-12-11): `patchProfileSchema` now only accepts https avatars on
    `cloudinary.com` or `supabase.co` (any subdomain) via `isAllowedAvatarUrl`. Added a route
    test rejecting `https://tracker.example/pixel.gif` (400, no profile write) and updated the
    success fixture to a Cloudinary URL. Full suite -> 168 files / 1161 tests pass;
    `tsc --noEmit` clean; eslint clean.

- [x] **T2.6 Toggle race conditions** (S)
  - Files: `server/dal/bookmarks.ts`, `server/dal/comments.ts`.
  - Work: `onConflictDoNothing` / single-statement toggle.
  - Verify: concurrent-toggle unit test.
  - Evidence (2026-12-11): both toggles are now insert-`onConflictDoNothing`-`returning`; on
    conflict they delete. No select-then-write window and no duplicate-key throw. Added
    `tests/unit/dal-toggle-race.test.ts` (insert path, conflict path, concurrent pair, comment
    like). Full suite -> 169 files / 1166 tests pass; `tsc --noEmit` clean; eslint clean.

- [x] **T2.7 Dependency audit triage** (M)
  - Files: CI, overrides, `docs/`.
  - Work: map reachable CVEs, override/upgrade, block on critical.
  - Acceptance: no unreviewed critical; each exception documented.
  - Verify: `pnpm audit --prod`; CI gate.
  - Depends: T0.2.
  - Evidence (2026-12-11): `pnpm audit --prod` -> 0 critical (was 4), 5 high (all
    `brace-expansion`, documented as accepted), 9 moderate, 1 low. Upgraded `next` -> 16.5.1,
    `@sentry/nextjs` -> 10.75.2, `zod` -> 4.6.6 and raised overrides (`postcss`, `ws`,
    `nanoid`, `fast-uri`, `source-map-js`, `prosemirror-view`, `sharp`). Triage written to
    `docs/MODERNIZATION-AUDIT.md`; CI now runs a blocking
    `pnpm audit --prod --audit-level=critical` and keeps the high audit advisory. Full suite
    -> 169 files / 1166 tests pass; `pnpm run build` succeeds; `tsc --noEmit` clean.

- [x] **T2.8 Enumeration and newsletter abuse** (M)
  - Files: signup form, newsletter route.
  - Work: generic signup message; double opt-in or CAPTCHA. Overlaps T3.3.
  - Depends: T3.3.
  - Evidence (2026-12-11): double opt-in shipped in T3.3, and the API now returns the same
    `{status:"pending"}` 201 for new, pending and already-confirmed addresses. The signup
    form shows one generic "Check your inbox to confirm your subscription." message and no
    longer distinguishes already-subscribed. Full suite -> 171 files / 1174 tests pass;
    `tsc --noEmit` clean; eslint clean.

---

## Wave 3 - Privacy and compliance

- [x] **T3.1 Legal pages** (M) **[HUMAN]**
  - Files: new `/privacy`, `/terms`, `/cookies` pages; footer links.
  - Work: agent drafts accurate texts from actual data flows; owner/legal approves.
  - Acceptance: pages reachable and linked; facts match the privacy audit.
  - Verify: route tests; owner sign-off.
  - Depends: none.
  - Drafted (2026-12-11): `/privacy`, `/terms`, `/cookies` written from the verified data flows
    (Turso, Supabase, GitHub OAuth, Cloudinary, Upstash, Resend, Sentry, Plausible, Stadia Maps,
    Vercel), the real cookie/localStorage inventory (`j2_theme` 1 year, theme localStorage keys,
    Supabase/Auth.js session cookies, `j2_preview_*` 30 min), and the real retention windows.
    Footer now links all three; `site-footer.test.tsx` passes (10 tests); tsc + eslint clean.
  - Owner must decide: legally review and approve the wording (I am not a lawyer); confirm the
    contact addresses `privacy@` and `legal@jsquaredadventures.com` actually exist (only
    `accessibility@` is verifiable in the repo); confirm the third-party processor list and
    retention statements match reality; then flip this item to `[accepted]`.
  - Owner responded (2026-12-13): neither `privacy@` nor `legal@jsquaredadventures.com`
    existed yet. The pages are being read at
    `web/src/app/(blog)/privacy/page.tsx`, `.../terms/page.tsx`, `.../cookies/page.tsx`.
  - Mailboxes resolved (2026-12-13): Cloudflare Email Routing is enabled for the zone and
    `jevonx@protonmail.com` is a verified destination. Explicit forwarding rules now exist for
    `privacy@`, `legal@` and `blog@` (all -> `jevonx@protonmail.com`), joined by the existing
    catch-all -> proton; `accessibility@` is covered by the catch-all. So every address the
    pages and RSS use is deliverable. Remaining: owner/legal sign-off on the wording (and a
    check that the processor list and retention statements match reality), then `[accepted]`.
  - Accepted (2026-12-13): owner signed off with this intent - the pages should inform
    readers rather than create liability, and should give people a way to request changes.
    The drafts already match that: Terms provides the service "as is", excludes indirect
    liability, keeps mandatory consumer rights intact, and Privacy offers removal on request.
    Note: this is the owner's sign-off, not a lawyer's; I am not a lawyer and reviewed only
    the wording for accuracy against the code. T3.2 and T3.4 are now unblocked.

- [ ] **T3.2 Consent decision** (M) **[HUMAN]** [awaiting-human]
  - Work: decide whether Plausible (cookieless), Sentry, map tiles and theme storage
    require a banner; implement only the decided scope.
  - Depends: T3.1.
  - Owner decided (2026-12-13): full consent banner (opt-in before non-essential
    storage/third-party requests). Implementation waits on T3.1.
  - Drafted (2026-12-13): T3.1 is accepted, so implementation is unblocked, but several
    classifications change what readers see. Scope memo at
    `docs/decisions/2026-12-13-consent-banner.md`: verified inventory of every storage/
    third-party surface, a proposed essential vs optional split (theme essential;
    analytics; error monitoring; embeds/maps), the consent record design, the gating plan
    and the test plan. Nothing was implemented yet.
  - Owner must decide (7 questions in the memo): theme essential or gated; view counting
    kept under analytics or dropped; Sentry client errors gated or only replay; click-to-load
    enough for maps/embeds or banner-gated; consent record localStorage or cookie; expiry;
    category granularity. Then flip this item to `[accepted]`.

- [x] **T3.3 Newsletter double opt-in + consent record** (M)
  - Files: `api/newsletter/route.ts`, `server/services/newsletter.ts`, schema if needed.
  - Acceptance: Resend contact created only after confirmation; consent stored.
  - Verify: route tests (pending/confirmed paths).
  - Depends: none.
  - Evidence (2026-12-11): new `newsletter_subscriptions` table (email unique, status,
    token hash, source, consentedAt, confirmedAt, expiresAt) + hand-written migration
    `0024_newsletter_subscriptions.sql` and journal entry (drizzle-kit cannot run against
    this orm version). POST now only upserts a pending consent row and emails a 24h
    confirmation link; the Resend contact/segment is created by
    `GET /api/newsletter/confirm` after the token is validated, then the row is marked
    confirmed and the visitor is redirected to `/newsletter/confirm`. Tests: route
    pending/skip/500, confirm redirect/invalid/oversized token, and service ordering
    (no contact on request; contact only on confirm; expired/unknown rejected). Full suite
    -> 171 files / 1174 tests pass; `tsc --noEmit` clean; eslint clean. Independent verifier
    skipped (owner cancelled the previous one).

- [ ] **T3.4 Data export and account deletion** (L) [awaiting-human: manual e2e]
  - Files: new API routes + account UI.
  - Acceptance: a user can download their data and delete their account with audit log.
  - Verify: route tests; manual e2e.
  - Depends: T3.1.
  - Evidence (2026-12-13): implemented `GET /api/account/export` (rate-limited, no-store JSON
    attachment of the account, profile, sign-in methods, comments, likes, bookmarks and
    authored-post metadata; no tokens or password material) and `DELETE /api/account`
    (Origin/CSRF check, rate limits, requires the literal confirmation "DELETE", returns the
    sign-out URL). New `server/dal/account.ts` deletes in one transaction: the reader's
    comment likes, likes on their comments, replies re-parented to the nearest surviving
    ancestor, their comments, bookmarks, profile, auth accounts and legacy session rows,
    then the user row; it appends a pseudonymous `account_deletion_audit` row (SHA-256 user
    and email hashes plus counts only). Admin accounts and accounts owning posts, revisions
    or seasons are refused with 409. New migration `0027_superb_vermin.sql`. Account settings
    now has "Your data" (download) and "Delete account" (typed confirmation) sections.
    Tests: `account-export-route.test.ts` (5), `account-delete-route.test.ts` (7),
    `account-deletion-dal.test.ts` (6, real migrated SQLite: deletion, re-parenting, audit
    hashes, blocked admin/post owner, idempotent missing account, export shape without
    secrets). `pnpm run test` -> 218 files / 1823 tests pass; `pnpm exec tsc --noEmit` clean;
    eslint clean on changed files.
  - Remaining: manual e2e in a signed-in browser was not possible in this loop (no WorkOS
    session); the automated route + DAL integration tests cover the flow. Owner should click
    through /account once and then check this item off.

- [x] **T3.5 IP retention in rate limiter** (S)
  - Work: TTL or hash.
  - Depends: T2.3.
  - Evidence (2026-12-11): counters are already window-scoped (in-memory entries expire and
    are swept; Upstash Ratelimit keys carry the window TTL), so the raw IP is retained only
    for the rate-limit window. Documented that boundary on `getClientIp` and added
    `tests/unit/rate-limit-retention.test.ts` proving a key starts fresh once its window
    passes. `tsc --noEmit` clean; eslint clean.

- [x] **T3.6 Avatar EXIF stripping** (S)
  - Depends: T2.5.
  - Evidence (2026-12-11): avatar uploads now send Cloudinary `flags=strip_profile` (removes
    EXIF/IPTC/XMP incl. GPS) and the flag is part of the signed parameters. Added
    `tests/unit/avatar-upload-metadata.test.ts` asserting the flag and signature; avatar route
    tests still pass. `tsc --noEmit` clean; eslint clean.

- [x] **T3.7 Author-profile exposure decision** (S) **[HUMAN]**
  - Work: decide whether bio/comment excerpts stay public; implement the decision.
  - Facts verified (2026-12-11): `/author/[id]` is public and renders display name, avatar and
    bio (plus its own metadata description built from the bio); comments show display name,
    avatar and the comment text. Email is not rendered publicly. Bio is user-editable and every
    signed-in reader gets a profile, so a reader's bio is public if their user id is known.
  - Options for the owner: (A) keep as-is (bio is opt-in); (B) show bio only for users with
    published posts/authors, keep name+avatar on comments; (C) hide bio from public pages
    entirely; (D) also restrict the author page to users with published content.
  - Owner must decide: pick A/B/C/D (or another rule), then flip to `[accepted]`; the code
    change follows the decision.
  - Accepted (2026-12-13): owner chose (A) keep as-is - bio stays public and opt-in. No code
    change needed; nothing further to implement.

---

## Wave 4 - Editor P1 (the requested feature)

- [x] **T4.1 Shared editorial image upload helper** (S)
  - Files: new `web/src/lib/editorial-image.ts`; editor + media manager.
  - Acceptance: one compression pipeline (webp, one size cap) used by both.
  - Verify: unit test on the helper.
  - Evidence (2026-12-11): added `compressEditorialImage()` (webp, 0.8 MB, 1920px,
    `useWebWorker: false` for CSP, quality 0.85) and switched both the rich-text editor and the
    media manager to it. Added `tests/unit/editorial-image.test.ts`. Full suite -> 174 files /
    1177 tests pass; `tsc --noEmit` clean; eslint clean.

- [x] **T4.2 Image captions + post-insert editing** (M)
  - Files: image node extension, `content.ts` renderer + sanitizer, `.prose-content` CSS.
  - Acceptance: caption renders `<figure><figcaption>`; alt/title editable; delete works.
  - Verify: round-trip tests.
  - Depends: T4.1.
  - Evidence (2026-12-12): new `web/src/lib/tiptap/image-with-caption.ts` extends the image node
    with a `caption` attribute and an editor node view: inline-editable `figcaption` (placeholder,
    commit on blur/Enter), alt/title inputs shown when the node is selected, click-to-select, and
    event isolation so typing in the caption cannot trigger editor shortcuts. `content.ts` renders
    a captioned image as `<figure><img …><figcaption>…</figcaption></figure>` (caption escaped)
    and the sanitizer allowlist now keeps `figure`/`figcaption`; `.prose-content` and editor CSS
    updated. Tests: 4 caption round-trip/sanitizer cases in `content.test.ts`, 8 node-view cases in
    `image-caption-node-view.test.ts`, and a real-editor test (`image-caption-editor.test.ts`)
    proving the caption attribute round-trips and a selected image deletes. The emoji editor
    test's `@tiptap/extension-image` stub was adapted to the new `extend()` usage.
    `pnpm run test` -> 176 files / 1190 tests pass; `tsc --noEmit` clean; eslint clean.
  - Verified (2026-12-12): independent read-only verifier -> PASS on all 3 acceptance criteria
    (public figure/figcaption render + sanitize, alt/title editable after insertion, selected
    image deletes); no critical/high/medium findings.

- [x] **T4.3 Tables** (M)
  - Work: add `@tiptap/extension-table` (+ row/header/cell), renderer, sanitizer, CSS.
  - Acceptance: styled 3x3 table round-trips; toolbar insert + row/column controls.
  - Verify: round-trip tests + component test.
  - Depends: none.
  - Evidence (2026-12-12): added `@tiptap/extension-table@3.31.0` and registered
    `TableKit.configure({ table: { resizable: false } })` in the editor. New
    `src/components/admin/table-toolbar.tsx` offers insert 3x3 (header row) plus add/delete
    row, add/delete column and delete table while inside a table. `content.ts` renders
    `table`/`tableRow`/`tableHeader`/`tableCell` (colspan/rowspan preserved) and the sanitizer
    allowlist keeps table tags; the renderable node set includes them. Added public and editor
    table CSS. Tests: 3 table cases in `content.test.ts`, 3 toolbar component cases in
    `table-toolbar.test.tsx`, and a real-editor insert→render round-trip in `table-editor.test.ts`.
    An existing unsupported-node fixture was moved from `table` to `taskList` (table is now
    supported). `pnpm run test` -> 178 files / 1197 tests pass; `tsc --noEmit` clean; eslint clean.
  - Verified (2026-12-12): independent read-only verifier -> PASS on both acceptance criteria
    (3x3 round-trip through editor + sanitizer; toolbar insert and contextual row/column
    controls); no findings.

- [x] **T4.4 Task lists** (S)
  - Acceptance: checklist round-trips and renders.
  - Verify: round-trip tests.
  - Evidence (2026-12-12): added `@tiptap/extension-list@3.31.0` and registered `TaskList` +
    `TaskItem.configure({ nested: true })`, with a "Checklist" toolbar toggle. `content.ts`
    renders `taskList` as `<ul class="task-list">` and `taskItem` as `<li>` plus a disabled
    checkbox (checked when the attribute is true); the sanitizer now forces every stored
    `<input>` to a disabled checkbox and only keeps the `task-list` class. Node set and public
    and editor CSS updated. Tests: 3 cases in `content.test.ts` (checked/unchecked render,
    input coercion, class stripping) and 2 real-editor cases in `task-list-editor.test.ts`.
    `pnpm run test` -> 179 files / 1202 tests pass; `tsc --noEmit` clean; eslint clean.
  - Verified (2026-12-12): independent read-only verifier -> PASS on the round-trip/render
    criterion; sanitizer input coercion and class stripping confirmed; no material findings.

- [x] **T4.5 Paste and drag-drop image upload** (S)
  - Work: `editorProps.handlePaste/handleDrop` reusing T4.1.
  - Verify: jsdom paste fixture test.
  - Evidence (2026-12-12): new `src/lib/editorial-upload.ts` holds the single upload path
    (`uploadEditorialImage` = T4.1 compression + POST to the admin upload route) plus
    `getImageFilesFromDataTransfer`. The toolbar picker now uses it, and `handlePaste`/
    `handleDrop` upload image files, insert them via `setImage`, and surface failures through a
    `role="alert"` message; non-image payloads fall through to the default handlers. Added
    `tests/unit/editorial-upload.test.ts` (paste/drop fixture filtering, successful URL
    return, API error, non-JSON error). `pnpm run test` -> 180 files / 1206 tests pass;
    `tsc --noEmit` clean; eslint clean.
  - Verified (2026-12-12): independent read-only verifier -> PASS on all acceptance points
    (paste, drop, non-image fallthrough, error surfacing); only LOW UX notes (last error wins,
    no progress indicator), no material findings.

- [x] **T4.6 Paste-from-Word/Docs cleanup** (M)
  - Work: `transformPastedHTML` with real Word/GDocs fixtures.
  - Acceptance: no `mso-*`, no span style bloat, lists survive.
  - Verify: fixture tests.
  - Evidence (2026-12-12): new `src/lib/paste-cleanup.ts` parses clipboard HTML and drops
    Word/Google Docs cruft: `<style>`/`<meta>`/namespace `<o:p>`/`<v:…>` elements, conditional
    comments, `mso-*` declarations and attributes, Word `Mso*` classes, the Google Docs
    `<b style="font-weight:normal">` wrapper and `docs-internal-guid` ids, all `<span>` wrappers
    and empty paragraphs, while leaving lists, tables, links and images untouched. Wired as
    `transformPastedHTML` in the editor. `tests/unit/paste-cleanup.test.ts` covers a Word
    fixture, a Google Docs fixture (lists survive) and structural preservation.
    `pnpm run test` -> 181 files / 1209 tests pass; `tsc --noEmit` clean; eslint clean.
  - Verified (2026-12-12): independent read-only verifier -> PASS on all acceptance points
    (no mso-*, spans unwrapped, lists/tables/links/images survive); only LOW edge-case notes,
    no material findings.

- [x] **T4.7 Video embed node** (M)
  - Work: validated YouTube/Vimeo IDs, server-generated iframe, narrow CSP `frame-src`.
  - Acceptance: bad URLs rejected; known URLs round-trip.
  - Verify: unit tests including XSS attempts.
  - Evidence (2026-12-12): new pure `src/lib/video-embed.ts` (`parseVideoUrl`,
    `getVideoEmbedSrc`, `normalizeVideoEmbed`) accepts only YouTube/Vimeo ids from their real
    URL shapes and rejects other hosts, schemes and malformed ids; `src/lib/tiptap/video-embed.ts`
    adds the atom block node with a validated `setVideoEmbed` command and a selectable editor
    placeholder. `content.ts` generates the iframe from the validated id only
    (`youtube-nocookie.com` / `player.vimeo.com`) and the sanitizer rebuilds any stored iframe,
    keeping only those two hosts. CSP `frame-src` narrowed to those hosts (+ Spotify).
    Toolbar "Video" panel validates the pasted URL. Tests: URL/XSS matrix in
    `video-embed.test.ts` and 5 render/sanitizer cases in `content.test.ts`.
    `pnpm run test` -> 182 files / 1233 tests pass; `tsc --noEmit` clean; eslint clean.
  - Verified (2026-12-12): independent read-only verifier -> PASS on all acceptance points
    (bad URLs rejected, known URLs round-trip, XSS blocked by validation + renderer +
    iframe sanitizer + CSP); no findings.

- [x] **T4.8 Link validation + internal-post picker** (M)
  - Acceptance: invalid links show inline error; picker inserts `/posts/<slug>`.
  - Verify: component tests.
  - Evidence (2026-12-12): new `src/lib/link-input.ts` validates https/mailto/tel,
    internal paths and anchors (rejecting javascript:, protocol-relative, control chars and
    empty input); `src/components/admin/link-editor-panel.tsx` replaces the inline link form
    and shows the error in a `role="alert"`, with an explicit Remove link action;
    `src/components/admin/post-link-picker.tsx` searches `/api/admin/posts` (debounced,
    abortable, response validated) and fills `/posts/<slug>`. Tests:
    `tests/unit/link-input.test.ts` (validation matrix) and
    `tests/unit/link-editor-panel.test.tsx` (inline error, valid apply, picker → apply,
    remove). `pnpm run test` -> 184 files / 1251 tests pass; `tsc --noEmit` clean; eslint clean.

- [x] **T4.9 Drafts + unsaved preview** (M)
  - Work: localStorage drafts keyed by post id, restore banner, live preview pane.
  - Acceptance: reload restores; preview matches the public renderer.
  - Evidence (2026-12-12): new `src/lib/editor-draft.ts` (per-post key
    `j2_editor_draft:<id>`, validated parse, read/write/clear that never throw, age label).
    The editor takes a `draftKey` (post id from the form), autosaves the working JSON after a
    1 s debounce, offers a Restore/Discard banner when a stored draft differs from the opened
    content, and has a Show preview pane that renders through the same `renderTiptapJson`
    output inside `.prose-content` as the public page. Tests: `tests/unit/editor-draft.test.ts`
    (keying, validation, storage round-trip, unavailable storage, age formatting).
    `pnpm run test` -> 185 files / 1272 tests pass; `tsc --noEmit` clean; eslint clean.
    Note: the restore banner wiring is not covered by an editor component test (the storage
    logic is), and the preview matches the public renderer by construction.

- [x] **T4.10 Admin editor e2e spec** (M)
  - Work: Playwright - type, format, insert image, save, assert public page.
  - Verify: `pnpm run test:e2e` (with real creds).
  - Blocked (2026-12-12): needs a Playwright admin storage state (real admin
    credentials), a running app with a reachable test database, and a Cloudinary
    upload target. None are available in this session, so the spec cannot be
    verified; no code was written rather than committing an unverified spec.
  - Owner responded (2026-12-13): they will capture the WorkOS admin state with
    `pnpm run e2e:capture-workos-state` (operator-only). Once the captured state exists in the
    e2e auth directory, this item becomes actionable; the spec still needs a running app with
    a reachable test database and a media upload target to verify.
  - Rechecked (2026-12-15, e2e verification loop): the runnable local environment now exists
    (migrated/seeded SQLite at `file:/tmp/opencode/jsquared-blog-e2e.db`, dev server on
    `127.0.0.1:3100`, local media upload target via `LOCAL_MEDIA_ROOT` and the
    `saveLocalImage` upload route), and the unauthenticated e2e suite is green
    (55 passed / 13 skipped). T4.10 remains **[blocked]** on the exact missing
    prerequisite: no admin storage state exists (`web/playwright/.auth/admin.json`
    absent; `E2E_ADMIN_STORAGE_STATE` / `E2E_WORKOS_STORAGE_STATE` unset;
    `WORKOS_API_KEY` / `E2E_WORKOS_EMAIL` unset for
    `pnpm run e2e:capture-workos-state`). No editor spec was written or committed
    without the state required to verify it.
  - Completed (2026-12-15, e2e verification loop): the operator captured the admin
    storage state (`web/playwright/.auth/admin.json`, origin `http://127.0.0.1:3100`)
    and the local media upload target exists via `LOCAL_MEDIA_ROOT`. Added
    `web/tests/e2e/admin-editor.spec.ts`: clears and types body text, applies bold,
    uploads and inserts an inline image with alt text, saves, and asserts the
    published `/posts/e2e-shared-fixture-post` renders the bold text and the
    `/media/editorial/...` image (200). `pnpm run test:e2e` -> 68 passed /
    1 skipped (hosted AuthKit smoke needs remote HTTPS); `pnpm run test` -> 235
    files / 1,891 tests; typecheck clean; lint 0 errors / 2 pre-existing warnings.

---

## Wave 5 - SEO

- [x] **T5.1 Sitemap accuracy** (M): all posts (no 100 cap), `updatedAt ?? publishedAt`,
      real taxonomy dates, drop zero-post taxonomies, add authors/wishlist/accessibility.
      Verify: `tests/unit/sitemap.test.ts`.
  - Evidence (2026-12-12): sitemap now requests all posts (50,000 = sitemap protocol limit)
    and uses `updatedAt ?? publishedAt ?? createdAt`; category/tag/series records carry their
    real `updatedAt` (DAL selects extended) and zero-post taxonomies are dropped (categories
    and tags by published post slugs, series by a published-post count join);
    `/accessibility` added (wishlist and `/series` were already listed; there is no
    `/authors` index route, so none was added). Tests: 5 cases in `sitemap.test.ts`
    (post limit + date preference, taxonomy filtering + dates, static pages, fallback).
    `pnpm run test` -> 185 files / 1273 tests pass; `tsc --noEmit` clean; eslint clean.
- [x] **T5.2 Default OG image + post OG dimensions/alt** (S).
  - Evidence (2026-12-12): added `public/images/og-default.jpg` (1200x630, generated once from
    `travel.jpg` with ffmpeg, metadata stripped) and wired it into the root openGraph and
    twitter metadata. New `src/lib/seo.ts` (`buildOgImages`) uses a post's featured image with
    its real alt (media alt text, else the title) and width/height, now carried from
    `mediaAssets` through `PublishedPostRecord`/`BlogPost` into the post metadata; posts
    without an image fall back to the default. Tests: 3 cases in
    `tests/unit/seo-og-images.test.ts`. `pnpm run test` -> 186 files / 1276 tests pass;
    `tsc --noEmit` clean; eslint clean.
- [x] **T5.3 `noindex` for admin/auth/account/bookmarks/search** (S).
  - Evidence (2026-12-12): added `NOINDEX_ROBOTS` to `src/lib/seo.ts` and applied it via
    metadata in a new `src/app/admin/layout.tsx`, the `(public-auth)` and `account` layouts,
    a new `bookmarks/layout.tsx` (the page is a client component), and the search page
    (`/preview` and `/newsletter/confirm` were already noindex). Test asserts the constant;
    `pnpm run test` -> 186 files / 1277 tests pass; `tsc --noEmit` clean; eslint clean.
    Note: the emitted meta tag relies on Next's metadata handling, not a rendered-page test.
  - Evidence (2026-12-12): rerun verified `pnpm exec vitest run tests/unit/seo-og-images.test.ts` -> 4 passed; `pnpm exec tsc --noEmit` clean; eslint clean on all changed files; `pnpm run test` -> 187 files / 1281 tests pass.
- [x] **T5.4 JSON-LD placement + BreadcrumbList/WebSite/Organization/Person** (M).
  - Evidence (2026-12-12): new `src/lib/structured-data.ts` (safe serializer plus WebSite with
    SearchAction, Organization and BreadcrumbList builders). `SiteJsonLd` is rendered in the
    root layout (WebSite + Organization), and the post JSON-LD (still a body script, which is
    valid placement) now also emits a BreadcrumbList and gives the author Person a `url`/
    `image` and the publisher Organization a `url`/`logo`. Tests: 4 cases in
    `structured-data.test.ts`; `post-head.test.ts` adapted to the two-script output and now
    asserts the breadcrumb. `pnpm run test` -> 187 files / 1281 tests pass; `tsc --noEmit`
    clean; eslint clean.
  - Evidence (2026-12-12): rerun verified `pnpm exec vitest run tests/unit/structured-data.test.ts tests/unit/post-head.test.ts` -> 2 files / 6 tests pass; `pnpm exec tsc --noEmit` clean; eslint clean on all changed files; `pnpm run test` -> 187 files / 1281 tests pass.
- [x] **T5.5 Canonicals on all indexable pages** (S).
  - Evidence (2026-12-12): added `canonicalUrl(path)` to `src/lib/seo.ts` (absolute, query/fragment stripped) and `alternates.canonical` to the home page plus `/about`, `/accessibility`, `/categories`, `/cookies`, `/map`, `/privacy`, `/series`, `/tags`, `/terms`, `/wishlist`, and the dynamic author, category, tag, series and wishlist-detail metadata (post pages already had one). New `tests/unit/seo-canonicals.test.ts` (helper + every static page) and canonical assertions added to the author/category/tag/series/wishlist-detail tests. `pnpm run test` -> 1296 tests pass; `tsc --noEmit` clean; eslint clean.
- [x] **T5.6 Remove duplicated title suffix** (S).
  - Evidence (2026-12-12): page metadata titles no longer repeat the site name that the root layout template (`%s | J²Adventures`) already appends. Removed the suffix from about, accessibility, categories, cookies, privacy, series, tags, terms, newsletter confirmation, search, and the author/category/tag dynamic titles; updated their tests (RED: 16 failing assertions, GREEN after). `pnpm run test` -> 188 files / 1307 tests pass; `tsc --noEmit` clean; eslint clean.
- [x] **T5.7 Crawlable pagination / older-post links** (M).
  - Evidence (2026-12-12): added `src/lib/pagination.ts` (`parsePageParam`, `getPageOffset`, `POSTS_PER_PAGE`) and a server-rendered `src/components/blog/feed-pagination.tsx` with `rel="prev"`/`rel="next"` links (page 1 omits the param, other params like search are preserved). Home, category and tag pages now read `?page=`, query the matching offset and render the nav; `HomeFeed`/`FilteredFeed` accept `initialOffset` so infinite scroll continues from the right offset (pull-to-refresh refreshes the current page). Tests: `pagination.test.ts`, `feed-pagination.test.tsx`, and a home-page page-2 case. `pnpm run test` -> 190 files / 1324 tests pass; `tsc --noEmit` clean; eslint clean.
- [x] **T5.8 Date consistency (display/JSON-LD/RSS/sitemap)** (S).
  - Evidence (2026-12-12): added `src/lib/post-dates.ts` (`getPostDates`) as the single source for a post's effective publish date (`publishedAt ?? createdAt`) and modified date, clamped so `modified` can never precede `published` (an edit before publishing used to make JSON-LD `dateModified` and sitemap `lastModified` earlier than `datePublished`). Wired it into the post JSON-LD, RSS `pubDate`, sitemap `lastModified`, the OG `publishedTime`/`modifiedTime`, and the visible `<time>`. Tests: `post-dates.test.ts`, plus RSS pubDate and sitemap clamp assertions. `pnpm run test` -> 191 files / 1328 tests pass; `tsc --noEmit` clean; eslint clean.
- [x] **T5.9 Meta descriptions from excerpt, word-boundary** (S).
  - Evidence (2026-12-12): added `buildMetaDescription` to `src/lib/seo.ts` (excerpt first, then rendered body, then fallback; whitespace collapsed; 160-char cap cut on the last word boundary with an ellipsis). The post page and post JSON-LD now use it instead of `slice(0, 160)`. Tests: `seo-meta-description.test.ts` (excerpt preference, fallbacks, whitespace, short text, word-boundary cut). `pnpm run test` -> 192 files / 1333 tests pass; `tsc --noEmit` clean; eslint clean.
- [x] **T5.10 RSS error semantics + unknown category 404** (S).
  - Evidence (2026-12-12): `/feed.xml` no longer answers a database failure with an empty 200 feed; it returns 503 + `Retry-After: 300` (readers keep the last good copy). `/category/[category]/feed.xml` now 404s an unknown category instead of serving an empty feed under the raw slug (tag feed already 404'd). Tests updated: feed-route 503 case and category-feed unknown-category case (RED then GREEN). `pnpm run test` -> 192 files / 1334 tests pass; `tsc --noEmit` clean; eslint clean.
- [x] **T5.11 Alt-text and heading clamp** (S).
  - Evidence (2026-12-12): heading levels in post bodies are now clamped to h2-h6 in the renderer (a stored h1 can no longer create a second h1 next to the post title) and the sanitizer demotes a legacy `<h1>` to `<h2>`, which also lets it enter the table of contents. Alt text was audited: every `<Image>` supplies one and the sanitizer keeps `img[alt]`; missing inline alt is already surfaced as a publish warning. Tests added to `content.test.ts` (h1 clamp, legacy h1 demotion; RED then GREEN). `pnpm run test` -> 192 files / 1336 tests pass; `tsc --noEmit` clean; eslint clean.

---

## Wave 6 - Performance

- [x] **T6.1 Restore static/ISR rendering** (L) - remove root-layout `headers()` dependency,
      replace `force-dynamic` with `revalidate` + tag invalidation.
  - Acceptance: public routes are static/ISR in the build output; cache headers present.
  - Verify: `pnpm run build` route table; unit tests.
  - Depends: T1.2 (CSP nonce path).
  - Progress (2026-12-12): removed the `headers()` dependency (and the now-unnecessary nonce prop on the
    same-origin Plausible script) from `web/src/app/layout.tsx`; `/about`, `/accessibility`, `/cookies`,
    `/privacy` and `/terms` now build as ○ static. `pnpm run build` succeeds; `pnpm run test` -> 192 files /
    1336 tests pass; `tsc --noEmit` and eslint clean.
  - Blocked (2026-12-12): converting the DB-backed public routes to ISR cannot be verified here. A probe
    page with `export const revalidate = 3600` that calls `listAllSeries()` fails prerendering with
    `LibsqlError: SERVER_ERROR: Server returned HTTP status 404` because this environment has no real
    Turso database (only the fake `https://test-db.turso.io` in `web/.env.test.local`), so the build exits 1.
    Separately, static HTML cannot carry the per-request CSP nonce that `web/src/proxy.ts` emits, so going
    fully static needs an owner decision on the CSP strategy (hash/allowlist vs keeping nonce + dynamic).
  - Next step: run the build where real `TURSO_DATABASE_URL`/`TURSO_AUTH_TOKEN` are available, and decide
    the CSP approach for static pages before removing the nonce.
  - Additional evidence (2026-12-13, mobile Lighthouse): back/forward cache is blocked
    because the main document (and one JS request) is served with `Cache-Control: no-store`.
    Restoring a cacheable response for public routes is exactly what this item covers; the
    other two bfcache reasons were a browser extension frame and a no-store JS resource.
  - Resolved by owner decision (2026-12-13): keep the per-request CSP nonce and stay dynamic;
    ISR/static conversion is declined. The static marketing pages delivered earlier remain,
    and no further work is expected on this item.
- [x] **T6.2 Dynamic `PostMap`** (S): `next/dynamic` with a fixed-height skeleton.
  - Evidence (2026-12-12): new `src/components/blog/post-map-client.tsx` (client wrapper, `ssr: false`, 364px skeleton with `data-testid="post-map-skeleton"`) code-splits MapLibre off the post and preview pages, which now render it instead of importing `PostMap` directly. Test: `post-map-client.test.tsx` asserts the skeleton and fixed height. `pnpm run test` -> 193 files / 1337 tests pass; `pnpm run build` succeeds; `tsc --noEmit` clean; eslint clean. Note: the test was written together with the wrapper, so a separate RED capture is not available for this item.
- [x] **T6.3 Slim list DTOs** (M): drop `contentJson`/`contentHtml` from summary selects,
      `/api/posts`, map.
  - Evidence (2026-12-12): split the DAL type into `PublishedPostSummaryRecord` (list
    queries, no `contentJson`/`contentHtml`) and `PublishedPostRecord` (detail only, adds
    them plus `authorId`); `getPostDetailSelect` is the only select that still reads full
    content. List descriptions now come from `excerpt ?? contentPlainText` and list reading
    time from `contentPlainText`, so `/api/posts` responses no longer carry rendered body
    HTML. The map page now passes only the fields `WorldMap` reads (`id`, `slug`, `title`,
    `category`, `imageUrl`, location fields, `iovanderUrl`, `createdAt`) instead of full
    `BlogPost` objects. Tests (RED first): summary select excludes both content columns in
    `posts-dal.test.ts`, list description is the excerpt in `posts-queries-cache.test.ts`,
    and `map-page.test.tsx` asserts the client receives no `description`/`tags`/`images`.
    Verified: `pnpm exec vitest run` on the three files -> 15 passed; `pnpm run test` ->
    193 files / 1340 tests pass; `pnpm exec tsc --noEmit` clean; eslint clean on changed files.
- [x] **T6.4 Prose image dimensions/aspect ratio** (M).
  - Evidence (2026-12-12): the renderer/sanitizer already emitted `img[width]/[height]`
    from Tiptap attrs (`.prose-content img { height: auto }` then preserves the intrinsic
    aspect ratio), but the editor dropped them: the Cloudinary upload route returns
    `width`/`height` and `uploadEditorialImage` discarded them. It now returns
    `{ imageUrl, width, height }` (positive finite dims rounded, anything else null), and the
    picker + paste/drop insert paths pass them to `setImage` (the installed image extension
    declares both attrs). Tests (RED first): `editorial-upload.test.ts` asserts the returned
    dimensions and that omitted/mangled values become null. Verified: `pnpm exec vitest run
    tests/unit/editorial-upload.test.ts` -> 5 passed; `pnpm run test` -> 193 files / 1341
    tests pass; `pnpm exec tsc --noEmit` clean; eslint clean on changed files.
- [x] **T6.5 Defer Supabase/SessionProvider/Sentry Replay on public shell** (M).
  - Evidence (2026-12-12): removed the unused `SessionProvider` wrapper (no
    `useSession` caller anywhere) from `app-providers.tsx`; `site-header.tsx` and
    `user-theme-sync.tsx` now load `@/lib/supabase/client` with a dynamic import inside
    their effects instead of a static import, so supabase-js leaves the initial public
    shell chunk. New `src/lib/observability.ts` (`shouldEnableSessionReplay`) keeps
    Sentry Replay registered only on `/admin`, `/account` and `/preview` surfaces;
    public pages keep error + tracing capture with replay sample rates at 0 (tradeoff:
    no public-page replay). Tests (RED first): `public-shell-budget.test.ts` asserts the
    source-level deferrals and the replay path decision (public shell off, authenticated
    on, lookalike prefixes off). Verified: `pnpm exec vitest run` on the new + Sentry PII
    tests -> 12 passed; `pnpm run test` -> 194 files / 1347 tests pass; `pnpm run build`
    succeeds; `pnpm exec tsc --noEmit` clean; eslint clean on changed files.
- [x] **T6.6 Server-render homepage feed + rAF scroll handlers** (M).
  - Evidence (2026-12-12): the homepage feed was already server-rendered (the page is a
    server component that passes `initialPosts` into `HomeFeed`, which SSRs the cards);
    added `home-feed-ssr.test.tsx` as a regression guard proving the post title and
    `/posts/<slug>` link appear in the static markup. For scroll work, added
    `src/lib/raf-throttle.ts` (coalesces calls to one per frame with the latest args,
    `cancel()` for cleanup) and wired it into the `touchmove` pull-to-refresh handler
    (`home-feed.tsx`), the scroll handlers in `back-to-top.tsx`,
    `reading-progress-bar.tsx` and `table-of-contents.tsx` (the TOC one does DOM lookups
    per event), each cancelling on unmount. Tests (RED first): `raf-throttle.test.ts`
    (coalescing, new frame after flush, cancel). Eight existing scroll tests were adapted
    to await one animation frame - assertions unchanged, not weakened.
    Verified: `pnpm run test` -> 196 files / 1351 tests pass; `pnpm exec tsc --noEmit`
    clean; eslint clean on changed files.
- [x] **T6.7 Single `priority` image per page** (S).
  - Evidence (2026-12-12): the home landing page had two `priority` images (hero + first feed card). `HomeFeed` now takes `prioritizeFirstPost` (default false) and the home page sets it only on the search branch, which has no hero; the landing hero stays the single prioritized LCP image. `FilteredFeed` (category/tag/search, no hero) is unchanged. Tests in `home-page.test.tsx` assert the flag per branch (RED then GREEN). `pnpm run test` -> 193 files / 1337 tests pass; `tsc --noEmit` clean; eslint clean.
- [x] **T6.8 Cache headers for public API** (S).
  - Evidence (2026-12-12): added `src/lib/api-cache.ts`
    (`PUBLIC_API_CACHE_CONTROL = "public, s-maxage=60, stale-while-revalidate=300"`) and set
    it on the successful `GET /api/posts` response. Only that endpoint got it: the comments
    GET is auth-dependent (per-user fields) and mutations must not be cached. Test (RED
    first): `posts-route.test.ts` asserts the header on the 200 response. Verified:
    `pnpm exec vitest run tests/unit/posts-route.test.ts` -> 4 passed; `pnpm run test` ->
    196 files / 1351 tests pass; `pnpm exec tsc --noEmit` clean; eslint clean on changed files.
- [x] **T6.9 Preconnect, image formats, recompress `travel.jpg`** (S).
  - Evidence (2026-12-12): new `src/components/seo/resource-hints.tsx` renders
    `rel="preconnect"` links for `https://res.cloudinary.com` and
    `https://tiles.stadiamaps.com` (both already in the CSP allowlist) and is mounted in the
    root layout. `next.config.ts` now states `formats: ["image/webp"]` explicitly with a
    comment: the installed sharp/libvips reports `avif.output === false`, so enabling AVIF
    would risk failing optimizer requests (verified with node against sharp 0.35.6 /
    libvips 8.18.8). `public/images/travel.jpg` was recompressed with ffmpeg (lanczos to
    1280px wide, q4, metadata stripped): 5.6 MB 3000x4000 with GPS EXIF -> 382 KB
    1280x1706, no EXIF. Test (RED first): `resource-hints.test.tsx` asserts both preconnect
    origins. Verified: `pnpm run test` -> 197 files / 1352 tests pass; `pnpm run build`
    succeeds; `pnpm exec tsc --noEmit` clean; eslint clean on changed files.
  - Correction (2026-12-13): `formats` is now `["image/avif", "image/webp"]`, and production
    really serves AVIF (`GET /_next/image?...&w=640` with `Accept: image/avif` returns
    `content-type: image/avif`), so the earlier webp-only note no longer holds.
- [x] **T6.10 Lighthouse P0: favicon origin, CTA contrast, link text** (S).
  - Evidence (2026-12-13): `web/src/app/favicon.ico/route.ts` redirected to `request.url`, which
    behind the Cloudflare Tunnel is `http://localhost:3010` - the browser then reported a CSP
    `img-src` violation and no icon. It now redirects to `new URL("/icon.svg", SITE_URL)`; test
    `favicon-route.test.ts` (RED first) asserts the public origin and that `localhost` never
    appears. The comments "Create account" CTA (2.09:1) is an `<a>` whose
    `text-[var(--on-primary)]` utility was overridden by the unlayered `a { color: inherit }`
    reset; it now uses the `.cta-on-primary` class (measured 6.92:1 in the browser). The
    first-adventure post content's "here" link text was replaced with "in our shared photo and
    video album" directly in `content_json`/`content_html`/`content_plain_text` (backup
    `blog-pre-content-edit-20261212T181436.db`). Lighthouse post page: a11y 96 -> 100, SEO
    85 -> 92, best-practices 75 -> 82. The robots.txt `Content-Signal` directive is kept by
    owner decision (2026-12-13), so the remaining SEO ding is accepted.
- [x] **T6.11 Lighthouse P1: Sentry Replay and client bundle** (M).
  - Evidence (2026-12-13): `getSessionReplayConfig()` in `src/lib/observability.ts` returns
    replay disabled with 0/0 sample rates on public pages (tested in
    `session-replay-gating.test.ts`); base options moved to `src/lib/sentry-client.ts` and
    Replay's integration/init to `src/lib/sentry-replay.ts`, imported dynamically only on
    `/admin`, `/account` and `/preview`. Unused logs capture was dropped. `bundleSizeOptimizations:
    { excludeDebugStatements: true }` was added to the Sentry config. The Turbopack build cannot
    emit the webpack analyzer report ("not compatible with Turbopack builds"), so attribution
    came from grepping the deployed chunks: the 80 KB 89%-unused chunk was `@sentry/*` and the
    31 KB 76%-unused chunk was zod. After removing zod from `comments.tsx`,
    `bookmark-button.tsx` and `use-admin-session.ts`, and moving the Radix dialog in
    `mobile-nav.tsx` behind `next/dynamic`, the post page's initial chunks contain no
    `ZodError`, `replayIntegration` or `maplibre` markers. Measured script transfer on post
    mobile: 354 KB -> 269 KB; home mobile 346 -> 266 KB.
- [x] **T6.12 Lighthouse P2: hero and prose images** (M).
  - Evidence (2026-12-13): hero images (post, home, about) use `preload` +
    `fetchPriority="high"` (Next 16 deprecates `priority`, which did not emit
    `fetchpriority`; the preload link is at byte 189 of the document and
    `lcp-discovery-insight` now reports `fetchpriority=high applied`). `images.qualities`
    is `[60, 75]` and `images.imageSizes` adds 400/600; prose images now emit 400/600/640/
    1080/1200 srcset widths, `q=60` and a sizes value matching the reading column, while the
    shared local loader stays at q=75 so the hero is not downgraded. Unit tests in
    `transform.test.ts` updated/extended (RED captured by stashing the transform change).
    Remaining gap: legacy prose images with no stored width/height still sit in the 3:2
    `prose-image-frame` (`object-fit: contain`), which letterboxes portraits; the frame is
    what prevents layout shift, and the missing dimensions are content data, not code.
- [x] **T6.13 Lighthouse P4: defer MapLibre on /map** (S).
  - Evidence (2026-12-13): `world-map-client.tsx` renders a 560px "Load map" placeholder and
    only imports MapLibre when the map scrolls into view (pointer devices) or the reader taps
    the button (touch devices). Test `world-map-client.test.tsx` covers both paths. Map mobile:
    script transfer 653 KB -> 256 KB, TBT 638 -> 183-274 ms, performance 69 -> 79-85.
- [x] **T6.14 Lighthouse re-measure** (S).
  - Evidence (2026-12-13, production `https://jsquaredadventures.com`, Lighthouse 12, release
    `20261213T025448`): mobile medians of two full runs - home performance 78 -> 92 (LCP 4.4 ->
    2.7-3.1 s), post 74 -> 84 (LCP 5.2 -> 4.1-4.3 s over four runs; one run reached 2.4 s),
    map 69 -> 82 (LCP 4.3 -> 3.9-4.5 s). Accessibility is 100 on all three pages, best
    practices 75 -> 82, post SEO 85 -> 92. Desktop: post median 97 across five runs (baseline
    97), home 99, map 99-100 - no desktop regression. Remaining post LCP is dominated by load
    delay from the initial JS/network, not a third-party script; it did not reach the 2.5 s
    target, so that part is PARTIAL.
  - Re-analysis (2026-12-13 evening, Lighthouse 13.5.0 reports supplied by the owner):
    valid runs are limited. `jsquared2` (desktop) failed with `NO_NAVSTART` (performance
    invalid; a11y 100, SEO 100, best-practices 77 still ran), `jsquared3` (desktop) is empty
    (0 network requests, one performance audit -> nothing usable), and `jsquaredblog`
    (mobile) is the only complete run: performance 62, a11y 100, best-practices 77, SEO 100.
    The mobile run came from a Chrome profile with extensions loaded, so most of the reported
    cost is not the site: ~1.1 MB of the "unused JavaScript" and ~600 KB of the "unminified
    JavaScript" are `chrome-extension://` files, extension scripts dominate `bootup-time`,
    the CSP `style-src` console error points at `chrome-extension://bkdg…/inject.js`, and the
    deprecation is Cloudflare's `cdn-cgi/challenge-platform` script. Best-practices 77 is
    therefore not a site regression and must not be chased.
    Site-attributable signals in the mobile run: LCP is the landing H1 text (TTFB 408 ms +
    920 ms element render delay), one render-blocking CSS file (19 KB, ~150 ms), first-party
    JS ~236 KB over 14 requests, 14 KB legacy JS in one chunk, one `/_next/image` asset
    over-delivered by 11.6 KB, and back/forward cache blocked by `Cache-Control: no-store`
    on the main document and one JS resource. The clean T6.14 medians above remain the
    scoring reference; re-run Lighthouse in an extension-free profile before acting on any
    performance number from these three files.

---

## Wave 7 - Quality of life and accessibility

- [x] **T7.1 Comment textarea labels + reply focus** (S).
  - Evidence (2026-12-12): the main comment box now has a real (sr-only) `<label
    htmlFor="comment-body">` and the inline reply textarea an
    `aria-label="Reply to <author>"`. Reply focus is handled by a new
    `src/lib/use-reply-focus.ts` hook: it focuses the textarea when the box opens
    (replacing the unreliable `autoFocus`) and returns focus to the Reply button when
    it closes - on Cancel and after a posted reply (the parent clears `replyingTo`).
    Tests (RED first): `use-reply-focus.test.tsx` (focus on open, restore on close, no
    steal on first closed render). Verified: `pnpm run test` -> 198 files / 1355 tests
    pass; `pnpm exec tsc --noEmit` clean; eslint clean on changed files.
- [x] **T7.2 ARIA polish: `aria-pressed`, spinner `role=status`, error live regions,
      retry buttons** (S).
  - Evidence (2026-12-12): `bookmark-button.tsx` now exposes its state with
    `aria-pressed`; in `comments.tsx` the like button has `aria-pressed`, the Reply button
    `aria-expanded`, the loading spinner is `role="status"` with a label, and the error
    banner is `role="alert"` with a "Try again" retry button (re-runs `fetchComments`);
    `filtered-feed.tsx`'s spinner is now `role="status"` with a label. Test (RED first):
    `bookmark-button-a11y.test.tsx` renders the button with a mocked Supabase session and
    fetch, asserting `aria-pressed` is true then false after the toggle. Verified:
    `pnpm run test` -> 199 files / 1356 tests pass; `pnpm exec tsc --noEmit` clean; eslint
    clean on changed files. Gap: the comments ARIA changes have no component-level test
    (the component needs a full Supabase/navigation harness); they are type- and
    lint-verified only.
- [x] **T7.3 Focusable post-card overlay** (S).
  - Evidence (2026-12-12): the stretched overlay link in `home-post-card.tsx` (all three
    layouts: hover, split-horizontal, default) had `tabIndex={-1}`, so keyboard users could
    not reach the post itself. Removed it; the link keeps its
    `aria-label="Read post: <title>"` and focus outline. Test (RED first): in
    `home-feed-ssr.test.tsx`, the rendered card contains the labelled overlay link and no
    `tabindex="-1"`. Verified: `pnpm run test` -> 199 files / 1357 tests pass;
    `pnpm exec tsc --noEmit` clean; eslint clean on changed files.
- [x] **T7.4 Search-result and infinite-scroll announcements** (S).
  - Evidence (2026-12-12): new `src/lib/feed-announcements.ts` builds the polite
    live-region copy; `HomeFeed` now renders an `aria-live="polite"` `role="status"` region
    that announces how many stories loaded (and when the end is reached) after each
    infinite-scroll fetch, and the homepage search branch renders
    `getSearchResultsAnnouncement(posts.length, search)` in a sr-only status region.
    Tests (RED first): `feed-announcements.test.ts` covers singular/plural, end-of-feed,
    empty loads and zero results. Verified: `pnpm run test` -> 199 files / 1360 tests
    pass; `pnpm exec tsc --noEmit` clean; eslint clean on changed files.
- [x] **T7.5 Map alternative text, series `<nav>`, `aria-current`** (S).
  - Evidence (2026-12-12): the `/series` index list is wrapped in
    `<nav aria-label="Series">`; `FeedPagination` marks the current page with
    `aria-current="page"`; the table of contents marks the active heading with
    `aria-current="location"`; the header's main nav links get `aria-current="page"`
    (exact for `/`, prefix for the rest); and `WorldMap` now exposes the map canvas as a
    labelled `role="region"` plus a sr-only summary of the pinned count and the text-list
    alternative. Tests (RED first): series index asserts the labelled nav landmark and
    pagination asserts `aria-current`. Verified: `pnpm run test` -> 199 files / 1361
    tests pass; `pnpm exec tsc --noEmit` clean; eslint clean on changed files. Gap: the
    TOC/header/map attribute changes have no dedicated component tests (no harness exists
    for them); they are type- and lint-verified only.
- [x] **T7.6 PWA manifest icons/screenshots/theme color** (S).
  - Evidence (2026-12-12): generated `icon-192.png`, `icon-512.png` and
    `icon-maskable-512.png` from `icon.svg` (ffmpeg/librsvg) and declared them in
    `web/src/app/manifest.ts` (192 any, 512 any, 512 maskable); captured real
    `screenshots/home-desktop.png` (1280x720) and `home-mobile.png` (390x844) from the running
    app with Playwright, so every manifest-referenced file now exists; `theme_color` kept as
    `#4a5d4e` (the primary sage). `public/README.md` updated. Strengthened
    `manifest.test.ts` with PNG-icon and referenced-file-exists cases (RED first).
    Verified: `pnpm exec vitest run tests/unit/manifest.test.ts` -> 9 passed;
    `pnpm run test` -> 200 files / 1363 tests pass; `tsc --noEmit` clean; eslint clean.
- [x] **T7.7 Dark-mode contrast audit** (M).
  - Evidence (2026-12-12): ran a Playwright DOM audit (WCAG relative luminance, 4.5:1 normal /
    3:1 large, effective background composited up the ancestor chain) with the real dark mode
    enabled through localStorage, in both dark looks, over `/`, `/about`, `/categories`,
    `/tags`, `/series`, `/map`, `/wishlist`, `/search` (plus `/accessibility`, `/privacy`,
    `/terms`, `/cookies`, `/newsletter/confirm`). One measured failure: the error-boundary
    "Try again" button (white on `--accent-strong`, 1.82:1 in dark). Fixed the theme-dependent
    solid buttons to use the designed pairs: `error.tsx` and `not-found.tsx` and
    `admin-auth-button.tsx` -> `--btn-bg`/`--btn-text`; `revision-history.tsx` selected row and
    `admin-dashboard.tsx` bulk Delete -> `--on-primary`. Re-ran the audit -> 0 failures on all
    pages in dark sage and lichen (the palette's text pairs are 4.97:1 or better). Verified:
    `pnpm exec tsc --noEmit` clean; eslint clean on changed files; `pnpm run test` -> 200 files
    / 1363 tests pass. Gap: admin-only surfaces need auth, so their fixes are token-reasoned,
    not browser-measured; post/comment text was not audited (no content in the test DB).
- [x] **T7.8 Mobile touch-target pass** (S).
  - Evidence (2026-12-12): ran a Playwright mobile audit (390x844, touch) listing every
    interactive element under 44x44 on `/`, `/about`, `/categories`, `/tags`, `/series`,
    `/map`, `/wishlist`, `/search`. Fixed the shared offenders: the newsletter email input and
    Subscribe button (`h-10` -> `h-11`), the search submit icon button (20x20 -> 44x44), the
    search suggestion chips, the footer "Back to top", the header brand link, the about-page
    CTAs, the search-page "Browse all stories" link, and the empty-state buttons in
    `filtered-feed.tsx`/`home-feed.tsx` (`min-h-11`). Re-ran -> 0 targets under 44x44 on every
    audited page. Verified: `pnpm exec tsc --noEmit` clean; eslint clean on changed files;
    `pnpm run test` -> 200 files / 1363 tests pass.
- [x] **T7.9 Character counter for comments** (S).
  - Evidence (2026-12-12): added `COMMENT_MAX_LENGTH = 2000` (mirrors the server Zod limit in
    `server/forms/comments.ts`) and `getCommentCharacterCounter()` to `src/lib/comment-utils.ts`.
    Both comment textareas (new comment and inline reply) now set `maxLength`, are
    `aria-describedby`-linked to a visible "N / 2000" counter that turns error-colored past the
    limit, and their submit buttons stay disabled when over the limit. Tests (RED first) added
    to `comment-utils.test.ts` (limit constant, count/remaining, whitespace, over-limit clamp,
    exact limit) -> 13 passed. Verified: `pnpm run test` -> 200 files / 1368 tests pass;
    `tsc --noEmit` clean; eslint clean on changed files. Gap: the counter rendering itself has
    no component test (the component needs the full Supabase/navigation harness); the pure
    counter logic is covered.

---

## Wave 8 - Promised features and ops

- [x] **T8.1 Wishlist visited exclusion + opt-in toggle** (M): README promise.
  - Evidence (2026-12-12): `listPublicWishlistPlaces` now takes `{ includeVisited }` and returns
    `filterWishlistForPublicView(...)` (new pure helper in `lib/wishlist/grouping.ts`), so the
    index, map and all public surfaces hide visited stops by default. The `/wishlist` page
    reads `?includeVisited=1` (optional `searchParams` prop so existing callers/tests still
    work) and renders a "Show visited places" / "Hide visited places" link. Tests (RED first,
    6 failing): helper cases in `wishlist-grouping.test.ts`, DAL default-exclude and opt-in
    cases in `public-wishlist.test.ts`, and page toggle/DAL-argument cases in
    `wishlist-page.test.ts`. Verified: `pnpm run test` -> 200 files / 1375 tests pass;
    `tsc --noEmit` clean; eslint clean on changed files.
- [x] **T8.2 Wishlist placeholder copy** (S): remove "coming soon" or implement.
  - Evidence (2026-12-12): replaced the two "More notes for this destination are coming soon."
    placeholders in `wishlist/[slug]/page.tsx` with "No notes for this destination yet." so the
    page no longer promises content that may never arrive. Verified: `grep "coming soon"`
    under the wishlist route -> no match; `pnpm exec vitest run tests/unit/wishlist-detail-page.test.tsx`
    -> 3 passed; `tsc --noEmit` clean; eslint clean.
- [x] **T8.3 Comment bulk moderation** (M): IMPROVEMENTS F12.
  - Evidence (2026-12-12): the moderate API already accepted up to 100 ids, so this was a UI
    change. New `src/lib/admin-comment-bulk.ts` (availability per action, eligibility filter that
    skips deleted/already-in-state comments, 100-id chunking, authoritative merge, result
    message). `admin-comments-panel.tsx` now has per-comment checkboxes, a select-all row with
    indeterminate state, and a bulk action bar (Hide/Unhide/Flag/Unflag/Clear) that applies
    optimistically, sends chunked requests, merges the server response and restores the snapshot
    on failure. Tests (RED first): `admin-comment-bulk.test.ts` (availability, eligibility,
    chunking, merge, message) and `admin-comments-panel-bulk.test.tsx` (two selected, only the
    eligible id sent, result message rendered). Verified: `pnpm run test` -> 202 files / 1387
    tests pass; `pnpm exec tsc --noEmit` clean; eslint clean on changed files.
- [x] **T8.4 Newsletter segmentation UI** (S): F3.
  - Evidence (2026-12-12): added `getResendSegment` (GET `/segments/{id}`) and
    `getResendSegmentContactCount` (GET `/segments/metrics?segment_id=…&metrics=all_contacts`,
    since the segment object carries no count) to `lib/email/resend.ts`; a minimal
    `server/dal/newsletter.ts` projection and `getNewsletterOverview()` (Resend segment + count
    merged with local double-opt-in stats; a Resend outage keeps the local half and returns the
    error). New admin route `app/admin/newsletter/page.tsx` (admin-gated) with segment name/id/
    created date, contact count, and local confirmed/pending/unsubscribed/last-confirmed cards,
    linked from the admin nav. Tests (RED first): `resend-segments.test.ts` (fetch URLs, parsing,
    404 error, missing key), `newsletter-overview.test.ts` (summary, unconfigured, merged,
    Resend-failure) and `admin-newsletter-page.test.tsx` (redirect, rendered stats, config hint,
    error). Verified: `pnpm run test` -> 205 files / 1401 tests pass; `pnpm exec tsc --noEmit`
    clean; eslint clean on changed files.
- [x] **T8.5 iOverlander import** (M): F5.
  - Evidence (2026-12-12): new `src/lib/ioverlander.ts` (https-only iOverlander URL allowlist with port/credential rejection, and a best-effort place-name parser from og:title/twitter:title/&lt;title&gt; with entity decoding and suffix stripping). `importIOverlanderPlaceAction` in `admin/wishlist/actions.ts` is admin-gated, re-checks the host after any redirect, fetches with a 10 s timeout and a bounded body, and redirects back to `/admin/wishlist` with `importName`/`importUrl` (or `importError`). The wishlist page now reads `searchParams`, shows an import form, and prefills the create form's name and external link. Tests (RED first): `ioverlander.test.ts` (URL matrix, lookalike hosts, meta/title parsing, entities, cap) and `admin-wishlist-import-action.test.ts` (non-admin gate, invalid host never fetched, prefill redirect, redirect off-host rejected, fetch failure). The existing page test's actions mock was extended with the new action. Verified: `pnpm run test` -> 207 files / 1420 tests pass; `pnpm exec tsc --noEmit` clean; eslint clean on changed files.
- [x] **T8.6 Push notifications** (L) **[HUMAN scope]**: F10, needs consent design.
  - Dropped (2026-12-13): owner decided not to pursue push notifications.
  - Drafted (2026-12-12): decision memo at `docs/decisions/2026-12-12-push-notifications.md`
    (options: defer / Web Push with Turso subscriptions / Supabase sender / in-app only).
  - Owner must decide: whether to build it; events; when the permission prompt may appear;
    where subscriptions live; who owns the VAPID keys.
- [ ] **T8.7 Bookmark collections** (L) **[HUMAN scope]**: F9. [awaiting-human]
  - Drafted (2026-12-12): decision memo at `docs/decisions/2026-12-12-bookmark-collections.md`
    (options: defer / one label per bookmark / collections table / smart collections).
  - Owner must decide: which option; one vs many collections per bookmark; private only or
    shareable.
  - Owner scoped it (2026-12-13): proceed now. Next loop should draft the data model and UI
    plan for review (a [HUMAN] artifact) before implementing, per the memo options.
  - Drafted (2026-12-13): data-model and UI plan at
    `docs/decisions/2026-12-13-bookmark-collections-plan.md` - option B (nullable
    `collection` column on `post_bookmarks` + compound index), DAL/API/UI/test/rollout
    plan, and the upgrade path to a collections table. Nothing implemented yet.
  - Owner must decide (5 questions in the plan): B vs C; one vs several labels; label cap/
    case handling; label only on `/bookmarks` or also at bookmark time; server-side
    filtering. Then flip this item to `[accepted]`.
- [x] **T8.8 Bundle size budget in CI** (S): O3.
  - Evidence (2026-12-12): new `web/scripts/check-bundle-size.mjs` sums raw JS/CSS bytes under
    `.next/static` and fails over budget (JS 4.5 MB, CSS 350 KB; env overrides for dry runs).
    Added `size:check` to `web/package.json` and a step in the CI build job after the build.
    Verified against the existing build: `.js: 3990.2 KiB / 4394.5 KiB budget (90.8%)`,
    `.css: 261.8 KiB / 341.8 KiB budget (76.6%)` -> exit 0; `BUNDLE_BUDGET_JS=1000` -> exit 1;
    run without `.next` -> exit 1 with a "run build first" message; eslint clean; full suite
    1420 tests pass.
- [x] **T8.9 CI on pull requests + blocking critical audit** (M).
  - Evidence (2026-12-12): already in place and verified in `.github/workflows/ci.yml` -
    `pull_request: branches: [main]` (lines 3-7) runs the full pipeline on PRs, and the security
    job runs the blocking `pnpm audit --prod --audit-level=critical` (added in T2.7) with the
    high audit advisory and gitleaks. No change needed.
- [x] **T8.10 Pin GitHub Actions by SHA** (S).
  - Evidence (2026-12-12): every `uses:` in `ci.yml` and `dependabot-automerge.yml` now pins a
    commit SHA with a version comment (checkout, pnpm/action-setup, setup-node, cache,
    gitleaks-action, dependabot/fetch-metadata), resolved with `git ls-remote` on 2026-12-12
    (annotated tags peeled to the commit). Both workflow files still parse as valid YAML
    (python yaml.safe_load). No tests affected (CI config only).

---

## Suggested parallel lanes

- **Lane A (content/editor):** T4.* - one writer.
- **Lane B (security/privacy):** T2.* - T3.* - one writer, reviewer before merge.
- **Lane C (SEO/perf):** T5.* - T6.* - one writer; T6.1 is the risky one.
- **Lane D (docs/UX/ops):** T0.*, T7.*, T8.* - can run alongside.

Never run two writers on the same lane/file at once.
