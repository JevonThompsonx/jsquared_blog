import { afterEach, describe, expect, it, vi } from "vitest";

const redirectError = new Error("NEXT_REDIRECT");

vi.mock("next/navigation", () => ({
  permanentRedirect: vi.fn(() => {
    throw redirectError;
  }),
}));

import SeriesPage from "@/app/(blog)/series/page";
import { permanentRedirect } from "next/navigation";

describe("SeriesPage redirect", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("308-redirects the old series index to /explore", () => {
    expect(() => SeriesPage()).toThrow(redirectError);
    expect(permanentRedirect).toHaveBeenCalledWith("/explore");
  });
});
