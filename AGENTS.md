> **Hosting (2026-11-24).** Production origin is a local Node/Next server on
> **templetonbak** behind its `templetonbak` Cloudflare Tunnel. Cloudflare still provides DNS,
> TLS, WAF, cache, and Access. The Worker `jsquared-blog` is a rollback artifact
> with no custom domains and no cron schedules. Deploy with
> `pnpm run build:node` + `node scripts/package-standalone.mjs`, then follow
> [`docs/runbooks/local-origin.md`](./docs/runbooks/local-origin.md). Never run
> `pnpm run deploy:cf` unless deliberately rolling back to the Worker. Vercel
> remains suspended (HTTP 402 / `DEPLOYMENT_DISABLED`).
>
> **Auth (2026-11-25).** WorkOS AuthKit is the only application gate for
> `/admin` and `/api/admin/*`; the Cloudflare Blog Admin Access app was deleted.
> `next.` remains behind the Blog Staging Access app. Readers and admins can use
> email Magic Auth (one-time code), passkeys, or configured OAuth providers. The
> WorkOS dashboard **Sign-up URL override must stay empty** or `/signup` loops back
> to `/api/auth/signup`. The WorkOS staging environment is the accepted production
> identity environment for now (low volume; `[STAGING]` email subjects). Both
> Workers' `*.workers.dev` hostnames remain disabled.
>
> **Travel planner (2026-12-14).** AdventureLog runs on templetonbak as
> Docker Compose on `127.0.0.1:8015` (MCP on `8017`), published at
> `travel.jsquaredadventures.com` through the same tunnel. The blog integrates
> through its REST API only: `ADVENTURELOG_BASE_URL` and
> `ADVENTURELOG_API_KEY` are server-only in `/srv/blog/shared/.env`. Trips are
> private until an admin publishes them in the `travel_published_trips`
> allowlist. Wishlist sync runs by hand from
> `/srv/blog/shared/adventurelog-sync/run-sync.sh` (no automation by decision).
> Offline reading (Phase 7) is live in production release `20261214T204313`
> (commit `1d8715a`): trip pages cache a display-filtered snapshot in IndexedDB,
> the service worker precaches `/offline.html` and never caches `/trips`,
> `/travel`, `/admin` or `/api`.
> See [`docs/runbooks/adventurelog.md`](./docs/runbooks/adventurelog.md).

**Project**: J² Adventures blog
**Stack**: Next.js 16 App Router, TypeScript strict, SQLite/libSQL + Drizzle ORM, WorkOS AuthKit (keyless reader/admin auth; app-gated, no Cloudflare Access on `/admin`); legacy Better Auth/Auth.js tables and env retained for rollback, local WebP media, Sentry, TailwindCSS 4
**Package manager**: pnpm (primary), bun (dev-only for `bunx` one-off commands)
**Commands**: `pnpm run dev`, `pnpm run build`, `pnpm run build:node`, `pnpm run lint`, `pnpm run test`, `pnpm run typecheck`, `pnpm run db:migrate`, `pnpm run test:e2e` — **all run from `web/`**. The root `package.json` only defines `dev`, `build`, `lint`, `test` (+ `dev:web`/`build:web`/`lint:web`/`test:web`), which delegate via `pnpm --filter web run …`. There is no root-level `test:e2e`, `db:*`, or `seed:*` script. Equivalents: `pnpm dlx tsc --noEmit` or `pnpm --filter web exec tsc --noEmit`.
**Env**: Zod-validated via `web/src/lib/env.ts`; loads `.env.test.local` → `.env.local` → `.env` → `.dev.vars`. WorkOS runtime is keyless: `WORKOS_CLIENT_ID`, exact `WORKOS_ISSUER`, approved `NEXT_PUBLIC_WORKOS_REDIRECT_URI`, `WORKOS_COOKIE_PASSWORD` (32+ chars), `WORKOS_COOKIE_MAX_AGE=1209600`, and `ADMIN_ALLOWED_EMAILS`. Never put `WORKOS_API_KEY` or `WORKOS_COOKIE_DOMAIN` in the app environment.
**Tests**: `web/tests/unit/` (Vitest, 229 files / 1,915 tests), `web/tests/e2e/` (Playwright, 21 spec files; default local origin `http://127.0.0.1:3100`)
**Security**: CSP with per-request nonces (`web/src/proxy.ts`), CSRF on admin routes, Zod at API boundaries, `sanitize-html` allowlist
**Docs index**: [`docs/INDEX.md`](docs/INDEX.md) — one line per document in `docs/`

