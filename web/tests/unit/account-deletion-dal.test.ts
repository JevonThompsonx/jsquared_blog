import { createHash } from "node:crypto";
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

type AccountModule = typeof import("@/server/dal/account");

let tempDir: string;
let client: ReturnType<typeof createClient>;
let deleteAccountData: AccountModule["deleteAccountData"];
let getAccountExport: AccountModule["getAccountExport"];
let AccountDeletionBlockedError: AccountModule["AccountDeletionBlockedError"];

async function insertUser(input: {
  id: string;
  email: string;
  role?: "reader" | "author" | "admin";
}) {
  const now = Date.now();
  await client.execute({
    sql: "insert into users (id, primary_email, name, email_verified, role, created_at, updated_at) values (?, ?, '', 1, ?, ?, ?)",
    args: [input.id, input.email, input.role ?? "reader", now, now],
  });
  await client.execute({
    sql: "insert into profiles (user_id, display_name, created_at, updated_at) values (?, ?, ?, ?)",
    args: [input.id, input.id, now, now],
  });
}

async function insertPost(id: string, authorId: string, slug = id) {
  const now = Date.now();
  await client.execute({
    sql: "insert into posts (id, title, slug, content_json, status, author_id, created_at, updated_at) values (?, ?, ?, '{}', 'published', ?, ?, ?)",
    args: [id, `Post ${id}`, slug, authorId, now, now],
  });
}

async function insertComment(input: {
  id: string;
  postId: string;
  authorId: string;
  parentId?: string | null;
}) {
  const now = Date.now();
  await client.execute({
    sql: "insert into comments (id, post_id, author_id, content, parent_id, visibility, is_flagged, created_at, updated_at) values (?, ?, ?, ?, ?, 'visible', 0, ?, ?)",
    args: [
      input.id,
      input.postId,
      input.authorId,
      `comment ${input.id}`,
      input.parentId ?? null,
      now,
      now,
    ],
  });
}

async function count(table: string): Promise<number> {
  const result = await client.execute(`select count(*) as n from ${table}`);
  return Number(result.rows[0]?.n ?? 0);
}

beforeAll(async () => {
  tempDir = await mkdtemp(path.join(os.tmpdir(), "j2-account-dal-"));
  const dbUrl = `file:${path.join(tempDir, "account.db")}`;
  vi.stubEnv("TURSO_DATABASE_URL", dbUrl);
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("NEXT_PHASE", "test");
  vi.stubEnv("RATE_LIMIT_DRIVER", "memory");
  vi.doMock("@/lib/env-loader", () => ({ loadEnvironmentFiles: () => {} }));
  vi.resetModules();

  client = createClient({ url: dbUrl });
  await migrate(drizzle(client), { migrationsFolder: "drizzle" });
  ({ deleteAccountData, getAccountExport, AccountDeletionBlockedError } =
    await import("@/server/dal/account"));
});

beforeEach(async () => {
  for (const table of [
    "account_deletion_audit",
    "comment_likes",
    "comments",
    "post_bookmarks",
    "post_revisions",
    "seasons",
    "posts",
    "auth_accounts",
    "profiles",
    "users",
    "session",
    "account",
    "verification",
  ]) {
    await client.execute(`delete from ${table}`);
  }
});

afterAll(async () => {
  client.close();
  vi.unstubAllEnvs();
  vi.resetModules();
  await rm(tempDir, { recursive: true, force: true });
});

