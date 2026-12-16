import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PostAlbumLink } from "@/components/blog/post-album-link";

describe("PostAlbumLink", () => {
  it("renders an external album link with its label", () => {
    const markup = renderToStaticMarkup(
      <PostAlbumLink
        label="Tahoe 2026"
        url="https://immich.example.com/share/abc"
      />,
    );

    expect(markup).toContain('href="https://immich.example.com/share/abc"');
    expect(markup).toContain("Tahoe 2026");
    expect(markup).toContain('rel="noopener noreferrer"');
    expect(markup).toContain('target="_blank"');
  });

  it("falls back to a generic label and renders nothing without a URL", () => {
    expect(
      renderToStaticMarkup(<PostAlbumLink url="https://immich.test/a" />),
    ).toContain("View photo album");
    expect(renderToStaticMarkup(<PostAlbumLink label="Only a label" />)).toBe(
      "",
    );
  });
});
