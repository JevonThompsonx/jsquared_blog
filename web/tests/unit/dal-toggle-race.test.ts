import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const {
  mockReturning,
  mockOnConflictDoNothing,
  mockValues,
  mockInsert,
  mockDeleteWhere,
  mockDelete,
} = vi.hoisted(() => {
  const mockReturning = vi.fn();
  const mockOnConflictDoNothing = vi.fn(() => ({ returning: mockReturning }));
  const mockValues = vi.fn(() => ({
    onConflictDoNothing: mockOnConflictDoNothing,
  }));
  const mockInsert = vi.fn(() => ({ values: mockValues }));
  const mockDeleteWhere = vi.fn();
  const mockDelete = vi.fn(() => ({ where: mockDeleteWhere }));

  return {
    mockReturning,
    mockOnConflictDoNothing,
    mockValues,
    mockInsert,
    mockDeleteWhere,
    mockDelete,
  };
});

vi.mock("@/lib/db", () => ({
  getDb: () => ({ insert: mockInsert, delete: mockDelete }),
}));

import { togglePostBookmark } from "@/server/dal/bookmarks";
import { toggleCommentLikeRecord } from "@/server/dal/comments";

describe("toggle race safety", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("bookmark: inserts atomically when absent", async () => {
    mockReturning.mockResolvedValueOnce([{ postId: "post-1" }]);

    await expect(togglePostBookmark("post-1", "user-1")).resolves.toEqual({
      bookmarked: true,
    });

    expect(mockOnConflictDoNothing).toHaveBeenCalledTimes(1);
    expect(mockDelete).not.toHaveBeenCalled();
  });

  it("bookmark: deletes when the insert hits the primary-key conflict", async () => {
    mockReturning.mockResolvedValueOnce([]);

    await expect(togglePostBookmark("post-1", "user-1")).resolves.toEqual({
      bookmarked: false,
    });

    expect(mockDelete).toHaveBeenCalledTimes(1);
  });

  it("bookmark: concurrent toggles resolve without a duplicate-key throw", async () => {
    mockReturning
      .mockResolvedValueOnce([{ postId: "post-1" }])
      .mockResolvedValueOnce([]);

    const results = await Promise.all([
      togglePostBookmark("post-1", "user-1"),
      togglePostBookmark("post-1", "user-1"),
    ]);

    expect(results).toEqual([{ bookmarked: true }, { bookmarked: false }]);
  });

  it("comment like: uses the same conflict-safe insert", async () => {
    mockReturning.mockResolvedValueOnce([]);

    await expect(
      toggleCommentLikeRecord("comment-1", "user-1"),
    ).resolves.toEqual({ liked: false });

    expect(mockOnConflictDoNothing).toHaveBeenCalledTimes(1);
    expect(mockDelete).toHaveBeenCalledTimes(1);
  });

  it("comment like: returns liked when the insert succeeds", async () => {
    mockReturning.mockResolvedValueOnce([{ commentId: "comment-1" }]);

    await expect(
      toggleCommentLikeRecord("comment-1", "user-1"),
    ).resolves.toEqual({ liked: true });

    expect(mockDelete).not.toHaveBeenCalled();
  });
});