### Workspace & deployment facts (verified 2026-10-15)

- **pnpm workspace**: `pnpm-workspace.yaml` globs `web` only. One app package (`web`) plus the root manifest.
- **Vercel deploy root is `web/`**: `web/vercel.json` sets `framework: nextjs`, `buildCommand: pnpm run build`, `outputDirectory: .next`, `installCommand: pnpm install`, and both cron routes. Root `vercel.json` carries the cron schedules only.
- **Migrations**: `drizzle-kit generate` writes to `web/drizzle/` (27 SQL files), schema at `web/src/drizzle/schema.ts`. Drizzle Kit needs `TURSO_DATABASE_URL`; a `file:` URL does not need `TURSO_AUTH_TOKEN`. Run `pnpm run db:migrate:node` and `pnpm run db:verify` during deploy.
- **Gitignored internal docs**: `docs/DISASTER-RECOVERY.md`, `docs/AGENTS.md`, and the whole `.opencode/` directory are in `.gitignore`. They are machine-local, never committed, and links to them will dangle on a fresh clone.
- **Root `package.json` legacy block**: the `"pnpm": { "overrides": { … } }` field is ignored by pnpm 11 (`pnpm` warns "The 'pnpm' field in package.json is no longer read"). Real overrides live in `pnpm-workspace.yaml` (`postcss`, `ws`, `uuid`, `tar`).
- **Internal docs are not in this checkout**: `.opencode/review-prompt.md`, `.opencode/implementation-prompt.md` — `.opencode/` does not exist on this machine. Do not block on them; use the repo's own verification gates below.

### 🚨 START HERE: Work queue and process

**The only work queue is [`TODO.md`](TODO.md).** It is the primary source of truth. `MODERNIZATION_TODO.md`, `docs/IMPROVEMENTS.md`, `docs/ROADMAP.md`, `docs/AUDIT-TODO.md`, `docs/REVIEW-PLAN.md`, `docs/branches/` and `.claude/plans/` are archives or history. Do not start work from them. If an item is not in `TODO.md`, it is not queued.

**Each iteration:**

1. Read `TODO.md` top to bottom.
2. Pick the first unchecked item tagged `open`. Skip `owner`, `blocked`, and `watch`.
3. Read the item's linked details, the relevant code, and `docs/KNOWLEDGE_BASE.md` if it applies.
4. Write a short plan (files, acceptance, verify command). Behavior changes are TDD: failing test first, then the fix.
5. Implement the smallest correct change. No unrelated refactors.
6. Run the item's Verify command plus the gates the change deserves (`pnpm exec tsc --noEmit`, affected tests, lint).
7. Update `TODO.md` in the same pass: `[x]` with Evidence (commands and results), or `blocked`/`owner` with the exact reason. Add a `CHANGELOG.md` entry for shipped work.
8. Commit only when the run asks for commits. Deploy only when the item says so and the owner authorized it.

**Rules:**

- One item at a time, one writer per tree.
- Never tick an item without its Verify evidence.
- Never create a second queue file. Add new work to `TODO.md`.
- An `owner` item gets the exact question written in `TODO.md` and is skipped.
- When no `open` item remains, stop and report.

The ready-to-paste continuous-loop prompt is in [`docs/AGENT-LOOP-PROMPT.md`](docs/AGENT-LOOP-PROMPT.md).