describe("deleteAccountData", () => {
  it("removes the reader's data, re-parents replies, and writes a hashed audit row", async () => {
    await insertUser({
      id: "author-1",
      email: "author@example.com",
      role: "author",
    });
    await insertUser({ id: "reader-1", email: "Reader@Example.com" });
    await insertUser({ id: "reader-2", email: "other@example.com" });
    await insertPost("post-1", "author-1");

    await client.execute({
      sql: "insert into auth_accounts (id, user_id, provider, provider_user_id, provider_email, created_at) values ('workos-account-user_x', 'reader-1', 'workos', 'user_x', 'reader@example.com', ?)",
      args: [Date.now()],
    });
    await client.execute({
      sql: "insert into post_bookmarks (post_id, user_id, created_at) values ('post-1', 'reader-1', ?)",
      args: [Date.now()],
    });

    await insertComment({ id: "c1", postId: "post-1", authorId: "reader-1" });
    await insertComment({
      id: "c2",
      postId: "post-1",
      authorId: "reader-2",
      parentId: "c1",
    });
    await insertComment({
      id: "c3",
      postId: "post-1",
      authorId: "reader-1",
      parentId: "c2",
    });
    await insertComment({
      id: "c4",
      postId: "post-1",
      authorId: "reader-2",
      parentId: "c3",
    });
    await insertComment({ id: "c5", postId: "post-1", authorId: "reader-2" });

    for (const [commentId, userId] of [
      ["c2", "reader-1"],
      ["c1", "reader-2"],
      ["c5", "reader-2"],
    ] as const) {
      await client.execute({
        sql: "insert into comment_likes (comment_id, user_id) values (?, ?)",
        args: [commentId, userId],
      });
    }

    const result = await deleteAccountData({
      userId: "reader-1",
      email: "Reader@Example.com",
    });

    expect(result).toEqual({
      commentsDeleted: 2,
      commentLikesDeleted: 2,
      bookmarksDeleted: 1,
      authAccountsDeleted: 1,
      profileDeleted: true,
    });

    expect(await count("users")).toBe(2);
    expect(await count("profiles")).toBe(2);
    expect(await count("auth_accounts")).toBe(0);
    expect(await count("post_bookmarks")).toBe(0);

    const remaining = await client.execute(
      "select id, parent_id from comments order by id",
    );
    expect(
      remaining.rows.map((row) => [String(row.id), row.parent_id]),
    ).toEqual([
      ["c2", null],
      ["c4", "c2"],
      ["c5", null],
    ]);

    const likes = await client.execute(
      "select comment_id, user_id from comment_likes order by comment_id",
    );
    expect(
      likes.rows.map((row) => [String(row.comment_id), String(row.user_id)]),
    ).toEqual([["c5", "reader-2"]]);

    const audit = await client.execute("select * from account_deletion_audit");
    expect(audit.rows).toHaveLength(1);
    const row = audit.rows[0]!;
    expect(row.user_id_hash).toBe(
      createHash("sha256").update("reader-1").digest("hex"),
    );
    expect(row.email_hash).toBe(
      createHash("sha256").update("reader@example.com").digest("hex"),
    );
    expect(Number(row.comments_deleted)).toBe(2);
    expect(Number(row.comment_likes_deleted)).toBe(2);
    expect(Number(row.bookmarks_deleted)).toBe(1);
    expect(Number(row.auth_accounts_deleted)).toBe(1);
    // The audit row must not keep the identity in clear text.
    expect(JSON.stringify(audit.rows)).not.toContain("reader@example.com");
    expect(JSON.stringify(audit.rows)).not.toContain("reader-1");
  });

  it("refuses to delete an admin account and leaves data intact", async () => {
    await insertUser({
      id: "admin-1",
      email: "admin@example.com",
      role: "admin",
    });

    await expect(
      deleteAccountData({ userId: "admin-1", email: "admin@example.com" }),
    ).rejects.toBeInstanceOf(AccountDeletionBlockedError);

    expect(await count("users")).toBe(1);
    expect(await count("account_deletion_audit")).toBe(0);
  });

  it("refuses to delete an account that still owns posts", async () => {
    await insertUser({
      id: "author-1",
      email: "author@example.com",
      role: "author",
    });
    await insertPost("post-1", "author-1");

    await expect(
      deleteAccountData({ userId: "author-1", email: "author@example.com" }),
    ).rejects.toMatchObject({ reason: "owned_content" });

    expect(await count("users")).toBe(1);
    expect(await count("posts")).toBe(1);
    expect(await count("account_deletion_audit")).toBe(0);
  });

  it("is a no-op for an account that is already gone", async () => {
    const result = await deleteAccountData({
      userId: "missing",
      email: "missing@example.com",
    });

    expect(result).toEqual({
      commentsDeleted: 0,
      commentLikesDeleted: 0,
      bookmarksDeleted: 0,
      authAccountsDeleted: 0,
      profileDeleted: false,
    });
    expect(await count("account_deletion_audit")).toBe(0);
  });
});

describe("getAccountExport", () => {
  it("returns the reader's stored data without credentials or tokens", async () => {
    await insertUser({
      id: "author-1",
      email: "author@example.com",
      role: "author",
    });
    await insertUser({ id: "reader-1", email: "reader@example.com" });
    await insertPost("post-1", "author-1", "first-story");
    await client.execute({
      sql: "insert into auth_accounts (id, user_id, provider, provider_user_id, provider_email, created_at) values ('workos-account-user_x', 'reader-1', 'workos', 'user_x', 'reader@example.com', ?)",
      args: [Date.now()],
    });
    await insertComment({ id: "c1", postId: "post-1", authorId: "reader-1" });
    await client.execute({
      sql: "insert into comment_likes (comment_id, user_id) values ('c1', 'reader-1')",
    });
    await client.execute({
      sql: "insert into post_bookmarks (post_id, user_id, created_at) values ('post-1', 'reader-1', ?)",
      args: [Date.now()],
    });

    const exported = await getAccountExport("reader-1");

    expect(exported?.account).toMatchObject({
      id: "reader-1",
      email: "reader@example.com",
      role: "reader",
    });
    expect(exported?.profile?.displayName).toBe("reader-1");
    expect(exported?.signInMethods).toEqual([
      expect.objectContaining({
        provider: "workos",
        providerEmail: "reader@example.com",
      }),
    ]);
    expect(exported?.comments).toEqual([
      expect.objectContaining({
        id: "c1",
        postId: "post-1",
        postSlug: "first-story",
      }),
    ]);
    expect(exported?.bookmarks).toEqual([
      expect.objectContaining({ postId: "post-1", postSlug: "first-story" }),
    ]);
    expect(exported?.commentLikes).toEqual([{ commentId: "c1" }]);

    const serialized = JSON.stringify(exported);
    for (const secret of [
      "password",
      "access_token",
      "refresh_token",
      "id_token",
      "token",
    ]) {
      expect(serialized).not.toContain(secret);
    }
  });

  it("returns null for an unknown user", async () => {
    await expect(getAccountExport("missing")).resolves.toBeNull();
  });
});
