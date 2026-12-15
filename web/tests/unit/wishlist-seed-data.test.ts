import { describe, expect, it } from "vitest";

import { adminWishlistPlaceIdSchema } from "@/server/forms/admin-wishlist-place";
import {
  createWishlistSeedRecords,
  wishlistSeedPlaces,
} from "@/lib/wishlist/seed-data";

describe("createWishlistSeedRecords", () => {
  it("uses ids accepted by the admin wishlist detail route", () => {
    expect(
      wishlistSeedPlaces.every(
        (place) => adminWishlistPlaceIdSchema.safeParse(place.id).success,
      ),
    ).toBe(true);
  });

  it("builds stable wishlist records for a given admin user", () => {
    const now = new Date("2026-04-09T12:00:00.000Z");

    const result = createWishlistSeedRecords("wishlist-seed-admin", now);

    expect(result).toHaveLength(wishlistSeedPlaces.length);
    expect(result).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "11111111-1111-4111-8111-111111111111",
          createdByUserId: "wishlist-seed-admin",
          createdAt: now,
          updatedAt: now,
          isPublic: true,
        }),
        expect.objectContaining({
          id: "44444444-4444-4444-8444-444444444444",
          createdByUserId: "wishlist-seed-admin",
          isPublic: false,
        }),
      ]),
    );
  });

  it("only emits null or https external urls", () => {
    const result = createWishlistSeedRecords(
      "wishlist-seed-admin",
      new Date("2026-04-09T12:00:00.000Z"),
    );

    expect(
      result.every(
        (place) =>
          place.externalUrl === null ||
          place.externalUrl.startsWith("https://"),
      ),
    ).toBe(true);
  });

  it("keeps sort orders unique so the public wishlist stays deterministic", () => {
    const result = createWishlistSeedRecords(
      "wishlist-seed-admin",
      new Date("2026-04-09T12:00:00.000Z"),
    );
    const sortOrders = result.map((place) => place.sortOrder);

    expect(new Set(sortOrders).size).toBe(sortOrders.length);
  });
});
