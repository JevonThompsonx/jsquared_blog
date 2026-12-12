import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/image", () => ({
  default: ({ alt, src }: { alt: string; src: string }) =>
    createElement("img", { alt, src }),
}));

import { HomeFeed } from "@/components/blog/home-feed";
import { HomePostCard } from "@/components/blog/home-post-card";
import type { BlogPost } from "@/types/blog";

const post: BlogPost = {
  id: "post-1",
  slug: "zion-sunrise",
  title: "Zion Sunrise",
  description: "A sunrise over the canyon.",
  excerpt: "A sunrise over the canyon.",
  imageUrl: null,
  category: "National Parks",
  categorySlug: "national-parks",
  createdAt: "2026-06-01T00:00:00.000Z",
  status: "published",
  tags: [],
  images: [],
  source: "turso",
  locationName: "Zion",
  locationLat: 37.3,
  locationLng: -113,
  locationZoom: null,
  iovanderUrl: null,
  commentCount: 0,
  readingTimeMinutes: 4,
};

describe("HomeFeed server rendering (T6.6)", () => {
  it("renders the server-provided initial posts into the HTML", () => {
    const markup = renderToStaticMarkup(
      createElement(HomeFeed, { initialPosts: [post] }),
    );

    expect(markup).toContain("Zion Sunrise");
    expect(markup).toContain('href="/posts/zion-sunrise"');
  });

  it("keeps the post-card overlay link in the keyboard tab order", () => {
    const markup = renderToStaticMarkup(createElement(HomePostCard, { post }));

    expect(markup).toContain('aria-label="Read post: Zion Sunrise"');
    expect(markup).not.toContain('tabindex="-1"');
  });
});
