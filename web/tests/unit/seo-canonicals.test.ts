import type { Metadata } from "next";
import { describe, expect, it } from "vitest";

import { metadata as home } from "@/app/(blog)/page";
import { metadata as about } from "@/app/(blog)/about/page";
import { metadata as accessibility } from "@/app/(blog)/accessibility/page";
import { metadata as categories } from "@/app/(blog)/categories/page";
import { metadata as cookies } from "@/app/(blog)/cookies/page";
import { metadata as map } from "@/app/(blog)/map/page";
import { metadata as privacy } from "@/app/(blog)/privacy/page";
import { metadata as series } from "@/app/(blog)/series/page";
import { metadata as tags } from "@/app/(blog)/tags/page";
import { metadata as terms } from "@/app/(blog)/terms/page";
import { metadata as wishlist } from "@/app/(blog)/wishlist/page";
import { canonicalUrl } from "@/lib/seo";

const SITE = "https://jsquaredadventures.com";

describe("canonicalUrl", () => {
  it("builds an absolute canonical from a path", () => {
    expect(canonicalUrl("/about")).toBe(`${SITE}/about`);
  });

  it("keeps the root path as the bare site URL", () => {
    expect(canonicalUrl()).toBe(`${SITE}/`);
    expect(canonicalUrl("/")).toBe(`${SITE}/`);
  });

  it("drops query strings and fragments", () => {
    expect(canonicalUrl("/search?q=van#top")).toBe(`${SITE}/search`);
  });

  it("encodes path segments", () => {
    expect(canonicalUrl("/category/van life")).toBe(
      `${SITE}/category/van%20life`,
    );
  });
});

const staticPages: ReadonlyArray<[string, Metadata]> = [
  ["/", home],
  ["/about", about],
  ["/accessibility", accessibility],
  ["/categories", categories],
  ["/cookies", cookies],
  ["/map", map],
  ["/privacy", privacy],
  ["/series", series],
  ["/tags", tags],
  ["/terms", terms],
  ["/wishlist", wishlist],
];

describe("indexable static pages declare a canonical", () => {
  it.each(staticPages)("%s", (path, metadata) => {
    expect(metadata.alternates?.canonical).toBe(
      path === "/" ? `${SITE}/` : `${SITE}${path}`,
    );
  });
});

describe("page titles leave the site suffix to the root template", () => {
  it.each(staticPages)("%s", (_path, metadata) => {
    const title = typeof metadata.title === "string" ? metadata.title : "";
    expect(title).not.toContain("J²Adventures");
  });
});
