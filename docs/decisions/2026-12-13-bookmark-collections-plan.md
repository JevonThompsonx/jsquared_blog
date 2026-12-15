# Plan: bookmark collections - data model and UI (T8.7)

Status: approved 2026-12-15 (owner answered all five questions)
Date: 2026-12-13
Author: remediation loop (drafted for the owner; not accepted)

## Owner decisions (2026-12-15)

1. Option B for v1.
2. One label per bookmark.
3. Label policy as proposed: 40-character cap, case-insensitive grouping, most-recent casing shown.
4. Labeling only on `/bookmarks`; the post-page toggle stays one-click and unlabeled.
5. Server-side filtering in the bookmarks API is fine.

The owner decided on 2026-12-13 to proceed and asked for a data-model and UI plan
before implementation. The 2026-12-12 memo (`2026-12-12-bookmark-collections.md`)
recommended option B, one optional label per bookmark; this plan follows it and can
be upgraded to option C later without data loss.

## Recommended v1 scope: option B (one optional label)

Why B now: bookmarks are a flat private list (`post_bookmarks`, PK
`(post_id, user_id)`, index on `user_id`, `created_at`). One nullable column plus
chips gives the organizing value with a tiny migration and no new table. Moving to
a real collections table later is a pure backfill from the labels.

## Data model

Existing table `post_bookmarks`:

```text
post_id text not null  (FK posts.id)
user_id text not null  (FK users.id)
created_at integer not null
primary key (post_id, user_id)
```

Proposed migration (drizzle-kit generated from `web/src/drizzle/schema.ts`):

```sql
ALTER TABLE post_bookmarks ADD COLUMN collection text;
CREATE INDEX post_bookmarks_user_collection_idx ON post_bookmarks (user_id, collection);
```

- `collection` is nullable; `null` means "Unfiled".
- Stored trimmed with internal whitespace collapsed, max 40 characters, case preserved.
- Grouping is case-insensitive (`lower(collection)`), so "Japan" and "japan" are one chip;
  the chip shows the most recently used casing.
- Private only. No sharing, no public surface: the wishlist is public, bookmarks are not.

## DAL (`web/src/server/dal/bookmarks.ts`)

- `BookmarkedPost` gains `collection: string | null`.
- `listBookmarkedPosts(userId, options?: { collection?: string })` - exact
  case-insensitive filter when a label is given; still only published posts.
- `listBookmarkCollections(userId): Array<{ name: string; count: number }>` - group by
  normalized label, ordered by count then name; unfiled counted separately.
- `updateBookmarkCollection(postId, userId, collection: string | null): boolean` -
  updates the row only when it exists and belongs to the user; returns whether it matched.
- `clearBookmarkCollection(userId, name)` - sets matching rows back to `null` (a label is
  never deleted with its bookmarks).
- `togglePostBookmark` unchanged: toggling off removes the row, toggling on inserts unfiled.

## API

- `GET /api/bookmarks?collection=<label>` - adds `collection` per post and
  `collections: [{ name, count }]` to the response; validates the label parameter.
- `PATCH /api/posts/[postId]/bookmark` - the existing route already owns GET/POST for one
  post; add PATCH with `{ collection: string | null }`, Zod-validated, Origin/CSRF-checked,
  rate-limited and auth required (same guards as the other methods).
- No bulk rename/delete endpoint in v1; renaming a label is a per-bookmark edit.

## UI

- `/bookmarks` is a client page. Add a chip row above the list: "All", each collection
  with its count, "Unfiled". Chips are buttons with `aria-pressed`.
- Each card gets a small label control: shows the current label (or "Add label"), opens an
  inline text input with a `datalist` of existing labels, Save and Clear. Optimistic update,
  rollback and an error message on failure.
- The bookmark toggle on post pages stays one-click and unlabeled in v1; labeling happens
  on `/bookmarks`.
- Empty filtered state: "No bookmarks in <label>".
- Accessibility: real `<label>` for the input, error in a live region, 44x44 minimum touch
  targets (the T7.8 rule), no drag-only interaction.

## Tests

- DAL against migrated SQLite: filter by label (case-insensitive), chip counts,
  trim/cap on save, clear label, another user's row untouched, re-bookmark is unfiled.
- Route: 401 unauthenticated, 400 invalid label, 403 cross-site, 429 rate limit, 404 unknown
  post, 200 update.
- Page/component: chips render with counts, selecting a chip requests the filtered URL,
  inline edit saves and updates the list, failure restores the previous label.

## Rollout

1. Migration, then schema, DAL, route, UI in that order.
2. Backward compatible: existing rows read as unfiled.
3. Docs: the privacy page already lists bookmarks as stored data; no new processor or
   cookie is involved.

## What the owner must approve

1. Option B for v1 (recommended) or go straight to C (a `bookmark_collections` table with
   rename/delete and ordering)?
2. Exactly one label per bookmark (B) or several (needs a join table, C)?
3. Label cap 40 characters, case-insensitive grouping, most-recent casing shown - OK?
4. Is labeling only on `/bookmarks` acceptable for v1, or should the post-page bookmark
   button offer a label at bookmark time?
5. Server-side filtering in the bookmarks API is fine even though the page is client
   rendered - OK?

After approval this becomes an implementation item; nothing has been implemented yet.
