import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  redirect: vi.fn((href: string) => {
    throw new Error(`NEXT_REDIRECT:${href}`);
  }),
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

vi.mock("@/app/admin/actions", () => ({
  updateAdminPostAction: vi.fn(),
}));

vi.mock("@/components/admin/post-editor-form", () => ({
  PostEditorForm: vi.fn(() => <div data-testid="post-editor-form" />),
}));

vi.mock("@/components/admin/admin-comments-panel", () => ({
  AdminCommentsPanel: vi.fn(({ postId }: { postId: string }) => (
    <div data-testid="admin-comments-panel" data-post-id={postId} />
  )),
}));

vi.mock("@/lib/auth/session", () => ({
  requireAdminSession: vi.fn(),
}));

vi.mock("@/server/dal/admin-posts", () => ({
  getAdminEditablePostById: vi.fn(),
  listAllAdminTags: vi.fn(async () => []),
}));

vi.mock("@/server/dal/series", () => ({
  listAllSeries: vi.fn(async () => []),
}));

vi.mock("@/server/queries/admin-dashboard", () => ({
  getAdminDashboardMetadata: vi.fn(async () => ({ categories: [] })),
}));

import AdminEditPostPage from "@/app/admin/posts/[postId]/edit/page";
import { AdminCommentsPanel } from "@/components/admin/admin-comments-panel";
import { PostEditorForm } from "@/components/admin/post-editor-form";
import { requireAdminSession } from "@/lib/auth/session";
import { getAdminEditablePostById } from "@/server/dal/admin-posts";

const POST = {
  id: "post-123",
  slug: "admin-fixture",
  title: "Admin fixture",
  status: "draft",
  excerpt: "Fixture excerpt",
  category: "Travel",
  categoryId: "cat-1",
  imageUrl: null,
  createdAt: new Date("2026-04-01T00:00:00.000Z"),
  updatedAt: new Date("2026-04-01T00:00:00.000Z"),
  publishedAt: null,
  scheduledPublishTime: null,
  viewCount: 0,
  layoutType: "standard",
  contentJson: '{"type":"doc","content":[]}',
  contentFormat: "tiptap-json",
  contentHtml: null,
  contentPlainText: null,
  featuredImageAlt: null,
  seriesId: null,
  seriesTitle: null,
  seriesOrder: null,
  locationName: null,
  locationLat: null,
  locationLng: null,
  locationZoom: null,
  iovanderUrl: null,
  songTitle: null,
  songArtist: null,
  songUrl: null,
  tags: [],
  galleryImages: [],
};

function renderPage(
  postId = "post-123",
  searchParams: { saved?: string; cloned?: string } = {},
) {
  return AdminEditPostPage({
    params: Promise.resolve({ postId }),
    searchParams: Promise.resolve(searchParams),
  });
}

describe("admin post edit page", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("redirects non-admin sessions to the dashboard", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(null);

    await expect(renderPage()).rejects.toThrow("NEXT_REDIRECT:/admin");
  });

  it("returns not found for an unknown post", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue({
      user: { id: "admin-1", role: "admin" },
    } as never);
    vi.mocked(getAdminEditablePostById).mockResolvedValue(null);

    await expect(renderPage("missing")).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("renders the editor for a real post", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue({
      user: { id: "admin-1", role: "admin" },
    } as never);
    vi.mocked(getAdminEditablePostById).mockResolvedValue(POST as never);

    const markup = renderToStaticMarkup(await renderPage());

    expect(markup).toContain("Edit post");
    expect(markup).toContain("post-editor-form");
    expect(markup).toContain('data-testid="admin-comments-panel"');
    expect(markup).toContain('data-post-id="post-123"');
    expect(AdminCommentsPanel).toHaveBeenCalledWith(
      expect.objectContaining({ postId: "post-123" }),
      undefined,
    );
    expect(PostEditorForm).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: "edit",
        post: expect.objectContaining({ id: "post-123" }),
        returnTo: "/admin",
      }),
      undefined,
    );
  });

  it("shows the saved banner after a save round-trip", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue({
      user: { id: "admin-1", role: "admin" },
    } as never);
    vi.mocked(getAdminEditablePostById).mockResolvedValue(POST as never);

    const markup = renderToStaticMarkup(
      await renderPage("post-123", { saved: "1" }),
    );

    expect(markup).toContain("Post saved successfully.");
  });
});
