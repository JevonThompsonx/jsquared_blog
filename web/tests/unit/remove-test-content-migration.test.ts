import { readFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { createClient, type Client } from "@libsql/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { wishlistSeedPlaces } from "@/lib/wishlist/seed-data";

import { runMigrations } from "../../scripts/migrate-database.mjs";

const migrationsFolder = path.resolve(process.cwd(), "drizzle");
let dir: string;
let db: Client;

const place = (
  id: string,
  name: string,
  location: string,
  slug: string | null = null,
  parent: string | null = null,
) =>
  db.execute({
    sql: `INSERT INTO wishlist_places (id, name, location_name, location_lat, location_lng, detail_slug, parent_id, created_by_user_id, created_at, updated_at)
          VALUES (?, ?, ?, 0, 0, ?, ?, 'u', 1, 1)`,
    args: [id, name, location, slug, parent],
  });
const named = (
  table: "tags" | "series" | "categories",
  id: string,
  description?: string,
) =>
  db.execute({
    sql: `INSERT INTO ${table} (id, ${table === "series" ? "title" : "name"}, slug, description, created_at, updated_at) VALUES (?, ?, ?, ?, 1, 1)`,
    args: [id, id, id.replace(/^(series|category)-/, ""), description ?? null],
  });
const ids = async (table: string) =>
  (await db.execute(`SELECT id FROM ${table} ORDER BY id`)).rows.map(
    (row) => row.id,
  );
const run = (tag: string) =>
  db.batch(
    readFileSync(path.join(migrationsFolder, `${tag}.sql`), "utf8").split(
      "--> statement-breakpoint",
    ),
    "write",
  );

beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "j2-cleanup-"));
  db = createClient({ url: `file:${path.join(dir, "test.db")}` });
  await runMigrations({ client: db, migrationsFolder, log: () => {} });
  await db.execute(
    "INSERT INTO users (id, primary_email, role, created_at, updated_at) VALUES ('u', 'u@example.test', 'admin', 1, 1)",
  );
});

afterEach(async () => {
  db.close();
  await rm(dir, { recursive: true, force: true });
});

describe("0031_remove_test_content", () => {
  it("removes the test rows and keeps everything else", async () => {
    await place("parent", "Testing multi", "California", "washington-we-go");
    await place(
      "edd39d17-9d10-4ec0-b3d7-b10c2b71184b",
      "Tetsing sdfsdf",
      "Washington",
      null,
      "parent",
    );
    await place("bend", "Testing", "Bend, Deschutes County, Oregon");
    await place("keep", "Testing the waters", "Bend, Deschutes County, Oregon");
    await named("tags", "elllo");
    await named("tags", "adventure", "E2E tag description 1775628306149");
    await named("tags", "budget", "Real words");
    await named("series", "series-europe-by-rail");
    await named("series", "our-own-series");

    await run("0031_remove_test_content");

    expect(await ids("wishlist_places")).toEqual(["keep"]);
    expect(await ids("series")).toEqual(["our-own-series"]);
    const tags = await db.execute(
      "SELECT id, description FROM tags ORDER BY id",
    );
    expect(tags.rows.map((row) => [row.id, row.description])).toEqual([
      ["adventure", null],
      ["budget", "Real words"],
    ]);
  });

  it("skips rows that real content uses", async () => {
    await place("parent", "Testing multi", "California", "washington-we-go");
    await place("child", "Mount Rainier", "Washington", null, "parent");
    await named("tags", "elllo");
    await named("series", "series-europe-by-rail");
    await db.execute(
      `INSERT INTO posts (id, title, slug, content_json, status, author_id, series_id, created_at, updated_at)
       VALUES ('p', 'P', 'p', '{}', 'draft', 'u', 'series-europe-by-rail', 1, 1)`,
    );
    await db.execute(
      "INSERT INTO post_tags (post_id, tag_id) VALUES ('p', 'elllo')",
    );

    await run("0031_remove_test_content");

    expect(await ids("wishlist_places")).toEqual(["child", "parent"]);
    expect(await ids("tags")).toEqual(["elllo"]);
    expect(await ids("series")).toEqual(["series-europe-by-rail"]);
  });
});

describe("0032_remove_generated_content", () => {
  const vanLife = "Life on the road in our converted camper";
  const hiking = "Trails, peaks, and long-distance routes";
  const local =
    "Hidden gems and weekend escapes within driving distance — no passport required.";
  const solo =
    "On your own schedule, at your own pace — the freedom of traveling solo.";
  const described = async (table: string) =>
    (
      await db.execute(`SELECT id, description FROM ${table} ORDER BY id`)
    ).rows.map((row) => [row.id, row.description]);

  it("removes every seeded wishlist place and keeps renamed ones", async () => {
    for (const seed of wishlistSeedPlaces) {
      await place(seed.id, seed.name, seed.locationName);
    }
    await place("ours", "Banff road trip reset", "Banff");
    await run("0032_remove_generated_content");
    expect(await ids("wishlist_places")).toEqual(["ours"]);

    const [seed] = wishlistSeedPlaces;
    await place(seed!.id, "Banff with Jess", seed!.locationName);
    await run("0032_remove_generated_content");
    expect(await ids("wishlist_places")).toHaveLength(2);
  });

  it("removes unused taxonomy, and only clears the text of used taxonomy", async () => {
    await named("categories", "category-van-life", vanLife);
    await named("categories", "category-hiking", hiking);
    await named("categories", "category-gear", "Our own words");
    await named("tags", "local", local);
    await named("tags", "solo", solo);
    await named("tags", "adventure");
    await db.execute(
      `INSERT INTO posts (id, title, slug, content_json, status, author_id, category_id, created_at, updated_at)
       VALUES ('p', 'P', 'p', '{}', 'published', 'u', 'category-van-life', 1, 1)`,
    );
    await db.execute(
      "INSERT INTO post_tags (post_id, tag_id) VALUES ('p', 'local')",
    );

    await run("0032_remove_generated_content");

    expect(await described("categories")).toEqual([
      ["category-gear", "Our own words"],
      ["category-van-life", null],
    ]);
    expect(await described("tags")).toEqual([
      ["adventure", null],
      ["local", null],
    ]);
  });
});

describe("0033_remove_original_wishlist_seed", () => {
  it("removes the sample places under the ids production was seeded with", async () => {
    await place("wishlist-banff", "Banff road trip reset", "Banff");
    await place("wishlist-dolomites", "Dolomites hut-to-hut week", "Italy");
    await place("wishlist-torres-del-paine", "Torres del Paine trek", "Chile");
    await place("wishlist-canyonlands", "Our Canyonlands plan", "Utah");

    await run("0033_remove_original_wishlist_seed");

    expect(await ids("wishlist_places")).toEqual(["wishlist-canyonlands"]);
  });
});
