/**
 * Fill an empty, migrated SQLite file with fixtures for the Playwright suite.
 *
 *   export TURSO_DATABASE_URL=file:/tmp/e2e.db
 *   pnpm run db:migrate:node && pnpm run seed:e2e && pnpm run test:e2e
 *
 * It refuses any database that already has users, so fixture rows cannot reach
 * production the way the old development seeds did.
 */
import { createClient } from "@libsql/client";

const url = process.env.TURSO_DATABASE_URL ?? "";
if (!url.startsWith("file:")) {
  throw new Error("seed:e2e needs a file: TURSO_DATABASE_URL.");
}

const db = createClient({ url });
const existing = await db.execute("SELECT COUNT(*) AS n FROM users");
if (Number(existing.rows[0].n) > 0) {
  throw new Error("Refusing to seed: this database already has users.");
}

const now = Date.parse("2026-06-01T12:00:00Z");
const paragraph = (text, marks) => ({
  type: "paragraph",
  content: [{ type: "text", text, ...(marks ? { marks } : {}) }],
});
const heading = (text) => ({
  type: "heading",
  attrs: { level: 2 },
  content: [{ type: "text", text }],
});
const body = JSON.stringify({
  type: "doc",
  content: [
    paragraph("We reached the lake just before sunset."),
    heading("The drive"),
    paragraph("Read the park notes first.", [
      { type: "link", attrs: { href: "https://example.com/park" } },
    ]),
    {
      type: "videoEmbed",
      attrs: { provider: "youtube", videoId: "dQw4w9WgXcQ" },
    },
    heading("The night"),
    paragraph("It was cold and perfectly quiet."),
  ],
});

const insert = (table, row) => ({
  sql: `INSERT INTO ${table} (${Object.keys(row).join(", ")}) VALUES (${Object.keys(
    row,
  )
    .map(() => "?")
    .join(", ")})`,
  args: Object.values(row),
});
const stamps = { created_at: now, updated_at: now };

const users = ["author", "reader"].flatMap((id) => [
  insert("users", {
    id: `e2e-${id}`,
    primary_email: `${id}@example.test`,
    role: id === "author" ? "admin" : "reader",
    name: id,
    ...stamps,
  }),
  insert("profiles", {
    user_id: `e2e-${id}`,
    display_name: id === "author" ? "Trail Author" : "Quiet Reader",
    ...stamps,
  }),
]);
const categories = ["Travel", "Biking"].map((name) =>
  insert("categories", {
    id: `cat-${name}`,
    name,
    slug: name.toLowerCase(),
    ...stamps,
  }),
);
const tags = ["Lakes", "Luxury"].map((name) =>
  insert("tags", {
    id: `tag-${name}`,
    name,
    slug: name.toLowerCase(),
    ...stamps,
  }),
);
const series = ["Lake Loop", "Empty Series"].map((title) =>
  insert("series", {
    id: `series-${title}`,
    title,
    slug: title.toLowerCase().replace(" ", "-"),
    ...stamps,
  }),
);
const posts = [
  ["lake-weekend", "Lake Weekend", "Monterey, California"],
  ["second-lake", "Second Lake", null],
].flatMap(([slug, title, location], index) => [
  insert("posts", {
    id: slug,
    title,
    slug,
    content_json: body,
    content_plain_text: "We reached the lake just before sunset.",
    excerpt: "A quiet weekend beside the water.",
    status: "published",
    published_at: now + index,
    author_id: "e2e-author",
    category_id: "cat-Travel",
    series_id: "series-Lake Loop",
    series_order: index + 1,
    location_name: location,
    location_lat: location ? 36.6 : null,
    location_lng: location ? -121.89 : null,
    song_title: "Holocene",
    song_artist: "Bon Iver",
    song_url: "https://open.spotify.com/track/4bHsxqR3GMjc5K5kKkXmBl",
    ...stamps,
  }),
  insert("post_tags", { post_id: slug, tag_id: "tag-Lakes" }),
  insert("post_links", {
    id: `link-${slug}`,
    post_id: slug,
    label: "Park website",
    url: "https://example.com/park",
    created_at: now,
  }),
]);
const wishlist = insert("wishlist_places", {
  id: "banff",
  name: "Banff",
  location_name: "Banff, Alberta",
  description: "Someday, in the snow.",
  location_lat: 51.18,
  location_lng: -115.57,
  is_public: 1,
  detail_slug: "banff",
  created_by_user_id: "e2e-author",
  ...stamps,
});

await db.batch(
  [...users, ...categories, ...tags, ...series, ...posts, wishlist],
  "write",
);
console.log("Seeded the E2E fixture database.");
