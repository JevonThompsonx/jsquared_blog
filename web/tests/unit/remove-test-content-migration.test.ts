import { readFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { createClient, type Client } from "@libsql/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { runMigrations } from "../../scripts/migrate-database.mjs";

const migrationsFolder = path.resolve(process.cwd(), "drizzle");
const cleanup = readFileSync(
  path.join(migrationsFolder, "0031_remove_test_content.sql"),
  "utf8",
).split("--> statement-breakpoint");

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
const named = (table: "tags" | "series", id: string, description?: string) =>
  db.execute({
    sql: `INSERT INTO ${table} (id, ${table === "tags" ? "name" : "title"}, slug, description, created_at, updated_at) VALUES (?, ?, ?, ?, 1, 1)`,
    args: [id, id, id.replace("series-", ""), description ?? null],
  });
const ids = async (table: string) =>
  (await db.execute(`SELECT id FROM ${table} ORDER BY id`)).rows.map(
    (row) => row.id,
  );
const runCleanup = () => db.batch(cleanup, "write");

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

    await runCleanup();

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

    await runCleanup();

    expect(await ids("wishlist_places")).toEqual(["child", "parent"]);
    expect(await ids("tags")).toEqual(["elllo"]);
    expect(await ids("series")).toEqual(["series-europe-by-rail"]);
  });
});
