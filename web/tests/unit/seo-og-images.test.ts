import { describe, expect, it } from "vitest";

import { buildOgImages, DEFAULT_OG_IMAGE, NOINDEX_ROBOTS } from "@/lib/seo";

describe("buildOgImages", () => {
  it("falls back to the site default when the post has no image", () => {
    expect(buildOgImages({ imageUrl: null, title: "A post" })).toEqual([
      { ...DEFAULT_OG_IMAGE },
    ]);
  });

  it("uses the post image with its real alt, width and height", () => {
    expect(
      buildOgImages({
        imageUrl: "https://res.cloudinary.com/demo/trail.jpg",
        imageWidth: 1600,
        imageHeight: 900,
        imageAlt: "A tent under the pines",
        title: "A post",
      }),
    ).toEqual([
      {
        url: "https://res.cloudinary.com/demo/trail.jpg",
        alt: "A tent under the pines",
        width: 1600,
        height: 900,
      },
    ]);
  });

  it("falls back to the title for alt and omits partial dimensions", () => {
    expect(
      buildOgImages({
        imageUrl: "https://res.cloudinary.com/demo/trail.jpg",
        imageAlt: "   ",
        imageWidth: 1600,
        title: "A post",
      }),
    ).toEqual([
      { url: "https://res.cloudinary.com/demo/trail.jpg", alt: "A post" },
    ]);
  });
});

describe("NOINDEX_ROBOTS", () => {
  it("blocks indexing and link following on private surfaces", () => {
    expect(NOINDEX_ROBOTS).toEqual({ index: false, follow: false });
  });
});
