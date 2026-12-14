import "server-only";

import { createHash } from "node:crypto";

import { eq, inArray, or, sql } from "drizzle-orm";

import {
  accountDeletionAudit,
  authAccounts,
  betterAuthAccounts,
  betterAuthSessions,
  commentLikes,
  comments,
  postBookmarks,
  postRevisions,
  posts,
  profiles,
  seasons,
  users,
} from "@/drizzle/schema";
import { getDb } from "@/lib/db";

export type AccountExport = {
  exportedAt: string;
  account: {
    id: string;
    email: string;
    name: string;
    role: string;
    emailVerified: boolean;
    createdAt: Date;
    updatedAt: Date;
  };
  profile: {
    displayName: string;
    avatarUrl: string | null;
    bio: string | null;
    themePreference: string | null;
    createdAt: Date;
    updatedAt: Date;
  } | null;
  signInMethods: Array<{
    provider: string;
    providerUserId: string;
    providerEmail: string | null;
    createdAt: Date;
  }>;
  comments: Array<{
    id: string;
    postId: string;
    postSlug: string | null;
    postTitle: string | null;
    content: string;
    parentId: string | null;
    visibility: string;
    createdAt: Date;
    updatedAt: Date;
  }>;
  commentLikes: Array<{ commentId: string }>;
  bookmarks: Array<{
    postId: string;
    postSlug: string | null;
    postTitle: string | null;
    createdAt: Date;
  }>;
  authoredPosts: Array<{
    id: string;
    slug: string;
    title: string;
    status: string;
    createdAt: Date;
    publishedAt: Date | null;
  }>;
};

export type AccountDeletionResult = {
  commentsDeleted: number;
  commentLikesDeleted: number;
  bookmarksDeleted: number;
  authAccountsDeleted: number;
  profileDeleted: boolean;
};

export type AccountDeletionBlockedReason = "admin" | "owned_content";

export class AccountDeletionBlockedError extends Error {
  constructor(readonly reason: AccountDeletionBlockedReason) {
    super(
      reason === "admin"
        ? "Admin accounts cannot be deleted from account settings"
        : "The account still owns posts, revisions or seasons",
    );
    this.name = "AccountDeletionBlockedError";
  }
}

function hashIdentifier(value: string): string {
  return createHash("sha256").update(value.trim().toLowerCase()).digest("hex");
}

