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

import { revalidatePath } from "next/cache";

import type { AdminSession } from "@/lib/auth/session";
import { requireAdminSession } from "@/lib/auth/session";
import { geocodeLocation } from "@/lib/geocode";
import {
  createWishlistPlaceAction,
  checkOffWishlistPlaceAction,
  deleteWishlistPlaceAction,
  updateWishlistPlaceAction,
} from "@/app/admin/wishlist/actions";
import {
  createAdminWishlistPlace,
  deleteAdminWishlistPlace,
  setWishlistPlaceLinkedPost,
  updateAdminWishlistPlace,
} from "@/server/dal/admin-wishlist-places";

function makeValidWishlistPlaceFields(
  overrides: Record<string, string | boolean | undefined> = {},
): Record<string, string | boolean | undefined> {
  return {
    name: "Glacier National Park",
    locationName: "West Glacier, Montana",
    sortOrder: "0",
    externalUrl: "",
    ...overrides,
  };
}

const ADMIN_SESSION: AdminSession = {
  user: { id: "admin-1", role: "admin" },
  expires: "2099-01-01T00:00:00.000Z",
};

const NON_ADMIN_SESSION: AdminSession = {
  user: { id: "reader-1", role: "reader" },
  expires: "2099-01-01T00:00:00.000Z",
};

function makeFormData(
  values: Record<string, string | boolean | undefined>,
): FormData {
  const formData = new FormData();

  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) {
      continue;
    }

    if (typeof value === "boolean") {
      if (value) {
        formData.set(key, "on");
      }
      continue;
    }

    formData.set(key, value);
  }

  return formData;
}

