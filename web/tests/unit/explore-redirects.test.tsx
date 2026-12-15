import { afterEach, describe, expect, it, vi } from "vitest";

const redirectError = new Error("NEXT_REDIRECT");

const redirect = vi.hoisted(() =>
  vi.fn(() => {
    throw redirectError;
  }),
);

vi.mock("next/navigation", () => ({
  permanentRedirect: redirect,
  redirect: vi.fn(() => {
    throw redirectError;
  }),
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

import CategoriesPage from "@/app/(blog)/categories/page";
import TagsPage from "@/app/(blog)/tags/page";
import SeriesIndexPage from "@/app/(blog)/series/page";

describe("old taxonomy hub redirects", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    ["categories", CategoriesPage],
    ["tags", TagsPage],
    ["series", SeriesIndexPage],
  ])("308-redirects /%s to /explore", (_route, Page) => {
    expect(() => Page()).toThrow(redirectError);
    expect(redirect).toHaveBeenCalledWith("/explore");
  });
});
