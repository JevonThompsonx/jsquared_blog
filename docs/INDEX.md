# Documentation Index

One line per document in `docs/`. Start here when you need to know what exists and where the answer lives.

**Work queue:** [`../TODO.md`](../TODO.md) is the single source of truth for what to work on. The planning documents below are history or detail unless TODO.md links them.

- [`AGENT-LOOP-PROMPT.md`](./AGENT-LOOP-PROMPT.md) — Ready-to-paste prompt for a continuous agent loop that drains `TODO.md`.
- [`ARCHITECTURE.md`](./ARCHITECTURE.md) — System architecture, WorkOS AuthKit reader/admin flow, data model, API routes, deployment layout.
- [`AUDIT-TODO.md`](./AUDIT-TODO.md) — 2026-12-11 audit remediation state machine (historical; owner items merged into `TODO.md`).
- [`ADVENTURELOG-INTEGRATION.md`](./ADVENTURELOG-INTEGRATION.md) — ADR for the self-hosted AdventureLog travel planner: deployment, identity, API-only integration, publishing allowlist, wishlist sync contract, IndexedDB offline reading (Phase 7 deployed in release `20261214T204313`), the in-blog planner (`/admin/travel/[collectionId]`, deployed in `20261214T233837`; the public `/travel` index was removed), and the admin cleanup / public site trim continuation (deployed in `20261215T033939`).
- [`CODING.md`](./CODING.md) — Codemap: file patterns, conventions, component organization.
- [`IMPROVEMENTS.md`](./IMPROVEMENTS.md) — Historical feature / tech-debt backlog (M, S, P, F, R, D, O sections); triaged into `TODO.md` on 2026-12-15.
- [`KNOWLEDGE_BASE.md`](./KNOWLEDGE_BASE.md) — Living reference of project gotchas (SQLite, Drizzle, Turso, React 19, Next.js). Append, update in place, never delete.
- [`MODERNIZATION-AUDIT.md`](./MODERNIZATION-AUDIT.md) — Security / efficiency / speed / QoL audit. **Snapshot dated 2026-08-24** — version figures and finding status are historical, re-verify against `web/package.json`.
- [`RESPONSIVE-DESIGN-PLAN.md`](./responsive-design-plan.md) — Responsive layout gaps and phase plan (mirrored as R1–R7 in `IMPROVEMENTS.md`).
- [`REVIEW-PLAN.md`](./REVIEW-PLAN.md) — Historical Phase 1.1 bug-bash tracking (complete).
- [`ROADMAP.md`](./ROADMAP.md) — Historical 10-branch feature plan; all branches + patches merged.
- [`SETUP.md`](./SETUP.md) — Environment setup, database config, running tests, integrations. Its Vercel section is legacy/rollback only.
- [`STYLEGUIDE.md`](./STYLEGUIDE.md) — Design tokens, component patterns, and conventions.
- [`VERCEL-CLI-REFERENCE.md`](./VERCEL-CLI-REFERENCE.md) — Legacy Vercel CLI reference. Vercel is suspended (`DEPLOYMENT_DISABLED`); production is the templetonbak origin.
- [`CHANGELOG.md`](./CHANGELOG.md) — Version history and completed-work log (Keep a Changelog format).

## Subdirectories

- [`branches/`](./branches/) — One file per roadmap branch with detailed checklists (all 10 merged).
- [`decisions/`](./decisions/) — Dated decision notes. `2026-12-14-adventurelog-integrations.md` assesses the worth of AdventureLog integrations (Immich, Strava, Endurain, Wanderer, SMTP, media, maps).
- [`reviews/`](./reviews/) — Audit records. `2026-11-23-blog-improvement-plan.md` is the plan/acceptance record; `2026-11-23-blog-audit-findings.md` is the evidence-backed findings register; `2026-11-23-verification.md` records the final gates and NOT VERIFIED items for the security, access, privacy, SEO, performance, and UX pass; `2026-11-24-listmonk-verification.md` records the self-hosted newsletter deployment and double opt-in proof; `2026-11-24-local-origin-migration.md` records the Node/SQLite/local-media cutover, evidence, incident, and review follow-up; `2026-11-24-local-auth-migration.md` records the Better Auth replacement; `2026-11-24-workos-migration.md` records the AuthKit implementation and initial cutover; `2026-11-25-workos-magic-auth-access.md` records Magic Auth enablement, admin identity repair, signup-loop fix, reviews, and final smoke evidence; `2026-11-26-production-hardening-deploy.md` records the schema repair, deploy gates, live release, and final verification; `2026-12-14-adventurelog-loop-log.md` is the AdventureLog integration loop ledger (phases 1–7, in-blog planner, admin cleanup and public site trim continuation); `2026-12-15-e2e-loop-log.md` is the e2e verification loop ledger (local SQLite/test env, full suite baseline and stale-spec fixes, trim spec checks, authenticated admin setup, T4.10 editor spec, admin and planner spot checks, hosted AuthKit smoke, production deploy, final gates).
- [`runbooks/comment-notifications-smoke.md`](./runbooks/comment-notifications-smoke.md) — Manual smoke test for Resend comment notifications.
- [`runbooks/local-origin.md`](./runbooks/local-origin.md) — Local Node origin on templetonbak: topology, deploy, cron timers, data migration, backups, rollback, and known limitations.
- [`runbooks/workos-auth.md`](./runbooks/workos-auth.md) — WorkOS AuthKit keyless reader/admin auth: verified dashboard values, env, identity mapping, cutover, smoke, scripts, and rollback.
- [`runbooks/public-auth.md`](./runbooks/public-auth.md) — Superseded pointer to the WorkOS AuthKit runbook.
- [`runbooks/listmonk.md`](./runbooks/listmonk.md) — Self-hosted Listmonk operations: SMTP, double opt-in, backups, token rotation, rollback.
- [`runbooks/adventurelog.md`](./runbooks/adventurelog.md) — AdventureLog operations on templetonbak: topology, identity, API keys, manual wishlist sync, blog PWA offline reading, backup/restore, upgrades, MCP, tunnel.

## Internal / local-only documents

These paths are referenced by other docs but are listed in `.gitignore` (`docs/DISASTER-RECOVERY.md`, `docs/AGENTS.md`). They are **not committed**, so a fresh clone will not contain them and links to them will resolve only on a machine that has created them.

| Path                        | Purpose                                                  |
| --------------------------- | -------------------------------------------------------- |
| `docs/DISASTER-RECOVERY.md` | Post-deletion recovery via Turso point-in-time branching |
| `docs/AGENTS.md`            | Internal (non-GitHub) agent instructions                 |

---

Related entry points: [`../README.md`](../README.md) (project overview) and [`../AGENTS.md`](../AGENTS.md) (agent operating instructions).
