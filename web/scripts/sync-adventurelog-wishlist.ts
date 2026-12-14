/**
 * Wishlist <-> AdventureLog location sync.
 *
 * Dry run by default:
 *   pnpm run sync:adventurelog-wishlist
 * Apply:
 *   pnpm run sync:adventurelog-wishlist -- --apply
 *
 * The JSON summary is written to stdout. Field ownership and conflict rules
 * live in src/lib/adventurelog/wishlist-sync.ts (ADR D5).
 */
import { eq } from "drizzle-orm";

import { wishlistPlaces } from "@/drizzle/schema";
import {
  createAdventureLogLocation,
  createAdventureLogVisit,
  listAdventureLogLocations,
  toAdventureLogLocation,
  updateAdventureLogLocation,
} from "@/lib/adventurelog/client";
import {
  runWishlistSync,
  type LocationApi,
  type WishlistRepository,
} from "@/lib/adventurelog/wishlist-sync";
import { getDb } from "@/lib/db";

async function main() {
  const dryRun = !process.argv.includes("--apply");
  const db = getDb();

  const repository: WishlistRepository = {
    async listPlaces() {
      const rows = await db
        .select({
          id: wishlistPlaces.id,
          name: wishlistPlaces.name,
          description: wishlistPlaces.description,
          latitude: wishlistPlaces.locationLat,
          longitude: wishlistPlaces.locationLng,
          visited: wishlistPlaces.visited,
          visitedYear: wishlistPlaces.visitedYear,
          adventurelogLocationId: wishlistPlaces.adventurelogLocationId,
          adventurelogUpdatedAt: wishlistPlaces.adventurelogUpdatedAt,
        })
        .from(wishlistPlaces);

      return rows.map((row) => ({
        ...row,
        adventurelogUpdatedAt: row.adventurelogUpdatedAt ?? null,
      }));
    },

    async applyAdventureLogFields(input) {
      await db
        .update(wishlistPlaces)
        .set({
          visited: input.visited,
          visitedYear: input.visitedYear,
          locationLat: input.latitude,
          locationLng: input.longitude,
          adventurelogUpdatedAt: input.adventurelogUpdatedAt,
          adventurelogSyncedAt: input.syncedAt,
          updatedAt: input.syncedAt,
        })
        .where(eq(wishlistPlaces.id, input.id));
    },

    async setMapping(input) {
      await db
        .update(wishlistPlaces)
        .set({
          adventurelogLocationId: input.adventurelogLocationId,
          adventurelogUpdatedAt: input.adventurelogUpdatedAt,
          adventurelogSyncedAt: input.syncedAt,
        })
        .where(eq(wishlistPlaces.id, input.id));
    },

    async markSynced(id, syncedAt) {
      await db
        .update(wishlistPlaces)
        .set({ adventurelogSyncedAt: syncedAt })
        .where(eq(wishlistPlaces.id, id));
    },
  };

  const api: LocationApi = {
    async listLocations() {
      const records = await listAdventureLogLocations();
      return records.map(toAdventureLogLocation);
    },
    async createLocation(input) {
      const record = await createAdventureLogLocation(input);
      return toAdventureLogLocation(record);
    },
    async updateLocation(input) {
      const result = await updateAdventureLogLocation(input);
      return result.ok
        ? { ok: true, location: toAdventureLogLocation(result.record) }
        : { ok: false, conflict: toAdventureLogLocation(result.conflict) };
    },
    async createVisit(input) {
      await createAdventureLogVisit(input);
    },
  };

  const summary = await runWishlistSync({ repository, api, dryRun });
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((error) => {
  console.error(
    "[adventurelog wishlist sync] failed:",
    error instanceof Error ? error.message : error,
  );
  process.exitCode = 1;
});
