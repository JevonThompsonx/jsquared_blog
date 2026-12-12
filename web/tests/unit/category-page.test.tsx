import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const notFoundError = new Error("NEXT_NOT_FOUND");
const redirectError = new Error("NEXT_REDIRECT");

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw notFoundError;
  }),
  permanentRedirect: vi.fn(() => {
    throw redirectError;
  }),
}));

vi.mock("@/components/layout/site-header", () => ({
  SiteHeader: () =>
    createElement("div", { "data-testid": "site-header" }, "Header shell"),
}));

vi.mock("@/components/blog/filtered-feed", () => ({
  FilteredFeed: ({
    apiParams,
    emptyTitle,
    initialPosts,
  }: {
    apiParams: Record<string, string>;
    emptyTitle: string;
    initialPosts: Array<{ id: string }>;
  }) =>
    createElement(
      "div",
      { "data-testid": "filtered-feed", "data-category": apiParams.category },
      `${emptyTitle} | Feed posts: ${initialPosts.length}`,
    ),
}));

vi.mock("@/server/dal/categories", () => ({
  getCategoryNameBySlug: vi.fn(),
}));

vi.mock("@/server/dal/posts", () => ({
  countPublishedPostsByCategory: vi.fn(),
}));

vi.mock("@/server/queries/posts", () => ({
  listPublishedPostsByCategory: vi.fn(),
}));

import CategoryPage, {
  dynamic,
  generateMetadata,
} from "@/app/(blog)/category/[category]/page";
import { getCategoryNameBySlug } from "@/server/dal/categories";
import { countPublishedPostsByCategory } from "@/server/dal/posts";
import { listPublishedPostsByCategory } from "@/server/queries/posts";
import { notFound, permanentRedirect } from "next/navigation";

const categoryPost = {
  id: "post-1",
  slug: "van-camping-101",
  title: "Van Camping 101",
  description: null,
  excerpt: null,
  imageUrl: null,
  category: "Van Life",
  categorySlug: "van-life",
  createdAt: "2024-01-01T00:00:00.000Z",
  status: "published" as const,
  tags: [],
  images: [],
  source: "turso" as const,
  locationName: null,
  locationLat: null,
  locationLng: null,
  locationZoom: null,
  iovanderUrl: null,
  commentCount: 0,
};

describe("CategoryPage", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("keeps the route dynamic and builds encoded category metadata", async () => {
    vi.mocked(getCategoryNameBySlug).mockResolvedValue("Van Life");

    const metadata = await generateMetadata({
      params: Promise.resolve({ category: "van-life" }),
    });

    expect(dynamic).toBe("force-dynamic");
    expect(getCategoryNameBySlug).toHaveBeenCalledWith("van-life");
    expect(metadata.title).toBe("Van Life");
    expect(metadata.alternates?.canonical).toBe(
      "https://jsquaredadventures.com/category/van-life",
    );
    expect(metadata.alternates?.types?.["application/rss+xml"]).toBe(
      "https://jsquaredadventures.com/category/van-life/feed.xml",
    );
  });

  it("renders the category shell with the filtered feed contract", async () => {
    vi.mocked(getCategoryNameBySlug).mockResolvedValue("Van Life");
    vi.mocked(listPublishedPostsByCategory).mockResolvedValue([categoryPost]);
    vi.mocked(countPublishedPostsByCategory).mockResolvedValue(1);

    const markup = renderToStaticMarkup(
      await CategoryPage({ params: Promise.resolve({ category: "van-life" }) }),
    );

    expect(getCategoryNameBySlug).toHaveBeenCalledWith("van-life");
    expect(listPublishedPostsByCategory).toHaveBeenCalledWith(
      "van-life",
      20,
      0,
    );
    expect(countPublishedPostsByCategory).toHaveBeenCalledWith("van-life");
    expect(markup).toContain('data-testid="site-header"');
    expect(markup).toContain("Van Life");
    expect(markup).toContain("1 adventure");
    expect(markup).toContain('href="/"');
    expect(markup).toContain('data-testid="filtered-feed"');
    expect(markup).toContain('data-category="van-life"');
    expect(markup).toContain("Feed posts: 1");
  });

  it("falls back to the slug for the title when the category is not in the database", async () => {
    vi.mocked(getCategoryNameBySlug).mockResolvedValue(null);

    const metadata = await generateMetadata({
      params: Promise.resolve({ category: "unknown-slug" }),
    });

    expect(metadata.title).toBe("unknown-slug");
  });

  it("404s an unknown category slug instead of rendering an empty feed", async () => {
    vi.mocked(getCategoryNameBySlug).mockResolvedValue(null);

    await expect(
      CategoryPage({ params: Promise.resolve({ category: "unknown-slug" }) }),
    ).rejects.toThrow(notFoundError);

    expect(notFound).toHaveBeenCalled();
    expect(listPublishedPostsByCategory).not.toHaveBeenCalled();
    expect(countPublishedPostsByCategory).not.toHaveBeenCalled();
  });

  it("redirects name and case variants to the canonical slug", async () => {
    vi.mocked(getCategoryNameBySlug).mockImplementation(async (slug) =>
      slug === "van-life" ? "Van Life" : null,
    );

    await expect(
      CategoryPage({ params: Promise.resolve({ category: "Van%20Life" }) }),
    ).rejects.toThrow(redirectError);

    expect(permanentRedirect).toHaveBeenCalledWith("/category/van-life");
    expect(listPublishedPostsByCategory).not.toHaveBeenCalled();
  });

  it("fails closed on malformed category params before querying posts", async () => {
    await expect(
      CategoryPage({ params: Promise.resolve({ category: "%E0%A4%A" }) }),
    ).rejects.toThrow(notFoundError);

    expect(notFound).toHaveBeenCalled();
    expect(getCategoryNameBySlug).not.toHaveBeenCalled();
    expect(listPublishedPostsByCategory).not.toHaveBeenCalled();
    expect(countPublishedPostsByCategory).not.toHaveBeenCalled();
  });

  it("fails closed on percent-encoded whitespace-only category params", async () => {
    const metadata = await generateMetadata({
      params: Promise.resolve({ category: "%20%20" }),
    });

    await expect(
      CategoryPage({ params: Promise.resolve({ category: "%20%20" }) }),
    ).rejects.toThrow(notFoundError);

    expect(metadata).toEqual({});
    expect(notFound).toHaveBeenCalled();
    expect(getCategoryNameBySlug).not.toHaveBeenCalled();
    expect(listPublishedPostsByCategory).not.toHaveBeenCalled();
    expect(countPublishedPostsByCategory).not.toHaveBeenCalled();
  });
});