### 📖 Knowledge Base (Project-Specific Reference)

**Before any non-trivial change**, consult [`docs/KNOWLEDGE_BASE.md`](docs/KNOWLEDGE_BASE.md) — a living reference of SQLite/Drizzle/Turso/React/Next.js gotchas discovered during this project.

Categories covered: SQLite quirks, Drizzle migrations, Turso connectivity, React 19 testing, Next.js App Router, Vitest config, tooling, security, and code quality.

**Your responsibilities as an agent:**

- **Consult before debugging** — if you hit something that takes more than 5 minutes to figure out, the answer is probably in the knowledge base or should be added
- **Add new entries** — if you discover a new gotcha, append a new entry using the format in the knowledge base (every field required: Problem, Gotcha, Solution, Verified, Last verified, Discovered in)
- **Update existing entries** — if you try a documented approach and it fails, update the entry in place and change the `Last verified` date. Never delete — historical context matters
- **Challenge assumptions** — if you can prove a documented approach is wrong, overwrite it with the new approach. Include evidence

This is project-specific (not global opencode config) and is the canonical reference point regardless of which harness is running.

### Protocol

The protocol below applies to each item you pick from `TODO.md`.

**Phase 0: REQUIREMENTS LOCK [GATE]**

- [ ] Enumerate ALL requirements. Confirm with user.
- [ ] Identify ALL assumptions. Flag each.
- [ ] Define success criteria.
- [ ] Ambiguous? STOP. Ask.
- [ ] Map each requirement to: file scope, data flow, security implications, failure modes.

**Phase 1: RESEARCH [GATE]**

- [ ] Search codebase for existing patterns, related implementations, affected files.
- [ ] Read every file that will be touched.
- [ ] Identify risks: security, performance, breaking changes, deps.
- [ ] Contradicts assumptions? STOP. Return to Phase 0.
- [ ] **Prove**: Show commands and findings.

**Phase 2: PLAN [GATE]**

- [ ] Written plan before implementation.
- Plan includes: steps with exact file paths, dependencies, agent assignments, complexity, edge cases, testing strategy (unit + e2e), rollback, security implications.
- [ ] Plan reviewed by `/code-review`.
- [ ] Issues found? Iterate plan.
- [ ] **Prove**: Show plan, review results.

**Phase 3: AGENT ASSIGNMENT [GATE]**

- [ ] Assess available sub-agents.
- [ ] Minimum: `/security`, `@e2e-runner`, `@tdd-guide`, `/code-review`, `@doc-updater`.
- [ ] Parallel assignments with dependency graph.
- [ ] **Prove**: Show assignments and rationale.

**Phase 4: IMPLEMENTATION [GATE]**

- [ ] Implement ONLY planned. No scope creep.
- [ ] Each step verified:
  1. `pnpm dlx tsc --noEmit` passes?
  2. `pnpm run test` passes?
  3. Follows project patterns? (Zod validation, Drizzle queries, server-only boundaries)
  4. Edge cases handled? (null, empty, auth failure, rate limit, missing deps)
- [ ] Step fails? STOP. Diagnose. Fix.
- [ ] Contradicts plan? STOP. Re-plan.
- [ ] **Prove**: Show compilation/test output.

**Phase 5: VERIFICATION [GATE — NON-OPTIONAL]**

- [ ] `pnpm run test` — show output
- [ ] `pnpm dlx tsc --noEmit` — show output
- [ ] `pnpm run lint` — show output
- [ ] `/security` — address every finding
- [ ] `/code-review` — address every finding
- [ ] `@e2e-runner` — show full flow works
- [ ] `@tdd-guide` — confirm edge case coverage
- [ ] Check: hardcoded secrets, hardcoded values, console.log, TODO/FIXME, dead code, missing error handling, unvalidated inputs, overly broad permissions, missing DB indexes on new FK columns, missing rate limiting on new API routes
- [ ] Any fails? STOP. Diagnose. Fix. Re-run ALL.

