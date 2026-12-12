import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/layout/site-header", () => ({
  SiteHeader: () =>
    createElement("div", { "data-testid": "site-header" }, "Header shell"),
}));

vi.mock("@/server/dal/series", () => ({
  listAllSeries: vi.fn(),
}));

import SeriesIndexPage, { dynamic, metadata } from "@/app/(blog)/series/page";
import { listAllSeries } from "@/server/dal/series";

const seriesRecords = [
  {
    id: "series-1",
    title: "Pacific Northwest",
    slug: "pacific-northwest",
    description: "A rainy-road-trip run.",
  },
  {
    id: "series-2",
    title: "Desert Loop",
    slug: "desert-loop",
    description: null,
  },
];

describe("SeriesIndexPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("keeps the route dynamic and lists every series with a slug link", async () => {
    vi.mocked(listAllSeries).mockResolvedValue(seriesRecords);

    const markup = renderToStaticMarkup(await SeriesIndexPage());

    expect(dynamic).toBe("force-dynamic");
    expect(metadata.title).toBe("Series");
    expect(markup).toContain('data-testid="site-header"');
    expect(markup).toContain('href="/series/pacific-northwest"');
    expect(markup).toContain("Pacific Northwest");
    expect(markup).toContain("A rainy-road-trip run.");
    expect(markup).toContain('href="/series/desert-loop"');
  });

  it("exposes the series list as a labelled navigation landmark", async () => {
    vi.mocked(listAllSeries).mockResolvedValue(seriesRecords);

    const markup = renderToStaticMarkup(await SeriesIndexPage());

    expect(markup).toContain("<nav");
    expect(markup).toContain('aria-label="Series"');
  });

  it("renders an empty state when there are no series", async () => {
    vi.mocked(listAllSeries).mockResolvedValue([]);

    const markup = renderToStaticMarkup(await SeriesIndexPage());

    expect(markup).toContain("No series yet");
  });
});
