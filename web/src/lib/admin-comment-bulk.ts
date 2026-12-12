import type {
  CommentModerationAction,
  CommentVisibility,
} from "@/server/forms/comments";

/** Mirrors the server-side cap in `moderateCommentsSchema` (`commentIds` max 100). */
export const BULK_MODERATION_LIMIT = 100;

export type ModeratableCommentState = {
  id: string;
  visibility: CommentVisibility;
  isFlagged: boolean;
};

export type CommentModerationUpdate = {
  commentId: string;
  visibility: CommentVisibility;
  isFlagged: boolean;
  moderatedAt: string | null;
  moderatedByUserId: string | null;
};

export type BulkModerationAvailability = Record<
  "hide" | "unhide" | "flag" | "unflag",
  boolean
>;

export type BulkModerationResultSummary = {
  updatedCount: number;
  unchangedCount: number;
  missingIds: readonly string[];
};

const ACTION_LABELS: Record<CommentModerationAction, { past: string }> = {
  hide: { past: "Hid" },
  unhide: { past: "Unhid" },
  delete: { past: "Deleted" },
  flag: { past: "Flagged" },
  unflag: { past: "Unflagged" },
};

/**
 * A comment is eligible only when the action would actually change it:
 * deleted comments are frozen, and each action only targets its own state.
 */
export function isEligibleForModeration(
  comment: ModeratableCommentState,
  action: CommentModerationAction,
): boolean {
  if (comment.visibility === "deleted") {
    return false;
  }

  switch (action) {
    case "hide":
      return comment.visibility === "visible";
    case "unhide":
      return comment.visibility === "hidden";
    case "flag":
      return !comment.isFlagged;
    case "unflag":
      return comment.isFlagged;
    case "delete":
      return false;
  }
}

export function getBulkModerationAvailability(
  comments: readonly ModeratableCommentState[],
): BulkModerationAvailability {
  return {
    hide: comments.some((comment) => isEligibleForModeration(comment, "hide")),
    unhide: comments.some((comment) =>
      isEligibleForModeration(comment, "unhide"),
    ),
    flag: comments.some((comment) => isEligibleForModeration(comment, "flag")),
    unflag: comments.some((comment) =>
      isEligibleForModeration(comment, "unflag"),
    ),
  };
}

export function getEligibleModerationIds(
  comments: readonly ModeratableCommentState[],
  action: CommentModerationAction,
): string[] {
  return comments
    .filter((comment) => isEligibleForModeration(comment, action))
    .map((comment) => comment.id);
}

/** The moderate endpoint accepts at most `BULK_MODERATION_LIMIT` ids per request. */
export function chunkModerationIds(
  ids: readonly string[],
  size: number = BULK_MODERATION_LIMIT,
): string[][] {
  const chunks: string[][] = [];

  for (let index = 0; index < ids.length; index += size) {
    chunks.push(ids.slice(index, index + size));
  }

  return chunks;
}

/** Merge the server's authoritative state into the optimistic list, keeping other fields. */
export function applyModerationUpdates<
  T extends ModeratableCommentState & {
    moderatedAt: string | null;
    moderatedByUserId: string | null;
  },
>(comments: readonly T[], updates: readonly CommentModerationUpdate[]): T[] {
  const byId = new Map(updates.map((update) => [update.commentId, update]));

  return comments.map((comment) => {
    const update = byId.get(comment.id);

    if (!update) {
      return comment;
    }

    return {
      ...comment,
      visibility: update.visibility,
      isFlagged: update.isFlagged,
      moderatedAt: update.moderatedAt,
      moderatedByUserId: update.moderatedByUserId,
    };
  });
}

export function getBulkModerationMessage(
  action: CommentModerationAction,
  result: BulkModerationResultSummary,
): string {
  const noun = result.updatedCount === 1 ? "comment" : "comments";
  const parts = [
    `${ACTION_LABELS[action].past} ${result.updatedCount} ${noun}.`,
  ];

  if (result.unchangedCount > 0) {
    parts.push(`${result.unchangedCount} already in that state.`);
  }

  if (result.missingIds.length > 0) {
    parts.push(
      `${result.missingIds.length} no longer ${result.missingIds.length === 1 ? "exists" : "exist"}.`,
    );
  }

  return parts.join(" ");
}
