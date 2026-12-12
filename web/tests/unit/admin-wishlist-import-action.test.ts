import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn((location: string) => {
    throw new Error(`NEXT_REDIRECT:${location}`);
  }),
}));

vi.mock("@/lib/auth/session", () => ({
  requireAdminSession: vi.fn(),
}));

vi.mock("@/server/dal/admin-wishlist-places", () => ({
  createAdminWishlistPlace: vi.fn(),
  deleteAdminWishlistPlace: vi.fn(),
  setWishlistPlaceLinkedPost: vi.fn(),
  updateAdminWishlistPlace: vi.fn(),
}));

vi.mock("@/lib/geocode", () => ({
  geocodeLocation: vi.fn(),
}));

import { importIOverlanderPlaceAction } from "@/app/admin/wishlist/actions";
import { requireAdminSession } from "@/lib/auth/session";

const ADMIN_SESSION = {
  user: { id: "admin-1", role: "admin" },
  expires: "2099-01-01T00:00:00.000Z",
};

function makeFormData(url: string): FormData {
  const formData = new FormData();
  formData.set("url", url);
  return formData;
}

describe("importIOverlanderPlaceAction", () => {
  beforeEach(() => {
    vi.mocked(requireAdminSession).mockResolvedValue(ADMIN_SESSION as never);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("redirects to the admin gate for non-admin callers", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue({
      user: { id: "reader-1", role: "reader" },
      expires: "",
    } as never);

    await expect(
      importIOverlanderPlaceAction(
        makeFormData("https://www.ioverlander.com/places/1"),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/admin?error=AccessDenied");
  });

  it("rejects non-iOverlander hosts without fetching them", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      importIOverlanderPlaceAction(
        makeFormData("https://evil.example/places/1"),
      ),
    ).rejects.toThrow(/NEXT_REDIRECT:\/admin\/wishlist\?importError=/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("prefills the form with the parsed place name and source URL", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        url: "https://www.ioverlander.com/places/1",
        text: async () =>
          `<html><head><title>Alstrom Point - iOverlander</title><meta property="og:title" content="Alstrom Point"></head></html>`,
      }),
    );

    await expect(
      importIOverlanderPlaceAction(
        makeFormData("https://www.ioverlander.com/places/1"),
      ),
    ).rejects.toThrow(
      "NEXT_REDIRECT:/admin/wishlist?importName=Alstrom+Point&importUrl=https%3A%2F%2Fwww.ioverlander.com%2Fplaces%2F1",
    );
  });

  it("rejects a fetch that redirects off iOverlander", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        url: "https://evil.example/places/1",
        text: async () => `<title>Something</title>`,
      }),
    );

    await expect(
      importIOverlanderPlaceAction(
        makeFormData("https://www.ioverlander.com/places/1"),
      ),
    ).rejects.toThrow(/NEXT_REDIRECT:\/admin\/wishlist\?importError=/);
  });

  it("reports a fetch failure without throwing out of the action", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("network down")),
    );

    await expect(
      importIOverlanderPlaceAction(
        makeFormData("https://www.ioverlander.com/places/1"),
      ),
    ).rejects.toThrow(/NEXT_REDIRECT:\/admin\/wishlist\?importError=/);
  });
});
