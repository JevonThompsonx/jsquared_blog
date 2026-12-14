import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/server/dal/travel", () => ({
  listTravelLinksForPost: vi.fn(),
}));

vi.mock("@/lib/adventurelog/client", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/adventurelog/client")>();
  return {
    ...actual,
    getCollectionSummary: vi.fn(),
  };
});

import { PostTravelLinks } from "@/components/blog/post-travel-links";
import {
  getCollectionSummary,
  AdventureLogUnavailableError,
} from "@/lib/adventurelog/client";
import { listTravelLinksForPost } from "@/server/dal/travel";

describe("PostTravelLinks", () => {
  it("renders the linked trip name and dates", async () => {
    vi.mocked(listTravelLinksForPost).mockResolvedValue([
      {
        id: "link-1",
        postId: "post-1",
        targetType: "trip",
        targetId: "collection-1",
        label: null,
        createdAt: new Date(),
      },
    ]);
    vi.mocked(getCollectionSummary).mockResolvedValue({
      id: "collection-1",
      name: "Big Sur",
      description: null,
      startDate: "2027-03-01",
      endDate: "2027-03-03",
      dayCount: 3,
      status: "upcoming",
    });

    const html = renderToStaticMarkup(
      await PostTravelLinks({ postId: "post-1" }),
    );

    expect(html).toContain("Big Sur");
    expect(html).toContain("2027-03-01 → 2027-03-03");
    expect(html).toContain("collections/collection-1");
  });

  it("renders nothing when the post has no travel links", async () => {
    vi.mocked(listTravelLinksForPost).mockResolvedValue([]);

    const html = renderToStaticMarkup(
      await PostTravelLinks({ postId: "post-1" }),
    );

    expect(html).toBe("");
  });

  it("falls back to the stored label when AdventureLog is down", async () => {
    vi.mocked(listTravelLinksForPost).mockResolvedValue([
      {
        id: "link-1",
        postId: "post-1",
        targetType: "trip",
        targetId: "collection-1",
        label: "Saved trip label",
        createdAt: new Date(),
      },
    ]);
    vi.mocked(getCollectionSummary).mockRejectedValue(
      new AdventureLogUnavailableError("network", "down"),
    );

    const html = renderToStaticMarkup(
      await PostTravelLinks({ postId: "post-1" }),
    );

    expect(html).toContain("Saved trip label");
  });
});