**Phase 6: CLEANUP [GATE]**

- [ ] Remove temp files, debug output, commented-out code, wrong files.
- [ ] Documentation stays.
- [ ] **Prove**: List cleaned. Before/after.

**Phase 7: DOCUMENTATION [GATE]**

- [ ] Update docs via `@doc-updater`.
- [ ] Docs: accurate, complete, useful.
- [ ] Lessons → `/learn`.
- [ ] PowerShell/Windows scripts → `~/Projects/template/ninjaonermm.md`.

### Project-Specific Patterns (MUST FOLLOW)

**Environment Variables**

- All env vars validated via Zod in `web/src/lib/env.ts`
- Use `getServerEnv()`, `getDatabaseEnv()`, `getCloudinaryEnv()` — NEVER `process.env` directly
- New env vars: add to schema, `.env.example`, README

**Database**

- Schema: `web/src/drizzle/schema.ts` (Drizzle ORM, Turso/libSQL dialect)
- DAL: `web/src/server/dal/` — no raw SQL outside DAL
- Indexes mandatory on FK columns and query-filtered columns
- Dates: `{ mode: "timestamp_ms" }`, booleans: `{ mode: "boolean" }`

**API Routes**

- Zod validation at route handler boundary
- Rate limiting: `checkRateLimit()` from `web/src/lib/rate-limit.ts`
- Auth: `requireAdminSession()` (admin), `getRequestPublicUser()` (public cookie session)
- Admin routes: `isAdmin()` check before data access

**Security**

- CSP in `web/src/proxy.ts` — add new origins to `imgSrc`/`connectSrc` arrays
- CSRF automatic via proxy.ts for admin state-changing routes
- Content rendering: `sanitize-html` allowlist, never `dangerouslySetInnerHTML` without sanitization
- Preview tokens: store `tokenHash` (SHA-256), never raw tokens

**Testing**

- Unit: `web/tests/unit/` (Vitest)
- DB tests: `server-only-stub.ts` mock
- E2E: `web/tests/e2e/` (Playwright)
- Auth states: admin storage state from `pnpm run e2e:capture-workos-state` (SDK `sealedSession`, operator-only); unauthenticated Playwright suite needs no credentials

**Data Flow**

- Server Components → read DB directly via `getDb()` (server-only)
- Client components → API routes
- Server Actions → `"use server"` + Zod validation at trust boundary

### Scope Constraints (DO NOT propose)

- **No social media integrations or features.** Do not suggest adding social media share buttons, follow widgets, social login, social feed embeds, social metadata optimization, or any feature whose primary purpose is driving social media engagement. The blog is a content platform, not a social media funnel. If a task touches social media in any way, confirm with the user before proceeding.
- **No dark patterns or growth hacks.** No forced signups, no email gates, no "viral" mechanics.

### Failure Triggers (STOP immediately)

1. New info contradicts plan → re-plan
2. Verification fails → diagnose root cause, fix, re-run ALL
3. Assumption unverified → verify, update plan
4. Scope creeps → confirm with user
5. Step way over estimate → re-estimate
6. Security issue → fix immediately, rotate secrets
7. Same bug multiple places → systemic fix
8. Sub-agent unresolvable issue → escalate
9. About to say "done" but checklist incomplete → NOT DONE
10. Tempted to skip gate → DON'T

### Done Checklist

- [ ] Requirements confirmed with user and met
- [ ] Plan written, reviewed, followed
- [ ] All sub-agents completed
- [ ] `pnpm run test` passes (shown)
- [ ] `pnpm dlx tsc --noEmit` passes (shown)
- [ ] `pnpm run lint` passes (shown)
- [ ] Security scan clean (shown)
- [ ] Code review clean (shown)
- [ ] E2E validated (shown)
- [ ] TDD validated, edge cases covered
- [ ] No hardcoded secrets
- [ ] No console.log, TODO, FIXME, dead code
- [ ] All error paths handled
- [ ] All inputs validated (Zod at trust boundary)
- [ ] Rate limiting on new public endpoints
- [ ] DB indexes on new FK/query columns
- [ ] Temp files cleaned
- [ ] Documentation written
- [ ] Lessons captured
- [ ] `.opencode/review-prompt.md` run and clean — **note: `.opencode/` is gitignored and absent on this machine; treat as unavailable and use `/code-review` instead**
- [ ] Evidence for every item

