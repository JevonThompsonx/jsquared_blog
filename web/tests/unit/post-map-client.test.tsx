import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/dynamic", () => ({
  default: (
    _loader: () => Promise<unknown>,
    options: { ssr?: boolean; loading?: () => React.ReactNode },
  ) =>
    function DynamicStub() {
      return options.loading ? options.loading() : null;
    },
}));

import { PostMapClient } from "@/components/blog/post-map-client";

describe("PostMapClient", () => {
  it("renders a fixed-height skeleton while the map chunk loads", () => {
    const markup = renderToStaticMarkup(
      <PostMapClient
        apiKey="key"
        iovanderUrl={null}
        lat={1}
        lng={2}
        locationName="Trailhead"
        zoom={8}
      />,
    );

    expect(markup).toContain('data-testid="post-map-skeleton"');
    expect(markup).toContain("height:364px");
    expect(markup).toContain("Loading map");
  });
});
