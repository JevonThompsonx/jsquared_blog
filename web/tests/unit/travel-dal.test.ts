import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

type TravelModule = typeof import("@/server/dal/travel");

let tempDir: string;
let client: ReturnType<typeof createClient>;
let travel: TravelModule;

beforeAll(async () => {
  tempDir = await mkdtemp(path.join(os.tmpdir(), "j2-travel-dal-"));
  const dbUrl = `file:${path.join(tempDir, "travel.db")}`;
  vi.stubEnv("TURSO_DATABASE_URL", dbUrl);
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("NEXT_PHASE", "test");
  vi.stubEnv("RATE_LIMIT_DRIVER", "memory");
  vi.doMock("@/lib/env-loader", () => ({ loadEnvironmentFiles: () => {} }));
  vi.resetModules();

  client = createClient({ url: dbUrl });
  await migrate(drizzle(client), { migrationsFolder: "drizzle" });
  travel = await import("@/server/dal/travel");
});

beforeEach(async () => {
  for (const table of [
    "post_travel_links",
    "travel_published_trips",
    "posts",
    "users",
  ]) {
    await client.execute(`delete from ${table}`);
  }

  const now = Date.now();
  await client.execute({
    sql: "insert into users (id, primary_email, name, email_verified, role, created_at, updated_at) values ('admin-1', 'admin@example.com', 'Admin', 1, 'admin', ?, ?)",
    args: [now, now],
  });
  await client.execute({
    sql: "insert into posts (id, title, slug, content_json, status, author_id, created_at, updated_at) values ('post-1', 'Big Sur', 'big-sur', '{}', 'published', 'admin-1', ?, ?)",
    args: [now, now],
  });
});

afterAll(async () => {
  client.close();
  vi.unstubAllEnvs();
  vi.resetModules();
  await rm(tempDir, { recursive: true, force: true });
});

describe("travel publishing DAL", () => {
  it("publishes, updates in place, and unpublishes a trip", async () => {
    await travel.publishTrip({
      collectionId: "collection-1",
      slug: "big-sur-12345678",
      publishedByUserId: "admin-1",
      showNotes: true,
    });

    const first = await travel.getPublishedTripByCollectionId("collection-1");
    expect(first).toMatchObject({
      collectionId: "collection-1",
      slug: "big-sur-12345678",
      showCosts: false,
      showReservations: false,
      showNotes: true,
    });
    expect(
      await travel.getPublishedTripBySlug("big-sur-12345678"),
    ).toMatchObject({ collectionId: "collection-1" });

    await travel.publishTrip({
      collectionId: "collection-1",
      slug: "big-sur-renamed",
      publishedByUserId: "admin-1",
      showCosts: true,
    });

    const rows = await travel.listPublishedTrips();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      slug: "big-sur-renamed",
      showCosts: true,
      showNotes: true,
    });

    await travel.unpublishTrip("collection-1");
    expect(await travel.listPublishedTrips()).toEqual([]);
  });
});

describe("post travel links DAL", () => {
  it("adds idempotently and removes a link", async () => {
    await travel.addTravelLinkForPost({
      postId: "post-1",
      targetType: "trip",
      targetId: "collection-1",
      label: "Big Sur trip",
    });
    await travel.addTravelLinkForPost({
      postId: "post-1",
      targetType: "trip",
      targetId: "collection-1",
      label: "duplicate",
    });

    const links = await travel.listTravelLinksForPost("post-1");
    expect(links).toHaveLength(1);
    expect(links[0]).toMatchObject({
      targetType: "trip",
      targetId: "collection-1",
      label: "Big Sur trip",
    });

    const withPosts = await travel.listTravelLinksWithPosts();
    expect(withPosts).toHaveLength(1);
    expect(withPosts[0]).toMatchObject({
      targetId: "collection-1",
      postTitle: "Big Sur",
      postSlug: "big-sur",
    });

    await travel.removeTravelLinkForPost({
      postId: "post-1",
      targetType: "trip",
      targetId: "collection-1",
    });
    expect(await travel.listTravelLinksForPost("post-1")).toEqual([]);
    expect(await travel.listTravelLinksWithPosts()).toEqual([]);
  });
});
