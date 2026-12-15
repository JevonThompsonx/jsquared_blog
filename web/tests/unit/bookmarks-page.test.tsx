import { afterEach, describe, expect, it, vi } from "vitest";

const redirectError = new Error("NEXT_REDIRECT");

vi.mock("next/navigation", () => ({
  permanentRedirect: vi.fn(() => {
    throw redirectError;
  }),
}));

import BookmarksPage from "@/app/(blog)/bookmarks/page";
import { permanentRedirect } from "next/navigation";

describe("BookmarksPage redirect", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("308-redirects /bookmarks to the account Saved tab", () => {
    expect(() => BookmarksPage()).toThrow(redirectError);
    expect(permanentRedirect).toHaveBeenCalledWith("/account?tab=saved");
  });
});
