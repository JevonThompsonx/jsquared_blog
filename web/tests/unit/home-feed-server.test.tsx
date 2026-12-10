import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { BlogPost } from "@/types/blog";

vi.mock("@/components/blog/feed-controls", () => ({
  FeedAutoLoadMore: ({
    hasMore,
    nextLimit,
  }: {
    hasMore: boolean;
    nextLimit: number;
  }) =>
    createElement("div", {
      "data-testid": "feed-sentinel",
      "data-has-more": String(hasMore),
      "data-next-limit": String(nextLimit),
    }),
  FeedPullToRefresh: () => createElement("div", { "data-testid": "pull" }),
}));

vi.mock("@/components/blog/home-post-card", () => ({
  HomePostCard: ({ post }: { post: BlogPost }) =>
    createElement("article", { "data-testid": "post-card" }, post.title),
}));

import { HomeFeed } from "@/components/blog/home-feed";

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
    status: "published",
    tags: [],
    images: [],
    source: "turso",
    locationName: null,
    locationLat: null,
    locationLng: null,
    locationZoom: null,
    iovanderUrl: null,
    commentCount: 0,
  };
}

describe("HomeFeed (server)", () => {
  it("groups posts by season on the server", () => {
    const markup = renderToStaticMarkup(
      <HomeFeed
        hasMore={false}
        nextLimit={20}
        posts={[
          makePost({
            id: "winter",
            title: "Winter Trail",
            createdAt: "2026-01-15T12:00:00.000Z",
          }),
          makePost({
            id: "summer",
            title: "Summer Trail",
            createdAt: "2026-07-15T12:00:00.000Z",
          }),
        ]}
      />,
    );

    expect(markup.match(/data-testid="post-card"/g)).toHaveLength(2);
    expect(markup).toContain("Winter Trail");
    expect(markup).toContain("Summer Trail");
    // One group section per season, plus the outer feed section.
    expect(markup.match(/<section/g)).toHaveLength(3);
  });

  it("applies season display-name overrides", () => {
    const markup = renderToStaticMarkup(
      <HomeFeed
        hasMore={false}
        nextLimit={20}
        posts={[
          makePost({
            id: "winter",
            createdAt: "2026-01-15T12:00:00.000Z",
          }),
        ]}
        seasonOverrides={{ "2026-1": "The Colorado Trip" }}
      />,
    );

    expect(markup).toContain("The Colorado Trip");
  });

  it("passes pagination state to the client sentinel and shows the end state", () => {
    const markup = renderToStaticMarkup(
      <HomeFeed hasMore nextLimit={40} posts={[makePost()]} />,
    );

    expect(markup).toContain('data-has-more="true"');
    expect(markup).toContain('data-next-limit="40"');
    expect(markup).not.toContain("You&#x27;ve reached the end");
  });

  it("renders the end-of-feed message when there is no more", () => {
    const markup = renderToStaticMarkup(
      <HomeFeed hasMore={false} nextLimit={20} posts={[makePost()]} />,
    );

    expect(markup).toContain("reached the end of the adventures");
  });

  it("renders an empty state when there are no posts", () => {
    const markup = renderToStaticMarkup(
      <HomeFeed hasMore={false} nextLimit={20} posts={[]} />,
    );

    expect(markup).toContain("No stories yet");
  });
});
