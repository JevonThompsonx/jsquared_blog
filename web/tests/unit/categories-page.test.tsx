import { afterEach, describe, expect, it, vi } from "vitest";

const redirectError = new Error("NEXT_REDIRECT");

vi.mock("next/navigation", () => ({
  permanentRedirect: vi.fn(() => {
    throw redirectError;
  }),
}));

import CategoriesPage from "@/app/(blog)/categories/page";
import { permanentRedirect } from "next/navigation";

describe("CategoriesPage redirect", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("308-redirects the old categories index to /explore", () => {
    expect(() => CategoriesPage()).toThrow(redirectError);
    expect(permanentRedirect).toHaveBeenCalledWith("/explore");
  });
});
