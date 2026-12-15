import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { children: unknown }) => (
    <a href={typeof href === "string" ? href : "#"} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@/components/blog/world-map-client", () => ({
  WorldMapClient: (props: {
    apiKey: string;
    posts: Array<Record<string, unknown>>;
  }) =>
    createElement(
      "div",
      {
        "data-testid": "world-map",
        "data-api-key": props.apiKey,
        "data-dates": props.posts
          .map((post) => String(post.date ?? ""))
          .join(","),
      },
      `Map markers: ${props.posts.length}`,
    ),
}));

vi.mock("@/lib/env", () => ({
  getPublicEnv: vi.fn(),
}));

vi.mock("@/server/queries/posts", () => ({
  listAllPublishedPosts: vi.fn(),
}));

vi.mock("@/server/queries/wishlist", () => ({
  listPublicWishlistPlaces: vi.fn(),
}));

import MapPage, { dynamic, metadata } from "@/app/(blog)/map/page";
import { getPublicEnv } from "@/lib/env";
import { listAllPublishedPosts } from "@/server/queries/posts";
import { listPublicWishlistPlaces } from "@/server/queries/wishlist";

const mappedPost = {
  id: "post-1",
  slug: "zion-sunrise",
  title: "Zion Sunrise",
  description: null,
  excerpt: null,
  imageUrl: null,
  category: null,
  createdAt: "2024-01-01T00:00:00.000Z",
  publishedAt: "2024-02-01T00:00:00.000Z",
  status: "published" as const,
  tags: [],
  images: [],
  source: "turso" as const,
  locationName: "Zion",
  locationLat: 37.3,
  locationLng: -113,
  locationZoom: null,
  iovanderUrl: null,
  commentCount: 0,
};

const unmappedPost = {
  ...mappedPost,
  id: "post-2",
  slug: "gear-roundup",
  title: "Gear Roundup",
  locationLat: null,
  locationLng: null,
};

const wishlistPlace = {
  id: "place-1",
  name: "Banff Gondola",
  locationName: "Banff, AB",
  locationLat: 51.17,
  locationLng: -115.57,
  locationZoom: 10,
  sortOrder: 0,
  visited: false,
  externalUrl: "https://example.com/banff",
  description: "Ride above the valley.",
  visitedYear: null,
  imageUrl: null,
  detailSlug: "banff-gondola",
  itemType: "single" as const,
  detailLevel: "full_page" as const,
  isPinned: false,
  parentId: null,
};

describe("MapPage", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("keeps the route dynamic and exposes map metadata", () => {
    expect(dynamic).toBe("force-dynamic");
    expect(metadata.title).toBe("Adventure Map");
  });

  it("renders the Stories/Wishlist toggle and a fallback when the map key is missing", async () => {
    vi.mocked(getPublicEnv).mockReturnValue({
      NEXT_PUBLIC_STADIA_MAPS_API_KEY: undefined,
    } as never);
    vi.mocked(listAllPublishedPosts).mockResolvedValue([]);

    const markup = renderToStaticMarkup(
      await MapPage({ searchParams: Promise.resolve({}) }),
    );

    expect(markup).toContain(
      "Stories will appear here as locations are added.",
    );
    expect(markup).toContain('href="/map"');
    expect(markup).toContain('href="/map?show=wishlist"');
    expect(markup).toContain('data-testid="map-mode-toggle"');
    expect(markup).toContain("Map unavailable");
    expect(markup).toContain("NEXT_PUBLIC_STADIA_MAPS_API_KEY");
    expect(markup).not.toContain('data-testid="world-map"');
  });

  it("renders stories with map fields only when the public key exists", async () => {
    vi.mocked(getPublicEnv).mockReturnValue({
      NEXT_PUBLIC_STADIA_MAPS_API_KEY: "test-map-key",
    } as never);
    vi.mocked(listAllPublishedPosts).mockResolvedValue([
      mappedPost,
      unmappedPost,
    ]);

    const markup = renderToStaticMarkup(
      await MapPage({ searchParams: Promise.resolve({}) }),
    );

    expect(markup).toContain("1 story pinned to the map.");
    expect(markup).toContain('data-testid="world-map"');
    expect(markup).toContain('data-api-key="test-map-key"');
    expect(markup).toContain("Map markers: 2");
    // Publication date, not creation date, reaches the pins.
    expect(markup).toContain(
      'data-dates="2024-02-01T00:00:00.000Z,2024-02-01T00:00:00.000Z"',
    );
    expect(markup).toContain('aria-current="page"');
    expect(listPublicWishlistPlaces).not.toHaveBeenCalled();
  });

  it("switches to wishlist destinations on the same map surface", async () => {
    vi.mocked(getPublicEnv).mockReturnValue({
      NEXT_PUBLIC_STADIA_MAPS_API_KEY: "test-map-key",
    } as never);
    vi.mocked(listPublicWishlistPlaces).mockResolvedValue([wishlistPlace]);

    const markup = renderToStaticMarkup(
      await MapPage({ searchParams: Promise.resolve({ show: "wishlist" }) }),
    );

    expect(listAllPublishedPosts).not.toHaveBeenCalled();
    expect(listPublicWishlistPlaces).toHaveBeenCalledWith();
    expect(markup).toContain("1 wishlist destination pinned to the map.");
    expect(markup).toContain('data-testid="world-map"');
    expect(markup).toContain("Map markers: 1");
    expect(markup).toContain('href="/map?show=wishlist"');
    expect(markup).toContain('aria-current="page"');
  });

  it("counts only stories with complete coordinates in the summary", async () => {
    vi.mocked(getPublicEnv).mockReturnValue({
      NEXT_PUBLIC_STADIA_MAPS_API_KEY: undefined,
    } as never);
    vi.mocked(listAllPublishedPosts).mockResolvedValue([
      {
        ...mappedPost,
        id: "post-3",
        slug: "half-mapped-story",
        title: "Half Mapped Story",
        locationLng: null,
      },
    ]);

    const markup = renderToStaticMarkup(
      await MapPage({ searchParams: Promise.resolve({}) }),
    );

    expect(markup).toContain(
      "Stories will appear here as locations are added.",
    );
    expect(markup).toContain("Map unavailable");
  });

  it("renders the map page shell when loading posts fails", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    try {
      vi.mocked(getPublicEnv).mockReturnValue({
        NEXT_PUBLIC_STADIA_MAPS_API_KEY: "test-map-key",
      } as never);
      vi.mocked(listAllPublishedPosts).mockRejectedValue(
        new Error("database unavailable"),
      );

      const markup = renderToStaticMarkup(
        await MapPage({ searchParams: Promise.resolve({}) }),
      );

      expect(markup).toContain("Adventure Map");
      expect(markup).toContain("Story locations are temporarily unavailable.");
      expect(markup).toContain("Map unavailable");
      expect(markup).not.toContain('data-testid="world-map"');
    } finally {
      consoleError.mockRestore();
    }
  });
});
