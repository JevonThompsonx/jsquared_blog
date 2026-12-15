import { afterEach, describe, expect, it, vi } from "vitest";

const redirectError = new Error("NEXT_REDIRECT");

vi.mock("next/navigation", () => ({
  permanentRedirect: vi.fn(() => {
    throw redirectError;
  }),
}));

import TagsPage from "@/app/(blog)/tags/page";
import { permanentRedirect } from "next/navigation";

describe("TagsPage redirect", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("308-redirects the old tags index to /explore", () => {
    expect(() => TagsPage()).toThrow(redirectError);
    expect(permanentRedirect).toHaveBeenCalledWith("/explore");
  });
});
