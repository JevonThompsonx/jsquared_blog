import { describe, expect, it } from "vitest";

import { getFeedPageHref } from "@/components/blog/feed-pagination";
import { getPageOffset, parsePageParam } from "@/lib/pagination";

describe("parsePageParam", () => {
  it("defaults to the first page", () => {
    expect(parsePageParam(undefined)).toBe(1);
  });

  it("parses a positive integer", () => {
    expect(parsePageParam("3")).toBe(3);
  });

  it("rejects zero, negatives and junk", () => {
    expect(parsePageParam("0")).toBe(1);
    expect(parsePageParam("-2")).toBe(1);
    expect(parsePageParam("abc")).toBe(1);
    expect(parsePageParam("2.5")).toBe(2);
  });

  it("takes the first value of a repeated param", () => {
    expect(parsePageParam(["2", "3"])).toBe(2);
  });
});

describe("getPageOffset", () => {
  it("starts at zero on the first page", () => {
    expect(getPageOffset(1)).toBe(0);
  });

  it("steps by the page size", () => {
    expect(getPageOffset(3)).toBe(40);
  });

  it("accepts a custom page size", () => {
    expect(getPageOffset(2, 10)).toBe(10);
  });
});

describe("getFeedPageHref", () => {
  it("omits the page param for the first page", () => {
    expect(getFeedPageHref("/", 1)).toBe("/");
  });

  it("adds the page param", () => {
    expect(getFeedPageHref("/", 2)).toBe("/?page=2");
  });

  it("preserves other params", () => {
    expect(getFeedPageHref("/", 2, { search: "van life" })).toBe(
      "/?search=van+life&page=2",
    );
  });

  it("keeps the base path", () => {
    expect(getFeedPageHref("/tag/waterfalls", 3)).toBe(
      "/tag/waterfalls?page=3",
    );
  });
});
