import { describe, expect, it } from "vitest";

import {
  BULK_MODERATION_LIMIT,
  applyModerationUpdates,
  chunkModerationIds,
  getBulkModerationAvailability,
  getBulkModerationMessage,
  getEligibleModerationIds,
  type ModeratableCommentState,
} from "@/lib/admin-comment-bulk";

function makeComment(
  overrides: Partial<ModeratableCommentState> = {},
): ModeratableCommentState {
  return {
    id: "comment-1",
    visibility: "visible",
    isFlagged: false,
    ...overrides,
  };
}

describe("getBulkModerationAvailability", () => {
  it("offers hide/flag for visible unflagged comments", () => {
    const availability = getBulkModerationAvailability([makeComment()]);

    expect(availability).toEqual({
      hide: true,
      unhide: false,
      flag: true,
      unflag: false,
    });
  });

  it("offers unhide/unflag for hidden flagged comments", () => {
    const availability = getBulkModerationAvailability([
      makeComment({ visibility: "hidden", isFlagged: true }),
    ]);

    expect(availability).toEqual({
      hide: false,
      unhide: true,
      flag: false,
      unflag: true,
    });
  });

  it("ignores deleted comments for every action", () => {
    const availability = getBulkModerationAvailability([
      makeComment({ visibility: "deleted", isFlagged: true }),
    ]);

    expect(availability).toEqual({
      hide: false,
      unhide: false,
      flag: false,
      unflag: false,
    });
  });

  it("is empty with no selection", () => {
    expect(getBulkModerationAvailability([])).toEqual({
      hide: false,
      unhide: false,
      flag: false,
      unflag: false,
    });
  });
});

describe("getEligibleModerationIds", () => {
  const comments = [
    makeComment({ id: "visible", visibility: "visible" }),
    makeComment({ id: "hidden", visibility: "hidden" }),
    makeComment({ id: "deleted", visibility: "deleted" }),
    makeComment({ id: "flagged", visibility: "visible", isFlagged: true }),
  ];

  it("only returns ids the action would actually change", () => {
    expect(getEligibleModerationIds(comments, "hide")).toEqual([
      "visible",
      "flagged",
    ]);
    expect(getEligibleModerationIds(comments, "unhide")).toEqual(["hidden"]);
    expect(getEligibleModerationIds(comments, "flag")).toEqual([
      "visible",
      "hidden",
    ]);
    expect(getEligibleModerationIds(comments, "unflag")).toEqual(["flagged"]);
  });

  it("never returns deleted comments", () => {
    expect(getEligibleModerationIds(comments, "delete")).toEqual([]);
  });
});

describe("chunkModerationIds", () => {
  it("splits ids into server-sized batches", () => {
    const ids = Array.from(
      { length: BULK_MODERATION_LIMIT + 2 },
      (_, index) => `id-${index}`,
    );

    const chunks = chunkModerationIds(ids);

    expect(chunks).toHaveLength(2);
    expect(chunks[0]).toHaveLength(BULK_MODERATION_LIMIT);
    expect(chunks[1]).toEqual(["id-100", "id-101"]);
  });

  it("keeps a single short batch intact", () => {
    expect(chunkModerationIds(["a", "b"])).toEqual([["a", "b"]]);
  });
});

describe("applyModerationUpdates", () => {
  it("merges authoritative updates by comment id and leaves others intact", () => {
    const comments = [
      {
        id: "a",
        visibility: "visible" as const,
        isFlagged: false,
        moderatedAt: null,
        moderatedByUserId: null,
        content: "keep me",
      },
      {
        id: "b",
        visibility: "visible" as const,
        isFlagged: true,
        moderatedAt: "2026-01-01T00:00:00.000Z",
        moderatedByUserId: "admin-1",
        content: "unchanged",
      },
    ];

    const merged = applyModerationUpdates(comments, [
      {
        commentId: "a",
        visibility: "hidden",
        isFlagged: false,
        moderatedAt: "2026-12-12T00:00:00.000Z",
        moderatedByUserId: "admin-2",
      },
    ]);

    expect(merged[0]).toMatchObject({
      id: "a",
      visibility: "hidden",
      moderatedAt: "2026-12-12T00:00:00.000Z",
      moderatedByUserId: "admin-2",
      content: "keep me",
    });
    expect(merged[1]).toBe(comments[1]);
  });
});

describe("getBulkModerationMessage", () => {
  it("summarizes updated, unchanged and missing comments", () => {
    expect(
      getBulkModerationMessage("hide", {
        updatedCount: 3,
        unchangedCount: 1,
        missingIds: ["x"],
      }),
    ).toBe("Hid 3 comments. 1 already in that state. 1 no longer exists.");
  });

  it("handles a single comment without plural noise", () => {
    expect(
      getBulkModerationMessage("flag", {
        updatedCount: 1,
        unchangedCount: 0,
        missingIds: [],
      }),
    ).toBe("Flagged 1 comment.");
  });
});