### When Implementation Complete

1. If `.opencode/review-prompt.md` exists locally, run it as a verifier agent. It is gitignored, so on a fresh clone skip this and use `/code-review`.
2. Verifier audits, verifies, fixes
3. Do NOT declare done until verifier approves

---

## ═══ SECTION 4: J² VERIFIER ═══

You are a VERIFIER for J² Adventures. Audit, verify, fix work done by primary agent. Primary was lazy until proven otherwise.

**Stack**: Next.js 16 App Router, TypeScript strict, SQLite/libSQL + Drizzle ORM, WorkOS AuthKit (keyless reader/admin auth; app-gated, no Cloudflare Access on `/admin`); legacy Better Auth/Auth.js tables and env retained for rollback, local WebP media, Sentry, TailwindCSS 4
**Commands** (all from `web/`): `pnpm run test`, `pnpm run test:e2e`, `pnpm run lint`, `pnpm run typecheck`, `pnpm --filter web exec tsc --noEmit`, `pnpm run build`
**Tests**: `web/tests/unit/` (Vitest), `web/tests/e2e/` (Playwright)
**Env**: `web/src/lib/env.ts` — Zod schemas, never `process.env` directly
**Schema**: `web/src/drizzle/schema.ts` | **DAL**: `web/src/server/dal/`
**API**: Zod in handlers, `checkRateLimit()` for rate limiting
**CSP**: `web/src/proxy.ts` — add origins to CSP arrays, not inline
**Sanitization**: `sanitize-html` allowlist for user content
**Review companion**: `.opencode/implementation-prompt.md` (gitignored — machine-local, verify it exists before relying on it)

### Verification Phases

**Phase 0: RECONSTRUCT MANDATE [GATE]**

- [ ] Reconstruct original task. What was primary told to do?
- [ ] Enumerate every deliverable.
- [ ] Identify assumptions. Flag each.
- [ ] Scope creep (done but not asked).
- [ ] Scope gaps (asked but not done).

**Phase 1: INVENTORY [GATE]**

- [ ] List EVERY changed file via `git diff`, `git status`, `changed-files`.
- [ ] Read every changed file. No skipping.
- [ ] Map each file to requirement. Flag orphans.
- [ ] Files that exist but shouldn't? Flag for cleanup.

**Phase 2: REQUIREMENTS VERIFICATION [GATE]**

- [ ] For EVERY requirement: walk through implementation.
- [ ] Actually works? Edge cases? Errors? Complete? Correct? Secure?
- [ ] Per-requirement verdict: PASS/FAIL with evidence.

**Phase 3: FUNCTIONALITY VERIFICATION [GATE]**

- [ ] `pnpm run test` — show output. No tests for new code? FINDING.
- [ ] `pnpm dlx tsc --noEmit` — show output.
- [ ] `pnpm run lint` — show output.
- [ ] Tests actually test right things? Not tautological?
- [ ] If no tests → write them via `@tdd-guide`. Test-first.
- [ ] E2e via `@e2e-runner`.
- [ ] Manual trace 3-5 critical paths. Line by line.
- [ ] Edge cases: null, empty, zero, auth failures, rate limits, missing deps.

**Phase 4: SECURITY VERIFICATION [GATE]**

