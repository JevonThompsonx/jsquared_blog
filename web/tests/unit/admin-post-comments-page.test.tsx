import { afterEach, describe, expect, it, vi } from "vitest";

const notFoundError = new Error("NEXT_NOT_FOUND");
const redirectError = new Error("NEXT_REDIRECT");

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw notFoundError;
  }),
  redirect: vi.fn(() => {
    throw redirectError;
  }),
}));

vi.mock("@/lib/auth/session", () => ({
  requireAdminSession: vi.fn(),
}));

import AdminPostCommentsPage from "@/app/admin/posts/[postId]/comments/page";
import { requireAdminSession } from "@/lib/auth/session";
import { notFound, redirect } from "next/navigation";

describe("AdminPostCommentsPage redirect", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("fails closed on whitespace-only post ids", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue({
      user: { id: "admin-1", role: "admin" },
    } as never);

    await expect(
      AdminPostCommentsPage({ params: Promise.resolve({ postId: "   " }) }),
    ).rejects.toThrow(notFoundError);

    expect(notFound).toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it("redirects a valid post id to the post detail comments section", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue({
      user: { id: "admin-1", role: "admin" },
    } as never);

    await expect(
      AdminPostCommentsPage({
        params: Promise.resolve({ postId: "  post-123  " }),
      }),
    ).rejects.toThrow(redirectError);

    expect(redirect).toHaveBeenCalledWith(
      "/admin/posts/post-123/edit#comments",
    );
  });

  it("redirects unauthenticated visitors to the admin gate", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(null);

    await expect(
      AdminPostCommentsPage({
        params: Promise.resolve({ postId: "post-123" }),
      }),
    ).rejects.toThrow(redirectError);

    expect(redirect).toHaveBeenCalledWith("/admin");
  });
});