describe("wishlist admin actions", () => {
  afterEach(() => {
    vi.resetAllMocks();
    vi.restoreAllMocks();
  });

  beforeEach(() => {
    vi.mocked(revalidatePath).mockImplementation(() => undefined);
    vi.mocked(createAdminWishlistPlace).mockResolvedValue(undefined);
    vi.mocked(updateAdminWishlistPlace).mockResolvedValue(undefined);
    vi.mocked(deleteAdminWishlistPlace).mockResolvedValue(undefined);
    vi.mocked(geocodeLocation).mockResolvedValue({
      lat: 48.7596,
      lng: -113.787,
      zoom: 8,
    });
  });

  it("redirects unauthenticated callers to the admin sign-in gate", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(null);

    await expect(
      createWishlistPlaceAction(
        makeFormData({
          ...makeValidWishlistPlaceFields(),
        }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/admin?error=AccessDenied");

    expect(vi.mocked(createAdminWishlistPlace)).not.toHaveBeenCalled();
  });

  it("redirects non-admin callers away from wishlist mutations", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(NON_ADMIN_SESSION);

    await expect(
      createWishlistPlaceAction(
        makeFormData({
          ...makeValidWishlistPlaceFields(),
        }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/admin?error=AccessDenied");

    expect(vi.mocked(createAdminWishlistPlace)).not.toHaveBeenCalled();
  });

  it("does not persist invalid payloads", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(ADMIN_SESSION);

    await createWishlistPlaceAction(
      makeFormData({
        ...makeValidWishlistPlaceFields({
          name: "",
        }),
      }),
    );

    expect(vi.mocked(createAdminWishlistPlace)).not.toHaveBeenCalled();
    expect(vi.mocked(revalidatePath)).not.toHaveBeenCalled();
  });

  it("passes normalized validated data to the DAL and revalidates admin wishlist", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(ADMIN_SESSION);

    await createWishlistPlaceAction(
      makeFormData({
        ...makeValidWishlistPlaceFields({
          name: "  Glacier National Park  ",
          locationName: "  West Glacier, Montana  ",
          description: "  Alpine lakes and long ridge walks.  ",
          sortOrder: "3",
          visited: true,
          isPublic: true,
          externalUrl: "https://example.com/glacier",
          visitedYear: "2026",
          imageUrl: "https://images.example.com/glacier.jpg",
          detailSlug: "  Glacier National Park Highlights  ",
        }),
      }),
    );

    expect(vi.mocked(geocodeLocation)).toHaveBeenCalledWith(
      "West Glacier, Montana",
    );
    expect(vi.mocked(createAdminWishlistPlace)).toHaveBeenCalledWith({
      name: "Glacier National Park",
      locationName: "West Glacier, Montana",
      description: "Alpine lakes and long ridge walks.",
      latitude: 48.7596,
      longitude: -113.787,
      zoom: 8,
      sortOrder: 3,
      visited: true,
      isPublic: true,
      externalUrl: "https://example.com/glacier",
      createdByUserId: "admin-1",
      visitedYear: 2026,
      imageUrl: "https://images.example.com/glacier.jpg",
      detailSlug: "glacier-national-park-highlights",
      itemType: "single",
      detailLevel: "full_page",
      parentId: null,
      isPinned: false,
    });
    expect(vi.mocked(revalidatePath)).toHaveBeenCalledWith("/admin/wishlist");
  });

  it("returns a generic save failure when wishlist creation throws after validation", async () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    vi.mocked(requireAdminSession).mockResolvedValue(ADMIN_SESSION);
    vi.mocked(createAdminWishlistPlace).mockRejectedValue(
      new Error("database unavailable"),
    );

    await expect(
      createWishlistPlaceAction(
        makeFormData({
          ...makeValidWishlistPlaceFields(),
        }),
      ),
    ).rejects.toThrow("Failed to save wishlist destination");

    expect(consoleErrorSpy).toHaveBeenCalledOnce();
    expect(vi.mocked(revalidatePath)).not.toHaveBeenCalled();
  });

  it("does not fail a successful wishlist creation when revalidation throws", async () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    vi.mocked(requireAdminSession).mockResolvedValue(ADMIN_SESSION);
    vi.mocked(revalidatePath).mockImplementation(() => {
      throw new Error("revalidation failed");
    });

    await expect(
      createWishlistPlaceAction(
        makeFormData({
          ...makeValidWishlistPlaceFields(),
        }),
      ),
    ).resolves.toBeUndefined();

    expect(vi.mocked(createAdminWishlistPlace)).toHaveBeenCalledOnce();
    expect(consoleErrorSpy).toHaveBeenCalledOnce();
  });

  it("updates an existing wishlist place with normalized validated data", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(ADMIN_SESSION);

    await updateWishlistPlaceAction(
      makeFormData({
        ...makeValidWishlistPlaceFields({
          id: "550e8400-e29b-41d4-a716-446655440000",
          name: "  Glacier National Park  ",
          locationName: "  West Glacier, Montana  ",
          description: "  Updated alpine trip notes.  ",
          sortOrder: "4",
          visited: true,
          isPublic: true,
          externalUrl: "https://example.com/updated-glacier",
          visitedYear: "2027",
          imageUrl: "https://images.example.com/updated-glacier.jpg",
          detailSlug: "  Updated Glacier National Park  ",
        }),
      }),
    );

    expect(vi.mocked(geocodeLocation)).toHaveBeenCalledWith(
      "West Glacier, Montana",
    );
    expect(vi.mocked(updateAdminWishlistPlace)).toHaveBeenCalledWith({
      id: "550e8400-e29b-41d4-a716-446655440000",
      name: "Glacier National Park",
      locationName: "West Glacier, Montana",
      latitude: 48.7596,
      longitude: -113.787,
      zoom: 8,
      sortOrder: 4,
      visited: true,
      isPublic: true,
      externalUrl: "https://example.com/updated-glacier",
      description: "Updated alpine trip notes.",
      visitedYear: 2027,
      imageUrl: "https://images.example.com/updated-glacier.jpg",
      detailSlug: "updated-glacier-national-park",
      itemType: "single",
      detailLevel: "full_page",
      parentId: null,
      isPinned: false,
    });
    expect(vi.mocked(revalidatePath)).toHaveBeenCalledWith("/admin/wishlist");
  });

  it("redirects unauthenticated callers away from wishlist updates", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(null);

    await expect(
      updateWishlistPlaceAction(
        makeFormData({
          ...makeValidWishlistPlaceFields({
            id: "550e8400-e29b-41d4-a716-446655440000",
          }),
        }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/admin?error=AccessDenied");

    expect(vi.mocked(updateAdminWishlistPlace)).not.toHaveBeenCalled();
  });

  it("redirects non-admin callers away from wishlist updates", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(NON_ADMIN_SESSION);

    await expect(
      updateWishlistPlaceAction(
        makeFormData({
          ...makeValidWishlistPlaceFields({
            id: "550e8400-e29b-41d4-a716-446655440000",
          }),
        }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/admin?error=AccessDenied");

    expect(vi.mocked(updateAdminWishlistPlace)).not.toHaveBeenCalled();
  });

  it("returns a generic save failure when wishlist updates throw after validation", async () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    vi.mocked(requireAdminSession).mockResolvedValue(ADMIN_SESSION);
    vi.mocked(updateAdminWishlistPlace).mockRejectedValue(
      new Error("database unavailable"),
    );

    await expect(
      updateWishlistPlaceAction(
        makeFormData({
          ...makeValidWishlistPlaceFields({
            id: "550e8400-e29b-41d4-a716-446655440000",
          }),
        }),
      ),
    ).rejects.toThrow("Failed to save wishlist destination");

    expect(consoleErrorSpy).toHaveBeenCalledOnce();
    expect(vi.mocked(revalidatePath)).not.toHaveBeenCalled();
  });

  it("does not fail a successful wishlist update when revalidation throws", async () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    vi.mocked(requireAdminSession).mockResolvedValue(ADMIN_SESSION);
    vi.mocked(revalidatePath).mockImplementation(() => {
      throw new Error("revalidation failed");
    });

    await expect(
      updateWishlistPlaceAction(
        makeFormData({
          ...makeValidWishlistPlaceFields({
            id: "550e8400-e29b-41d4-a716-446655440000",
          }),
        }),
      ),
    ).resolves.toBeUndefined();

    expect(vi.mocked(updateAdminWishlistPlace)).toHaveBeenCalledOnce();
    expect(consoleErrorSpy).toHaveBeenCalledOnce();
  });

  it("does not update when the wishlist place id is blank", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(ADMIN_SESSION);

    await updateWishlistPlaceAction(
      makeFormData({
        ...makeValidWishlistPlaceFields({
          id: "   ",
        }),
      }),
    );

    expect(vi.mocked(updateAdminWishlistPlace)).not.toHaveBeenCalled();
    expect(vi.mocked(revalidatePath)).not.toHaveBeenCalled();
  });

  it("deletes a wishlist place and returns to the list when the id is valid", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(ADMIN_SESSION);

    await expect(
      deleteWishlistPlaceAction(
        makeFormData({
          id: "550e8400-e29b-41d4-a716-446655440000",
        }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/admin/wishlist");

    expect(vi.mocked(deleteAdminWishlistPlace)).toHaveBeenCalledWith(
      "550e8400-e29b-41d4-a716-446655440000",
    );
    expect(vi.mocked(revalidatePath)).toHaveBeenCalledWith("/admin/wishlist");
  });

  it("redirects unauthenticated callers away from wishlist deletions", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(null);

    await expect(
      deleteWishlistPlaceAction(
        makeFormData({
          id: "550e8400-e29b-41d4-a716-446655440000",
        }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/admin?error=AccessDenied");

    expect(vi.mocked(deleteAdminWishlistPlace)).not.toHaveBeenCalled();
  });

  it("redirects non-admin callers away from wishlist deletions", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(NON_ADMIN_SESSION);

    await expect(
      deleteWishlistPlaceAction(
        makeFormData({
          id: "550e8400-e29b-41d4-a716-446655440000",
        }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/admin?error=AccessDenied");

    expect(vi.mocked(deleteAdminWishlistPlace)).not.toHaveBeenCalled();
  });

  it("returns a generic delete failure when wishlist deletion throws after validation", async () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    vi.mocked(requireAdminSession).mockResolvedValue(ADMIN_SESSION);
    vi.mocked(deleteAdminWishlistPlace).mockRejectedValue(
      new Error("database unavailable"),
    );

    await expect(
      deleteWishlistPlaceAction(
        makeFormData({
          id: "550e8400-e29b-41d4-a716-446655440000",
        }),
      ),
    ).rejects.toThrow("Failed to delete wishlist destination");

    expect(consoleErrorSpy).toHaveBeenCalledOnce();
    expect(vi.mocked(revalidatePath)).not.toHaveBeenCalled();
  });

  it("still returns to the list when revalidation throws after deletion", async () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    vi.mocked(requireAdminSession).mockResolvedValue(ADMIN_SESSION);
    vi.mocked(revalidatePath).mockImplementation(() => {
      throw new Error("revalidation failed");
    });

    await expect(
      deleteWishlistPlaceAction(
        makeFormData({
          id: "550e8400-e29b-41d4-a716-446655440000",
        }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/admin/wishlist");

    expect(vi.mocked(deleteAdminWishlistPlace)).toHaveBeenCalledOnce();
    expect(consoleErrorSpy).toHaveBeenCalledOnce();
  });

  it("does not delete a wishlist place when the id is blank", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(ADMIN_SESSION);

    await deleteWishlistPlaceAction(
      makeFormData({
        id: "   ",
      }),
    );

    expect(vi.mocked(deleteAdminWishlistPlace)).not.toHaveBeenCalled();
    expect(vi.mocked(revalidatePath)).not.toHaveBeenCalled();
  });

  it("throws when geocoding returns null during create", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(ADMIN_SESSION);
    vi.mocked(geocodeLocation).mockResolvedValue(null);

    await expect(
      createWishlistPlaceAction(
        makeFormData({ ...makeValidWishlistPlaceFields() }),
      ),
    ).rejects.toThrow("Could not geocode location");

    expect(vi.mocked(createAdminWishlistPlace)).not.toHaveBeenCalled();
    expect(vi.mocked(revalidatePath)).not.toHaveBeenCalled();
  });

  it("throws when geocoding returns null during update", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(ADMIN_SESSION);
    vi.mocked(geocodeLocation).mockResolvedValue(null);

    await expect(
      updateWishlistPlaceAction(
        makeFormData({
          ...makeValidWishlistPlaceFields({
            id: "550e8400-e29b-41d4-a716-446655440000",
          }),
        }),
      ),
    ).rejects.toThrow("Could not geocode location");

    expect(vi.mocked(updateAdminWishlistPlace)).not.toHaveBeenCalled();
    expect(vi.mocked(revalidatePath)).not.toHaveBeenCalled();
  });
});

describe("checkOffWishlistPlaceAction", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("links a wishlist place to a post for authenticated admins", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(ADMIN_SESSION);

    await checkOffWishlistPlaceAction(
      makeFormData({
        id: "11111111-1111-4111-8111-111111111111",
        linkedPostId: "22222222-2222-4222-8222-222222222222",
      }),
    );

    expect(vi.mocked(setWishlistPlaceLinkedPost)).toHaveBeenCalledWith(
      "11111111-1111-4111-8111-111111111111",
      "22222222-2222-4222-8222-222222222222",
    );
    expect(vi.mocked(revalidatePath)).toHaveBeenCalledWith("/admin/wishlist");
  });

  it("clears the linked post when linkedPostId is empty", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(ADMIN_SESSION);

    await checkOffWishlistPlaceAction(
      makeFormData({
        id: "11111111-1111-4111-8111-111111111111",
        linkedPostId: "",
      }),
    );

    expect(vi.mocked(setWishlistPlaceLinkedPost)).toHaveBeenCalledWith(
      "11111111-1111-4111-8111-111111111111",
      null,
    );
    expect(vi.mocked(revalidatePath)).toHaveBeenCalledWith("/admin/wishlist");
  });

  it("redirects unauthenticated callers away from check-off", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(null);

    await expect(
      checkOffWishlistPlaceAction(
        makeFormData({
          id: "11111111-1111-4111-8111-111111111111",
          linkedPostId: "22222222-2222-4222-8222-222222222222",
        }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/admin?error=AccessDenied");

    expect(vi.mocked(setWishlistPlaceLinkedPost)).not.toHaveBeenCalled();
  });

  it("redirects non-admin callers away from check-off", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(NON_ADMIN_SESSION);

    await expect(
      checkOffWishlistPlaceAction(
        makeFormData({
          id: "11111111-1111-4111-8111-111111111111",
          linkedPostId: "22222222-2222-4222-8222-222222222222",
        }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/admin?error=AccessDenied");

    expect(vi.mocked(setWishlistPlaceLinkedPost)).not.toHaveBeenCalled();
  });

  it("silently returns when place id is missing or blank", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(ADMIN_SESSION);

    await checkOffWishlistPlaceAction(
      makeFormData({
        id: "",
        linkedPostId: "22222222-2222-4222-8222-222222222222",
      }),
    );

    expect(vi.mocked(setWishlistPlaceLinkedPost)).not.toHaveBeenCalled();
  });

  it("silently returns when place id is not a valid UUID", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(ADMIN_SESSION);

    await checkOffWishlistPlaceAction(
      makeFormData({
        id: "not-a-uuid",
        linkedPostId: "22222222-2222-4222-8222-222222222222",
      }),
    );

    expect(vi.mocked(setWishlistPlaceLinkedPost)).not.toHaveBeenCalled();
  });

  it("silently returns when linkedPostId is present but not a valid UUID", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(ADMIN_SESSION);

    await checkOffWishlistPlaceAction(
      makeFormData({
        id: "11111111-1111-4111-8111-111111111111",
        linkedPostId: "not-a-uuid",
      }),
    );

    expect(vi.mocked(setWishlistPlaceLinkedPost)).not.toHaveBeenCalled();
  });
});