/** Everything this site stores about one reader, with no credentials or tokens. */
export async function getAccountExport(
  userId: string,
): Promise<AccountExport | null> {
  const db = getDb();

  const userRows = await db
    .select({
      id: users.id,
      email: users.primaryEmail,
      name: users.name,
      role: users.role,
      emailVerified: users.emailVerified,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  const account = userRows[0];
  if (!account) return null;

  const profileRows = await db
    .select({
      displayName: profiles.displayName,
      avatarUrl: profiles.avatarUrl,
      bio: profiles.bio,
      themePreference: profiles.themePreference,
      createdAt: profiles.createdAt,
      updatedAt: profiles.updatedAt,
    })
    .from(profiles)
    .where(eq(profiles.userId, userId))
    .limit(1);

  const signInMethods = await db
    .select({
      provider: authAccounts.provider,
      providerUserId: authAccounts.providerUserId,
      providerEmail: authAccounts.providerEmail,
      createdAt: authAccounts.createdAt,
    })
    .from(authAccounts)
    .where(eq(authAccounts.userId, userId));

  const commentRows = await db
    .select({
      id: comments.id,
      postId: comments.postId,
      postSlug: posts.slug,
      postTitle: posts.title,
      content: comments.content,
      parentId: comments.parentId,
      visibility: comments.visibility,
      createdAt: comments.createdAt,
      updatedAt: comments.updatedAt,
    })
    .from(comments)
    .leftJoin(posts, eq(posts.id, comments.postId))
    .where(eq(comments.authorId, userId))
    .orderBy(comments.createdAt);

  const likeRows = await db
    .select({ commentId: commentLikes.commentId })
    .from(commentLikes)
    .where(eq(commentLikes.userId, userId));

  const bookmarkRows = await db
    .select({
      postId: postBookmarks.postId,
      postSlug: posts.slug,
      postTitle: posts.title,
      createdAt: postBookmarks.createdAt,
    })
    .from(postBookmarks)
    .leftJoin(posts, eq(posts.id, postBookmarks.postId))
    .where(eq(postBookmarks.userId, userId))
    .orderBy(postBookmarks.createdAt);

  const authoredPostRows = await db
    .select({
      id: posts.id,
      slug: posts.slug,
      title: posts.title,
      status: posts.status,
      createdAt: posts.createdAt,
      publishedAt: posts.publishedAt,
    })
    .from(posts)
    .where(eq(posts.authorId, userId))
    .orderBy(posts.createdAt);

  return {
    exportedAt: new Date().toISOString(),
    account,
    profile: profileRows[0] ?? null,
    signInMethods,
    comments: commentRows,
    commentLikes: likeRows,
    bookmarks: bookmarkRows,
    authoredPosts: authoredPostRows,
  };
}

/**
 * Deletes a reader account and everything that belongs to it, then writes a
 * pseudonymous audit row. Admin accounts and accounts that still own editorial
 * content are refused: deleting those would orphan published work.
 *
 * Replies written by other readers are re-parented to the nearest surviving
 * ancestor so threads stay reachable. Runs in one transaction.
 */
export async function deleteAccountData(input: {
  userId: string;
  email: string;
}): Promise<AccountDeletionResult> {
  const { userId, email } = input;
  const db = getDb();

  return db.transaction(async (tx) => {
    const userRows = await tx
      .select({ role: users.role })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    const userRow = userRows[0];
    if (!userRow) {
      return {
        commentsDeleted: 0,
        commentLikesDeleted: 0,
        bookmarksDeleted: 0,
        authAccountsDeleted: 0,
        profileDeleted: false,
      };
    }

    if (userRow.role === "admin") {
      throw new AccountDeletionBlockedError("admin");
    }

    const postCount = await tx
      .select({ count: sql<number>`count(*)` })
      .from(posts)
      .where(eq(posts.authorId, userId));
    const revisionCount = await tx
      .select({ count: sql<number>`count(*)` })
      .from(postRevisions)
      .where(eq(postRevisions.savedByUserId, userId));
    const seasonCount = await tx
      .select({ count: sql<number>`count(*)` })
      .from(seasons)
      .where(eq(seasons.createdByUserId, userId));

    const ownedContent =
      Number(postCount[0]?.count ?? 0) +
      Number(revisionCount[0]?.count ?? 0) +
      Number(seasonCount[0]?.count ?? 0);
    if (ownedContent > 0) {
      throw new AccountDeletionBlockedError("owned_content");
    }

    const ownedComments = await tx
      .select({ id: comments.id, parentId: comments.parentId })
      .from(comments)
      .where(eq(comments.authorId, userId));
    const deletedCommentIds = new Set(ownedComments.map((row) => row.id));
    const parentOf = new Map(
      ownedComments.map((row) => [row.id, row.parentId] as const),
    );

    const survivingAncestor = (startId: string | null): string | null => {
      let current = startId;
      const seen = new Set<string>();
      while (current && deletedCommentIds.has(current)) {
        if (seen.has(current)) return null;
        seen.add(current);
        current = parentOf.get(current) ?? null;
      }
      return current;
    };

    if (deletedCommentIds.size > 0) {
      const childRows = await tx
        .select({ id: comments.id, parentId: comments.parentId })
        .from(comments)
        .where(inArray(comments.parentId, [...deletedCommentIds]));

      for (const child of childRows) {
        if (deletedCommentIds.has(child.id)) continue;
        const nextParent = survivingAncestor(child.parentId);
        if (nextParent !== child.parentId) {
          await tx
            .update(comments)
            .set({ parentId: nextParent })
            .where(eq(comments.id, child.id));
        }
      }
    }

    const likePredicate =
      deletedCommentIds.size > 0
        ? or(
            eq(commentLikes.userId, userId),
            inArray(commentLikes.commentId, [...deletedCommentIds]),
          )
        : eq(commentLikes.userId, userId);
    const likeRows = await tx
      .select({
        commentId: commentLikes.commentId,
        userId: commentLikes.userId,
      })
      .from(commentLikes)
      .where(likePredicate);
    if (likeRows.length > 0) {
      await tx.delete(commentLikes).where(likePredicate);
    }

    if (deletedCommentIds.size > 0) {
      await tx
        .delete(comments)
        .where(inArray(comments.id, [...deletedCommentIds]));
    }

    const bookmarkRows = await tx
      .select({ postId: postBookmarks.postId })
      .from(postBookmarks)
      .where(eq(postBookmarks.userId, userId));
    if (bookmarkRows.length > 0) {
      await tx.delete(postBookmarks).where(eq(postBookmarks.userId, userId));
    }

    const profileRows = await tx
      .delete(profiles)
      .where(eq(profiles.userId, userId))
      .returning({ userId: profiles.userId });

    const authRows = await tx
      .select({ id: authAccounts.id })
      .from(authAccounts)
      .where(eq(authAccounts.userId, userId));
    if (authRows.length > 0) {
      await tx.delete(authAccounts).where(eq(authAccounts.userId, userId));
    }

    // Legacy Better Auth rows, kept for the rollback cycle.
    await tx
      .delete(betterAuthSessions)
      .where(eq(betterAuthSessions.userId, userId));
    await tx
      .delete(betterAuthAccounts)
      .where(eq(betterAuthAccounts.userId, userId));

    await tx.delete(users).where(eq(users.id, userId));

    const result: AccountDeletionResult = {
      commentsDeleted: deletedCommentIds.size,
      commentLikesDeleted: likeRows.length,
      bookmarksDeleted: bookmarkRows.length,
      authAccountsDeleted: authRows.length,
      profileDeleted: profileRows.length > 0,
    };

    await tx.insert(accountDeletionAudit).values({
      id: crypto.randomUUID(),
      userIdHash: hashIdentifier(userId),
      emailHash: hashIdentifier(email),
      deletedAt: new Date(),
      commentsDeleted: result.commentsDeleted,
      commentLikesDeleted: result.commentLikesDeleted,
      bookmarksDeleted: result.bookmarksDeleted,
      authAccountsDeleted: result.authAccountsDeleted,
      profileDeleted: result.profileDeleted,
    });

    return result;
  });
}