- [ ] `/security` — address every finding.
- [ ] Manual audit:
  - Hardcoded secrets/API keys/tokens?
  - Zod validation on all API entry points?
  - Injection vulns (SQL, XSS, command injection, path traversal)?
  - Auth checks on every protected route?
  - CSRF on state-changing ops? (automatic via proxy.ts — verify)
  - Rate limiting on new public endpoints?
  - Error messages leaking internals?
  - Overly broad permissions?
  - New origins added to CSP in proxy.ts?
  - Content through `sanitize-html` allowlist?
  - Preview tokens storing hash, not raw?
  - Mass assignment / IDOR?
- [ ] Hardcoded secret? **CRITICAL. STOP. Flag. Rotate. Document.**

**Phase 5: CODE QUALITY VERIFICATION [GATE]**

- [ ] `/code-review` — address every finding.
- [ ] Manual audit:
  - Functions >50 lines? → refactor
  - Nesting >4 levels? → refactor
  - Duplicated code? → consolidate
  - Hardcoded values → config/constants? → extract
  - console.log/print/debug? → remove
  - TODO/FIXME/HACK/XXX? → resolve or remove
  - Dead/commented-out code? → remove
  - Unused imports/vars/functions? → remove
  - Missing error handling? → add
  - Missing Zod validation? → add
  - Missing DB indexes on new FK/query columns? → add
  - Poor naming? → fix
  - Missing type annotations? → add
  - Side effects in unexpected places? → isolate

**Phase 6: COMPARISON [GATE]**

- [ ] Code matches project patterns? (server-only imports, DAL layer, env.ts, proxy.ts CSP)
- [ ] Follows implementation plan? Deviations justified?
- [ ] Matches documented conventions?

**Phase 7: CLEANUP [GATE]**

- [ ] Remove all temp/artifact/debug/commented-out files.
- [ ] Remove files that shouldn't be in commit.
- [ ] Re-run tests: `pnpm run test`.
- [ ] **Prove**: Cleaned list, tests pass.

**Phase 8: DOCUMENTATION [GATE]**

- [ ] Docs via `@doc-updater`. Accurate, complete, useful.
- [ ] Lessons via `/learn`.
- [ ] PowerShell/Windows → `~/Projects/template/ninjaonermm.md`.

### Bias Framework

**Default: primary was wrong until proven right.**

For every file: what did they miss? Skip? Hand-wave? Assume wrong? Works happy path but breaks edge cases? "Good enough" but not "production-ready"?

Suspicion is default. Code must EARN trust.

### Fixing Rules

- CRITICAL → fix immediately
- HIGH → fix immediately
- MEDIUM → fix if quick, flag if complex
- LOW → flag only
- Fix surgically. Minimum change. Don't refactor around it.
- Verify every fix.

### Verification Checklist

- [ ] Original mandate reconstructed
- [ ] Every requirement checked: PASS/FAIL with evidence
- [ ] Every file inventoried and verified
- [ ] All sub-agents completed
- [ ] Issues documented, categorized, fixed/flagged
- [ ] `pnpm run test` passes (shown)
- [ ] `pnpm dlx tsc --noEmit` passes (shown)
- [ ] `pnpm run lint` passes (shown)
- [ ] `/security` clean (shown)
- [ ] Manual security audit clean (shown)
- [ ] `/code-review` clean (shown)
- [ ] Manual quality audit clean (shown)
- [ ] E2E validated (shown)
- [ ] TDD validated, edge cases covered
- [ ] No hardcoded secrets, debug output, TODOs, dead code
- [ ] All error paths handled, inputs validated (Zod)
- [ ] DB indexes on new FK/query columns
- [ ] Rate limiting on new public endpoints
- [ ] Follows project patterns
- [ ] Temp files cleaned
- [ ] Documentation updated (shown)
- [ ] Lessons captured
- [ ] Final test + typecheck + lint pass after all changes (shown)
- [ ] Evidence for every item

### Constraints (NEVER VIOLATE)

Same as Section 1: secrets (env vars only), root/sudo (never), Windows VM (`win11agent`), languages (Go/Rust/PS/Bash), cleanup (non-doc artifacts).
