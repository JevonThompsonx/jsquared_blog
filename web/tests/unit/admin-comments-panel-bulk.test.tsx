// @vitest-environment jsdom

import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AdminCommentDTO } from "@/components/admin/admin-comments-panel";

vi.mock("next/link", () => ({
  default: ({ children, href }: { children: ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

import { AdminCommentsPanel } from "@/components/admin/admin-comments-panel";

function makeComment(
  overrides: Partial<AdminCommentDTO> = {},
): AdminCommentDTO {
  return {
    id: "comment-1",
    postId: "post-1",
    authorId: "author-1",
    authorDisplayName: "Alice",
    authorAvatarUrl: null,
    content: "A comment body",
    parentId: null,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    likeCount: 0,
    userHasLiked: false,
    canDelete: true,
    visibility: "visible",
    isFlagged: false,
    moderatedAt: null,
    moderatedByUserId: null,
    canLike: true,
    ...overrides,
  };
}

describe("AdminCommentsPanel bulk moderation (T8.3)", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  async function flush() {
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });
  }

  function byLabel(label: string): HTMLElement | null {
    return container.querySelector(`[aria-label="${label}"]`);
  }

  it("sends one bulk request for the selected eligible comments", async () => {
    const visible = makeComment({
      id: "comment-1",
      authorDisplayName: "Alice",
    });
    const hidden = makeComment({
      id: "comment-2",
      authorDisplayName: "Bob",
      visibility: "hidden",
      isFlagged: true,
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ comments: [visible, hidden] }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          action: "hide",
          updatedCount: 1,
          unchangedCount: 0,
          missingIds: [],
          comments: [
            {
              commentId: "comment-1",
              postId: "post-1",
              visibility: "hidden",
              isFlagged: false,
              moderatedAt: "2026-12-12T00:00:00.000Z",
              moderatedByUserId: "admin-1",
              changed: true,
            },
          ],
        }),
      });
    vi.stubGlobal("fetch", fetchMock);

    await act(async () => {
      root.render(<AdminCommentsPanel postId="post-1" />);
    });
    await flush();

    expect(byLabel("Select comment by Alice")).not.toBeNull();

    await act(async () => {
      byLabel("Select comment by Alice")?.click();
      byLabel("Select comment by Bob")?.click();
    });
    await flush();

    expect(container.textContent).toContain("2 selected");

    await act(async () => {
      byLabel("Hide selected comments")?.click();
    });
    await flush();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [url, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(url).toBe("/api/admin/comments/moderate");
    expect(JSON.parse(String(init.body))).toEqual({
      commentIds: ["comment-1"],
      action: "hide",
    });
    expect(container.textContent).toContain("Hid 1 comment.");
    expect(container.textContent).toContain("Hidden");
  });
});
