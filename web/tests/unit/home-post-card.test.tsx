import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { HomePostCard } from "@/components/blog/home-post-card";
import type { BlogPost } from "@/types/blog";

function makePost(overrides: Partial<BlogPost> = {}): BlogPost {
  return {
    id: overrides.id ?? "post-1",
    slug: overrides.slug ?? "post-1",
    title: overrides.title ?? "Post One",
    description: null,
    excerpt: null,
    imageUrl: null,
    category: null,
    createdAt: overrides.createdAt ?? "2026-01-15T12:00:00.000Z",
    publishedAt: overrides.publishedAt ?? null,
    status: "published",
    tags: [],
    images: [],
    source: "turso",
    locationName: null,
    locationLat: null,
    locationLng: null,
    locationZoom: null,
    commentCount: 0,
  };
}

describe("HomePostCard", () => {
  it("shows the publication date, not the creation date", () => {
    const markup = renderToStaticMarkup(
      <HomePostCard
        post={makePost({
          createdAt: "2026-01-15T12:00:00.000Z",
          publishedAt: "2026-07-15T12:00:00.000Z",
        })}
      />,
    );

    expect(markup).toContain("Summer 2026");
    expect(markup).not.toContain("Winter 2026");
  });

  it.each(["hover", "split-horizontal", "split-vertical"] as const)(
    "renders a local fallback for a %s post without a photo",
    (layoutType) => {
      const markup = renderToStaticMarkup(
        <HomePostCard post={makePost({ imageUrl: null, layoutType })} />,
      );

      expect(markup).toContain("card-image-fallback");
      expect(markup).not.toContain("<img");
      expect(markup).not.toContain("placehold.co");
    },
  );

  it("links an uncategorised post to the explore page, not a dead archive", () => {
    const markup = renderToStaticMarkup(
      <HomePostCard post={makePost({ category: null, categorySlug: null })} />,
    );

    expect(markup).toContain('href="/explore"');
    expect(markup).not.toContain("/category/general");
  });
});
