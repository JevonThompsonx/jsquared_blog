# Decision memo: bookmark collections (F9 / T8.7)

Status: awaiting owner decision
Date: 2026-12-12
Author: remediation loop (drafted for the owner; not accepted)

## What exists today

Bookmarks are a flat per-user list (`bookmarks` in `web/src/drizzle/schema.ts`) with a
toggle button and a `/bookmarks` page. The owner's bookmark count is personal, so there is no
pagination problem yet, but nothing groups them.

## Why this needs an owner decision

It is a data-model and UX choice with migration cost. A full collections table plus move/
delete UI is the largest version; a nullable label column is a fraction of the work and can
be upgraded later. The owner should pick the smallest version that matches how they actually
use bookmarks.

## Options

- **A. Do nothing.** Fine while the count is small.
- **B. One optional label per bookmark.** Add `collection` (text, nullable) to `bookmarks`,
  a datalist of existing labels on the bookmarks page, and filter chips. No new table, no
  move UI, trivial migration.
- **C. `bookmark_collections` table + CRUD.** Create/rename/delete collections, assign a
  bookmark to one, move between them. Needs a migration, DAL, API/actions, and UI.
- **D. Smart collections.** Saved filters (tag, category, search) instead of manual folders.
  No new data model; only UI.

## What the owner must decide

1. Proceed at all, and with B, C or D?
2. Are collections private only, or shareable/public?
3. Can a bookmark belong to several collections (needs a join table) or exactly one?
4. Does the public wishlist/reader surface ever see them? (Recommend: no, bookmarks are private.)

## Recommendation

B now: a nullable label plus filter chips gives most of the organizational value with a tiny
migration and no new table. Move to C only if multiple collections per bookmark or drag/drop
ordering becomes a real need.
