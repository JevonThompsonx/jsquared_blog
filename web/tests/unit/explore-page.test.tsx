import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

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

vi.mock("@/server/dal/taxonomy-browse", () => ({
  listAllCategoriesForBrowse: vi.fn(),
  listAllTagsForBrowse: vi.fn(),
}));

vi.mock("@/server/dal/series", () => ({
  listAllSeries: vi.fn(),
}));

import ExplorePage, { dynamic, metadata } from "@/app/(blog)/explore/page";
import { listAllSeries } from "@/server/dal/series";
import {
  listAllCategoriesForBrowse,
  listAllTagsForBrowse,
} from "@/server/dal/taxonomy-browse";

const sampleCategories = [
  {
    id: "cat-1",
    name: "Hiking",
    slug: "hiking",
    description: "Trail adventures and summit pushes.",
    postCount: 4,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-02-01T00:00:00.000Z"),
  },
  {
    id: "cat-2",
    name: "Van Life",
    slug: "van-life",
    description: null,
    postCount: 1,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-02-01T00:00:00.000Z"),
  },
];

const sampleTags = [
  {
    id: "tag-1",
    name: "Backpacking",
    slug: "backpacking",
    description: "Multi-day hiking stories from the trail.",
    postCount: 5,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-02-01T00:00:00.000Z"),
  },
];

const sampleSeries = [
  {
    id: "series-1",
    title: "Pacific Northwest",
    slug: "pacific-northwest",
    description: "A rainy-road-trip run.",
    postCount: 2,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-02-01T00:00:00.000Z"),
  },
];

describe("ExplorePage", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("keeps the route dynamic and exposes Explore metadata", () => {
    expect(dynamic).toBe("force-dynamic");
    expect(metadata.title).toBe("Explore");
    expect(metadata.alternates?.canonical).toBe(
      "https://jsquaredadventures.com/explore",
    );
  });

  it("merges categories, tags, and series indexes into one page", async () => {
    vi.mocked(listAllCategoriesForBrowse).mockResolvedValue(sampleCategories);
    vi.mocked(listAllTagsForBrowse).mockResolvedValue(sampleTags);
    vi.mocked(listAllSeries).mockResolvedValue(sampleSeries as never);

    const markup = renderToStaticMarkup(await ExplorePage());

    expect(markup).toContain("Explore the archive");
    expect(markup).toContain('data-testid="categories-grid"');
    expect(markup).toContain('data-testid="tags-grid"');
    expect(markup).toContain('data-testid="series-grid"');
    expect(markup).toContain('data-category-slug="hiking"');
    expect(markup).toContain('data-tag-slug="backpacking"');
    expect(markup).toContain('data-series-slug="pacific-northwest"');
    expect(markup).toContain('href="/category/hiking"');
    expect(markup).toContain('href="/tag/backpacking"');
    expect(markup).toContain('href="/series/pacific-northwest"');
    expect(markup).toContain("Hiking");
    expect(markup).toContain("4 adventures");
    expect(markup).toContain("Backpacking");
    expect(markup).toContain("Pacific Northwest");
    expect(markup).toContain("2 adventures");
    expect(markup).not.toContain("No description yet.");
  });

  it("hides archives that have no published stories", async () => {
    vi.mocked(listAllCategoriesForBrowse).mockResolvedValue([
      sampleCategories[0],
      { ...sampleCategories[1], postCount: 0 },
    ]);
    vi.mocked(listAllTagsForBrowse).mockResolvedValue([
      { ...sampleTags[0], postCount: 0 },
    ]);
    vi.mocked(listAllSeries).mockResolvedValue([
      { ...sampleSeries[0], postCount: 0 },
    ]);

    const markup = renderToStaticMarkup(await ExplorePage());

    expect(markup).toContain('data-category-slug="hiking"');
    expect(markup).not.toContain('data-category-slug="van-life"');
    expect(markup).not.toContain('data-tag-slug="backpacking"');
    expect(markup).not.toContain('data-series-slug="pacific-northwest"');
    expect(markup).toContain("1 category");
    expect(markup).toContain("0 tags");
  });

  it("renders empty states for every merged index", async () => {
    vi.mocked(listAllCategoriesForBrowse).mockResolvedValue([]);
    vi.mocked(listAllTagsForBrowse).mockResolvedValue([]);
    vi.mocked(listAllSeries).mockResolvedValue([]);

    const markup = renderToStaticMarkup(await ExplorePage());

    expect(markup).toContain("No categories yet");
    expect(markup).toContain("No tags yet");
    expect(markup).toContain("No series yet");
    expect(markup).not.toContain('data-testid="categories-grid"');
    expect(markup).not.toContain('data-testid="tags-grid"');
    expect(markup).not.toContain('data-testid="series-grid"');
  });
});
